import {useEffect,useState} from 'react';
import {api} from '../lib/api.js';
import {Button,Modal,Status} from './UI.jsx';
import {Link} from 'react-router-dom';
const vehicleLabels={rc:'RC certificate',insurance:'Insurance',permit:'Permit',pollution:'Pollution / PUC',fitness:'Fitness certificate',roadTax:'Road tax',ownerKyc:'Owner proof',attachmentAgreement:'Attachment agreement',ownerConsent:'Owner consent',purchaseInvoice:'Purchase invoice',serviceInvoice:'Service invoice'};
function map(value){try{return typeof value==='string'?JSON.parse(value)||{}:value||{}}catch{return {}}}
function Preview({file,onClose}){
 const [result,setResult]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let alive=true,url;const controller=new AbortController();
 if(!/^\/api\/(drivers|vehicles|uploads)\//.test(file.path)){setError('Invalid private document path');return;}
 api.get(file.path.slice(4),{responseType:'blob',signal:controller.signal}).then(({data})=>{if(!alive)return;const type=data.type.split(';')[0];if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(type)){setError('Unsupported document format');return;}url=URL.createObjectURL(data);setResult({url,type});}).catch(()=>{if(alive)setError('Unable to load document. Check access and retry.');});
 return()=>{alive=false;controller.abort();if(url)URL.revokeObjectURL(url)};
 },[file.path]);
 return <Modal title={file.label} onClose={onClose}><div className="verification-preview">{error?<p role="alert">{error}</p>:!result?<p role="status">Loading private document…</p>:<>{result.type==='application/pdf'?<iframe title={file.label} src={result.url}/>:<img src={result.url} alt={file.label}/>}<a className="btn secondary" href={result.url} download={file.label+(result.type==='application/pdf'?'.pdf':'.'+result.type.split('/')[1])}>Download document</a></>}</div></Modal>;
}
export default function DriverVerificationDocuments({driver,documents,labels,superAdmin}){
 const [preview,setPreview]=useState(null),[vehicles,setVehicles]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{if(!superAdmin)return;let alive=true;const controller=new AbortController();setLoading(true);setError('');setVehicles([]);
 Promise.all([api.get('/assignments',{signal:controller.signal}),api.get('/vehicles',{signal:controller.signal})]).then(([a,v])=>{if(!alive)return;const ids=new Set(a.data.filter(x=>String(x.driverId)===String(driver.id)).map(x=>String(x.vehicleId)));setVehicles(v.data.filter(x=>ids.has(String(x.id))));}).catch(()=>{if(alive)setError('Unable to load assigned vehicle documents.');}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false;controller.abort()};
 },[driver.id,superAdmin,retry]);
 const cards=(entries,values,pathFor)=><div className="verification-doc-grid">{entries.map(([key,label])=><div className="verification-doc" key={key}><strong>{label}</strong><small className="muted">{values[key]?'Uploaded':'Not uploaded'}</small>{values[key]&&<Button kind="secondary" onClick={()=>setPreview({label,path:pathFor(key,values[key])})}>Preview</Button>}</div>)}</div>;
 return <section><h3>Driver documents</h3><p className="muted">{Object.keys(labels).filter(k=>documents[k]).length} of {Object.keys(labels).length} document types uploaded</p>{cards(Object.entries(labels),documents,(k,v)=>v)}
 {superAdmin&&<><h3>Assigned vehicle documents</h3>{loading?<p role="status">Loading vehicles…</p>:error?<p role="alert">{error} <Button kind="secondary" onClick={()=>setRetry(x=>x+1)}>Retry</Button></p>:!vehicles.length?<p className="muted">No linked vehicles found in the assignment history. <Link to="/vehicles">Open fleet directory</Link> to review vehicles before assignment.</p>:vehicles.map(v=>{const docs=map(v.documents);return <div className="verification-vehicle" key={v.id}><h4>{v.registration} · {v.name} <Status value={v.verification}/></h4>{cards(Object.entries({...vehicleLabels,...Object.fromEntries(Object.keys(docs).filter(k=>!vehicleLabels[k]).map(k=>[k,k]))}),docs,k=>`/api/vehicles/${v.id}/media/documents/${encodeURIComponent(k)}`)}</div>})}</>}
 {preview&&<Preview key={preview.path} file={preview} onClose={()=>setPreview(null)}/>}</section>;
}

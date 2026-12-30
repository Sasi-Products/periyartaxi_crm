import {Kpis} from '../design/Kpi';
import {ExportTools} from '../design/TableExport';
import {currency} from '../lib/api';
import {useEffect,useState} from 'react';
import {api,errText} from '../lib/api.js';
import {Heading,Panel,Input,Button} from '../components/UI.jsx';
import {exportCsv} from '../lib/phase2.js';
import './phase2.css';
const labels={companyBank:'Reconciled company bank credits',driverCollected:'Driver-collected payments',companyCash:'Company cash',customerWallet:'Customer wallet payments',unreconciled:'Company digital credits awaiting reconciliation',unclassified:'Unclassified collections'};
export default function CollectionControl(){
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);setError('');try{setData((await api.get('/phase2/operations/collections',{params:{from:from?new Date(from).toISOString():undefined,to:to?new Date(to).toISOString():undefined}})).data)}catch(e){setData(null);setError(errText(e))}finally{setBusy(false)}}
 useEffect(()=>{load()},[]);
 return <div className="pt-finance"><Heading title="Collection control" sub="Successful payment ledger totals; company bank credits and driver collections stay separate."/>
 {data&&<Kpis items={Object.entries(labels).map(([k,label])=>({label,value:Number(data.totals[k]||0),format:currency,detail:"Selected collection period"}))}/>}
 <Panel title="Collection period"><form className="pt-finance-filters" onSubmit={e=>{e.preventDefault();load()}}><Input label="From (inclusive, local time)" type="datetime-local" value={from} onChange={e=>setFrom(e.target.value)}/><Input label="To (exclusive, local time)" type="datetime-local" value={to} onChange={e=>setTo(e.target.value)}/><Button disabled={busy||(from&&to&&from>=to)}>Apply dates</Button></form>{busy&&<p role="status">Loading…</p>}{error&&<p role="alert">{error}</p>}</Panel>
 {data&&<><p>{data.scope}</p><Panel title="Ledger grouping"><p>GST liabilities, earned revenue, payroll and settlements require separate reconciled reports. Wallet payment is not a new bank receipt.</p><div className="table-wrap"><table><thead><tr><th>Method</th><th>Recipient</th><th>Reconciled</th><th>Gross</th><th>Refunded (paise)</th><th>Records</th></tr></thead><tbody>{data.groups.map((g,i)=><tr key={i}><td>{g.method}</td><td>{g.collectedBy==null?'Company':'Driver'}</td><td>{Number(g.reconciled)===1?'Yes':'No'}</td><td>₹{g.gross}</td><td>{g.refundedPaise}</td><td>{g.records}</td></tr>)}</tbody></table></div>{!data.groups.length&&<p>No successful collections for this period.</p>}<ExportTools title='Periyar-collections' headers={['Collection category','Net amount INR']} rows={Object.entries(data.totals).map(([k,v])=>[labels[k]||k,Number(v)])}/></Panel></>}
 </div>;
}

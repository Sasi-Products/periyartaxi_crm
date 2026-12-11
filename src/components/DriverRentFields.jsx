import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Check,Clock3,Search,X} from 'lucide-react';
import './DriverRentFields.css';

function Modal({title,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close()}},[]);
 return <dialog ref={ref} className="rent-dialog" aria-label={title} onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="rent-modal-head"><h3>{title}</h3><button type="button" className="rent-close" aria-label="Close" onClick={onClose}><X size={20}/></button></div>{children}
 </dialog>;
}
function Choice({label,value,items,disabled,onChange}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[custom,setCustom]=useState(false);
 const filtered=items.filter(x=>x.toLowerCase().includes(query.trim().toLowerCase()));
 const close=()=>setOpen(false), choose=x=>{onChange(x);close()};
 return <div className="rent-field"><span className="rent-label">{label} <b>*</b></span><button type="button" className="rent-trigger" disabled={disabled} onClick={()=>{setQuery('');setCustom(false);setOpen(true)}}><span>{value||`Choose ${label.toLowerCase()}`}</span><ChevronDown size={18}/></button>
 {open&&<Modal title={`Choose ${label.toLowerCase()}`} onClose={close}>
  <label className="rent-search"><Search size={18}/><input autoFocus value={query} maxLength={90} onChange={e=>setQuery(e.target.value)} placeholder={custom?`Enter ${label.toLowerCase()}`:`Search ${label.toLowerCase()}`} aria-label={custom?`Enter ${label.toLowerCase()}`:`Search ${label.toLowerCase()}`}/></label>
  {!custom?<><div className="rent-choices">{filtered.map(x=><button type="button" key={x} className={'rent-choice '+(x===value?'selected':'')} onClick={()=>choose(x)}>{x}{x===value&&<Check size={18}/>}</button>)}{!filtered.length&&<p className="muted">No matches</p>}</div><button type="button" className="rent-other" onClick={()=>setCustom(true)}>Other / enter manually</button></>:<><button type="button" className="rent-primary" disabled={!query.trim()||/[\u0000-\u001f\u007f]/.test(query)} onClick={()=>choose(query.trim())}>Use {label.toLowerCase()}</button><button type="button" className="rent-other" onClick={()=>setCustom(false)}>Back to list</button></>}
 </Modal>}</div>;
}
export function RentVehicleFields({catalog,vehicle,onChange}){
 const brands=catalog.map(x=>x.brand), models=catalog.find(x=>x.brand.toLowerCase()===vehicle.brand.toLowerCase())?.models||[];
 return <><Choice label="Vehicle brand" value={vehicle.brand} items={brands} onChange={brand=>onChange(p=>({...p,brand,model:brand===p.brand?p.model:''}))}/>
 <Choice label="Vehicle model" value={vehicle.model} items={models} disabled={!vehicle.brand} onChange={model=>onChange(p=>({...p,model}))}/>
 {!catalog.length&&<p className="full muted">Vehicle list unavailable. Use Other to enter a vehicle manually.</p>}</>;
}
const istInput=timestamp=>new Date(timestamp+19800000).toISOString().slice(0,16);
const dateLabel=value=>value?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(value+':00+05:30'))+' IST':'Choose pickup date and time';
export function RentArrivalField({value,onChange}){
 const [open,setOpen]=useState(false),[date,setDate]=useState(''),[hour,setHour]=useState(9),[minute,setMinute]=useState(0),[period,setPeriod]=useState('AM'),[mode,setMode]=useState('hour');
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{if(!open)return;const timer=setInterval(()=>setNow(Date.now()),5000);return()=>clearInterval(timer)},[open]);
 function start(){const current=Date.now(), initial=value&&Date.parse(value+':00+05:30')>current?value:istInput(current+15*60000);const h=Number(initial.slice(11,13));setNow(current);setDate(initial.slice(0,10));setHour(h%12||12);setMinute(Number(initial.slice(14,16)));setPeriod(h>=12?'PM':'AM');setMode('hour');setOpen(true)}
 const pad=n=>String(n).padStart(2,'0'), h24=hour%12+(period==='PM'?12:0);
 const selected=`${date}T${pad(h24)}:${pad(minute)}`, stamp=Date.parse(selected+':00+05:30');
 const valid=Number.isFinite(stamp)&&stamp>now&&stamp<=now+180*86400000&&Number.isInteger(minute)&&minute>=0&&minute<=59;
 const selectedAngle=(mode==='hour'?hour%12:minute/5)*Math.PI/6;
 return <div className="rent-field"><span className="rent-label">Driver arrival date &amp; time (IST) <b>*</b></span><button type="button" className="rent-trigger" onClick={start}><span>{dateLabel(value)}</span><Clock3 size={18}/></button>
 {open&&<Modal title="Driver arrival time" onClose={()=>setOpen(false)}>
 <p className="muted">Choose when the driver should reach the pickup location.</p>
 <label className="rent-label">Pickup date <input className="rent-date" type="date" min={istInput(now).slice(0,10)} max={istInput(now+180*86400000).slice(0,10)} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <div className="rent-time-head"><button type="button" className={mode==='hour'?'selected':''} onClick={()=>setMode('hour')} aria-label="Select hour">{pad(hour)}</button><span>:</span><button type="button" className={mode==='minute'?'selected':''} onClick={()=>setMode('minute')} aria-label="Select minute">{pad(minute)}</button><div className="rent-period">{['AM','PM'].map(x=><button type="button" key={x} className={period===x?'selected':''} onClick={()=>setPeriod(x)} aria-pressed={period===x}>{x}</button>)}</div></div>
 <div className="rent-clock" aria-label={mode==='hour'?'Clock hours':'Clock minutes'}><div className="rent-hand" style={{transform:`rotate(${selectedAngle}rad)`}}/><div className="rent-clock-center"/>{Array.from({length:12},(_,i)=>{const n=mode==='hour'?(i||12):i*5;const a=i*Math.PI/6;return <button type="button" key={i} className={(mode==='hour'?hour===n:minute===n)?'selected':''} style={{left:`${50+39*Math.sin(a)}%`,top:`${50-39*Math.cos(a)}%`}} aria-label={`${n} ${mode}`} onClick={()=>{if(mode==='hour'){setHour(n);setMode('minute')}else setMinute(n)}}>{mode==='hour'?n:pad(n)}</button>})}</div>
 <label className="rent-exact">Exact minute <input type="number" aria-label="Exact minute" min="0" max="59" value={minute} onChange={e=>{if(e.target.value!==''){const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=59)setMinute(n)}}}/></label>
 {!valid&&<p className="rent-error" role="alert">Choose a future pickup within 180 days.</p>}
 <button type="button" className="rent-primary" disabled={!valid} onClick={()=>{if(stamp<=Date.now()){setNow(Date.now());return}onChange(selected);setOpen(false)}}>Confirm arrival time</button>
 </Modal>}</div>;
}

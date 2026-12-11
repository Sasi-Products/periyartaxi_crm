import {useEffect,useRef,useState} from 'react';
import {Clock3,MapPin,RefreshCcw,Power,CheckCircle2,X} from 'lucide-react';
import {api,dateTime,errText} from '../lib/api.js';
import {Panel,Button,Notice,useNotice,Input,Status} from './UI.jsx';
import LocationPicker from './LocationPicker.jsx';
import './AdminDriverDuty.css';

const ACTIONS={
  START:{title:'Start duty',description:'Confirm the driver is ready to begin the operational shift.',check:'I confirm the driver is ready to start duty.',success:'Duty started. Confirm the driver’s current location next.'},
  END:{title:'End duty',description:'End the operational shift and stop new booking availability. The manual position will be cleared.',check:'I confirm the driver has finished duty.',success:'Duty ended.'},
  LOCATION:{title:'Save confirmed location',description:'Confirm this is the driver’s actual current position. Manual positions expire after 15 minutes or at shift end.',check:'I confirm this is the driver’s current location.',success:'Driver location saved.'},
  CLEAR:{title:'Clear manual location',description:'Remove the manually confirmed position. Fresh device GPS can still be used.',check:'I confirm this manual position should be removed.',success:'Manual location cleared.'},
  AVAILABLE:{title:'Mark available',description:'Confirm the driver is ready to accept new bookings. All dispatch checks still apply.',check:'I confirm the driver is ready to accept new bookings.',success:'Driver marked available.'},
  UNAVAILABLE:{title:'Mark unavailable',description:'Stop new booking offers without ending the current duty shift.',check:'I confirm the driver should stop receiving new bookings.',success:'Driver marked unavailable.'}
};
const initialForm=()=>({method:'',note:'',confirmed:false,hours:'8'});
const methods=[{value:'',label:'Select how you confirmed'},{value:'PHONE',label:'Confirmed by phone'},{value:'PERSON',label:'Confirmed in person'},{value:'OTHER',label:'Other confirmation'}];
function reasonFor(action,form){
  const note=form.note.trim();
  if(!['PHONE','PERSON','OTHER'].includes(form.method))return '';
  if(form.method==='OTHER')return note;
  return `${ACTIONS[action].title} — ${form.method==='PHONE'?'Confirmed by phone':'Confirmed in person'}${note?`: ${note}`:''}`;
}
function validReason(action,form){const reason=reasonFor(action,form);return form.confirmed&&reason.length>=5&&reason.length<=250;}
function actionBlock(action,data){
  if(!data)return 'Loading driver status';
  if(['START','LOCATION','AVAILABLE'].includes(action)&&data.profileBlock)return data.profileBlock;
  if(['START','END','LOCATION','AVAILABLE'].includes(action)&&data.occupied)return 'Driver has an unfinished ride';
  if(action==='START'&&data.shift)return 'Driver is already on duty';
  if(['END','LOCATION','AVAILABLE'].includes(action)&&!data.shift)return 'Start duty first';
  if(action==='AVAILABLE'&&data.available)return 'Driver is already marked available';
  if(action==='AVAILABLE'&&(!data.locationSource||data.locationSource==='NONE'))return 'Confirm current location or obtain fresh GPS first';
  if(action==='UNAVAILABLE'&&!data.available)return 'Driver is already unavailable';
  if(action==='CLEAR'&&!data.manualPosition)return 'No manual location to clear';
  return '';
}
function ConfirmationFields({action,form,setForm,busy}){
  const update=(key,value)=>setForm(f=>({...f,[key]:value}));
  return <div className="admin-duty-confirm-fields">
    {action==='START'&&<Input label="Operational shift duration" as="select" value={form.hours} onChange={e=>update('hours',e.target.value)} disabled={busy} options={[4,8,12].map(h=>({value:String(h),label:`${h} hours`}))}/>}
    <Input label="Confirmation method" as="select" options={methods} value={form.method} disabled={busy} onChange={e=>update('method',e.target.value)}/>
    <Input label={form.method==='OTHER'?'Confirmation note (required)':'Additional note (optional)'} value={form.note} maxLength={form.method==='OTHER'?250:150} disabled={busy} onChange={e=>update('note',e.target.value)} placeholder={form.method==='OTHER'?'Describe how you confirmed this (at least 5 characters)':'Add any relevant details'}/>
    <label className="admin-duty-check"><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>update('confirmed',e.target.checked)}/><span>{ACTIONS[action].check}</span></label>
    <small className="muted">Choose a confirmation method and tick the box. Your confirmation is recorded in the audit log. {form.method==='OTHER'&&form.note.trim().length<5?'Enter at least 5 characters.':''}</small>
  </div>;
}
function ActionDialog({action,driver,form,setForm,busy,error,block,onCancel,onSave}){
  const ref=useRef(null);
  useEffect(()=>{const old=document.activeElement;ref.current?.focus();return()=>{if(old?.isConnected)old.focus()}},[]);
  return <div className="location-picker-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onCancel()}} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onCancel()}}>
    <div className="admin-duty-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-duty-dialog-title" tabIndex={-1} ref={ref}>
      <header><div><h3 id="admin-duty-dialog-title">{ACTIONS[action].title}</h3><p className="muted">{driver.name}</p></div><button type="button" className="icon-btn" aria-label="Close confirmation" disabled={busy} onClick={onCancel}><X size={20}/></button></header>
      <p>{ACTIONS[action].description}</p>
      <ConfirmationFields {...{action,form,setForm,busy}}/>
      {block&&<div className="notice info" role="status">{block}</div>}
      {error&&<div className="notice error" role="alert">{error}</div>}
      <div className="admin-duty-footer"><Button type="button" kind="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="button" loading={busy} disabled={!!block||!validReason(action,form)} onClick={onSave}>{ACTIONS[action].title}</Button></div>
    </div>
  </div>;
}

export default function AdminDriverDuty({driver,onClose,onChanged}) {
  const [data,setData]=useState(null),[busy,setBusy]=useState(false),[action,setAction]=useState(null);
  const [form,setForm]=useState(initialForm),[error,setError]=useState('');
  const notice=useNotice(),top=useRef(null),current=useRef(true),mutation=useRef(false),sequence=useRef(0);
  const base=`/drivers/${driver.id}`;
  const load=async()=>{if(mutation.current)return;const request=++sequence.current;try{const r=await api.get(`${base}/duty-control`);if(current.current&&request===sequence.current&&!mutation.current)setData(r.data)}catch(e){if(current.current&&request===sequence.current&&!mutation.current)notice.error(e)}};
  useEffect(()=>{current.current=true;load();top.current?.scrollIntoView({behavior:'smooth',block:'start'});const timer=setInterval(load,15000);return()=>{current.current=false;++sequence.current;clearInterval(timer)}},[driver.id]);
  function open(next){if(mutation.current||actionBlock(next,data))return;setForm(initialForm());setError('');setAction(next);}
  function close(){if(!mutation.current){setAction(null);setError('');}}
  async function change(point){
    const next=action;
    if(!next||mutation.current||actionBlock(next,data)||!validReason(next,form))return false;
    mutation.current=true;++sequence.current;setBusy(true);setError('');
    try{
      const payload={reason:reasonFor(next,form),confirmed:true};let r;
      if(next==='LOCATION')r=await api.put(`${base}/duty-location`,{...payload,point});
      else if(next==='CLEAR')r=await api.delete(`${base}/duty-location`,{data:payload});
      else r=await api.patch(`${base}/duty-control`,{...payload,action:next,hours:Number(form.hours)});
      if(current.current){setData(r.data);setAction(null);notice.success(ACTIONS[next].success);try{Promise.resolve(onChanged?.()).catch(()=>{})}catch{}}
      return true;
    }catch(e){if(current.current)setError(e.response?.data?.message||errText(e));return false;}
    finally{mutation.current=false;if(current.current){setBusy(false);load();}}
  }
  const manual=data?.manualPosition;
  const actionButton=(next,children,kind='primary')=>{const block=actionBlock(next,data);return <Button type="button" kind={kind} disabled={busy||!!action||!!block} title={block||undefined} onClick={()=>open(next)}>{children}</Button>};
  const blocker=next=>{const reason=actionBlock(next,data);return reason?<small className="muted admin-duty-block">{reason}</small>:null;};
  return <div ref={top} style={{scrollMarginTop:16}}><Panel title={`Duty & location — ${driver.name}`} sub="Super Admin operational controls. Attendance and payroll are maintained separately." action={<Button kind="secondary" disabled={busy||!!action} onClick={onClose}>Close</Button>}>
    <Notice state={notice}/>
    {!data?<p className="muted">Loading duty status… <Button kind="secondary" onClick={load}>Retry</Button></p>:<>
      <div className="driver-review-summary">
        <div><span>Branch</span><strong>{data.branch?.name||'Not assigned'}</strong></div>
        <div><span>Duty</span><Status value={data.shift?'ON DUTY':'OFF DUTY'}/>{data.shift&&<small>Ends: {data.shift.endsAt?dateTime(data.shift.endsAt):'Manual clock-out'}</small>}</div>
        <div><span>Accept new bookings</span><Status value={data.available?'AVAILABLE':'OFFLINE'}/></div>
        <div><span>Location source</span><strong>{data.locationSource==='GPS'?'Device GPS':data.locationSource==='ADMIN_CONFIRMED'?'Admin confirmed (not live GPS)':'Unavailable or expired'}</strong></div>
        <div><span>Assigned vehicle</span><strong>{data.vehicle?`${data.vehicle.registration} · ${data.vehicle.type}`:'Not assigned'}</strong>{data.vehicle&&<small>Until {dateTime(data.vehicle.endsAt)}</small>}</div>
        <div><span>Dispatch readiness</span><strong>{data.blocks.length?'Not ready':data.vehicleIssue?'Taxi not ready':'Ready for pickup checks'}</strong></div>
      </div>
      {data.blocks.length>0&&<div className="notice info"><div><strong>Current blockers</strong><ul style={{margin:'6px 0',paddingLeft:20}}>{data.blocks.map(b=><li key={b}>{b}</li>)}</ul></div></div>}
      {data.vehicleIssue&&<p className="muted">Taxi services: {data.vehicleIssue}. Driver hire and valet have their own rules.</p>}
      <div className="admin-duty-steps">
        <section className="admin-duty-step"><div className="admin-duty-step-heading"><span className="admin-duty-step-icon"><Clock3 size={20}/></span><div><h3>1. Operational duty</h3><p>Start or end the driver's working shift.</p></div>{data.shift&&<CheckCircle2 size={20} className="admin-duty-ok"/>}</div>
          <div className="admin-duty-buttons">{data.shift?actionButton('END','End duty','secondary'):actionButton('START','Start duty')}<Button kind="secondary" disabled={busy||!!action} onClick={load}><RefreshCcw size={16}/> Refresh status</Button></div>{blocker(data.shift?'END':'START')}
        </section>
        <section className="admin-duty-step"><div className="admin-duty-step-heading"><span className="admin-duty-step-icon"><MapPin size={20}/></span><div><h3>2. Current location</h3><p>Confirm the driver's actual position. Valid for up to 15 minutes; fresh GPS takes priority.</p></div>{data.locationSource!=='NONE'&&<CheckCircle2 size={20} className="admin-duty-ok"/>}</div>
          {manual&&<div className="admin-duty-position"><strong>{manual.address}</strong><small>Confirmed {dateTime(manual.confirmedAt)} · {manual.current?`Expires ${dateTime(manual.expiresAt)}`:'Expired / no longer valid'}</small></div>}
          <div className="admin-duty-buttons">{actionButton('LOCATION',<><MapPin size={16}/> {manual?'Update location on map':'Choose location on map'}</>)}{manual&&actionButton('CLEAR','Clear manual location','secondary')}</div>{blocker('LOCATION')}
        </section>
        <section className="admin-duty-step"><div className="admin-duty-step-heading"><span className="admin-duty-step-icon"><Power size={20}/></span><div><h3>3. Booking availability</h3><p>{data.available?'Accepting new bookings, subject to dispatch checks.':'Enable bookings once duty and location are ready.'}</p></div>{data.available&&<CheckCircle2 size={20} className="admin-duty-ok"/>}</div>
          <div className="admin-duty-buttons">{data.available?actionButton('UNAVAILABLE','Mark unavailable','secondary'):actionButton('AVAILABLE','Mark available')}</div>{blocker(data.available?'UNAVAILABLE':'AVAILABLE')}
        </section>
      </div>
      <p className="muted">All existing dispatch checks still apply. For drivers without smartphones, confirm bookings by phone or in person and use Trip Operations → Manual dispatch. Manual positions are not live tracking or trip-distance evidence.</p>
      {action==='LOCATION'?<LocationPicker title={`Confirm current location — ${driver.name}`} fallback={data.gpsPosition||manual||data.branch} onPick={change} onClose={close} allowMyLocation={false} confirmation={{label:ACTIONS.LOCATION.title,ready:validReason(action,form)&&!actionBlock(action,data),busy,error,content:<><p className="muted">{ACTIONS.LOCATION.description} Select a pin, choose how you confirmed it, then tick the box and save below.</p><ConfirmationFields {...{action,form,setForm,busy}}/>{actionBlock(action,data)&&<div className="notice info" role="status">{actionBlock(action,data)}</div>}</>}}/>:action&&<ActionDialog {...{action,driver,form,setForm,busy,error}} block={actionBlock(action,data)} onCancel={close} onSave={()=>change()}/>}
    </>}
  </Panel></div>;
}

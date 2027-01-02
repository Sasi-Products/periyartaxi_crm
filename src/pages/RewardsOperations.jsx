import {OperationsTable,PersonPicker} from '../components/OperationsList';
import {Modal} from '../components/UI';
import {useEffect,useRef,useState} from 'react';
import {api,dateTime} from '../lib/api';
import {Button,DataTable,Heading,Input,Notice,Panel,useNotice} from '../components/UI';
import {useAuth} from '../context/AuthContext';

const services=['LOCAL','LOCAL_PACKAGE','OUTSTATION','DRIVER_RENT','VALET'];
const rulesFields={
  earnPoints:'Points earned per spend increment',earnPerPaise:'Spend increment in paise',
  paisePerPoint:'Redemption value per point in paise',minimumPoints:'Minimum points per redemption',
  maxPoints:'Maximum points per booking',expiryDays:'Points validity in days'
};
const campaignFields={
  value:'Discount',minFarePaise:'Minimum fare (₹)',
  maxDiscountPaise:'Discount cap (₹)',totalLimit:'Total usage limit',perCustomerLimit:'Per-customer usage limit'
};
const blankCampaign={
  code:'',title:'',description:'',branchId:'',customerId:'',type:'FIXED',value:'',
  minFarePaise:0,maxDiscountPaise:0,totalLimit:0,perCustomerLimit:0,startsAt:'',endsAt:'',
  active:false,firstRide:false,firstRideCount:0,stackCoupons:false,stackRewards:false,services:[],vehicles:''
};
const money=paise=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(paise)/100);
const numberFields=(data,fields)=>Object.fromEntries(Object.keys(fields).map(key=>[key,Number(data[key])]));
function localDate(value){
  if(!value)return '';
  return new Date(Date.parse(value)+330*60000).toISOString().slice(0,16);
}
function Check({label,value,onChange}){
  return <label><input type="checkbox" checked={Boolean(value)} onChange={e=>onChange(e.target.checked)}/> {label}</label>;
}
function Services({value,onChange}){
  return <fieldset><legend>Eligible services</legend>
    {services.map(service=><div key={service}><Check label={service.replaceAll('_',' ')} value={value.includes(service)}
      onChange={checked=>onChange(checked?[...value,service]:value.filter(item=>item!==service))}/></div>)}
  </fieldset>;
}

export default function RewardsOperations(){
  const [settings,setSettings]=useState(false),[adjustOpen,setAdjustOpen]=useState(false);
  const {user,can}=useAuth(), notice=useNotice();
  const superAdmin=user?.role==='SUPER_ADMIN', canManage=superAdmin&&can('rewards.manage');
  const [data,setData]=useState(null),[rules,setRules]=useState({services:[]});
  const [campaign,setCampaign]=useState(blankCampaign),[editing,setEditing]=useState(false);
  const [filter,setFilter]=useState(''),[customer,setCustomer]=useState(''),[before,setBefore]=useState(null);
  const [revision,reload]=useState(0),[busy,setBusy]=useState(false);
  const [adjustment,setAdjustment]=useState({customerId:'',points:'',reason:''});
  const lastAdjustment=useRef(null), running=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    api.get('/rewards/admin',{params:{customerId:customer||undefined,before},signal:controller.signal})
      .then(({data:result})=>{setData(result);setRules(result.rules)})
      .catch(error=>{if(!controller.signal.aborted)notice.error(error)});
    return()=>controller.abort();
  },[customer,before,revision]);
  async function save(request){
    if(running.current)return false;
    running.current=true;setBusy(true);notice.clear();
    try{await request();notice.success('Changes saved');reload(value=>value+1);return true}
    catch(error){notice.error(error);return false}
    finally{running.current=false;setBusy(false)}
  }
  const setRule=(key,value)=>setRules(old=>({...old,[key]:value}));
  const setOffer=(key,value)=>setCampaign(old=>({...old,[key]:value}));
  function openCampaign(record){
    setCampaign(record ? {...record,firstRideCount:record.firstRideCount??0,value:Number(record.value)/100,minFarePaise:Number(record.minFarePaise)/100,maxDiscountPaise:Number(record.maxDiscountPaise)/100,vehicles:record.vehicles.join(', '),startsAt:localDate(record.startsAt),endsAt:localDate(record.endsAt)}
      : {...blankCampaign,code:'PT-'+crypto.randomUUID().slice(0,8).toUpperCase(),branchId:superAdmin?'':user.branchId});
    setEditing(true);
  }
  async function saveCampaign(event){
    event.preventDefault();
    const payload={...campaign,...numberFields(campaign,campaignFields),value:Math.round(Number(campaign.value)*100),minFarePaise:Math.round(Number(campaign.minFarePaise)*100),maxDiscountPaise:Math.round(Number(campaign.maxDiscountPaise)*100),firstRideCount:Number(campaign.firstRideCount||0),branchId:Number(campaign.branchId)||null,
      customerId:Number(campaign.customerId)||null,vehicles:campaign.vehicles.split(',').map(item=>item.trim().toUpperCase()).filter(Boolean),
      startsAt:new Date(campaign.startsAt+'+05:30').toISOString(),endsAt:new Date(campaign.endsAt+'+05:30').toISOString()};
    const path='/rewards/admin/campaigns';
    if(await save(()=>campaign.id?api.put(path+'/'+campaign.id,payload):api.post(path,payload)))setEditing(false);
  }
  async function adjust(event){
    event.preventDefault();
    const {customerId,reason,points}=adjustment;
    const fingerprint=JSON.stringify(adjustment);
    if(lastAdjustment.current?.fingerprint!==fingerprint)lastAdjustment.current={fingerprint,key:crypto.randomUUID()};
    if(await save(()=>api.post('/rewards/admin/customers/'+customerId+'/adjust',{reason,points:Number(points)},
      {headers:{'Idempotency-Key':lastAdjustment.current.key}}))){
      lastAdjustment.current=null;
      setAdjustment({customerId,points:'',reason:''});
    }
  }
  return <>
    <Heading title="Rewards and offers" sub="Campaigns, points activity and ride discounts" action={<div className="ops-header-actions">{canManage&&<Button onClick={()=>openCampaign()}>+ Create campaign</Button>}{superAdmin&&data&&<Button kind="secondary" onClick={()=>setSettings(true)}>Rewards settings</Button>}{superAdmin&&data?.enabled&&<Button kind="secondary" onClick={()=>setAdjustOpen(true)}>Adjust points</Button>}</div>}/>
    <Notice state={notice}/>
    {data&&<>
      {!data.enabled&&<p>Promotions are disabled on this server. Settings can be prepared before launch.</p>}
      {superAdmin&&settings&&<Modal title="Periyar Rewards settings" onClose={()=>!busy&&setSettings(false)}><Notice state={notice}/>
        <form className="form-grid" onSubmit={event=>{event.preventDefault();save(()=>api.put('/rewards/admin/settings',{...rules,...numberFields(rules,rulesFields)}))}}>
          <Check label="Active rewards program" value={rules.active} onChange={value=>setRule('active',value)}/>
          <Services value={rules.services} onChange={value=>setRule('services',value)}/>
          {Object.entries(rulesFields).map(([key,label])=><Input key={key} label={label} type="number" step="1" min="0"
            required value={rules[key]??''} onChange={event=>setRule(key,event.target.value)}/>)}
          <Button type="submit" disabled={busy}>Save rewards settings</Button>
        </form>
      </Modal>}
      <Panel title="Offer campaigns">

        <OperationsTable onRefresh={()=>reload(value=>value+1)} partial headers={['Coupon','Offer','Branch','Validity','Status','Action']} rows={data.campaigns} render={row=><>
          <td>{row.code}</td><td><strong>{row.title}</strong><br/>{row.type==='PERCENT'?Number(row.value)/100+'% off':money(row.value)+' off'}{row.firstRideCount>0?' · First '+row.firstRideCount+' rides':row.firstRide?' · First paid ride':''}</td><td>{row.branchId?row.branchName||'Branch unavailable':'All branches'}</td>
          <td>{dateTime(row.startsAt)} – {dateTime(row.endsAt)}</td><td>{row.active?'Active':'Inactive'}</td>
          <td>{canManage&&<Button kind="secondary" onClick={()=>openCampaign(row)}>Edit</Button>}</td>
        </>}/>
        {editing&&<Modal title={campaign.id?'Edit campaign':'Create campaign'} onClose={()=>!busy&&setEditing(false)}><Notice state={notice}/><form className="form-grid" onSubmit={saveCampaign}>
          <Input label="Internal offer reference" value={campaign.code} required maxLength="32" disabled={Boolean(campaign.id)} onChange={e=>setOffer('code',e.target.value)}/>
          <Input label="Title" value={campaign.title} required maxLength="100" onChange={e=>setOffer('title',e.target.value)}/>
          <Input label="Description and conditions" value={campaign.description} maxLength="500" onChange={e=>setOffer('description',e.target.value)}/>
          <Input label="Branch" as="select" options={[{value:"",label:"All branches"},...(data.branches||[]).map(b=>({value:b.id,label:b.name}))]} disabled={!superAdmin||Boolean(campaign.id)} value={campaign.branchId??""} onChange={e=>setOffer("branchId",e.target.value)}/>
          <PersonPicker label="Customer (optional)" value={campaign.customerId??''} onChange={v=>setOffer('customerId',v)}/>
          <Input label="Discount type" as="select" options={[{value:'FIXED',label:'Fixed fare discount'},{value:'PERCENT',label:'Percentage discount'}]}
            value={campaign.type} onChange={e=>setOffer('type',e.target.value)}/>
          {Object.entries(campaignFields).map(([key,label])=><Input key={key} label={key==='value'?
            (campaign.type==='PERCENT'?'Discount (%)':'Fixed discount (₹)'):label}
            type="number" min={key==='value'?0.01:0} max={key==='value'&&campaign.type==='PERCENT'?100:undefined} step={['value','minFarePaise','maxDiscountPaise'].includes(key)?0.01:1} required value={campaign[key]} onChange={e=>setOffer(key,e.target.value)}/>)}
          <Input label="Starts (IST)" type="datetime-local" required value={campaign.startsAt} onChange={e=>setOffer('startsAt',e.target.value)}/>
          <Input label="Ends (IST)" type="datetime-local" required value={campaign.endsAt} onChange={e=>setOffer('endsAt',e.target.value)}/>
          <Services value={campaign.services} onChange={value=>setOffer('services',value)}/>
          <Input label="Vehicle categories, comma-separated (blank for all)" value={campaign.vehicles} onChange={e=>setOffer('vehicles',e.target.value)}/>
          <Input label="First N rides (0 = no first-N restriction)" type="number" min="0" max="100" step="1" value={campaign.firstRideCount} onChange={e=>setOffer("firstRideCount",e.target.value)}/><p className="muted">Example: 30% and 3 rides. Pending and completed bookings count; cancelled rides do not. First-N offers cannot stack with other coupons.</p><div>{[['active','Active'],['firstRide','Legacy first paid ride only (ignored for first-N)'],['stackCoupons','Allow coupon stacking'],['stackRewards','Allow points redemption']].map(([key,label])=>
            <div key={key}><Check label={label} value={campaign[key]} onChange={value=>setOffer(key,value)}/></div>)}</div>
          <div className="form-actions"><Button type="submit" disabled={busy}>Save campaign</Button>
            <Button kind="secondary" onClick={()=>setEditing(false)}>Cancel edit</Button></div>
        </form></Modal>}
      </Panel>
      <Panel title="Redemption report" sub="Filter discounts, coupon usage and points history by customer">
        <form className="form-grid" onSubmit={event=>{event.preventDefault();setBefore(null);setCustomer(filter)}}>
          <PersonPicker value={filter} onChange={setFilter}/>
          <Button type="submit">Apply filter</Button>
        </form>
        <p>{money(data.totals.discountPaise)} applied coupon discounts · {data.totals.applied} uses · {data.totals.redeemedPoints} net redeemed points</p>
        <OperationsTable onRefresh={()=>reload(value=>value+1)} partial headers={['Ride','Customer','Code','Discount','Status']} rows={data.uses.map(row=>({...row,id:row.rideId+'-'+row.code}))}
          render={row=><><td>{row.rideId}</td><td>{row.customerName||'Customer unavailable'}</td><td>{row.code}</td><td>{money(row.discountPaise)}</td><td>{row.status}</td></>}/>
      </Panel>
      <Panel title="Points ledger">
        <OperationsTable onRefresh={()=>reload(value=>value+1)} partial headers={['Date','Customer','Ride','Event','Points','Expires','Actor and reason']} rows={data.entries} render={row=><>
          <td>{dateTime(row.createdAt)}</td><td>{row.customerName||'Customer unavailable'}</td><td>{row.rideId??'—'}</td>
          <td>{row.kind}</td><td>{row.points>0?'+':''}{row.points}</td><td>{row.expiresAt?dateTime(row.expiresAt):'—'}</td>
          <td>{row.actorName||'—'} {row.reason}</td>
        </>}/>
        {before&&<Button kind="secondary" onClick={()=>setBefore(null)}>Newest entries</Button>}
        {data.nextBefore&&<Button kind="secondary" onClick={()=>setBefore(data.nextBefore)}>Older entries</Button>}
      </Panel>
      {superAdmin&&data.enabled&&adjustOpen&&<Modal title="Adjust promotional points" onClose={()=>!busy&&setAdjustOpen(false)}><Notice state={notice}/><p>Use a negative number to remove available points. A reason is required.</p>
        <form className="form-grid" onSubmit={adjust}>
          <PersonPicker required value={adjustment.customerId} onChange={v=>setAdjustment(old=>({...old,customerId:v}))}/>{Object.entries({points:'Signed points change',reason:'Reason'}).map(([key,label])=>
            <Input key={key} label={label} required type={key==='reason'?'text':'number'} value={adjustment[key]}
              onChange={e=>setAdjustment(old=>({...old,[key]:e.target.value}))}/>)}
          <Button type="submit" disabled={busy||!data.rules.active}>Record adjustment</Button>
        </form>
      </Modal>}
    </>}
  </>;
}

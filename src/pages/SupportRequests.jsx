import {OperationsTable,RecordFields} from '../components/OperationsList';
import {Modal} from '../components/UI';
import {useEffect,useState} from 'react';
import {useAuth} from '../context/AuthContext';
import {api,dateTime} from '../lib/api';
import {Button,DataTable,Heading,Input,Notice,Panel,useNotice} from '../components/UI';

const labels={BOOKING:'Booking',PAYMENT:'Payment',LOST_ITEM:'Lost item',CANCELLATION:'Cancellation',OTHER:'Other',DELETE_ACCOUNT:'Account deletion'};
const statuses=[{value:'OPEN',label:'Open'},{value:'IN_REVIEW',label:'In review'},{value:'CLOSED',label:'Closed'}];
const statusLabel=status=>statuses.find(item=>item.value===status)?.label??status;

export default function SupportRequests(){
  const {can}=useAuth(),notice=useNotice();
  const [feed,setFeed]=useState(null),[cursor,setCursor]=useState(null),[revision,setRevision]=useState(0);
  const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    api.get('/account/admin/support',{params:{before:cursor},signal:controller.signal})
      .then(({data})=>setFeed(data)).catch(error=>{if(!controller.signal.aborted)notice.error(error)});
    return()=>controller.abort();
  },[cursor,revision]);
  async function save(event){
    event.preventDefault();
    if(busy||!selected)return;
    setBusy(true);
    notice.clear();
    try{
      await api.patch('/account/admin/support/'+selected.id,{status:selected.status,reply:selected.reply});
      notice.success('Support request updated');
      setSelected(null);
      setRevision(value=>value+1);
    }catch(error){notice.error(error)}
    finally{setBusy(false)}
  }
  return <>
    <Heading title="Customer support" sub="Review requests and publish replies to the Periyar Taxi app"/>
    <Notice state={notice}/>
    <Panel title="Requests">
      {feed?<OperationsTable partial onRefresh={()=>setRevision(value=>value+1)} onDetails={setSelected} headers={['Request','Customer','Booking','Category','Status','Received','Action']} rows={feed.requests} render={row=><>
        <td>#{row.id}</td><td>{row.customerName||'Customer unavailable'}{row.customerMobile&&<><br/><small>{row.customerMobile}</small></>}</td><td>{row.rideId?<><strong>{row.bookingService?.replaceAll('_',' ')||'Booking'}</strong>{row.bookingRoute&&<><br/><small>{row.bookingRoute}</small></>}<br/><small>#{row.rideId}</small></>:'—'}</td>
        <td>{labels[row.category]??row.category}</td><td>{statusLabel(row.status)}</td><td>{dateTime(row.createdAt)}</td>
        <td><Button kind="secondary" onClick={()=>setSelected(row)}>View</Button></td>
      </>}/>:<p>Loading support requests…</p>}
      <div className="form-actions">
        {cursor&&<Button kind="secondary" onClick={()=>setCursor(null)}>Newest requests</Button>}
        {feed?.nextBefore&&<Button kind="secondary" onClick={()=>setCursor(feed.nextBefore)}>Older requests</Button>}
      </div>
    </Panel>
    {selected&&<Modal title={'Request #'+selected.id+' · '+labels[selected.category]} onClose={()=>!busy&&setSelected(null)}><RecordFields row={selected}/><Notice state={notice}/>
      <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{selected.message}</p>
      {selected.category==='DELETE_ACCOUNT'&&<p>Review this request under your account retention policy. Closing the request records the support decision.</p>}
      <form className="form-grid" onSubmit={save}>
        <Input label="Status" as="select" options={statuses} value={selected.status}
          disabled={!can('support.manage')} onChange={e=>setSelected(row=>({...row,status:e.target.value}))}/>
        <Input label="Customer-visible reply" as="textarea" rows="4" maxLength="2000" value={selected.reply??''}
          disabled={!can('support.manage')} onChange={e=>setSelected(row=>({...row,reply:e.target.value}))}/>
        <div className="form-actions">
          {can('support.manage')&&<Button type="submit" disabled={busy}>Save request</Button>}
          <Button kind="secondary" onClick={()=>setSelected(null)}>Close details</Button>
        </div>
      </form>
    </Modal>}
  </>;
}

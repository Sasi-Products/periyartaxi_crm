import {useCallback,useEffect,useRef,useState} from 'react';
import {api,dateTime} from '../lib/api';
import {Button,Panel} from '../components/UI';

export default function RideChat({rideId}) {
  const [feed,setFeed]=useState(null),[open,setOpen]=useState(false),[body,setBody]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const pending=useRef(null), sending=useRef(false);
  const load=useCallback(async(signal)=>{
    try {
      const {data}=await api.get('/trips/'+rideId+'/messages',{signal});
      if(signal?.aborted)return;
      setFeed(data);
      if(open&&data.unread&&data.messages.length){
        await api.post('/trips/'+rideId+'/messages/read',{throughId:data.messages.at(-1).id},{signal});
        if(!signal?.aborted)setFeed(current=>current&&({...current,unread:0}));
      }
    } catch(e) {
      if(!signal?.aborted&&e.response?.status!==404)setError('Messages unavailable. Retrying when connected.');
    }
  },[rideId,open]);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>{if(!document.hidden)load(controller.signal)};
    refresh();
    const timer=setInterval(refresh,5000);
    window.addEventListener('online',refresh);
    document.addEventListener('visibilitychange',refresh);
    return()=>{controller.abort();clearInterval(timer);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh)};
  },[load]);
  async function send() {
    if(sending.current||!body.trim())return;
    const draft=pending.current||{clientId:crypto.randomUUID(),body:body.trim()};
    pending.current=draft;sending.current=true;setBusy(true);setError('');
    try {
      await api.post('/trips/'+rideId+'/messages',draft);
      pending.current=null;setBody('');await load();
    } catch(e) {
      if(e.response?.status>=400&&e.response.status<500&&e.response.status!==429)pending.current=null;
      setError(pending.current?'Message pending. Tap Retry to send the same message.':'Message could not be sent.');
    } finally {sending.current=false;setBusy(false)}
  }
  if(!feed)return null;
  return <Panel title="Ride messages">
    <Button kind="secondary" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>{open?'Close messages':'Open messages'}{feed.unread>0?' ('+feed.unread+' unread)':''}</Button>
    {open&&<>
      <div role="log" style={{maxHeight:'18rem',overflowY:'auto',overflowWrap:'anywhere'}}>
        {feed.messages.map(m=><p key={m.id}><strong>{m.mine?'You':'Ride participant'}</strong> · {m.body}<br/><small>{dateTime(m.createdAt)} {m.mine&&(m.readAt?'· Read':'· Sent')}</small></p>)}
        {!feed.messages.length&&<p>No messages yet.</p>}
      </div>
      {feed.writable&&<form onSubmit={e=>{e.preventDefault();send()}}>
        <label>Message <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={1000} disabled={busy||!!pending.current}/></label>
        <Button type="submit" disabled={busy||!body.trim()}>{pending.current?'Retry':'Send'}</Button>
      </form>}
      {error&&<p role="status">{error}</p>}
    </>}
  </Panel>;
}

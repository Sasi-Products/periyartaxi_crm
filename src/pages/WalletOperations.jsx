import {useEffect,useRef,useState} from 'react';
import {api,dateTime} from '../lib/api';
import {Button,DataTable,Heading,Input,Notice,Panel,useNotice} from '../components/UI';
import {useAuth} from '../context/AuthContext';

const format=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const money=paise=>format.format(Number(paise||0)/100);
const empty={customerId:'',kind:'',from:'',to:''};
const types=['RECHARGE','RIDE_DEBIT','RIDE_REVERSAL','RECHARGE_REFUND','ADJUSTMENT'];

export default function WalletOperations(){
  const notice=useNotice(), {can}=useAuth();
  const [draft,setDraft]=useState(empty), [filter,setFilter]=useState(empty), [before,setBefore]=useState(null);
  const [data,setData]=useState(null), [reload,setReload]=useState(0), [busy,setBusy]=useState(false);
  const [customer,setCustomer]=useState(''), [amount,setAmount]=useState(''), [reason,setReason]=useState('');
  const [reference,setReference]=useState(''),[recharge,setRecharge]=useState(''),[payment,setPayment]=useState('');
  const adjustment=useRef(null), executing=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    api.get('/wallet/admin',{params:{...filter,before},signal:controller.signal})
      .then(({data})=>setData(data)).catch(error=>{if(!controller.signal.aborted)notice.error(error)});
    return()=>controller.abort();
  },[filter,before,reload]);
  const change=name=>event=>setDraft(old=>({...old,[name]:event.target.value}));
  const refresh=()=>setReload(current=>current+1);
  async function operation(path,body,headers={}){
    if(executing.current)return false;
    executing.current=true;setBusy(true);notice.clear();
    try{await api.post('/wallet/admin/'+path,body,{headers});notice.success('Wallet operation recorded');refresh();return true}
    catch(error){notice.error(error);refresh();return false}
    finally{executing.current=false;setBusy(false)}
  }
  async function adjust(event){
    event.preventDefault();
    const str=amount.trim();
    if(!/^-?\d{1,5}(\.\d{1,2})?$/.test(str)){notice.error('Enter a signed rupee amount with up to two decimal places');return}
    const [whole,fraction='']=str.replace('-','').split('.');
    const deltaPaise=(str.startsWith('-')?-1:1)*(Number(whole)*100+Number(fraction.padEnd(2,'0')));
    const body={deltaPaise,reason};
    const fingerprint=JSON.stringify([customer,body]);
    if(adjustment.current?.fingerprint!==fingerprint)adjustment.current={fingerprint,key:crypto.randomUUID()};
    if(await operation('customers/'+customer+'/adjust',body,{'Idempotency-Key':adjustment.current.key})){
      adjustment.current=null;setAmount('');
    }
  }
  const canWrite=data?.mutationsEnabled&&can('wallet.adjust');
  return <>
    <Heading title="Periyar Wallet" sub="Liability, transaction history, and provider reconciliation"/>
    <Notice state={notice}/>
    <Panel title="Filter wallet activity">
      <form className="form-grid" onSubmit={e=>{e.preventDefault();setFilter({...draft});setBefore(null)}}>
        <Input label="Customer ID" type="number" min="1" value={draft.customerId} onChange={change('customerId')}/>
        <Input label="Transaction type" as="select" options={[{value:'',label:'All types'},...types.map(value=>({value,label:value.replaceAll('_',' ')}))]} value={draft.kind} onChange={change('kind')}/>
        <Input label="From" type="date" value={draft.from} onChange={change('from')}/>
        <Input label="Through" type="date" value={draft.to} onChange={change('to')}/>
        <Button type="submit">Apply filters</Button>
        <Button kind="secondary" onClick={()=>{setDraft(empty);setFilter(empty);setBefore(null)}}>Clear</Button>
      </form>
    </Panel>
    {data&&<>
      <Panel title="Wallet liability" sub={filter.customerId?'Selected customer':'All wallets'}>
        <div className="form-actions"><strong>Balance liability {money(data.liability.liabilityPaise)}</strong><span>Reserved {money(data.liability.reservedPaise)}</span></div>
      </Panel>
      <Panel title="Customer wallets">
        <DataTable headers={['Customer','Balance','Reserved','Status','']} rows={data.accounts} render={row=><>
          <td>{row.name} · #{row.customerId}</td><td>{money(row.balancePaise)}</td><td>{money(row.reservedPaise)}</td><td>{row.frozen?'Review':'Open'}</td>
          <td><Button kind="secondary" onClick={()=>{const next={...draft,customerId:String(row.customerId)};setDraft(next);setFilter(next);setBefore(null);setCustomer(String(row.customerId))}}>View wallet</Button></td>
        </>}/>
      </Panel>
      <Panel title="Immutable ledger">
        <DataTable headers={['Date','Customer','Type','Entry','Balance','Reference / reason']} rows={data.ledger} render={row=><>
          <td>{dateTime(row.createdAt)}</td><td>#{row.customerId}</td><td>{row.kind.replaceAll('_',' ')}</td>
          <td>{money(row.deltaPaise)}</td><td>{money(row.balanceAfterPaise)}</td>
          <td>{row.reference}{row.relatedId&&' · Record #'+row.relatedId}{row.actorId&&' · Actor #'+row.actorId}{row.reason&&<p>{row.reason}</p>}</td>
        </>}/>
        {data.nextBefore&&<Button kind="secondary" onClick={()=>setBefore(data.nextBefore)}>Older ledger entries</Button>}
        {before&&<Button kind="secondary" onClick={()=>setBefore(null)}>Latest ledger entries</Button>}
      </Panel>
      <Panel title="Recharge orders">
        <DataTable headers={['Recharge','Customer','Amount','Status','Razorpay order','Payment']} rows={data.recharges} render={row=><>
          <td>#{row.id}</td><td>#{row.customerId}</td><td>{money(row.amountPaise)}</td><td>{row.status}</td><td>{row.orderId||'—'}</td><td>{row.paymentId||'—'}</td>
        </>}/>
      </Panel>
      <Panel title="Refund requests">
        <DataTable headers={['Recharge','Amount','Status','Provider refund','Reason']} rows={data.refunds} render={row=><>
          <td>#{row.rechargeId}</td><td>{money(row.amountPaise)}</td><td>{row.status}</td><td>{row.providerRefundId||'—'}</td><td>{row.reason}</td>
        </>}/>
      </Panel>
      <Panel title="Reconciliation exceptions">
        <p>{data.exceptions.length} wallet balance or reservation exceptions · {data.paymentExceptions.length} ride payment exceptions</p>
        <DataTable headers={['Customer','Balance','Ledger','Reserved','Expected reserve']} rows={data.exceptions} render={row=><>
          <td>#{row.customerId}</td><td>{money(row.balancePaise)}</td><td>{money(row.ledgerPaise)}</td><td>{money(row.reservedPaise)}</td><td>{money(row.expectedReservePaise)}</td>
        </>}/>
        {data.paymentExceptions.map(row=><p key={row.paymentId}>Payment #{row.paymentId} on ride #{row.rideId}</p>)}
        <p>{data.recharges.filter(row=>['INITIATED','ORDER_UNKNOWN','REVIEW','PENDING'].includes(row.status)).length} recharge orders awaiting verification or review in this result</p>
        <DataTable headers={['Event','Type','Recharge','Status']} rows={data.events} render={row=><>
          <td>{row.eventId}</td><td>{row.type}</td><td>#{row.rechargeId}</td><td>{row.status}</td>
        </>}/>
      </Panel>
      {canWrite&&<Panel title="Test wallet operations" sub="A reason is required for balance adjustments, ride reversals and recharge refunds.">
        <Input label="Audit reason" value={reason} onChange={e=>setReason(e.target.value)} maxLength={500}/>
        <form className="form-grid" onSubmit={adjust}>
          <Input label="Customer ID" type="number" min="1" value={customer} onChange={e=>setCustomer(e.target.value)}/>
          <Input label="Signed adjustment in rupees" value={amount} onChange={e=>setAmount(e.target.value)}/>
          <Button type="submit" disabled={busy||reason.trim().length<12||!customer||!amount}>Record adjustment</Button>
        </form>
        <div className="form-grid">
          <Input label="Wallet payment ID" type="number" min="1" value={payment} onChange={e=>setPayment(e.target.value)}/>
          <Button kind="secondary" disabled={busy||!payment||reason.trim().length<12} onClick={()=>{
            if(window.confirm('Reverse this wallet ride payment and reopen the outstanding fare?'))operation('payments/'+payment+'/reverse',{reason});
          }}>Reverse ride debit</Button>
          <Input label="Recharge ID" type="number" min="1" value={recharge} onChange={e=>setRecharge(e.target.value)}/>
          <Button kind="secondary" disabled={busy||!recharge||!data.fundingEnabled||reason.trim().length<12} onClick={()=>{
            if(window.confirm('Send or retry a full refund to the original test payment?'))operation('recharges/'+recharge+'/refund',{reason});
          }}>Refund or check refund</Button>
          <Input label="Provider order ID (for an unlinked order)" value={reference} onChange={e=>setReference(e.target.value)}/>
          <Button kind="secondary" disabled={busy||!recharge} onClick={()=>operation('recharges/'+recharge+'/reconcile',{orderId:reference.trim()||undefined})}>Reconcile recharge</Button>
        </div>
      </Panel>}
    </>}
  </>;
}

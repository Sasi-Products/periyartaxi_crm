import FleetHistory from '../components/FleetHistory';
import SmsFreeCredential from '../components/SmsFreeCredential.jsx';
import {Kpis} from '../design/Kpi';
import {Modal as RecordModal} from '../components/UI.jsx';
import {languageFilters,preferredLanguage} from '../utils/languages';
import {LanguageBadge,LanguagePreference} from '../components/LanguagePreference';
import {formatDate} from '../utils/formatDate.js';
import DriverVerificationDocuments from '../components/DriverVerificationDocuments.jsx';
import './DriverVerification.css';
import DriverWalletPanel from '../components/DriverWalletPanel.jsx';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BadgeCheck, Check, FileCheck2, Plus, ShieldCheck, Upload, XCircle, Pencil, Trash2, MapPin } from 'lucide-react';
import { api, currency } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Heading, Panel, Button, DataTable, Status, Notice, useNotice, Input, Modal } from '../components/UI.jsx';
import ProtectedFile from '../components/ProtectedFile.jsx';
import AdminDriverDuty from '../components/AdminDriverDuty.jsx';

const DOC_LABELS = {
  photo:'Photo',license:'Licence front',licenseBack:'Licence back',aadhaar:'Masked Aadhaar front',
  aadhaarBack:'Masked Aadhaar back',addressProof:'Address proof',policeVerification:'Police verification',
  medicalCertificate:'Medical certificate',experienceProof:'Experience proof',qualificationProof:'Training',
  bankProof:'Masked bank proof',signedAgreement:'Employment agreement',
};

// MySQL JSON fields can be returned as strings; do not treat that as missing media.
function documentMap(value) {
  let result = value;
  for (let i = 0; i < 2 && typeof result === 'string'; i++) {
    try { result = JSON.parse(result); } catch { return {}; }
  }
  return result && typeof result === 'object' && !Array.isArray(result) ? result : {};
}

const addressText = (address) => {
  try {
    const value = typeof address === 'string' ? JSON.parse(address) : address;
    if (!value || typeof value !== 'object') return '—';
    return [value.line1,value.line2,value.city,value.district,value.state,value.pincode].filter(Boolean).join(', ');
  } catch { return '—'; }
};

export default function Drivers() {
  const { can, user } = useAuth();
  const [dutyTarget,setDutyTarget] = useState(null);
  const location = useLocation();
  const [language,setLanguage]=useState('');
  const [verificationFilter,setVerificationFilter]=useState('ALL');
  const [decision,setDecision]=useState(null);
  const [showInactive,setShowInactive] = useState(false);
  const [deleteTarget,setDeleteTarget] = useState(null);
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [salaryRate, setSalaryRate] = useState(0);
  const [salaryType, setSalaryType] = useState('MONTHLY');
  const [overtimeRate,setOvertimeRate]=useState(0);
  const [markMonth,setMarkMonth]=useState(new Date().toISOString().slice(0,7));
  const [marks,setMarks]=useState([]),[markEvidence,setMarkEvidence]=useState(null);
  const [scores,setScores]=useState({punctuality:5,customerService:5,safety:5,vehicleCare:5,attendance:5,notes:''});
  const [pendingFiles, setPendingFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = async () => {
    try {
      const { data } = await api.get('/drivers');
      setRows(Array.isArray(data) ? data : []);
      setSelected((current) => current ? data.find((x) => x.id === current.id) || null : null);
    } catch (error) { notice.error(error); }
  };
  useEffect(() => { load(); if(location.state?.driverUpdated)notice.success("Driver details updated"); }, []);
  const removeDriver=async()=>{if(!deleteTarget||busy)return;setBusy(true);try{await api.delete(`/drivers/${deleteTarget.id}`);setDeleteTarget(null);setSelected(null);notice.success("Driver deleted from active directory. History retained.");await load();}catch(error){notice.error(error);setDeleteTarget(null);}finally{setBusy(false);}};
  const open = (driver) => {
    setSelected(driver);
    setPendingFiles({});
    setNoteText(driver.profile?.verificationNote||'');
    setSalaryRate(Number(driver.profile?.salaryRate || 0));
    setSalaryType(['MONTHLY','WEEKLY','DAILY'].includes(driver.profile?.salaryType)?driver.profile.salaryType:'MONTHLY');
    setOvertimeRate(Number(driver.profile?.overtimeRate||0));
    api.get(`/drivers/${driver.id}/marks`,{params:{month:markMonth}}).then(r=>{setMarks(r.data.marks||[]);setMarkEvidence(r.data.evidence)}).catch(notice.error);
  };
  const submitDocuments = async () => {
    if (!selected || !Object.values(pendingFiles).some(Boolean)) return notice.error('Select documents to upload');
    const form = new FormData();
    Object.entries(pendingFiles).forEach(([key,file]) => { if (file) form.append(key, file); });
    setBusy(true);
    try {
      await api.post(`/drivers/${selected.id}/documents`, form, { timeout: 120000 });
      await api.post(`/drivers/${selected.id}/submit`);
      notice.success('Files uploaded and verification request submitted');
      setPendingFiles({});
      await load();
    } catch (error) { notice.error(error); }
    finally { setBusy(false); }
  };
  const verify = async (approved) => {
    if (!selected || busy || user?.role !== 'SUPER_ADMIN') return;
    if (!approved && !noteText.trim()) return notice.error('Rejection reason is required');
    setBusy(true);
    try {
      await api.post(`/drivers/${selected.id}/verify`, { approved, note: noteText.trim() });
      notice.success(approved ? 'Driver approved' : 'Driver rejected');
      setDecision(null);
      await load();
    } catch (error) { notice.error(error); }
    finally { setBusy(false); }
  };
  const saveSalary = async () => {
    setBusy(true);
    try {
      await api.patch(`/drivers/${selected.id}`, { salaryType, salaryRate: Number(salaryRate),overtimeRate:Number(overtimeRate) });
      notice.success('Salary settings saved');
      await load();
    } catch (error) { notice.error(error); }
    finally { setBusy(false); }
  };

  async function setAdminAvailability(enabled){try{await api.patch(`/drivers/${selected.id}/admin-availability`,{adminEnabled:enabled});notice.success(enabled?'Driver enabled for duty':'Driver blocked from dispatch');await load()}catch(e){notice.error(e)}}
  async function saveMarks(){try{await api.put(`/drivers/${selected.id}/marks`,{month:markMonth,...scores});const r=await api.get(`/drivers/${selected.id}/marks`,{params:{month:markMonth}});setMarks(r.data.marks);setMarkEvidence(r.data.evidence);notice.success('Monthly service marks saved')}catch(e){notice.error(e)}}
  const selectedDocuments = documentMap(selected?.profile?.documents);
  const directory=rows.filter(d=>(showInactive||d.active!==false)&&(!language||preferredLanguage(d)===language));
  const statusOf=d=>d.profile?.verification||'NOT_SUBMITTED';
  const filters=[['ALL','All drivers'],['NOT_SUBMITTED','Pending'],['PENDING','Under Review'],['APPROVED','Approved'],['REJECTED','Rejected']];

  return <>
    <Heading title="Driver management" sub="Hire permanent and acting drivers, manage verification and monitor duty availability."
      action={<Link to="/drivers/new" className="btn primary"><Plus size={17}/> Create driver</Link>}/>
    <Notice state={notice}/>
    <Kpis items={[{label:'Loaded drivers',value:rows.length},{label:'Approved drivers',value:rows.filter(d=>d.profile?.verification==='APPROVED').length,tone:'green'},{label:'Online / available',value:rows.filter(d=>d.active!==false&&d.profile?.adminEnabled!==false&&d.profile?.available).length,tone:'cyan'},{label:'Pending verification',value:rows.filter(d=>d.profile?.verification==='PENDING').length,tone:'amber'},{label:'Inactive accounts',value:rows.filter(d=>d.active===false).length,tone:'rose'}]}/>
    {user?.role==='SUPER_ADMIN'&&dutyTarget&&<AdminDriverDuty key={dutyTarget.id} driver={dutyTarget} onClose={()=>setDutyTarget(null)} onChanged={load}/>}
    <Panel title="Driver directory" action={<label><input type="checkbox" checked={showInactive} onChange={e=>setShowInactive(e.target.checked)}/> Show inactive drivers</label>}>
      <Input label="Language" as="select" options={languageFilters} value={language} onChange={e=>setLanguage(e.target.value)}/>
      <div className="verification-filters">{filters.map(([key,label])=><button type="button" key={key} aria-pressed={verificationFilter===key} className={verificationFilter===key?'selected':''} onClick={()=>setVerificationFilter(key)}>{label}<strong>{directory.filter(d=>key==='ALL'||statusOf(d)===key).length}</strong></button>)}</div>
      <DataTable headers={['Driver','Employment','Language','Verification','Availability','Salary','Actions']} rows={directory.filter(d=>verificationFilter==='ALL'||statusOf(d)===verificationFilter)} render={(driver) => <>
        <td><strong>{driver.name}</strong><small className="block muted">{driver.profile?.employeeCode || driver.username || driver.mobile}</small></td>
        <td>{driver.profile?.kind || '—'}</td><td><LanguageBadge person={driver}/></td>
        <td><Status value={filters.find(([k])=>k===statusOf(driver))?.[1]||statusOf(driver)}/></td>
        <td><Status value={driver.active===false?'INACTIVE':driver.profile?.adminEnabled===false?'ADMIN INACTIVE':driver.profile?.available?'AVAILABLE':'OFFLINE'}/></td>
        <td>{currency(driver.profile?.salaryRate || 0)} / {driver.profile?.salaryType || 'monthly'}</td>
        <td><div className="driver-directory-actions"><button className="icon-btn" title="Review driver" aria-label="Review driver" onClick={()=>open(driver)} disabled={busy}><ShieldCheck size={17}/></button>{user?.role==='SUPER_ADMIN'&&driver.active!==false&&<button className="icon-btn" title="Duty and location" aria-label="Duty and location" disabled={busy} onClick={()=>setDutyTarget(driver)}><MapPin size={17}/></button>}{driver.active!==false&&<><Link className="icon-btn" title="Edit driver" aria-label="Edit driver" to={`/drivers/${driver.id}/edit`}><Pencil size={16}/></Link><button className="icon-btn pt-danger-icon" title="Delete driver" aria-label="Delete driver" disabled={busy} onClick={()=>setDeleteTarget(driver)}><Trash2 size={16}/></button></>}</div></td>
      </>}/>
    </Panel>
    {deleteTarget&&<Modal title="Delete driver?" onClose={()=>!busy&&setDeleteTarget(null)}><p>Remove <strong>{deleteTarget.name}</strong> from the active directory? Their login, duty and future vehicle assignments will be disabled. Trip, payroll and document history will be preserved. An unfinished ride must be completed or reassigned first.</p><div className="form-actions"><Button kind="secondary" disabled={busy} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button kind="danger-outline" loading={busy} onClick={removeDriver}><Trash2 size={16}/> Delete driver</Button></div></Modal>}
    
    {selected && <RecordModal onClose={()=>setSelected(null)} title={`Driver profile — ${selected.name}`} action={<Button kind="secondary" onClick={() => setSelected(null)}>Close</Button>}>
      <details><summary>Vehicle and trip history</summary><FleetHistory kind="driver" id={selected.id}/></details><div className="driver-review-summary">
        <div><span>Employee ID</span><strong>{selected.profile?.employeeCode || '—'}</strong></div>
        <div><span>Login username</span><strong>{selected.username}</strong></div>
        <div><span>Phone</span><strong>{selected.mobile || '—'}</strong></div>
        <div><span>Joining date</span><strong>{formatDate(selected.profile?.joinedOn)}</strong></div>
        <div><span>Experience</span><strong>{selected.profile?.experienceYears ?? '—'} years</strong></div>
        <div><span>License number</span><strong>{selected.profile?.licenseNumber || '—'}</strong></div>
        <div><span>License expiry</span><strong>{formatDate(selected.profile?.licenseExpiry)}</strong></div>
        <div><span>Aadhaar last 4</span><strong>{selected.profile?.aadhaarLast4 ? '•••• ' + selected.profile.aadhaarLast4 : '—'}</strong></div>
        <div><span>Emergency contact</span><strong>{selected.profile?.emergencyName || '—'} · {selected.profile?.emergencyMobile || '—'}</strong></div>
        <div><span>Relationship</span><strong>{selected.profile?.emergencyRelation || '—'}</strong></div>
        <div className="driver-review-wide"><span>Emergency network</span><strong>{(Array.isArray(selected.profile?.emergencyContacts)?selected.profile.emergencyContacts:(()=>{try{return JSON.parse(selected.profile?.emergencyContacts||'[]')}catch{return []}})()).map(c=>`${c.name} (${c.relation}) ${c.mobile}`).join(' • ')||'—'}</strong></div>
        <div><span>Preferred language</span><LanguagePreference key={selected.id} person={selected} kind="drivers" editable={user?.role==='SUPER_ADMIN'&&selected.active!==false} onSaved={load}/></div>
        <div><span>Spoken languages</span><strong>{selected.profile?.languages||'—'}</strong></div>
        <div className="driver-review-wide"><span>Permanent address</span><strong>{addressText(selected.profile?.permanentAddress)}</strong></div>
        <div className="driver-review-wide"><span>Temporary address</span><strong>{addressText(selected.profile?.temporaryAddress)}</strong></div>
        <div><span>Background check</span><Status value={selected.profile?.backgroundCheckStatus || 'NOT_STARTED'}/></div>
      </div>
      <DriverVerificationDocuments key={selected.id} driver={selected} documents={selectedDocuments} labels={DOC_LABELS} superAdmin={user?.role==='SUPER_ADMIN'}/>
      <section className="verification-decision">
        <h3>Verification decision</h3>
        <p>Current status: <strong>{filters.find(([k])=>k===statusOf(selected))?.[1]||statusOf(selected)}</strong></p>
        {selected.profile?.verificationNote&&<p>Last verification note: {selected.profile.verificationNote}</p>}
        {user?.role==='SUPER_ADMIN'&&selected.active!==false?<div className="form-actions">
          <Button disabled={busy||!['PENDING','REJECTED'].includes(statusOf(selected))} onClick={()=>{setNoteText('');setDecision('approve')}}><Check size={16}/> Approve Driver</Button>
          <Button kind="danger-outline" disabled={busy||statusOf(selected)==='REJECTED'} onClick={()=>{setNoteText('');setDecision('reject')}}><XCircle size={16}/> Reject Driver</Button>
        </div>:<p className="muted">Only Super Admin can verify active drivers.</p>}
        {statusOf(selected)==='NOT_SUBMITTED'&&<p className="muted">Submit the required documents before approval.</p>}
      </section>
      {decision&&<Modal title={decision==='approve'?'Approve driver?':'Reject driver?'} onClose={()=>!busy&&setDecision(null)}>
        <form onSubmit={e=>{e.preventDefault();verify(decision==='approve')}}>
          <p>{decision==='approve'?'Confirm that you reviewed the documents for ':'Provide a reason for rejecting '}{selected.name}.</p>
          <label className="verification-reason">{decision==='reject'?'Rejection reason (required)':'Approval note (optional)'}<textarea rows={4} maxLength={500} required={decision==='reject'} value={noteText} disabled={busy} onChange={e=>setNoteText(e.target.value)}/></label>
          <div className="form-actions"><Button type="button" kind="secondary" disabled={busy} onClick={()=>setDecision(null)}>Cancel</Button><Button type="submit" kind={decision==='reject'?'danger-outline':'primary'} loading={busy} disabled={busy||(decision==='reject'&&!noteText.trim())}>{decision==='approve'?'Confirm approval':'Confirm rejection'}</Button></div>
        </form>
      </Modal>}
      {selected.active!==false&&<>
      <div className="driver-review-divider"/>
      <h3>Upload missing or replacement documents</h3>
      <div className="driver-doc-upload-grid">{Object.entries(DOC_LABELS).map(([key,label]) => <label key={key}>
        <Upload size={16}/> {label}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) return notice.error('Maximum 5 MB per document');
          setPendingFiles((f) => ({ ...f, [key]: file }));
        }}/>{pendingFiles[key] && <small>Ready: {pendingFiles[key].name}</small>}
      </label>)}</div>
      <div className="form-actions">
        <Button kind="secondary" loading={busy} onClick={submitDocuments}><FileCheck2 size={16}/> Upload and submit verification</Button>
        <Button kind="secondary" disabled={busy} onClick={async () => { try { await api.post(`/drivers/${selected.id}/submit`); notice.success('Verification request submitted'); load(); } catch (error) { notice.error(error); } }}>Submit existing documents</Button>
      </div>
      <div className="driver-review-divider"/>
      <h3>Salary settings</h3>
      <div className="form-grid">
        <Input label="Salary type" as="select" value={salaryType} onChange={(e) => setSalaryType(e.target.value)} options={['MONTHLY','WEEKLY','DAILY'].map((value) => ({ value, label: value.replaceAll('_', ' ') }))}/>
        <Input label="Salary rate (₹)" type="number" min="0" step="0.01" value={salaryRate} onChange={(e) => setSalaryRate(e.target.value)}/>
        <Input label="Overtime rate (₹/hour)" type="number" min="0" step="0.01" value={overtimeRate} onChange={e=>setOvertimeRate(e.target.value)}/>
      </div>
      <Button kind="secondary" loading={busy} onClick={saveSalary}>Save salary settings</Button>
      <div className="driver-review-divider"/>
      <h3>Admin duty control</h3>
      <p className="muted">Disabling prevents automatic dispatch and ends active duty shifts. It does not delete the driver account.</p>
      <div className="form-actions"><Status value={selected.profile?.adminEnabled===false?'INACTIVE':'ACTIVE'}/><Button kind="secondary" onClick={()=>setAdminAvailability(selected.profile?.adminEnabled===false)}>{selected.profile?.adminEnabled===false?'Enable driver':'Disable driver'}</Button></div>
      <div className="driver-review-divider"/>
      <h3>Monthly driver service marks</h3>
      <Input label="Review month" type="month" value={markMonth} onChange={async e=>{const value=e.target.value;setMarkMonth(value);try{const r=await api.get(`/drivers/${selected.id}/marks`,{params:{month:value}});setMarks(r.data.marks||[]);setMarkEvidence(r.data.evidence)}catch(err){notice.error(err)}}}/>
      {markEvidence&&<p className="muted">Trip evidence for {markEvidence.month}: {markEvidence.completedTrips} completed rides, {markEvidence.reviewCount} customer reviews, customer rating {markEvidence.customerRating??'not available'}/5. The score below is manually assessed by an operator.</p>}
      <div className="form-grid">{[['punctuality','Punctuality'],['customerService','Customer service'],['safety','Safety'],['vehicleCare','Vehicle care'],['attendance','Attendance']].map(([k,label])=><Input key={k} label={`${label} (0–5)`} type="number" min="0" max="5" step="1" value={scores[k]} onChange={e=>setScores(p=>({...p,[k]:Number(e.target.value)}))}/>)}</div>
      <Input label="Assessment notes" as="textarea" value={scores.notes} onChange={e=>setScores(p=>({...p,notes:e.target.value}))}/>
      <div className="form-actions"><Button kind="secondary" onClick={saveMarks}>Save service scorecard</Button></div>
      {marks.length>0&&<DataTable headers={['Month','Score / 5','Notes']} rows={marks} render={m=><><td>{m.month}</td><td><strong>{m.total}</strong></td><td>{m.notes||'—'}</td></>}/>}
      </>}
    {selected && user?.role==='SUPER_ADMIN' && <><SmsFreeCredential key={selected.id} id={selected.id} driver/><DriverWalletPanel key={selected.id} driverId={selected.id}/></>}</RecordModal>}
  </>;
}

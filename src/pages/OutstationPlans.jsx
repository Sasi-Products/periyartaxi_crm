import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, RotateCcw, Save } from 'lucide-react';
import { api, currency } from '../lib/api.js';
import { Panel, Input, Button, DataTable, Notice, useNotice, Status } from '../components/UI.jsx';
import '../styles/outstationPlans.css';

function newDraft(band, threshold) {
  return band === 'BELOW' ? {
    name: '', minKm: '0', maxKm: String(threshold), minHours: '0', maxHours: '', includedKm: '30',
    includedHours: '3', baseFare: '450', extraKm: '13', extraHour: '80', active: true,
  } : {
    name: '', minKm: String(threshold), maxKm: '', minHours: '0', maxHours: '', includedKm: String(threshold),
    includedHours: '5', baseFare: String(threshold * 13), extraKm: '13', extraHour: '80', active: true,
  };
}
const titleCase = text => String(text || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export default function OutstationPlans({ branchId, vehicleType = 'ALL', band = 'BELOW', thresholdKm = 100 }) {
  const notice = useNotice();
  const [plans, setPlans] = useState([]);
  const [draft, setDraft] = useState(() => newDraft(band, thresholdKm));
  const [editId, setEditId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const scope = `${branchId}:${vehicleType}:${band}:${thresholdKm}`;
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    setDraft(newDraft(band, thresholdKm));
    setEditId(null);
    if (!branchId) { setPlans([]); return; }
    let alive = true;
    setLoading(true);
    api.get('/pricing/outstation-plans', { params: { branchId } })
      .then(({ data }) => { if (alive) setPlans(Array.isArray(data) ? data : []); })
      .catch(error => { if (alive) notice.error(error); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [scope, refresh]);

  const filtered = useMemo(() => plans
    .filter(plan => plan.vehicleType === vehicleType && plan.band === band)
    .sort((a, b) => Number(a.minKm) - Number(b.minKm)), [plans, vehicleType, band]);
  const fallbackCount = plans.filter(plan => plan.band === band && plan.vehicleType === 'ALL' && plan.active).length;
  const reset = () => { setEditId(null); setDraft(newDraft(band, thresholdKm)); };
  const change = (key, value) => setDraft(old => ({ ...old, [key]: value }));
  const edit = plan => {
    setEditId(plan.id);
    setDraft({ ...plan,
      minKm: String(plan.minKm), maxKm: plan.maxKm == null ? '' : String(plan.maxKm),
      minHours: String(plan.minHours ?? 0), maxHours: plan.maxHours == null ? '' : String(plan.maxHours),
      includedKm: String(plan.includedKm), includedHours: String(plan.includedHours),
      baseFare: String(plan.baseFare), extraKm: String(plan.extraKm), extraHour: String(plan.extraHour),
    });
  };
  async function save() {
    if (!branchId) return notice.error('Select a branch');
    if (!draft.name.trim()) return notice.error('Enter a plan name');
    const numeric = ['minKm', 'minHours', 'includedKm', 'includedHours', 'baseFare', 'extraKm', 'extraHour'];
    if (numeric.some(field => draft[field] === '' || !Number.isFinite(Number(draft[field])) || Number(draft[field]) < 0)) {
      return notice.error('Enter valid non-negative numbers for all required fare fields');
    }
    if (band === 'BELOW' && draft.maxKm === '') return notice.error('Below-threshold plans require an upper KM limit');
    const payload = {
      branchId: Number(branchId), vehicleType, band,
      name: draft.name.trim(), active: draft.active,
      minKm: Number(draft.minKm), maxKm: draft.maxKm === '' ? null : Number(draft.maxKm),
      minHours: Number(draft.minHours), maxHours: draft.maxHours === '' ? null : Number(draft.maxHours),
      includedKm: Number(draft.includedKm), includedHours: Number(draft.includedHours),
      baseFare: Number(draft.baseFare), extraKm: Number(draft.extraKm), extraHour: Number(draft.extraHour),
    };
    setBusy(true);
    try {
      if (editId) await api.patch(`/pricing/outstation-plans/${editId}`, payload);
      else await api.post('/pricing/outstation-plans', payload);
      reset();
      setRefresh(n => n + 1);
      notice.success(editId ? 'Outstation plan updated' : 'Outstation plan created');
    } catch (error) { notice.error(error); }
    finally { setBusy(false); }
  }
  async function deactivate(plan) {
    if (!window.confirm(`Deactivate “${plan.name}”? Previously booked trips keep their original tariff.`)) return;
    setBusy(true);
    try {
      await api.delete(`/pricing/outstation-plans/${plan.id}`);
      if (editId === plan.id) reset();
      setRefresh(n => n + 1);
      notice.success('Plan deactivated; booked rides preserved');
    } catch (error) { notice.error(error); }
    finally { setBusy(false); }
  }
  const label = band === 'BELOW' ? `Below ${thresholdKm} KM` : `${thresholdKm} KM and above`;
  async function activate(plan) {
    setBusy(true);
    try { await api.patch('/pricing/outstation-plans/'+plan.id,{active:true}); setRefresh(n => n + 1); notice.success('Plan activated'); }
    catch (error) { notice.error(error); }
    finally { setBusy(false); }
  }
  return <Panel title={`Outstation plans — ${label}`} sub={`Create unlimited non-overlapping kilometre brackets for ${titleCase(vehicleType)}. Every plan can define both KM and hour ranges, included allowances, and additional rates.`}>
    <Notice state={notice}/>
    <div className="outstation-plan-note">
      <strong>Automatic selection:</strong> The app calculates Depot → Pickup + passenger journey + Drop → Depot, then selects a matching KM and travel-hour bracket. Hours over the selected plan’s allowance use its extra-hour rate. The final verified distance may select another bracket from the original booking-time tariff list.
      {vehicleType !== 'ALL' && fallbackCount > 0 && <p>If no {titleCase(vehicleType)} plan covers a distance, an eligible All Categories plan may apply.</p>}
    </div>
    <div className="outstation-plan-form">
      <h4>{editId ? 'Edit Outstation plan' : 'Add Outstation plan'} · {label}</h4>
      <div className="form-grid">
        <Input label="Plan name" value={draft.name} onChange={event => change('name', event.target.value)} placeholder={band === 'BELOW' ? 'Example: Up to 30 KM / 3 Hours' : 'Example: 100–200 KM / 5 Hours'}/>
        <Input label="Availability" as="select" value={draft.active ? 'YES' : 'NO'} onChange={event => change('active', event.target.value === 'YES')} options={[{ value:'YES',label:'Active' }, { value:'NO',label:'Inactive' }]}/>
        <Input label="From KM (included)" type="number" min="0" step="0.01" value={draft.minKm} onChange={event => change('minKm',event.target.value)}/>
        <Input label="Up to KM (excluded)" type="number" min="0" step="0.01" value={draft.maxKm} onChange={event => change('maxKm',event.target.value)} placeholder={band === 'ABOVE' ? 'Leave blank for unlimited KM' : `Maximum ${thresholdKm}`}/>
        <Input label="From hours (included)" type="number" min="0" step="0.25" value={draft.minHours} onChange={event => change('minHours',event.target.value)}/>
        <Input label="Up to hours (excluded, optional)" type="number" min="0" step="0.25" value={draft.maxHours} onChange={event => change('maxHours',event.target.value)} placeholder="Leave blank for any duration"/>
        <Input label="KM included in base fare" type="number" min="0" step="0.01" value={draft.includedKm} onChange={event => change('includedKm',event.target.value)}/>
        <Input label="Hours included in base fare" type="number" min="0" step="0.25" value={draft.includedHours} onChange={event => change('includedHours',event.target.value)}/>
        <Input label="Base fare (₹)" type="number" min="0" step="0.01" value={draft.baseFare} onChange={event => change('baseFare',event.target.value)}/>
        <Input label="Additional KM (₹/km)" type="number" min="0" step="0.01" value={draft.extraKm} onChange={event => change('extraKm',event.target.value)}/>
        <Input label="Additional hour (₹/hour)" type="number" min="0" step="0.01" value={draft.extraHour} onChange={event => change('extraHour',event.target.value)}/>
      </div>
      <div className="form-actions">
        <Button loading={busy} disabled={!branchId} onClick={save}><Save size={16}/>{editId ? 'Save changes' : 'Add plan'}</Button>
        {editId && <Button kind="secondary" onClick={reset}><RotateCcw size={16}/> Cancel edit</Button>}
      </div>
    </div>
    <div className="outstation-plan-list-head"><h4>Saved plans ({filtered.length})</h4><span>{loading ? 'Loading…' : `${filtered.filter(p=>p.active).length} active`}</span></div>
    <DataTable headers={['KM bracket','Hour bracket','Plan','Base / included','Extra KM','Extra hour','Status','Actions']} rows={filtered} render={plan => <>
      <td><strong>{Number(plan.minKm)} – {plan.maxKm == null ? '∞' : `< ${Number(plan.maxKm)}`} km</strong></td>
      <td>{Number(plan.minHours ?? 0)} – {plan.maxHours == null ? '∞' : `< ${Number(plan.maxHours)}`} hrs</td>
      <td>{plan.name}</td>
      <td><strong>{currency(plan.baseFare)}</strong><br/><small>{plan.includedKm} km / {plan.includedHours} hrs</small></td>
      <td>{currency(plan.extraKm)}/km</td>
      <td>{currency(plan.extraHour)}/hr</td>
      <td><Status value={plan.active ? 'ACTIVE' : 'INACTIVE'}/></td>
      <td><div className="form-actions"><Button kind="secondary" disabled={busy} onClick={() => edit(plan)}><Pencil size={15}/> Edit</Button>{plan.active && <Button kind="danger-outline" disabled={busy} onClick={() => deactivate(plan)}><Trash2 size={15}/> Deactivate</Button>}{!plan.active&&<Button kind="secondary" disabled={busy} onClick={()=>activate(plan)}>Activate</Button>}</div></td>
    </>}/>
    <p className="muted">KM and hour brackets use exclusive upper limits: a 30–100 KM plan covers 30 km up to but not including 100 km. You can create different hour ranges for the same KM range. Deleting only deactivates a plan; it never deletes historical fares.</p>
  </Panel>;
}

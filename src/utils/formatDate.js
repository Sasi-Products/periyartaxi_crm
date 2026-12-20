// Calendar dates retain their literal day; instants are displayed in Indian time.
const zone = 'Asia/Kolkata';
const dateOptions = {day:'numeric', month:'long', year:'numeric'};
const calendar = new Intl.DateTimeFormat('en-GB', {...dateOptions,timeZone:'UTC'});
const instant = new Intl.DateTimeFormat('en-GB', {...dateOptions,timeZone:zone});
const clock = new Intl.DateTimeFormat('en-GB', {hour:'2-digit',minute:'2-digit',hour12:true,timeZone:zone});
function parse(value) {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (typeof value === 'number' || (typeof value === 'string' && /^-?\d{10,13}$/.test(value.trim()))) {
    const n=Number(value); const d=new Date(Math.abs(n)<1e11?n*1000:n);
    return Number.isFinite(d.getTime())?d:null;
  }
  if (typeof value !== 'string') return null;
  const s=value.trim();
  const m=/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(s);
  if (m) {
    const check=new Date(m[0].slice(0,10)+'T00:00:00Z');
    if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0,10)!==m[0].slice(0,10)) return null;
  }
  if (!m && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) return null;
  const us=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if(us) return parse(`${us[3]}-${us[1].padStart(2,'0')}-${us[2].padStart(2,'0')}`);
  const normalized=s.replace(' ','T');
  const d=new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(normalized)?normalized+'+05:30':normalized);
  return Number.isFinite(d.getTime())?d:null;
}
export function formatDate(value) {
  const d=parse(value); if(!d)return '—';
  return (typeof value==='string' && /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(value.trim())?calendar:instant).format(d);
}
export function formatDateTime(value) {
  const d=parse(value); if(!d)return '—';
  if(typeof value==='string' && /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(value.trim()))return formatDate(value);
  return `${instant.format(d)}, ${clock.format(d).toUpperCase()}`;
}
// Payroll periods are not individual dates: do not invent a day for a month.
export function formatPeriod(value) {
  if(typeof value==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value))return formatDate(value+'-01').replace(/^1 /,'');
  const week=typeof value==='string' && /^(\d{4})-W(\d{2})$/.exec(value);
  if(week){const n=Number(week[2]);if(n<1||n>53)return '—';const d=new Date(`${week[1]}-01-04T00:00:00Z`);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7+(n-1)*7);const end=new Date(d.getTime()+6*86400000);return `${calendar.format(d)} – ${calendar.format(end)}`;}
  return formatDate(value);
}

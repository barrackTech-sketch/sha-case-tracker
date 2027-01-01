export function shaNumberForCase(c) {
  const direct = c.sha_number || c.member_number || c.sha_no || c.member_no;
  if (direct) return String(direct);
  return String(c.description || '').match(/(?:sha|member)\s*(?:number|no\.?)\s*[:#-]?\s*([a-z0-9-]{6,})/i)?.[1] || '';
}
export function matchesCaseSearch(c, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const fields = [c.full_name,c.phone,shaNumberForCase(c),c.tracking_code,c.description,c.county,c.category];
  if (fields.some(v=>String(v || '').toLowerCase().includes(q))) return true;
  const digits = q.replace(/\D/g,'');
  return Boolean(digits && /^[\d\s+()-]+$/.test(q) && String(c.phone || '').replace(/\D/g,'').includes(digits));
}
export function waitingForExport(c, now = Date.now()) {
  const start = Date.parse(c.created_at || '');
  const end = c.status === 'Resolved' ? Date.parse(c.resolved_at || '') : now;
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0,Math.floor((end-start)/86400000)) : '';
}
export function csvText(rows) {
  const quote = value => {
    let s = String(value ?? '');
    if (/^[\s]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  return '\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n');
}
export function csvDate() {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get = t=>parts.find(p=>p.type===t).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
export function saveCsv(filename, rows) {
  const url = URL.createObjectURL(new Blob([csvText(rows)],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Capture the case-list export click before the legacy handler, so the CSV
// always mirrors the visible filtered rows and uses the current receipt fields.
document.addEventListener('click',async event=>{
  const button = event.target.closest('[data-export="cases"]');
  if (!button || document.getElementById('appLayout')?.dataset.workspace !== 'admin') return;
  event.preventDefault(); event.stopImmediatePropagation();
  button.disabled = true;
  try {
    const sb = window.sb;
    if (!sb) throw Error('The data service is unavailable.');
    const {data:all,error} = await sb.rpc('admin_export_cases');
    if (error) throw error;
    const visible = new Set([...document.querySelectorAll('#caserows tr[data-id]')].map(row=>row.dataset.id));
    const rows = (all || []).filter(c=>visible.has(String(c.tracking_code || '')));
    saveCsv('afyalink-cases-'+csvDate()+'.csv',[
      ['Reference','Date Submitted','Client Name','Phone','County','Categories','Status','Assigned Officer','Ready Date','Resolved Date'],
      ...rows.map(c=>[c.tracking_code,c.created_at,c.full_name,c.phone,c.county,c.category,c.status,
        c.assigned_to_name || c.assigned_name,c.ready_at,c.resolved_at])
    ]);
  } catch (error) {
    console.error('Admin case export failed:',error);
    window.alert('Case export failed. '+(error.message || 'Please try again.'));
  } finally { button.disabled = false; }
},true);

export async function caseSearchColumns(sb) {
  const names = ['sha_number','member_number','sha_no','member_no'];
  const found = await Promise.all(names.map(async name=>{const {error} = await sb.from('cases').select(name).limit(0); return error ? null : name;}));
  return found.filter(Boolean).map(name=>','+name).join('');
}

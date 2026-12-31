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

export async function caseSearchColumns(sb) {
  const names = ['sha_number','member_number','sha_no','member_no'];
  const found = await Promise.all(names.map(async name=>{const {error} = await sb.from('cases').select(name).limit(0); return error ? null : name;}));
  return found.filter(Boolean).map(name=>','+name).join('');
}

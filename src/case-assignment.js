function el(tag,cls,text) {
  const n = document.createElement(tag); if (cls) n.className = cls;
  if (text != null) n.textContent = text; return n;
}
document.querySelector('[data-assignment="all"]')?.replaceChildren('All Cases');
document.querySelector('[data-assignment="mine"]')?.replaceChildren('My Cases');
let approvedOfficers = [];
let loadingApproved = false, didLoadApproved = false;
function ensureAssignmentFilters() {
  const group = document.querySelector('.assignment-filters');
  if (!group || group.querySelector('#assignedOfficerFilter')) return;
  const officer = document.createElement('select'); officer.id = 'assignedOfficerFilter'; officer.className = 'select';
  officer.setAttribute('aria-label','Filter by assigned officer'); officer.innerHTML = '<option value="">All officers</option><option value="__unassigned">Unassigned</option>';
  const dates = document.createElement('select'); dates.id = 'caseDateRangeFilter'; dates.className = 'select';
  dates.setAttribute('aria-label','Filter cases by date');
  dates.innerHTML = '<option value="all">All dates</option><option value="today">Today</option><option value="week">This Week</option><option value="month">This Month</option>';
  group.append(officer,dates);
  const changed = () => window.__refreshOfficerCases?.();
  officer.addEventListener('change',changed); dates.addEventListener('change',changed);
}
function localDayParts(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function inDateRange(value,range) {
  if (!range || range === 'all') return true;
  const timestamp = Date.parse(value || ''); if (!Number.isFinite(timestamp)) return false;
  const [year,month,day] = localDayParts().split('-').map(Number);
  const today = Date.parse(`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}T00:00:00+03:00`);
  let start = today;
  if (range === 'week') {
    const weekday = new Date(today).getUTCDay();
    start = today - ((weekday + 6) % 7) * 86400000;
  } else if (range === 'month') start = Date.parse(`${year}-${String(month).padStart(2,'0')}-01T00:00:00+03:00`);
  return timestamp >= start && timestamp < today + 86400000;
}
function populateOfficerFilter() {
  ensureAssignmentFilters();
  if (didLoadApproved || loadingApproved || !window.sb) return;
  loadingApproved = true;
  loadApprovedOfficers().then(rows=>{
    didLoadApproved = true;
    const select = document.getElementById('assignedOfficerFilter'); if (!select) return;
    const selected = select.value;
    select.innerHTML = '<option value="">All officers</option><option value="__unassigned">Unassigned</option>' + rows.map(o=>{
      const id = o.user_id || o.id;
      return '<option value="'+String(id).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'">'+String(o.full_name).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</option>';
    }).join('');
    if ([...select.options].some(o=>o.value===selected)) select.value = selected;
    window.__refreshOfficerCases?.();
  }).catch(error=>console.warn('Assigned-officer filter could not load officers:',error.message)).finally(()=>{loadingApproved=false;});
}
export async function loadApprovedOfficers() {
  const {data,error} = await window.sb.from('officer_profiles').select('id,user_id,full_name')
    .eq('approved',true).order('full_name');
  if (error) throw error;
  approvedOfficers = (data || []).filter(o=>o.full_name?.trim());
  return approvedOfficers;
}
export function assignmentBadge(c, escape) {
  const name = c.assigned_to_name || c.assigned_name;
  const assigned = name ? '<span class="assignment-badge"><i class="assignment-avatar">'+escape(name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase())+'</i>'+escape(name)+'</span>' :
    c.assigned_to ? '<span class="assignment-badge"><i class="assignment-avatar">O</i>Assigned officer</span>' :
    '<span class="assignment-badge unassigned">Unassigned</span>';
  if (document.getElementById('appLayout')?.dataset.workspace !== 'admin') return assigned;
  if (!approvedOfficers.length && !window.__loadingAssignmentOfficers) {
    window.__loadingAssignmentOfficers = true;
    loadApprovedOfficers().then(()=>window.__refreshOfficerCases?.()).catch(error=>console.warn('Approved officers could not be loaded:',error.message)).finally(()=>{window.__loadingAssignmentOfficers=false;});
  }
  const options = ['<option value="">Unassigned</option>', ...approvedOfficers.map(o=>{
    const id = o.user_id || o.id;
    return '<option value="'+escape(id)+'"'+(id===c.assigned_to?' selected':'')+'>'+escape(o.full_name)+'</option>';
  })];
  return assigned+'<span class="case-inline-assignment"><select aria-label="Assign case to officer" data-inline-assignment="'+escape(c.id)+'">'+options.join('')+'</select><button type="button" class="btn" data-inline-assignment-save="'+escape(c.id)+'">Save</button></span>';
}
export function assignmentOptionsMarkup(c, escape) {
  const options = ['<option value="">Unassigned</option>', ...approvedOfficers.map(o=>{
    const id = o.user_id || o.id;
    return '<option value="'+escape(id)+'"'+(id===c.assigned_to?' selected':'')+'>'+escape(o.full_name)+'</option>';
  })];
  return '<span class="case-inline-assignment"><select aria-label="Assign case to officer" data-inline-assignment="'+escape(c.id)+'">'+options.join('')+'</select><button type="button" class="btn" data-inline-assignment-save="'+escape(c.id)+'">Save</button></span>';
}
export async function saveCaseAssignment(record,officerId) {
  const officer = approvedOfficers.find(o=>(o.user_id || o.id)===officerId);
  if (officerId && !officer) throw new Error('Choose an approved officer or Unassigned.');
  const oldName = record.assigned_to_name || record.assigned_name || 'Unassigned';
  const name = officer?.full_name || null;
  const values = {assigned_to:officer ? officer.user_id || officer.id : null,assigned_to_name:name,
    assigned_name:name,assigned_at:officer ? new Date().toISOString() : null};
  const {data,error} = await window.sb.from('cases').update(values).eq('id',record.id)
    .select('assigned_to,assigned_to_name,assigned_name,assigned_at').single();
  if (error) throw error;
  try {
    const {data:{user}} = await window.sb.auth.getUser();
    const actor = user?.user_metadata?.full_name || user?.email || 'Admin';
    const caseName = record.tracking_code || 'Case', target = name || 'Unassigned';
    const {error:logError} = await window.sb.from('activity_logs').insert({user_id:user?.id || null,
      officer_name:actor,officer_email:user?.email || null,
      officer_role:document.getElementById('roleBadge')?.textContent || null,
      action:'Case Assignment',target_type:'case',target_id:String(record.id),target_name:caseName,
      details:'Case '+caseName+' assigned to '+target+' by '+actor,old_value:oldName,new_value:target,
      page:location.pathname+location.hash});
    if (logError) console.warn('Case assignment activity could not be recorded:',logError.message);
  } catch (logError) { console.warn('Case assignment activity could not be recorded:',logError); }
  Object.assign(record,data); return data;
}
if (!window.__assignmentSaveListener) {
  window.__assignmentSaveListener = true;
  document.addEventListener('click',async event=>{
    const button = event.target.closest('[data-inline-assignment-save]');
    if (!button) return;
    event.preventDefault(); event.stopPropagation();
    const id = button.dataset.inlineAssignmentSave;
    const record = (window.__getCases?.() || []).find(c=>String(c.id)===String(id));
    const select = button.closest('tr')?.querySelector('[data-inline-assignment="'+CSS.escape(id)+'"]') ||
      document.querySelector('[data-inline-assignment="'+CSS.escape(id)+'"]');
    if (!record || !select) return;
    button.disabled = true; button.textContent = 'Saving…';
    try {
      await saveCaseAssignment(record,select.value);
      await window.__refreshOfficerCases?.();
    } catch (error) { window.alert('Assignment could not be saved. '+(error.message || '')); }
    finally { button.disabled = false; button.textContent = 'Save'; }
  });
}
export function matchesAssignment(c,filter,userId) {
  ensureAssignmentFilters(); populateOfficerFilter();
  const officerFilter = document.getElementById('assignedOfficerFilter')?.value || '';
  const dateRange = document.getElementById('caseDateRangeFilter')?.value || 'all';
  if (officerFilter === '__unassigned' && c.assigned_to) return false;
  if (officerFilter && officerFilter !== '__unassigned' && c.assigned_to !== officerFilter) return false;
  if (!inDateRange(c.created_at,dateRange)) return false;
  if (filter === 'unassigned') return !c.assigned_to;
  if (filter === 'mine') return Boolean(userId && c.assigned_to === userId);
  return true;
}
export function mountAssignment(container,record,{admin,onSaved}) {
  if (!container) return;
  container.replaceChildren(el('h3','','Case assignment'));
  if (!admin) { container.append(el('p','',record.assigned_to_name || record.assigned_name || 'Unassigned')); return; }
  const label = el('label','','Assign to officer'), select = el('select','select');
  const empty = el('option','','Unassigned'); empty.value = ''; select.append(empty);
  const save = el('button','btn primary','Save assignment'); save.type = 'button'; save.disabled = true;
  const message = el('p','assignment-message'); message.setAttribute('role','status');
  label.append(select); container.append(label,save,message);
  const officers = [];
  async function load() {
    try {
      officers.push(...(approvedOfficers.length ? approvedOfficers : await loadApprovedOfficers()));
      officers.forEach(o=>{
        const option = el('option','',o.full_name); option.value = o.user_id || o.id; select.append(option);
      });
      if (record.assigned_to && !officers.some(o=>(o.user_id || o.id) === record.assigned_to)) {
        const current = el('option','',record.assigned_to_name || record.assigned_name || 'Current officer'); current.value = record.assigned_to; current.disabled = true; select.append(current);
      }
      select.value = record.assigned_to || ''; save.disabled = false;
    } catch (error) { message.textContent = 'Officers could not be loaded. '+(error.message || ''); }
  }
  save.onclick = async () => {
    const officer = officers.find(o=>(o.user_id || o.id) === select.value);
    if (select.value && !officer) { message.textContent = 'Choose an available officer or Unassigned.'; return; }
    const values = {assigned_to:officer ? officer.user_id || officer.id : null,
      assigned_to_name:officer?.full_name || null,assigned_name:officer?.full_name || null,
      assigned_at:officer ? new Date().toISOString() : null};
    save.disabled = true; message.textContent = 'Saving assignment…';
    try {
      const {data,error} = await window.sb.from('cases').update(values).eq('id',record.id)
        .select('assigned_to,assigned_to_name,assigned_name,assigned_at').single();
      if (error) throw error;
      try {
        const {data:{user}} = await window.sb.auth.getUser();
        const actor = user?.user_metadata?.full_name || user?.email || 'Admin';
        const caseName = record.tracking_code || 'Case';
        const target = officer?.full_name || 'Unassigned';
        const details = 'Case '+caseName+' assigned to '+target+' by '+actor;
        await window.sb.from('activity_logs').insert({user_id:user?.id || null,officer_name:actor,
          officer_email:user?.email || null,officer_role:document.getElementById('roleBadge')?.textContent || null,
          action:'Case Assignment',target_type:'case',target_id:String(record.id),target_name:caseName,
          details,old_value:record.assigned_to_name || record.assigned_name || 'Unassigned',new_value:target,
          page:location.pathname+location.hash});
      } catch (logError) { console.warn('Case assignment activity could not be recorded:',logError); }
      Object.assign(record,data); onSaved?.(data); message.textContent = 'Assignment saved.';
    } catch (error) { message.textContent = 'Assignment could not be saved. '+(error.message || ''); }
    finally { save.disabled = false; }
  };
  load();
}

function el(tag,cls,text) {
  const n = document.createElement(tag); if (cls) n.className = cls;
  if (text != null) n.textContent = text; return n;
}
export function assignmentBadge(c, escape) {
  return c.assigned_name ? '<span class="assignment-badge">'+escape(c.assigned_name)+'</span>' :
    '<span class="assignment-badge unassigned">Unassigned</span>';
}
export function matchesAssignment(c,filter,userId) {
  if (filter === 'unassigned') return !c.assigned_to;
  if (filter === 'mine') return Boolean(userId && c.assigned_to === userId);
  return true;
}
export function mountAssignment(container,record,{admin,onSaved}) {
  if (!container) return;
  container.replaceChildren(el('h3','','Case assignment'));
  if (!admin) { container.append(el('p','',record.assigned_name || 'Unassigned')); return; }
  const label = el('label','','Assign to officer'), select = el('select','select');
  const empty = el('option','','Unassigned'); empty.value = ''; select.append(empty);
  const save = el('button','btn primary','Save assignment'); save.type = 'button'; save.disabled = true;
  const message = el('p','assignment-message'); message.setAttribute('role','status');
  label.append(select); container.append(label,save,message);
  const officers = [];
  async function load() {
    try {
      for (let offset = 0; ; offset += 1000) {
        const {data,error} = await window.sb.from('officer_profiles').select('id,user_id,full_name')
          .eq('approved',true).order('full_name').range(offset,offset+999);
        if (error) throw error;
        const rows = data || [];
        officers.push(...rows.filter(o=>o.full_name?.trim())); if (rows.length < 1000) break;
      }
      officers.forEach(o=>{
        const option = el('option','',o.full_name); option.value = o.user_id || o.id; select.append(option);
      });
      if (record.assigned_to && !officers.some(o=>(o.user_id || o.id) === record.assigned_to)) {
        const current = el('option','',record.assigned_name || 'Current officer'); current.value = record.assigned_to; current.disabled = true; select.append(current);
      }
      select.value = record.assigned_to || ''; save.disabled = false;
    } catch (error) { message.textContent = 'Officers could not be loaded. '+(error.message || ''); }
  }
  save.onclick = async () => {
    const officer = officers.find(o=>(o.user_id || o.id) === select.value);
    if (select.value && !officer) { message.textContent = 'Choose an available officer or Unassigned.'; return; }
    const values = {assigned_to:officer ? officer.user_id || officer.id : null,
      assigned_name:officer?.full_name || null,assigned_at:officer ? new Date().toISOString() : null};
    save.disabled = true; message.textContent = 'Saving assignment…';
    try {
      const {data,error} = await window.sb.from('cases').update(values).eq('id',record.id)
        .select('assigned_to,assigned_name,assigned_at').single();
      if (error) throw error;
      Object.assign(record,data); onSaved?.(data); message.textContent = 'Assignment saved.';
    } catch (error) { message.textContent = 'Assignment could not be saved. '+(error.message || ''); }
    finally { save.disabled = false; }
  };
  load();
}

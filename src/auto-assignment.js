function element(tag, cls, text) {
  const el = document.createElement(tag); if (cls) el.className = cls;
  if (text != null) el.textContent = text; return el;
}
export function assignmentPlan(cases, officers) {
  const people = officers.map(o=>({id:o.user_id || o.id,name:o.full_name,load:0,added:0}))
    .filter(o=>o.id && o.name?.trim()).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  if (!people.length) return [];
  const byId = new Map(people.map(o=>[o.id,o]));
  cases.forEach(c=>{
    if (c.assigned_to && !['Resolved','Closed'].includes(c.status)) {
      const officer = byId.get(c.assigned_to); if (officer) officer.load++;
    }
  });
  const pending = cases.filter(c=>!c.assigned_to).sort((a,b)=>
    (Date.parse(a.created_at)||0)-(Date.parse(b.created_at)||0) || String(a.id).localeCompare(String(b.id)));
  return pending.map(c=>{
    people.sort((a,b)=>a.load-b.load || a.added-b.added || String(a.id).localeCompare(String(b.id)));
    const officer = people[0]; officer.added++;
    if (!['Resolved','Closed'].includes(c.status)) officer.load++;
    return {caseId:c.id,officerId:officer.id,officerName:officer.name};
  });
}
async function readAll(sb,table,columns,configure) {
  const rows = [];
  for (let offset=0; ; offset+=1000) {
    const {data,error} = await configure(sb.from(table).select(columns)).range(offset,offset+999);
    if (error) throw error;
    const page = data || []; rows.push(...page); if (page.length<1000) return rows;
  }
}
export function mountAutoAssignment({refreshCases}) {
  const button = document.getElementById('autoAssignCases');
  const feedback = document.getElementById('autoAssignFeedback');
  const isAdmin = ()=>document.getElementById('appLayout')?.dataset.workspace === 'admin';
  let count = 0, version = 0, busy = false;
  function status(text) { feedback.textContent = text; }
  async function refreshCount() {
    if (!isAdmin()) return;
    const current = ++version;
    try {
      const result = await window.sb.from('cases').select('id',{count:'exact',head:true}).is('assigned_to',null);
      if (result.error) throw result.error;
      if (current !== version) return;
      count = result.count ?? 0; button.textContent = 'Auto-assign ('+count+')'; button.disabled = busy || count === 0;
    } catch {
      if (current === version) { button.textContent = 'Auto-assign unassigned'; button.disabled = true; }
    }
  }
  function confirmAssignment(n) {
    return new Promise(resolve=>{
      const dialog = element('dialog','auto-assign-dialog');
      const title = element('h2','','Auto-assign cases'); title.id = 'autoAssignTitle';
      dialog.setAttribute('aria-labelledby',title.id);
      const prompt = element('p','','Assign '+n+' unassigned '+(n===1?'case':'cases')+' equally among on-duty officers?');
      const actions = element('div','auto-assign-actions');
      const cancel = element('button','btn','Cancel'), assign = element('button','btn primary','Assign');
      cancel.type = assign.type = 'button'; actions.append(cancel,assign); dialog.append(title,prompt,actions);
      let confirmed = false;
      cancel.onclick = ()=>dialog.close();
      assign.onclick = ()=>{ confirmed = true; dialog.close(); };
      dialog.addEventListener('close',()=>{ dialog.remove(); resolve(confirmed); },{once:true});
      document.body.append(dialog); dialog.showModal(); cancel.focus();
    });
  }
  button.onclick = async ()=>{
    if (!isAdmin() || busy) return;
    busy = true; button.disabled = true; status('Checking unassigned cases…');
    try {
      const {count:fresh,error} = await window.sb.from('cases').select('id',{count:'exact',head:true}).is('assigned_to',null);
      if (error) throw error;
      if (!fresh) { status('No unassigned cases.'); return; }
      if (!await confirmAssignment(fresh)) { status(''); return; }
      status('Assigning cases…');
      const sb = window.sb;
      const officers = await readAll(sb,'officer_profiles','id,user_id,full_name',q=>q.eq('approved',true).eq('is_on_duty',true).order('id'));
      if (!officers.some(o=>(o.user_id || o.id) && o.full_name?.trim())) {
        status('No officers on duty. Turn on duty first or assign manually.'); return;
      }
      const cases = await readAll(sb,'cases','id,tracking_code,assigned_to,status,created_at',q=>q.order('created_at').order('id'));
      const plan = assignmentPlan(cases,officers);
      let assigned = 0, skipped = 0;
      try {
        for (const item of plan) {
          const {data,error} = await sb.from('cases').update({assigned_to:item.officerId,assigned_to_name:item.officerName,assigned_name:item.officerName,assigned_at:new Date().toISOString()})
            .eq('id',item.caseId).is('assigned_to',null).select('id').maybeSingle();
          if (error) throw error;
          if (data) {
            assigned++;
            try {
              const caseRow = cases.find(c=>String(c.id)===String(item.caseId));
              const {data:{user}} = await sb.auth.getUser();
              const actor = user?.user_metadata?.full_name || user?.email || 'Admin';
              const caseName = caseRow?.tracking_code || String(item.caseId);
              const details = 'Case '+caseName+' assigned to '+item.officerName+' by '+actor;
              const {error:logError} = await sb.from('activity_logs').insert({user_id:user?.id || null,
                officer_name:actor,officer_email:user?.email || null,action:'Case Assignment',
                target_type:'case',target_id:String(item.caseId),target_name:caseName,details,
                old_value:'Unassigned',new_value:item.officerName,page:location.pathname+location.hash});
              if (logError) console.warn('Automatic case assignment activity could not be recorded:',logError.message);
            } catch (logError) { console.warn('Automatic case assignment activity could not be recorded:',logError); }
          } else skipped++;
        }
        status(assigned+' '+(assigned===1?'case':'cases')+' assigned'+(skipped ? '; '+skipped+' already assigned elsewhere.' : ''));
      } catch (error) {
        status(assigned+' cases assigned before an error. '+(error.message || 'Please try again.'));
      } finally { await refreshCases(); }
    } catch (error) { status('Auto-assignment could not finish. '+(error.message || 'Please try again.')); }
    finally { busy = false; await refreshCount(); }
  };
  return {refreshCount};
}

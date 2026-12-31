function node(tag, cls, text) {
  const el = document.createElement(tag); if (cls) el.className = cls;
  if (text != null) el.textContent = text; return el;
}
export function nairobiDayBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part = type => parts.find(p=>p.type===type).value;
  const start = new Date(part('year')+'-'+part('month')+'-'+part('day')+'T00:00:00+03:00');
  return [start.toISOString(),new Date(start.getTime()+86400000).toISOString()];
}
export function waitingDays(created, now = Date.now()) {
  return Math.max(0,Math.floor((now-Date.parse(created))/86400000));
}
function navigate(page, tracking) {
  window.dispatchEvent(new CustomEvent('afyalink-dashboard-navigation',{detail:{page,tracking}}));
}
export function createAdminSummary() {
  const root = node('div','admin-summary-sections');
  const today = node('section','admin-summary-card'); today.append(node('h2','','Today summary'));
  const metrics = node('div','admin-today-metrics'); today.append(metrics);
  const labels = ['New cases today','Resolved cases today','Officers currently on duty','Pending officer approvals','Unassigned cases'];
  const values = labels.map(label=>{
    const item = node('div','admin-today-metric'), value = node('strong','','…');
    item.append(value,node('span','',label)); metrics.append(item); return value;
  });
  const overdue = node('section','admin-summary-card admin-overdue-card');
  const heading = node('button','admin-overdue-heading','Overdue cases'); heading.type = 'button';
  heading.onclick = ()=>navigate('cases');
  const list = node('div','admin-overdue-list'); overdue.append(heading,list);
  root.append(today,overdue);
  let request = 0;
  async function refresh() {
    const version = ++request, sb = window.sb;
    if (!sb) return;
    const [start,end] = nairobiDayBounds(), cutoff = new Date(Date.now()-7*86400000).toISOString();
    const count = async (table, fn) => {
      const {count,error} = await fn(sb.from(table).select('id',{count:'exact',head:true}));
      if (error) throw error; return count == null ? 'Unavailable' : count;
    };
    const jobs = [
      ()=>count('cases',q=>q.gte('created_at',start).lt('created_at',end)),
      ()=>count('cases',q=>q.eq('status','Resolved').gte('updated_at',start).lt('updated_at',end)),
      ()=>count('officer_profiles',q=>q.eq('is_on_duty',true)),
      ()=>count('officer_profiles',q=>q.or('approved.eq.false,approved.is.null')),
      ()=>count('cases',q=>q.is('assigned_to',null))
    ];
    Promise.allSettled(jobs.map(fn=>fn())).then(results=>{
      if (version !== request || !root.isConnected) return;
      results.forEach((result,i)=>{values[i].textContent = result.status === 'fulfilled' ? String(result.value) : 'Unavailable';});
    });
    try {
      const {data,count:total,error} = await sb.from('cases').select('tracking_code,full_name,phone,status,created_at',{count:'exact'})
        .not('status','in','(Resolved,Closed)').lt('created_at',cutoff).order('created_at',{ascending:true}).limit(5);
      if (error) throw error;
      if (version !== request || !root.isConnected) return;
      heading.textContent = 'Overdue cases ('+(total ?? (data || []).length)+')';
      list.replaceChildren();
      if (!data?.length) { list.append(node('p','admin-no-overdue','No overdue cases')); return; }
      data.forEach(row=>{
        const item = node('button','admin-overdue-item'); item.type = 'button';
        item.append(node('strong','',row.full_name || 'Case'),node('span','',row.phone || 'No phone'),node('span','',row.status),
          node('span','admin-waiting',waitingDays(row.created_at)+' days waiting'));
        item.onclick = ()=>navigate('case',row.tracking_code); list.append(item);
      });
    } catch {
      if (version === request && root.isConnected) { heading.textContent = 'Overdue cases'; list.replaceChildren(node('p','','Unable to load overdue cases.')); }
    }
  }
  return {root,refresh};
}

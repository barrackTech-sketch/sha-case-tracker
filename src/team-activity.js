import './team-activity.css';

const $ = id => document.getElementById(id);
function el(tag, cls = '', text = '') {
  const node = document.createElement(tag); if (cls) node.className = cls;
  if (text !== '') node.textContent = text; return node;
}
function button(text) { const b = el('button','btn',text); b.type = 'button'; return b; }
function select(values) {
  const s = el('select'); values.forEach(value => { const o = el('option','',value); o.value = value; s.append(o); }); return s;
}
function field(label, input) { const f = el('label','ta-field'); f.append(el('span','',label),input); return f; }
const sources = [
  ['activity_logs','officer_name,officer_role,action,target_type,target_name,details,old_value,new_value,created_at','created_at'],
  ['officer_profiles','full_name,job_title,approved,is_on_duty,updated_at','updated_at'],
  ['job_applications','full_name,job_position,status,updated_at','updated_at'],
  ['help_requests','full_name,service,status,updated_at','updated_at'],
  ['appointments','citizen_name,service,status,preferred_date,preferred_time,created_at','created_at'],
  ['gallery_photos','caption,created_at','created_at'],
  ['testimonials','service,created_at','created_at'],
  ['public_videos','title,caption,created_at','created_at']
];
const types = ['All','Officers','Applications','Help Requests','Appointments','Content'];
function dayKey(value) {
  const date = new Date(value); if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function millis(value) { const n = Date.parse(value || ''); return Number.isFinite(n) ? n : 0; }
function dateLabel(value) {
  const n = millis(value); if (!n) return '';
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(n);
}
function ago(value) {
  const n = millis(value); if (!n) return '';
  const minutes = Math.max(0,Math.floor((Date.now()-n)/60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');
  const hours = Math.floor(minutes/60); if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours/24); return days + (days === 1 ? ' day ago' : ' days ago');
}
function shortValue(value) {
  if (value == null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function normalize(table, r, dateColumn) {
  const at = r[dateColumn]; if (!millis(at)) return null;
  let type, name, sentence, tone = 'other', details = '', oldValue, newValue, actor = '';
  if (table === 'activity_logs') {
    actor = r.officer_name || ''; name = r.target_name || '';
    const raw = String(r.target_type || '').toLowerCase();
    const action = String(r.action || '').toLowerCase();
    type = /application/.test(raw) ? 'Applications' : /help/.test(raw) ? 'Help Requests' : /appointment/.test(raw) ? 'Appointments' :
      /gallery|testimonial|video|content|about|station/.test(raw) ? 'Content' : 'Officers';
    sentence = r.details || [actor || 'Team member',r.action || 'updated',name].filter(Boolean).join(' ');
    details = r.details || ''; oldValue = r.old_value; newValue = r.new_value;
    tone = /approv|add|creat/.test(action) ? 'green' : /status|confirm|complet|cancel/.test(action) ? 'orange' : /updat|edit|sav/.test(action) ? 'blue' : 'other';
  } else if (table === 'officer_profiles') {
    type = 'Officers'; name = r.full_name || 'Officer profile';
    sentence = 'Profile updated: ' + name + (r.approved ? ' · Approved' : ' · Pending approval') + (r.is_on_duty ? ' · On duty' : '');
    details = r.job_title || ''; tone = 'blue';
  } else if (table === 'job_applications' || table === 'help_requests' || table === 'appointments') {
    type = table === 'job_applications' ? 'Applications' : table === 'help_requests' ? 'Help Requests' : 'Appointments';
    name = (table === 'appointments' ? r.citizen_name : r.full_name) || 'Unnamed record'; sentence = type + ': ' + name + ' · ' + (r.status || 'Status unavailable');
    details = r.job_position || r.service || '';
    if (table === 'appointments') details += [r.preferred_date,r.preferred_time].filter(Boolean).map(x => ' · ' + x).join('');
    tone = 'orange';
  } else {
    type = 'Content'; name = r.title || r.caption || r.service || (table === 'testimonials' ? 'Testimonial' : 'Gallery photo');
    sentence = (table === 'gallery_photos' ? 'Gallery photo' : table === 'testimonials' ? 'Testimonial' : 'Public video') + ' added: ' + name; tone = 'green';
  }
  if (actor.trim().toLowerCase() === 'system') sentence = 'System update';
  return { at,type,name,sentence,tone,details,oldValue,newValue,actor,role:r.officer_role || '',action:r.action || '',targetType:r.target_type || '',source:table };
}
async function fetchSource(sb, [table,columns,dateColumn]) {
  let selected = columns, date = dateColumn, rows = [];
  for (;;) {
    const offset = rows.length;
    const { data,error } = await sb.from(table).select(selected).order(date,{ascending:false}).range(offset,offset+999);
    if (error) {
      if (date === 'updated_at' && ['42703','PGRST204'].includes(error.code)) {
        selected = columns.replace('updated_at','created_at'); date = 'created_at'; rows = []; continue;
      }
      throw Error(table + ': ' + error.message);
    }
    rows.push(...(data || [])); if ((data || []).length < 1000) break;
  }
  return rows.map(row => normalize(table,row,date)).filter(Boolean);
}
function csv(rows) {
  const keys = ['at','type','name','sentence','actor','details','oldValue','newValue','source'];
  const quote = value => {
    let text = shortValue(value); if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g,'""') + '"';
  };
  const text = [keys.map(quote).join(','),...rows.map(r => keys.map(k => quote(r[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));
  const a = el('a'); a.href = url; a.download = 'team-activity.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}
export function renderTeamActivity(container, back) {
  const root = el('section','team-activity'), toolbar = el('div','ta-toolbar');
  const backButton = button('Back to Officer Profiles'); backButton.onclick = () => { stop(); back(); };
  const refresh = button('Refresh'), download = button('Download CSV'); toolbar.append(backButton,refresh,download);
  const summary = el('div','ta-summary'), filters = el('div','ta-filters'), search = el('input'); search.type = 'search'; search.placeholder = 'Search activity';
  const type = select(types), period = select(['Today','Last 7 days','Last 30 days','All']);
  filters.append(field('Search',search),field('Type',type),field('Date',period));
  const feedback = el('p','ta-feedback'); feedback.setAttribute('role','status');
  const list = el('div','ta-list'), more = button('Load More'); more.hidden = true;
  root.append(el('h2','','Team Activity'),toolbar,el('p','ta-hint','Recorded dashboard activity, newest first.'),summary,filters,feedback,list,more);
  container.replaceChildren(root);
  let rows = [], filtered = [], limit = 50, busy = false, stopped = false, timer;
  function stop() { stopped = true; clearInterval(timer); }
  function draw() {
    const now = Date.now(), today = dayKey(now), days = period.value === 'Last 7 days' ? 7 : 30;
    filtered = rows.filter(row => {
      const matchesText = [row.name,row.actor,row.sentence,row.details,shortValue(row.oldValue),shortValue(row.newValue)].join(' ').toLowerCase().includes(search.value.trim().toLowerCase());
      const matchesDate = period.value === 'All' || (period.value === 'Today' ? dayKey(row.at) === today : millis(row.at) >= now-days*86400000);
      return matchesText && (type.value === 'All' || row.type === type.value) && matchesDate;
    });
    list.replaceChildren();
    if (!filtered.length) list.append(el('p','ta-feedback','No matching activity.'));
    filtered.slice(0,limit).forEach(row => {
      const item = el('details','ta-item'), head = el('summary','ta-item-head');
      const initials = (row.actor || row.name || 'Team').trim().split(/\s+/).slice(0,2).map(w => w[0]).join('').toUpperCase();
      const body = el('div','ta-item-body'); body.append(el('strong','',row.sentence),el('small','',dateLabel(row.at) + ' · ' + ago(row.at)));
      head.append(el('span','ta-avatar',initials),el('span','ta-dot '+row.tone),body);
      const info = el('dl','ta-details');
      [['Officer',row.actor],['Role',row.role],['Action',row.action],['Target type',row.targetType],['Target name',row.name],['Old value',shortValue(row.oldValue)],['New value',shortValue(row.newValue)],['Details',row.details],['Exact time',new Date(row.at).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'full',timeStyle:'long'})]].forEach(([label,value]) => {
        const pair = el('div'); pair.append(el('dt','',label),el('dd','',value == null || value === '' ? '—' : String(value))); info.append(pair);
      });
      item.append(head,info); list.append(item);
    });
    more.hidden = filtered.length <= limit;
    download.disabled = !filtered.length;
  }
  async function load() {
    if (busy || stopped) return;
    if (!root.isConnected || $('pagetitle')?.textContent !== 'Team Activity') { stop(); return; }
    busy = true; refresh.disabled = true; feedback.textContent = 'Loading activity…';
    try {
      const sb = window.sb; if (!sb) throw Error('The data service is unavailable.');
      const logSources = sources.filter(source=>source[0] === 'activity_logs');
      const results = await Promise.allSettled(logSources.map(source => fetchSource(sb,source)));
      if (stopped || !root.isConnected) return;
      const errors = results.filter(result => result.status === 'rejected');
      rows = results.flatMap(result => result.status === 'fulfilled' ? result.value : []).sort((a,b) => millis(b.at)-millis(a.at));
      const unavailable = new Set(logSources.filter((_,i) => results[i].status === 'rejected').map(source => source[0]));
      const today = dayKey(Date.now()), todayRows = rows.filter(row => dayKey(row.at) === today);
      const active = new Set(todayRows.filter(row => row.source === 'activity_logs' && row.actor).map(row => row.actor));
      const summaryValues = [
        ['Activities Today',unavailable.size ? '-' : todayRows.length],
        ['Team Members Active Today',unavailable.size ? '-' : active.size],
        ['Recorded Actions',unavailable.size ? '-' : rows.length]
      ];
      summary.replaceChildren(...summaryValues.map(([label,value]) => {
        const card = el('article','ta-stat'); card.append(el('span','',label),el('strong','',String(value))); return card;
      }));
      feedback.textContent = errors.length ? 'Some records could not be loaded: ' + errors.map(e => e.reason.message).join('; ') : '';
      draw();
    } catch (error) { feedback.textContent = error.message || 'Activity could not be loaded.'; }
    finally { busy = false; refresh.disabled = false; }
  }
  search.oninput = type.onchange = period.onchange = () => { limit = 50; draw(); };
  more.onclick = () => { limit += 50; draw(); }; refresh.onclick = load; download.onclick = () => csv(filtered);
  timer = setInterval(() => { if (!root.isConnected || $('pagetitle')?.textContent !== 'Team Activity') stop(); else load(); },30000);
  load();
}

import {findProfile,staffBadge} from './staff-level.js';
import {listPublicVideos} from './public-video-manager.js';
import './workspace.css';
import {createOperationalNotice} from './operational-notice.js';
import {createAdminSummary} from './admin-summary.js';

let profile, workspace, home, refreshId, generation = 0;
const $ = id => document.getElementById(id);
if (!window.__myCasesNavListener) {
  window.__myCasesNavListener = true;
  window.addEventListener('afyalink-open-my-cases',()=>{
    document.querySelector('#appLayout .nav button[data-page="cases"]')?.click();
    setTimeout(()=>document.querySelector('[data-assignment="mine"]')?.click(),0);
  });
}
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
export async function prepareWorkspace(user) {
  const sb = window.sb;
  const layout = $('appLayout'); if (layout) layout.style.visibility = 'hidden';
  try { profile = sb ? await findProfile(sb,user.id) : null; }
  catch (error) { console.warn('Profile could not be loaded:',error.message); profile = null; }
  if (!profile || profile.approved !== true) {
    const gate=$('loginGate'),home=$('publicHomePanel'),login=$('loginPanel');
    if(gate&&home&&login){let pending=$('pendingApprovalPanel');if(!pending){pending=node('section','pending-approval-panel');pending.id='pendingApprovalPanel';pending.append(node('h1','','Pending approval'),node('p','','Your officer account is awaiting approval by an administrator. Dashboard access will be available after approval.'));const signout=node('button','btn','Sign out');signout.type='button';signout.onclick=()=>document.getElementById('logoutBtn')?.click();pending.append(signout);gate.querySelector('.login-card')?.append(pending)}home.hidden=true;login.hidden=true;pending.hidden=false;gate.hidden=false}
    if(layout){layout.hidden=true;layout.style.visibility=''}
    throw Error('Pending approval. Dashboard access is not available yet.');
  }
  workspace = ['admin','super_admin'].includes(profile?.role) ? 'admin' : 'officer';
  layout.dataset.workspace = workspace;
  const title = workspace === 'admin' ? 'Admin Dashboard' : 'Officer Dashboard';
  let label = layout.querySelector('.workspace-title');
  if (!label) { label = node('span','workspace-title'); layout.querySelector('.headidentity').append(label); }
  label.textContent = title;
  const eyebrow = layout.querySelector('.welcome .eyebrow');
  if (eyebrow) eyebrow.textContent = (profile?.county?.trim() || profile?.station?.trim() || 'Kisumu County') + ' · ' + title;
  const name = profile?.full_name || user.user_metadata?.full_name || user.email || 'Officer';
  $('headerOfficer').textContent = name;
  const avatar = $('headerAvatar');
  avatar.replaceChildren();
  const initials = name.trim().split(/[ @]/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
  avatar.textContent = initials || 'O';
  if (profile?.photo_url) {
    const image = node('img'); image.alt = ''; image.src = profile.photo_url;
    image.onload = () => avatar.replaceChildren(image);
  }
  layout.querySelector('.headuser .staff-level-badge')?.remove();
  $('headerOfficer').after(staffBadge(profile?.role || 'officer'));
  document.body.classList.add('has-staff-badge');
  const menu = layout.querySelector('.workspace-nav') || node('nav','nav workspace-nav');
  if (!menu.isConnected) layout.querySelector('#sidebar .nav').before(menu);
  menu.setAttribute('aria-label','Dashboard navigation');
  const items = workspace === 'admin' ? ['dashboard','help-requests','appointments','applications','officer-profiles','team-activity','announcements','officer-performance','team-chat','gallery','stories','workspace-videos','about','desk-status','reports','profile',...(profile?.role==='super_admin'?['backup']:[])] : ['dashboard','help-requests','appointments','team-chat','profile'];
  items.forEach(key=>{
    let button=layout.querySelector('.nav button[data-page="'+key+'"]');
    if(!button && ((workspace==='admin' && ['announcements','officer-performance'].includes(key)) || (workspace==='admin'&&profile?.role==='super_admin'&&key==='backup') || key==='team-chat')){
      const label=key==='announcements'?'Announcements':key==='officer-performance'?'Officer Performance':key==='backup'?'Backup':'Team Chat';
      button=node('button','');button.type='button';button.dataset.page=key;
      button.append(node('span','ico',key==='announcements'?'!':'▮'),document.createTextNode(label));
      button.onclick=()=>window.dispatchEvent(new CustomEvent('afyalink-dashboard-navigation',{detail:{page:key}}));
    }
    if(button) menu.append(button);
  });
  menu.querySelector('[data-assignment="all"]')?.replaceChildren('All Cases');
  menu.querySelector('[data-assignment="mine"]')?.replaceChildren('My Cases');
  layout.querySelectorAll('#sidebar .nav:not(.workspace-nav)').forEach(nav=>nav.classList.add('legacy-nav'));
  const path = '/' + workspace;
  if (location.pathname.replace(/\/+$/,'') !== path)
    history.replaceState(history.state,'',path + '#dashboard');
  if (!home || !home.isConnected) {
    home = node('section','workspace-home'); home.id = 'workspaceHome'; home.hidden = true;
    layout.querySelector('.content .welcome').after(home);
  }
  layout.style.visibility = '';
  return profile;
}
async function countOnDuty() {
  let total = 0;
  for (let offset = 0; ; offset += 1000) {
    const {data,error} = await window.sb.from('officer_profiles').select('id,is_on_duty').eq('is_on_duty',true).order('id').range(offset,offset+999);
    if (error) throw error;
    const rows = data || []; total += rows.length;
    if (rows.length < 1000) return total;
  }
}
function dayString() {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get = type => parts.find(p=>p.type===type).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
async function count(table, configure) {
  let query = window.sb.from(table).select(table === 'activity_logs' ? 'created_at' : table === 'officer_profiles' ? 'id' : 'status',{count:'exact',head:true});
  if (configure) query = configure(query);
  const {count,error} = await query;
  if (error) throw error;
  return count ?? 0;
}
export function renderWorkspaceHome(show) {
  clearInterval(refreshId); generation++;
  if (!home) return;
  home.hidden = !show;
  if (!show) return;
  $('pagetitle').textContent = workspace === 'admin' ? 'Admin Dashboard' : 'Officer Dashboard';
  const cards = workspace === 'admin' ? [
    ['Total Help Requests','✉'],['Open Requests','◷'],['Appointments Today','▦'],
    ['Pending Applications','▤'],['Officers On Duty','●'],['Activities Today','↗']
  ] : [['My Duty Status','●'],['Open Help Requests','✉'],['Appointments Today','▦'],['My Profile','♙']];
  const grid = node('div','workspace-cards');
  const values = cards.map(([label,icon]) => {
    const card = node('article','workspace-card');
    const top = node('div','workspace-card-top');
    top.append(node('span','workspace-icon',icon),node('span','',label));
    const value = node('strong','workspace-value','…'); card.append(top,value); grid.append(card); return value;
  });
  const upload = node('button','btn primary workspace-upload','Case Upload'); upload.type='button';
  upload.onclick=()=>document.querySelector('#sidebar [data-action="newcase"]')?.click();
  const summary = workspace === 'admin' ? createAdminSummary() : null;
  const notice = workspace === 'admin' ? createOperationalNotice() : null;
  let myCasesCard = null;
  if (workspace === 'officer') {
    myCasesCard = node('button','workspace-my-cases'); myCasesCard.type = 'button';
    myCasesCard.innerHTML = '<span class="workspace-my-cases-title">My Cases</span><strong><span data-my-pending>0</span> pending</strong><span class="workspace-my-cases-overdue"><b data-my-overdue>0</b> overdue</span><span class="workspace-my-cases-link">Open My Cases →</span>';
    myCasesCard.onclick = () => window.dispatchEvent(new CustomEvent('afyalink-open-my-cases'));
  }
  home.replaceChildren(...(summary ? [summary.root] : []),...(notice ? [notice.card] : []),grid,...(myCasesCard ? [myCasesCard] : []),upload);
  const load = async () => {
    summary?.refresh();
    notice?.refresh();
    const version = ++generation, day = dayString(), start = day+'T00:00:00+03:00';
    const end = new Date(Date.parse(start)+86400000).toISOString();
    const open = () => count('help_requests',q=>q.in('status',['New','Called']));
    const appointments = () => count('appointments',q=>q.eq('preferred_date',day));
    const tasks = workspace === 'admin' ? [
      ()=>count('help_requests'),open,appointments,()=>count('job_applications',q=>q.eq('status','Applied')),
      countOnDuty,()=>count('activity_logs',q=>q.gte('created_at',start).lt('created_at',end))
    ] : [
      ()=>Promise.resolve(profile ? (profile.is_on_duty ? 'On duty' : 'Off duty') : 'Not set'),open,appointments,
      ()=>Promise.resolve(profile ? Math.round(['full_name','job_title','station','phone','whatsapp','photo_url','bio','skills','languages','shift'].filter(k=>Array.isArray(profile[k]) ? profile[k].length : Boolean(String(profile[k] || '').trim())).length*10)+'% complete' : 'Not completed')
    ];
    const results = await Promise.allSettled(tasks.map(fn=>Promise.resolve().then(fn)));
    if (version !== generation || home.hidden) return;
    results.forEach((result,i)=>{ values[i].textContent = result.status === 'fulfilled' ? String(result.value) : 'Unavailable'; });
    if (myCasesCard) {
      try {
        const officerId = profile?.user_id || profile?.id;
        if (!officerId) throw new Error('Officer profile is unavailable.');
        const {data,error} = await window.sb.from('cases').select('status,created_at,updated_at')
          .eq('assigned_to',officerId).in('status',['Received','In Progress','Ready for Collection']);
        if (error) throw error;
        const rows = data || [], now = Date.now();
        const overdue = rows.filter(c=>['Received','In Progress'].includes(c.status)).filter(c=>{
          const updated = Date.parse(c.updated_at || ''), created = Date.parse(c.created_at || '');
          const at = Number.isFinite(updated) ? updated : created;
          return Number.isFinite(at) && Math.floor((now-at)/86400000) >= 7;
        }).length;
        myCasesCard.querySelector('[data-my-pending]').textContent = rows.length;
        myCasesCard.querySelector('[data-my-overdue]').textContent = overdue;
      } catch (error) { console.warn('My case counts could not be loaded:',error.message); }
    }
  };
  load(); refreshId = setInterval(load,30000);
}
export async function renderWorkspaceVideos() {
  if ($('pagetitle')?.textContent !== 'Videos') return;
  $('otherTitle').textContent = 'Videos'; $('otherText').hidden = true;
  const container = $('otherStats'); container.replaceChildren(node('p','','Loading videos…'));
  try {
    const rows = await listPublicVideos();
    if ($('pagetitle')?.textContent !== 'Videos') return;
    const grid = node('div','public-video-list');
    rows.filter(row=>row.video_url).forEach(row=>{
      const card = node('article','public-video-card');
      const video = node('video'); video.controls = true; video.playsInline = true; video.preload = 'none'; video.src = row.video_url;
      card.append(node('h2','',row.title || 'Public video'),video);
      if (row.caption) card.append(node('p','',row.caption));
      grid.append(card);
    });
    container.replaceChildren(grid.childElementCount ? grid : node('p','','No videos at this time.'));
  } catch (error) {
    if ($('pagetitle')?.textContent !== 'Videos') return;
    const retry = node('button','btn','Retry'); retry.onclick = renderWorkspaceVideos;
    container.replaceChildren(node('p','',error.message || 'Videos could not be loaded.'),retry);
  }
}

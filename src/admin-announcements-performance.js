import './admin-announcements-performance.css';

const $=id=>document.getElementById(id);
const node=(tag,cls='',text='')=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==''&&text!=null)el.textContent=text;return el};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const typeOptions=['General','Urgent','Meeting','System'];
const announcementDismissPrefix='afyalink-announcement-dismissed-';
let currentAnnouncementId='',announcementTimer=null;

function nairobiDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function bannerHost(){const layout=$('appLayout'),content=layout?.querySelector('.content');if(!content)return null;let host=$('officerAnnouncementBanner');if(!host){host=node('div');host.id='officerAnnouncementBanner';content.prepend(host)}return host}
async function client(){for(let i=0;i<200&&!window.sb;i++)await new Promise(resolve=>setTimeout(resolve,50));if(!window.sb)throw Error('Supabase is unavailable.');return window.sb}
function clearDismissals(){try{for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith(announcementDismissPrefix))sessionStorage.removeItem(key)}}catch{}}
async function refreshBanner(){
  const layout=$('appLayout'),host=bannerHost();if(!host||layout?.hidden)return;
  try{
    const sb=await client(),today=nairobiDate();
    const {data,error}=await sb.from('announcements').select('id,title,message,type,expires_at,active,created_at')
      .eq('active',true).or('expires_at.is.null,expires_at.gte.'+today).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(error)throw error;
    const row=data;
    if(!row){host.replaceChildren();currentAnnouncementId='';return}
    const {data:{user}}=await sb.auth.getUser();
    const key=announcementDismissPrefix+(user?.id||'officer')+'-'+row.id;
    if(sessionStorage.getItem(key)){host.replaceChildren();currentAnnouncementId=row.id;return}
    currentAnnouncementId=row.id;
    const banner=node('section','officer-announcement officer-announcement-'+String(row.type||'General').toLowerCase());
    banner.setAttribute('role','status');
    const copy=node('div','officer-announcement-copy');copy.append(node('strong','',row.title),node('p','',row.message));
    const dismiss=node('button','officer-announcement-dismiss','Dismiss');dismiss.type='button';dismiss.onclick=()=>{try{sessionStorage.setItem(key,'1')}catch{}host.replaceChildren()};
    banner.append(copy,dismiss);host.replaceChildren(banner);
  }catch(error){if(currentAnnouncementId)host?.replaceChildren();console.warn('Announcement banner could not load:',error.message)}
}

function setupAnnouncementBanner(){
  const layout=$('appLayout');if(!layout)return;
  const check=()=>{if(!layout.hidden){refreshBanner();if(!announcementTimer)announcementTimer=setInterval(()=>{if(!layout.hidden)refreshBanner()},30000)}};
  new MutationObserver(check).observe(layout,{attributes:true,attributeFilter:['hidden']});check();
  client().then(sb=>{sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){clearDismissals();bannerHost()?.replaceChildren();currentAnnouncementId=''}else if(event==='SIGNED_IN')refreshBanner()})}).catch(()=>{});
}

function mountAdminAnnouncementPage(container){
  if($('appLayout')?.dataset.workspace!=='admin')return denied(container);
  const page=node('section','announcement-admin-page'),heading=node('h2','','Announcements');
  const form=node('form','announcement-form');form.id='announcementForm';
  const title=node('input');title.required=true;title.maxLength=160;title.placeholder='Announcement title';
  const message=node('textarea');message.required=true;message.rows=4;message.maxLength=4000;message.placeholder='Message for officers';
  const type=node('select');typeOptions.forEach(value=>{const option=node('option','',value);option.value=value;type.append(option)});
  const expiry=node('input');expiry.type='date';expiry.min=nairobiDate();
  const activeLabel=node('label','announcement-active');const active=node('input');active.type='checkbox';active.checked=true;activeLabel.append(active,node('span','','Active'));
  const feedback=node('p','announcement-feedback');feedback.setAttribute('role','status');
  const id=node('input');id.type='hidden';
  const save=node('button','btn primary','Create announcement');save.type='submit';
  const cancel=node('button','btn','Cancel edit');cancel.type='button';cancel.hidden=true;
  const titleField=node('label','announcement-field');titleField.append(node('span','','Title'),title);
  const messageField=node('label','announcement-field');messageField.append(node('span','','Message'),message);
  const typeField=node('label','announcement-field');typeField.append(node('span','','Type'),type);
  const expiryField=node('label','announcement-field');expiryField.append(node('span','','Expiry date (optional)'),expiry);
  const actions=node('div','announcement-actions');actions.append(activeLabel,save,cancel);
  form.append(id,titleField,messageField,typeField,expiryField,actions,feedback);
  const list=node('div','announcement-list');
  page.append(heading,form,node('h3','announcement-list-heading','Recent announcements'),list);
  container.replaceChildren(page);
  const reset=()=>{form.reset();id.value='';active.checked=true;save.textContent='Create announcement';cancel.hidden=true;feedback.textContent=''};
  cancel.onclick=reset;
  async function load(){
    list.replaceChildren(node('p','announcement-muted','Loading announcements…'));
    try{
      const sb=await client();const {data,error}=await sb.from('announcements').select('id,title,message,type,expires_at,active,created_at').order('created_at',{ascending:false});
      if(error)throw error;
      list.replaceChildren();
      (data||[]).forEach(row=>{
        const card=node('article','announcement-admin-card announcement-admin-'+String(row.type).toLowerCase());
        const header=node('div','announcement-admin-header');header.append(node('h4','',row.title),node('span','announcement-type',row.type));
        const expiryText=row.expires_at?'Expires '+row.expires_at:'No expiry date';
        card.append(header,node('p','',row.message),node('small','announcement-muted',(row.active?'Active':'Inactive')+' · '+expiryText+' · '+new Date(row.created_at).toLocaleString()));
        const edit=node('button','btn','Edit');edit.type='button';edit.onclick=()=>{id.value=row.id;title.value=row.title;message.value=row.message;type.value=row.type;expiry.value=row.expires_at||'';active.checked=row.active;save.textContent='Save changes';cancel.hidden=false;form.scrollIntoView({behavior:'smooth',block:'start'})};
        card.append(edit);list.append(card);
      });
      if(!(data||[]).length)list.append(node('p','announcement-muted','No announcements yet.'));
    }catch(error){list.replaceChildren(node('p','announcement-error',error.message||'Announcements could not be loaded. Run the announcements migration first.'))}
  }
  form.onsubmit=async event=>{
    event.preventDefault();save.disabled=true;feedback.textContent='Saving announcement…';
    try{
      const sb=await client(),{data:{user}}=await sb.auth.getUser();
      const values={title:title.value.trim(),message:message.value.trim(),type:type.value,expires_at:expiry.value||null,active:active.checked,updated_at:new Date().toISOString()};
      const result=id.value?await sb.from('announcements').update(values).eq('id',id.value):await sb.from('announcements').insert({...values,created_by:user?.id||null});
      if(result.error)throw result.error;
      feedback.textContent=id.value?'Announcement updated.':'Announcement created.';reset();await load();await refreshBanner();
    }catch(error){feedback.textContent=error.message||'Announcement could not be saved.'}
    finally{save.disabled=false}
  };
  load();
}

function periodBounds(period){
  const now=new Date(),today=nairobiDate();if(period==='all')return null;
  const [year,month,day]=today.split('-').map(Number);let start=Date.parse(`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}T00:00:00+03:00`);
  if(period==='month')start=Date.parse(`${year}-${String(month).padStart(2,'0')}-01T00:00:00+03:00`);
  if(period==='week'){const weekday=new Date(start).getUTCDay();start-=((weekday+6)%7)*86400000;}
  return start;
}
function inPeriod(value,start){const time=Date.parse(value||'');return !start||(Number.isFinite(time)&&time>=start)}
function dateAgo(value,now=Date.now()){const parsed=Date.parse(value||'');return Number.isFinite(parsed)&&Math.floor((now-parsed)/86400000)>=7}
async function readRows(sb,table,columns,configure){const rows=[];for(let offset=0;;offset+=1000){const {data,error}=await configure(sb.from(table).select(columns)).range(offset,offset+999);if(error)throw error;const page=data||[];rows.push(...page);if(page.length<1000)return rows}}
function officerAvatar(row){const wrap=node('span','performance-avatar');const initials=String(row.full_name||'Officer').trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase();wrap.textContent=initials;if(row.photo_url){const image=node('img');image.src=row.photo_url;image.alt='';image.loading='lazy';image.onload=()=>wrap.replaceChildren(image);wrap.append(image)}return wrap}
async function renderPerformance(container){
  if($('appLayout')?.dataset.workspace!=='admin')return denied(container);
  const page=node('section','performance-page');page.append(node('h2','','Officer Performance'));
  const controls=node('div','performance-controls'),period=node('select','select');
  [['week','This Week'],['month','This Month'],['all','All Time']].forEach(([value,label])=>{const option=node('option','',label);option.value=value;period.append(option)});
  controls.append(period);const feedback=node('p','performance-feedback');const tableWrap=node('div','performance-table-wrap');page.append(controls,feedback,tableWrap);container.replaceChildren(page);
  async function load(){
    feedback.textContent='Loading performance…';tableWrap.replaceChildren();
    try{
      const sb=await client();let officers;
      try{officers=await readRows(sb,'officer_profiles','id,user_id,full_name,job_title,photo_url,officer_code,approved',q=>q.eq('approved',true).order('full_name'))}
      catch(error){if(!/officer_code|column/i.test(error.message||''))throw error;officers=await readRows(sb,'officer_profiles','id,user_id,full_name,job_title,photo_url,approved',q=>q.eq('approved',true).order('full_name'))}
      let cases,hasResolvedAt=true;
      try{cases=await readRows(sb,'cases','id,assigned_to,assigned_at,status,created_at,updated_at,resolved_at',q=>q.order('created_at',{ascending:false}))}
      catch(error){if(!/resolved_at|column/i.test(error.message||''))throw error;hasResolvedAt=false;cases=await readRows(sb,'cases','id,assigned_to,assigned_at,status,created_at,updated_at',q=>q.order('created_at',{ascending:false}))}
      const start=periodBounds(period.value),now=Date.now();
      const records=officers.map(officer=>{
        const ids=new Set([officer.user_id,officer.id].filter(Boolean).map(String));
        const related=cases.filter(c=>ids.has(String(c.assigned_to)));
        const assigned=related.filter(c=>inPeriod(c.assigned_at||c.created_at,start));
        const resolved=related.filter(c=>c.status==='Resolved'&&inPeriod(c.resolved_at||c.updated_at,start));
        const pending=assigned.filter(c=>['Received','In Progress','Ready for Collection'].includes(c.status));
        const overdue=pending.filter(c=>['Received','In Progress'].includes(c.status)&&dateAgo(c.updated_at||c.created_at,now));
        const resolvable=hasResolvedAt?resolved.filter(c=>Number.isFinite(Date.parse(c.created_at||''))&&Number.isFinite(Date.parse(c.resolved_at||''))):[];
        const average=resolvable.length?resolvable.reduce((sum,c)=>sum+(Date.parse(c.resolved_at)-Date.parse(c.created_at))/86400000,0)/resolvable.length:null;
        return {...officer,assigned:assigned.length,resolved:resolved.length,pending:pending.length,overdue:overdue.length,average};
      }).sort((a,b)=>b.resolved-a.resolved||a.full_name.localeCompare(b.full_name));
      feedback.textContent='';
      if(!records.length){tableWrap.append(node('p','performance-feedback','No approved officers found.'));return}
      const maximum=Math.max(1,...records.map(row=>row.resolved));
      const table=node('table','performance-table'),thead=node('thead'),head=node('tr');
      ['Officer','Cases assigned','Resolved','Pending','Overdue','Average days to resolve'].forEach(label=>head.append(node('th','',label)));
      thead.append(head);const tbody=node('tbody');
      records.forEach(row=>{
        const tr=node('tr');const officer=node('td','performance-person');officer.append(officerAvatar(row));
        const who=node('span','performance-name');who.append(node('strong','',row.full_name||'Officer'),node('small','',row.officer_code||'Officer ID not available'),node('small','',row.job_title||''));officer.append(who);
        const resolvedCell=node('td','performance-resolved');resolvedCell.append(node('strong','',String(row.resolved)));
        const track=node('span','performance-bar-track'),bar=node('i','performance-bar');bar.style.width=(row.resolved/maximum*100)+'%';track.append(bar);resolvedCell.append(track);
        tr.append(officer,node('td','',String(row.assigned)),resolvedCell,node('td','',String(row.pending)),node('td','performance-overdue',String(row.overdue)),node('td','',row.average==null?'—':row.average.toFixed(1)+' days'));
        tbody.append(tr);
      });
      table.append(thead,tbody);tableWrap.append(table);
      if(!hasResolvedAt)feedback.textContent='Average days to resolve is unavailable because resolved_at is not present in case data.';
    }catch(error){feedback.textContent=error.message||'Officer performance could not be loaded.'}
  }
  period.onchange=load;await load();
}

function denied(container){
  container.replaceChildren(node('h2','','Access Denied'),node('p','','Access Denied. Your role does not allow this page.'));
  const back=node('button','btn','Back');back.type='button';back.onclick=()=>document.querySelector('.workspace-nav [data-page="dashboard"]')?.click();container.append(back);
}
function openCurrentPage(){
  const hash=location.hash.slice(1).split('?')[0],layout=$('appLayout');if(layout?.hidden)return;
  const page=hash==='announcements'?'announcements':hash==='officer-performance'?'officer-performance':'';if(!page)return;
  const title=$('pagetitle'),container=$('otherStats');if(!title||!container)return;
  const nextTitle=page==='announcements'?'Announcements':'Officer Performance';
  if(title.textContent!==nextTitle)title.textContent=nextTitle;
  $('pageintro').textContent=page==='announcements'?'Create and manage officer announcements.':'Review real casework performance for approved officers.';
  $('otherTitle').textContent=title.textContent;$('otherText').hidden=true;
  if(page==='announcements')mountAdminAnnouncementPage(container);else renderPerformance(container);
}
function ensureMenuItems(){
  const nav=document.querySelector('#sidebar .nav');if(!nav)return;
  [['announcements','!','Announcements'],['officer-performance','▮','Officer Performance']].forEach(([page,icon,label])=>{
    if(nav.querySelector('[data-page="'+page+'"]'))return;
    const button=node('button');button.dataset.page=page;button.append(node('span','ico',icon),document.createTextNode(label));nav.append(button);
  });
}
function init(){ensureMenuItems();setupAnnouncementBanner();const heading=$('pagetitle');if(heading)new MutationObserver(openCurrentPage).observe(heading,{childList:true,subtree:true,characterData:true});window.addEventListener('hashchange',openCurrentPage);window.addEventListener('popstate',openCurrentPage);}
init();

import './officer-profiles.css';
import {findProfile,staffBadge} from './staff-level.js';
import {saveCsv,csvDate} from './case-export.js';

const $ = id => document.getElementById(id);
const titles = ['Registration Officer','Customer Care Officer','Data Entry Officer','Field Mobilizer','ICT Support Officer','Team Leader','Volunteer'];
const languages = ['English','Kiswahili','Dholuo','Other'];
const shifts = ['Day','Night','Rotating','24/7 On Call'];
const columns = 'id,user_id,role,full_name,job_title,station,phone,whatsapp,photo_url,bio,skills,languages,shift,is_on_duty,approved,is_admin,created_at,updated_at';
const publicColumns = 'full_name,job_title,station,phone,whatsapp,photo_url,bio,languages,is_on_duty,approved';
let currentUser = null, admin = false, layoutObserver, presenceTimer, lastSeenAvailable = false;
function el(tag, cls = '', text = '') {
  const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n;
}
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve,50));
  if (!window.sb) throw Error('Profile service unavailable. Please reload.'); return window.sb;
}
function isPage(title) { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === title; }
function message(node, text, error = false) { node.textContent = text; node.classList.toggle('op-error',error); }
function btn(text, cls = 'btn') { const n = el('button',cls,text); n.type = 'button'; return n; }
function field(label, input) { const n = el('label','op-field'); n.append(el('span','',label),input); return n; }
function input(type = 'text') { const n = el('input'); n.type = type; return n; }
function select(values, placeholder) {
  const n = el('select'); if (placeholder) { const o = el('option','',placeholder); o.value = ''; n.append(o); }
  values.forEach(value => { const o = el('option','',value); o.value = value; n.append(o); }); return n;
}
function languageList(value) {
  return Array.isArray(value) ? value : String(value || '').split(',').map(v => v.trim()).filter(Boolean);
}
function phone254(value) {
  let n = String(value || '').replace(/\D/g,'');
  if (n.startsWith('0')) n = '254' + n.slice(1);
  if (/^[17]\d{8}$/.test(n)) n = '254' + n;
  return /^254[17]\d{8}$/.test(n) ? n : '';
}
function avatar(profile) {
  const n = el('div','op-avatar');
  const initials = (profile.full_name || 'Officer').trim().split(/\s+/).slice(0,2).map(v => v[0]).join('').toUpperCase();
  const fallback = el('span','',initials); n.append(fallback);
  if (profile.photo_url) {
    const image = el('img'); image.alt = ''; image.src = profile.photo_url; image.loading = 'lazy';
    image.onload = () => { fallback.hidden = true; }; image.onerror = () => { image.remove(); fallback.hidden = false; }; n.append(image);
  }
  return n;
}
function dutyBadge(on) {
  const n = el('span','op-duty' + (on ? ' on' : ''));
  n.append(el('span','op-dot'),document.createTextNode(on ? 'On Duty Now' : 'Off Duty')); return n;
}
function approvalBadge(approved) { return el('span','op-approval' + (approved ? ' approved' : ''),approved ? 'Approved - Visible to Citizens' : 'Pending Approval'); }
function adminMenu() {
  for (const id of ['officerProfilesNav','teamActivityNav']) { const item = $(id); if (item) item.hidden = !admin; }
}
function stop() { clearInterval(presenceTimer); presenceTimer = null; currentUser = null; admin = false; lastSeenAvailable = false; adminMenu(); }
async function ownProfile(user) {
  const sb = await client(); return findProfile(sb,user.id,columns);
}
async function refreshAdmin() {
  const user = currentUser; if (!user) return;
  try { const row = await ownProfile(user); if (currentUser?.id !== user.id) return; admin = row?.is_admin === true; adminMenu(); }
  catch { if (currentUser?.id === user.id) { admin = false; adminMenu(); } }
}
export function startPresence(user) {
  stop(); currentUser = user;
  const layout = $('appLayout');
  if (!layoutObserver && layout) {
    layoutObserver = new MutationObserver(() => { if (layout.hidden) stop(); });
    layoutObserver.observe(layout,{attributes:true,attributeFilter:['hidden']});
  }
  refreshAdmin();
  // Older installations may still have a last_seen_at column.
  async function heartbeat() {
    if (!currentUser || layout?.hidden) return;
    try {
      const sb = await client();
      const { data, error } = await sb.from('officer_profiles').select('*').eq('user_id',currentUser.id).maybeSingle();
      if (!error && data && Object.prototype.hasOwnProperty.call(data,'last_seen_at')) {
        lastSeenAvailable = true;
        await sb.from('officer_profiles').update({last_seen_at:new Date().toISOString()}).eq('user_id',currentUser.id);
      }
    } catch {}
    if (isPage('Officers')) renderDirectory($('otherStats'));
  }
  heartbeat(); presenceTimer = setInterval(heartbeat,30000);
}
export function renderOfficerPage(page) {
  const title = page === 'profile' ? 'My Profile' : page === 'officer-profiles' ? 'Officer Profiles' : page === 'team-activity' ? 'Team Activity' : 'Officers';
  if (!isPage(title)) return;
  $('otherTitle').textContent = title; $('otherText').hidden = true;
  const container = $('otherStats'); container.replaceChildren();
  if (page === 'profile') renderProfile(container);
  else if (page === 'officer-profiles' || page === 'team-activity') renderAdmin(container, page === 'team-activity');
  else renderDirectory(container);
}
async function renderProfile(container) {
  container.append(el('p','op-message','Loading profile.'));
  try {
    const sb = await client(); const { data: auth, error: authError } = await sb.auth.getUser();
    if (authError || !auth?.user) throw Error('Sign in again to edit your profile.');
    const user = auth.user; let profile = await ownProfile(user);
    if (!isPage('My Profile')) return;
    const form = el('form','op-form'), notice = el('div','op-profile-notice');
    const badge = approvalBadge(profile?.approved === true); notice.append(badge);
    if (profile?.officer_code) notice.append(el('p','op-officer-code','Officer ID: '+profile.officer_code));
    if (!profile) notice.append(el('p','','Complete your profile to appear on the Afyalink team page after approval.'));
    const photo = el('div','op-photo'); const preview = el('div'); preview.append(avatar(profile || {}));
    const file = input('file'); file.accept = 'image/jpeg,image/png,image/webp';
    photo.append(preview,field('Profile Photo',file));
    let previewUrl;
    file.onchange = () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const selected = file.files?.[0];
      if (selected && ['image/jpeg','image/png','image/webp'].includes(selected.type) && selected.size <= 5*1024*1024) {
        previewUrl = URL.createObjectURL(selected); preview.replaceChildren(avatar({photo_url:previewUrl,full_name:name.value}));
      } else { previewUrl = null; preview.replaceChildren(avatar(profile || {})); }
    };
    const name = input(); name.required = true; name.maxLength = 150; name.value = profile?.full_name || '';
    const job = select(titles,'Select job title'); job.value = profile?.job_title || '';
    const station = input(); station.value = profile?.station || 'JOOTRH';
    const phone = input('tel'); phone.value = profile?.phone || '';
    const whatsapp = input('tel'); whatsapp.value = profile?.whatsapp || '';
    const bio = el('textarea'); bio.maxLength = 200; bio.value = profile?.bio || ''; bio.rows = 3;
    const counter = el('small','op-counter',bio.value.length + '/200'); bio.oninput = () => { counter.textContent = bio.value.length + '/200'; };
    const bioField = field('Short Bio',bio); bioField.append(counter);
    const skills = input(); skills.value = Array.isArray(profile?.skills) ? profile.skills.join(', ') : profile?.skills || '';
    const languageGroup = el('fieldset','op-languages'); languageGroup.append(el('legend','','Languages'));
    const checks = languages.map(lang => {
      const label = el('label'); const box = input('checkbox'); box.checked = languageList(profile?.languages).includes(lang);
      label.append(box,document.createTextNode(lang)); languageGroup.append(label); return [lang,box];
    });
    const shift = select(shifts,'Select usual shift'); shift.value = profile?.shift || '';
    const dutyLabel = el('label','op-duty-toggle'); const duty = input('checkbox'); duty.checked = profile?.is_on_duty === true;
    dutyLabel.append(duty,el('span','','I am on duty now'));
    const save = btn('Save profile','op-save'); save.type = 'submit';
    const feedback = el('p','op-message'); feedback.setAttribute('role','status');
    form.append(notice,photo,field('Full Name',name),field('Job Title',job),field('Station',station),field('Phone Number',phone),
      field('WhatsApp Number',whatsapp),bioField,field('Skills',skills),languageGroup,field('Usual Shift',shift),dutyLabel,save,feedback);
    container.replaceChildren(form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!name.value.trim()) { message(feedback,'Full name is required.',true); name.focus(); return; }
      const selected = file.files?.[0];
      if (selected && (!['image/jpeg','image/png','image/webp'].includes(selected.type) || selected.size > 5*1024*1024)) {
        message(feedback,'Choose a JPEG, PNG or WebP image under 5 MB.',true); return;
      }
      save.disabled = true; message(feedback,'Saving profile.');
      try {
        let photoUrl = profile?.photo_url || null;
        if (selected) {
          const ext = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[selected.type];
          const path = user.id + '/' + crypto.randomUUID() + '.' + ext;
          const { error } = await sb.storage.from('officer-photos').upload(path,selected,{contentType:selected.type});
          if (error) throw error; photoUrl = sb.storage.from('officer-photos').getPublicUrl(path).data.publicUrl;
        }
        const values = {full_name:name.value.trim(),job_title:job.value || null,station:station.value.trim() || 'JOOTRH',
          phone:phone.value.trim() || null,whatsapp:whatsapp.value.trim() || null,bio:bio.value.trim(),
          skills:skills.value.trim(),languages:checks.filter(([,box]) => box.checked).map(([lang]) => lang),
          shift:shift.value || null,is_on_duty:duty.checked,photo_url:photoUrl,updated_at:new Date().toISOString()};
        const query = profile ? sb.from('officer_profiles').update({...values,user_id:user.id}).eq('id',profile.id)
          : sb.from('officer_profiles').insert({...values,id:user.id,user_id:user.id,approved:false});
        const { error } = await query; if (error) throw error;
        profile = { ...(profile || {id:user.id}), ...values, user_id:user.id, approved:profile?.approved === true };
        badge.className = 'op-approval' + (profile.approved ? ' approved' : '');
        badge.textContent = profile.approved ? 'Approved - Visible to Citizens' : 'Pending Approval';
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        file.value = ''; preview.replaceChildren(avatar({full_name:values.full_name,photo_url:photoUrl}));
        message(feedback,'Profile saved.'); refreshAdmin(); refreshTeam();
      } catch (error) { message(feedback,error.message || 'Profile could not be saved.',true); }
      finally { save.disabled = false; }
    };
  } catch (error) { if (isPage('My Profile')) container.replaceChildren(el('p','op-message op-error',error.message || 'Profile could not be loaded.')); }
}
async function allProfiles(withPresence = false, withDevice = false) {
  const sb = await client(); let rows = [], deviceColumns = withDevice, codeColumn = true;
  for (let offset = 0; ; offset += 1000) {
    const selection = columns + (codeColumn ? ',officer_code' : '') + (deviceColumns ? ',device_id,last_device,last_seen_at' : withPresence && lastSeenAvailable ? ',last_seen_at' : '');
    const { data, error } = await sb.from('officer_profiles').select(selection).order('created_at',{ascending:false}).range(offset,offset+999);
    if (error && codeColumn && /officer_code|column/i.test(error.message || '')) { codeColumn = false; rows = []; offset = -1000; continue; }
    if (error && deviceColumns && ['42703','PGRST204'].includes(error.code)) { deviceColumns = false; rows = []; offset = -1000; continue; }
    if (error) throw error; rows.push(...(data || [])); if ((data || []).length < 1000) return rows;
  }
}
function profileHeading(profile) {
  const head = el('div','op-card-heading'), name=el('h3','',profile.full_name || 'Officer');
  if (profile.approved === true) { const verified=el('span','op-verified','✓'); verified.setAttribute('role','img'); verified.setAttribute('aria-label','Verified officer'); verified.title='Verified officer'; name.append(' ',verified); }
  head.append(avatar(profile),name,el('p','op-role',profile.job_title || ''),el('p','op-detail',profile.station || ''));
  if (profile.officer_code) head.append(el('p','op-officer-code','Officer ID: '+profile.officer_code));
  return head;
}
function online(row) {
  const seen = Date.parse(row.last_seen_at || ''); return Number.isFinite(seen) && seen <= Date.now() && Date.now() - seen <= 120000;
}
function seenLabel(row) {
  if (online(row)) return 'Online';
  const date = new Date(row.last_seen_at || '');
  return Number.isFinite(date.getTime()) ? 'Last seen: ' + new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(date) : 'Last seen: Never';
}
async function renderDirectory(container) {
  if (!container.childElementCount) container.append(el('p','op-message','Loading officers.'));
  try {
    const rows = await allProfiles(true); if (!isPage('Officers')) return;
    rows.sort((a,b) => lastSeenAvailable ? Number(online(b)) - Number(online(a)) || (Date.parse(b.last_seen_at) || 0) - (Date.parse(a.last_seen_at) || 0) : Number(b.is_on_duty === true) - Number(a.is_on_duty === true));
    const grid = el('div','op-grid'); rows.forEach(row => {
      const card = el('article','op-card'); card.append(profileHeading(row),dutyBadge(row.is_on_duty === true));
      if (lastSeenAvailable) card.append(el('p','op-detail',seenLabel(row)));
      if (row.phone) card.append(el('p','op-detail',row.phone)); grid.append(card);
    });
    container.replaceChildren(rows.length ? grid : el('p','op-message','No officer profiles found.'));
  } catch (error) { if (isPage('Officers')) container.replaceChildren(el('p','op-error',error.message)); }
}
async function renderAdmin(container, activity = false) {
  const pageTitle = activity ? 'Team Activity' : 'Officer Profiles';
  container.append(el('p','op-message','Loading officer profiles.'));
  try {
    if (!currentUser || (await ownProfile(currentUser))?.is_admin !== true) throw Error('Administrator access is required.');
    if (activity) {
      const { renderTeamActivity } = await import('./team-activity.js');
      if (isPage(pageTitle)) renderTeamActivity(container, () => $('officerProfilesNav')?.click());
      return;
    }
    let rows = (await allProfiles(false,true)).filter(row=>String(row.full_name || '').trim()); if (!isPage(pageTitle)) return;
    const filters = el('div','op-filters'), grid = el('div','op-grid'), feedback = el('p','op-message'); feedback.setAttribute('role','status');
    const exportButton = btn('Export Officers CSV');
    exportButton.onclick = async () => {
      exportButton.disabled = true; message(feedback,'Preparing export.');
      try {
        const sb = await client(), officers = [];
        for (let offset=0; ; offset+=1000) {
          const {data,error} = await sb.from('officer_profiles').select('full_name,role,station,county,phone,is_on_duty').order('full_name').range(offset,offset+999);
          if (error) throw error; const page = data || []; officers.push(...page); if (page.length<1000) break;
        }
        saveCsv('afyalink-officers-'+csvDate()+'.csv',[['Full name','Role','Station','County','Phone','On duty'],...officers.map(o=>[o.full_name,o.role,o.station,o.county,o.phone,o.is_on_duty ? 'Yes' : 'No'])]);
        message(feedback,'Officers CSV downloaded.');
      } catch(error) { message(feedback,error.message || 'Export failed.',true); }
      finally { exportButton.disabled = false; }
    };
    filters.append(exportButton);
    let filter = 'Pending';
    function draw() {
      filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b.textContent === filter)));
      const shown = rows.filter(row => filter === 'All' || (filter === 'Approved' ? row.approved === true : row.approved !== true));
      grid.replaceChildren();
      if (!shown.length) grid.append(el('p','op-message','No profiles in this filter.'));
      shown.forEach(row => {
        const card = el('article','op-card'); card.append(profileHeading(row),staffBadge(row.role),approvalBadge(row.approved === true));
        const device = el('div','op-device');
        const seen = Date.parse(row.last_seen_at || '');
        if (!row.last_device && !row.device_id && !Number.isFinite(seen)) device.append(el('p','op-detail','No device recorded yet'));
        else {
          device.append(el('p','op-detail','Device: ' + (row.last_device || 'Not recorded')),el('p','op-detail','Device code: ' + (row.device_id || 'Not recorded')),
            el('p','op-detail','Last seen: ' + (Number.isFinite(seen) ? new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}).format(seen) : 'Never')));
        }
        card.append(device);
        const actions = el('div','op-actions');
        async function change(values) {
          actions.querySelectorAll('button').forEach(b => { b.disabled = true; }); message(feedback,'Saving.');
          try {
            const sb = await client(); const { error } = await sb.from('officer_profiles').update({...values,updated_at:new Date().toISOString()}).eq('id',row.id);
            if (error) throw error; Object.assign(row,values); message(feedback,'Profile updated.'); draw(); refreshTeam();
          } catch (error) { message(feedback,error.message || 'Update failed.',true); actions.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
        }
        const approval = btn(row.approved ? 'Remove Approval' : 'Approve');
        approval.disabled = row.user_id === currentUser?.id;
        approval.onclick = () => {
          if (row.approved && !confirm('Remove approval for this officer?')) return;
          change({approved:!row.approved});
        };
        const duty = btn(row.is_on_duty ? 'Set Off Duty' : 'Set On Duty'); duty.onclick = () => change({is_on_duty:!row.is_on_duty});
        const edit = btn('Edit');
        edit.onclick = () => {
          const dialog = el('dialog','op-edit-dialog'), form = el('form','op-edit-form');
          const heading = el('h2','','Edit officer profile'); heading.id = 'op-edit-heading';
          dialog.setAttribute('aria-labelledby',heading.id);
          const fields = [['Full name','full_name'],['Job title','job_title'],['Station','station'],['Phone','phone']].map(([label,key])=>{
            const control = input(key === 'phone' ? 'tel' : 'text');
            control.value = row[key] || ''; if (key === 'full_name') control.required = true;
            return {key,control,wrapper:field(label,control)};
          });
          const role = el('p','op-detail','Staff level: ' + (row.role || 'Not set'));
          const status = el('p','op-message'); status.setAttribute('role','status');
          const buttons = el('div','op-actions'), save = btn('Save','op-save'), cancel = btn('Cancel');
          save.type = 'submit'; cancel.onclick = () => dialog.close();
          buttons.append(save,cancel); form.append(heading,...fields.map(f=>f.wrapper),role,status,buttons);
          dialog.append(form); document.body.append(dialog);
          dialog.addEventListener('close',()=>{dialog.remove();edit.focus();},{once:true});
          form.onsubmit = async event => {
            event.preventDefault();
            const values = Object.fromEntries(fields.map(({key,control})=>[key,control.value.trim() || null]));
            if (!values.full_name) { message(status,'Full name is required.',true); fields[0].control.focus(); return; }
            save.disabled = cancel.disabled = true; message(status,'Saving profile.');
            try {
              const sb = await client();
              const {error} = await sb.from('officer_profiles').update({...values,updated_at:new Date().toISOString()}).eq('id',row.id);
              if (error) throw error;
              Object.assign(row,values); dialog.close(); message(feedback,'Profile saved'); draw(); refreshTeam();
            } catch (error) { message(status,error.message || 'Profile could not be saved.',true); }
            finally { save.disabled = cancel.disabled = false; }
          };
          dialog.showModal(); fields[0].control.focus();
        };
        actions.append(edit,approval,duty); card.append(actions); grid.append(card);
      });
    }
    ['Pending','Approved','All'].forEach(value => { const b = btn(value); b.onclick = () => { filter = value; draw(); }; filters.append(b); });
    container.replaceChildren(filters,feedback,grid); draw();
  } catch (error) { if (isPage(pageTitle)) container.replaceChildren(el('p','op-error',error.message || 'Profiles could not be loaded.')); }
}
let teamSection, teamLink, teamRequest = 0;
async function refreshTeam() {
  if (!teamSection) return;
  const version = ++teamRequest;
  try {
    const sb = await client(); const rows = [];
    for (let offset = 0; ; offset += 1000) {
      let { data, error } = await sb.from('officer_profiles').select(publicColumns+',officer_code').eq('approved',true)
        .order('is_on_duty',{ascending:false}).range(offset,offset+999);
      if (error && /officer_code|column/i.test(error.message || '')) ({data,error}=await sb.from('officer_profiles').select(publicColumns).eq('approved',true)
        .order('is_on_duty',{ascending:false}).range(offset,offset+999));
      if (error) throw error; rows.push(...(data || [])); if ((data || []).length < 1000) break;
    }
    if (version !== teamRequest) return;
    const approved = rows.filter(row => row.is_on_duty === true).concat(rows.filter(row => row.is_on_duty !== true));
    teamSection.replaceChildren(); teamSection.hidden = !approved.length; if (teamLink) teamLink.hidden = !approved.length;
    if (!approved.length) return;
    teamSection.append(el('h2','','Meet the Afyalink Team'));
    const grid = el('div','op-grid');
    approved.forEach(row => {
      const card = el('article','op-card team-card'); card.append(profileHeading(row),dutyBadge(row.is_on_duty === true));
      if (row.languages) card.append(el('p','op-team-content',languageList(row.languages).join(', ')));
      if (row.bio) card.append(el('p','op-team-content',row.bio));
      const actions = el('div','op-actions');
      if (row.phone) { const call = el('a','btn','Call'); call.href = 'tel:' + String(row.phone).replace(/[^\d+]/g,''); actions.append(call); }
      const number = phone254(row.whatsapp);
      if (number) { const chat = el('a','btn','WhatsApp'); chat.href = 'https://wa.me/' + number; chat.target = '_blank'; chat.rel = 'noopener noreferrer'; actions.append(chat); }
      card.append(actions); grid.append(card);
    }); teamSection.append(grid);
  } catch { if (version === teamRequest) { teamSection.hidden = true; if (teamLink) teamLink.hidden = true; } }
}
function mountTeam() {
  const home = $('publicHomePanel'), footer = document.querySelector('.public-access-footer');
  if (!home || !footer || teamSection) return;
  teamSection = el('section','op-team'); teamSection.id = 'ourTeam'; teamSection.hidden = true; footer.before(teamSection);
  teamLink = el('a','','Our Team'); teamLink.href = '#ourTeam'; teamLink.hidden = true; footer.prepend(teamLink);
  refreshTeam();
  setInterval(() => { if (!$('loginGate')?.hidden && !$('publicHomePanel')?.hidden) refreshTeam(); },60000);
}
mountTeam();
if (!teamSection) {
  const observer = new MutationObserver(() => { mountTeam(); if (teamSection) observer.disconnect(); });
  observer.observe(document.body,{childList:true,subtree:true});
}

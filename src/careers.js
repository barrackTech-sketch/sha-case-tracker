import './careers.css';

const $ = id => document.getElementById(id);
const el = (tag, cls = '', text = '') => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== '') node.textContent = text;
  return node;
};
const positions = [
  ['Registration Officer', 'SHA, ID and birth certificate registration support'],
  ['Customer Care Officer', 'Receiving, guiding and assisting citizens'],
  ['Data Entry Officer', 'Records, data entry and follow-ups'],
  ['Field Mobilizer', 'Community outreach and sensitization'],
  ['ICT Support Officer', 'Systems, devices and technical support'],
  ['Volunteer / Intern', 'Learn and serve with the Afyalink team']
];
const statuses = ['Applied','Shortlisted','Interview','Practical Test','Offered','Hired','Rejected'];
const education = ['KCSE','Certificate','Diploma','Degree','Masters'];
const experience = ['None','Less than 1 year','1-2 years','3-5 years','5+ years'];
const bucket = 'application-docs';
const requiredMessage = 'This field is required.';
const nameFields = ['full_name','phone','email','county','sub_county','job_position','education_level','institution','experience_years','current_occupation','skills','languages','computer_skills','availability','can_work_shifts','cover_letter','referee_name','referee_phone'];
async function client() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The service is unavailable. Please reload.');
  return window.sb;
}
function button(text, primary = false) {
  const b = el('button', 'btn' + (primary ? ' primary' : ''), text); b.type = 'button'; return b;
}
function feedback(node, text, error = false) {
  node.textContent = text; node.classList.toggle('career-error', error);
}
function select(values, placeholder = '') {
  const input = el('select');
  if (placeholder) { const option = el('option', '', placeholder); option.value = ''; input.append(option); }
  values.forEach(value => { const option = el('option', '', value); option.value = value; input.append(option); });
  return input;
}
function phone254(value) {
  let n = String(value || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '254' + n.slice(1);
  if (/^[17]\d{8}$/.test(n)) n = '254' + n;
  return /^254[17]\d{8}$/.test(n) ? n : '';
}
function phoneVariants(value) {
  const n = phone254(value);
  return n ? [n, '+' + n, '0' + n.slice(3)] : [];
}
function dateText(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Nairobi', day:'numeric', month:'short', year:'numeric' }).format(new Date(value));
}
function interviewText(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Nairobi', day:'numeric', month:'long', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true }).format(new Date(value));
}
function localInterview(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  const date = new Date(Date.parse(value) + 3 * 3600000);
  return date.toISOString().slice(0, 16);
}
function reference() {
  const year = new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Nairobi', year:'numeric' }).format(new Date());
  const random = new Uint32Array(1); crypto.getRandomValues(random);
  return 'AFL-' + year + '-' + String(random[0] % 10000).padStart(4, '0');
}
function makeDialog(label) {
  const dialog = el('dialog', 'career-dialog'); dialog.setAttribute('aria-label', label);
  const close = button('Close'); close.classList.add('career-close'); close.onclick = () => dialog.close();
  const content = el('div', 'career-dialog-content'); dialog.append(close, content);
  const root = $('loginGate') || document.body; root.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once:true }); dialog.showModal();
  return { dialog, content };
}
function field(parent, label, input, required = false) {
  const wrap = el('label', 'career-field'); const title = el('span', '', label);
  const error = el('small', 'career-field-error'); error.setAttribute('aria-live', 'polite');
  input.required = required; wrap.append(title, input, error); parent.append(wrap);
  input.addEventListener('input', () => { error.textContent = ''; input.removeAttribute('aria-invalid'); });
  return { input, error, required };
}
function input(type = 'text') { const node = el('input'); node.type = type; return node; }
function validateFields(fields) {
  let first;
  fields.forEach(({ input:node, error, required }) => {
    let message = '';
    if (required && (node.type === 'checkbox' ? !node.checked : !String(node.value || '').trim())) message = requiredMessage;
    else if (node.type === 'email' && node.value && !node.validity.valid) message = 'Enter a valid email address.';
    else if (node.type === 'tel' && node.value && !phone254(node.value)) message = 'Enter a valid Kenyan phone number.';
    error.textContent = message; node.setAttribute('aria-invalid', String(Boolean(message))); if (message && !first) first = node;
  });
  if (first) { first.focus(); return false; } return true;
}
function checkField(parent, text, required = false) {
  const wrap = el('label', 'career-check'); const box = input('checkbox'); box.required = required;
  const error = el('small', 'career-field-error'); wrap.append(box, el('span', '', text), error); parent.append(wrap);
  return { input:box, error, required };
}
function stepTitle(text) { return el('h3', '', text); }
function openApplication(position = '') {
  const { dialog, content } = makeDialog('Job application');
  const heading = el('h2', '', 'Job Application'); const progress = el('div', 'career-progress');
  const stepLabel = el('strong'); const bar = el('div', 'career-bar'); const fill = el('span'); bar.append(fill); progress.append(stepLabel, bar);
  const form = el('form', 'career-form'); form.noValidate = true;
  const panels = Array.from({length:5}, () => el('section', 'career-step'));
  const fields = Array.from({length:5}, () => []);
  const add = (step, label, node, required = false) => { const f = field(panels[step], label, node, required); fields[step].push(f); return node; };
  panels[0].append(stepTitle('Personal Details'));
  const full = add(0,'Full Name',input(),true); full.autocomplete = 'name';
  const phone = add(0,'Phone Number',input('tel'),true); phone.autocomplete = 'tel';
  add(0,'Email',input('email')).autocomplete = 'email';
  const county = add(0,'County',input(),true); const subCounty = add(0,'Sub-County',input());
  panels[1].append(stepTitle('Position and Education'));
  const job = add(1,'Position Applying For',select(positions.map(p => p[0]), 'Select a position'),true);
  if (positions.some(p => p[0] === position)) job.value = position;
  add(1,'Highest Education Level',select(education,'Select education level'));
  const institution = add(1,'Institution',input()); const year = add(1,'Year Completed',input('number'));
  year.min = '1900'; year.max = String(new Date().getFullYear());
  panels[2].append(stepTitle('Experience and Skills'));
  add(2,'Years of Experience',select(experience,'Select experience'));
  add(2,'Current Occupation',input());
  const skills = el('textarea'); skills.rows = 3; add(2,'Skills',skills);
  const languageGroup = el('fieldset', 'career-group'); languageGroup.append(el('legend', '', 'Languages Spoken'));
  const languages = ['English','Kiswahili','Dholuo','Other'].map(language => [language, checkField(languageGroup, language).input]); panels[2].append(languageGroup);
  add(2,'Computer Skills',select(['None','Basic','Intermediate','Advanced'],'Select computer skills'));
  add(2,'Availability',select(['Immediately','Within 2 weeks','Within 1 month'],'Select availability'));
  add(2,'Can you work night and weekend shifts?',select(['Yes','No'],'Select an answer'));
  panels[3].append(stepTitle('Documents'), el('p', 'career-muted', 'PDF or image files, up to 5 MB each.'));
  const documents = {};
  [['cv_url','Upload CV',true],['certificate_url','Upload Certificate',false]].forEach(([key,label,required]) => {
    const file = input('file'); file.accept = 'application/pdf,image/*';
    const f = field(panels[3],label,file,required); fields[3].push(f);
    const state = el('small','career-upload-state'); f.input.parentElement.append(state);
    documents[key] = { input:file, state, file:null, url:'' };
    file.addEventListener('change', () => {
      const selected = file.files?.[0]; state.textContent = ''; f.error.textContent = '';
      if (selected && (!(selected.type === 'application/pdf' || selected.type.startsWith('image/')) || selected.size > 5 * 1024 * 1024)) {
        file.value = ''; f.error.textContent = 'Choose a PDF or image up to 5 MB.'; file.setAttribute('aria-invalid','true'); return;
      }
      if (selected) state.textContent = selected.name + (selected === documents[key].file ? ' ✓ Uploaded' : ' — Ready to upload');
    });
  });
  panels[4].append(stepTitle('Cover Letter and Declaration'));
  const letter = el('textarea'); letter.rows = 5; add(4,'Why do you want to join Afyalink?',letter,true);
  add(4,'Referee Name',input()); add(4,'Referee Phone',input('tel'));
  const declarations = el('fieldset','career-group'); declarations.append(el('legend','','Declaration'));
  ['I confirm the information provided is true and correct','I consent to background and document verification','I understand Afyalink never charges any fee for job applications'].forEach(text => fields[4].push(checkField(declarations,text,true)));
  panels[4].append(declarations);
  const message = el('p','career-feedback'); message.setAttribute('role','status');
  const actions = el('div','career-actions'); const back = button('Back'), next = button('Next',true);
  const submit = button('Submit Application',true); submit.type = 'submit';
  actions.append(back,next,submit); form.append(...panels,message,actions); content.append(heading,progress,form);
  let step = 0, busy = false;
  function draw() {
    panels.forEach((panel,i) => { panel.hidden = i !== step; });
    stepLabel.textContent = 'Step ' + (step + 1) + ' of 5'; fill.style.width = ((step + 1) * 20) + '%';
    back.hidden = step === 0; next.hidden = step === 4; submit.hidden = step !== 4;
  }
  async function uploadDocuments() {
    const sb = await client();
    for (const [key, doc] of Object.entries(documents)) {
      const file = doc.input.files?.[0]; if (!file || (doc.file === file && doc.url)) continue;
      doc.state.textContent = 'Uploading ' + file.name + '…';
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
      const path = crypto.randomUUID() + '/' + safeName;
      const { error } = await sb.storage.from(bucket).upload(path,file,{ contentType:file.type });
      if (error) { doc.state.textContent = 'Upload failed: ' + error.message; throw error; }
      // The bucket is private. Store the object path and mint a signed URL
      // only when an authorised officer opens the document.
      doc.url = path; doc.file = file;
      doc.state.textContent = file.name + ' ✓ Uploaded';
    }
  }
  async function advance() {
    if (busy || !validateFields(fields[step])) return;
    if (step === 1 && year.value && (!year.validity.valid || !/^\d{4}$/.test(year.value))) {
      year.parentElement.querySelector('small').textContent = 'Enter a valid completion year.'; year.focus(); return;
    }
    if (step === 3) {
      busy = true; next.disabled = back.disabled = true; feedback(message,'Uploading documents…');
      try { await uploadDocuments(); } catch (error) { feedback(message,error.message || 'Document upload failed.',true); return; }
      finally { busy = false; next.disabled = back.disabled = false; }
    }
    step++; feedback(message,''); draw(); content.scrollTop = 0; dialog.scrollTop = 0;
  }
  next.onclick = advance; back.onclick = () => { if (!busy && step > 0) { step--; feedback(message,''); draw(); } };
  form.onsubmit = async event => {
    event.preventDefault(); if (step < 4) { await advance(); return; }
    if (busy || !validateFields(fields[4])) return;
    busy = true; submit.disabled = back.disabled = true; feedback(message,'Submitting application…');
    try {
      const sb = await client();
      const { data:alreadyApplied, error:checkError } = await sb.rpc('application_already_exists',{p_phone:phone.value,p_job_position:job.value});
      if (checkError) throw checkError;
      if (alreadyApplied === true) { feedback(message,'You have already applied for this position. Use Track My Application to check your status.',true); return; }
      await uploadDocuments();
      const institutionText = [institution.value.trim(), year.value ? 'Year completed: ' + year.value : ''].filter(Boolean).join(' · ');
      const values = {
        full_name:full.value.trim(), phone:phone254(phone.value), email:panels[0].querySelector('input[type=email]').value.trim() || null,
        county:county.value.trim(), sub_county:subCounty.value.trim() || null, job_position:job.value,
        education_level:panels[1].querySelectorAll('select')[1].value || null, institution:institutionText || null,
        experience_years:panels[2].querySelectorAll('select')[0].value || null,
        current_occupation:panels[2].querySelector('input').value.trim() || null, skills:skills.value.trim() || null,
        languages:languages.filter(([,box]) => box.checked).map(([language]) => language).join(', ') || null,
        computer_skills:panels[2].querySelectorAll('select')[1].value || null,
        availability:panels[2].querySelectorAll('select')[2].value || null,
        can_work_shifts:panels[2].querySelectorAll('select')[3].value ? panels[2].querySelectorAll('select')[3].value === 'Yes' : null,
        cover_letter:letter.value.trim(), referee_name:panels[4].querySelector('input[type=text]').value.trim() || null,
        referee_phone:panels[4].querySelector('input[type=tel]').value.trim() || null,
        cv_url:documents.cv_url.url, certificate_url:documents.certificate_url.input.files?.[0] ? documents.certificate_url.url : null,
        status:'Applied'
      };
      let code, insertError;
      for (let attempt = 0; attempt < 8; attempt++) {
        code = reference();
        const result = await sb.from('job_applications').insert({ ...values, reference_code:code });
        insertError = result.error; if (!insertError || insertError.code !== '23505') break;
      }
      if (insertError) throw insertError;
      content.replaceChildren();
      const tick = el('div','career-success-tick','✓'); tick.setAttribute('aria-hidden','true');
      const codeNode = el('p','career-reference',code); const copy = button('Copy'); const copyMsg = el('p','career-feedback');
      copy.onclick = async () => { try { await navigator.clipboard.writeText(code); feedback(copyMsg,'Copied.'); } catch { feedback(copyMsg,'Select and copy the reference code above.',true); } };
      const track = button('Track My Application',true); track.onclick = () => { dialog.close(); openTracking(code,phone.value); };
      content.append(tick,el('h2','','Application Submitted Successfully'),codeNode,copy,copyMsg,
        el('p','','Save this code. Use it to track your application. Only shortlisted candidates will be contacted. Afyalink never charges any fee for applications.'),track);
      updateBadge();
    } catch (error) { feedback(message,error.message || 'Application could not be submitted.',true); }
    finally { busy = false; submit.disabled = back.disabled = false; }
  };
  draw();
}
function openTracking(code = '', phone = '') {
  const { content } = makeDialog('Track My Application');
  content.append(el('h2','','Track My Application'));
  const form = el('form','career-form'), ref = input(), tel = input('tel');
  ref.value = code; tel.value = phone;
  const fields = [field(form,'Reference Code',ref,true),field(form,'Phone Number',tel,true)];
  const submit = button('Check Status',true); submit.type = 'submit';
  const result = el('div','career-track-result'); result.setAttribute('aria-live','polite'); form.append(submit); content.append(form,result);
  form.noValidate = true;
  form.onsubmit = async event => {
    event.preventDefault(); if (!validateFields(fields)) return;
    submit.disabled = true; result.replaceChildren(el('p','','Checking status…'));
    try {
      const sb = await client(); const n = phone254(tel.value);
      let { data, error } = await sb.rpc('check_application',{ ref:ref.value.trim().toUpperCase(), phone_number:n || tel.value.trim() });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) { result.replaceChildren(el('p','','No application found. Check your reference code and phone number.')); return; }
      result.replaceChildren(el('h3','',row.full_name || 'Applicant'),el('p','',row.job_position || ''));
      if (row.status === 'Rejected') result.append(el('p','','Thank you for your interest. We will keep your details for future opportunities.'));
      else {
        const stages = ['Applied','Shortlisted','Interview','Offered'];
        const index = row.status === 'Practical Test' ? 2 : row.status === 'Hired' ? 3 : stages.indexOf(row.status);
        const timeline = el('ol','career-timeline');
        stages.forEach((stage,i) => { const item = el('li',i <= index ? 'career-stage-active' : '',stage); timeline.append(item); });
        result.append(timeline,el('p','','Current status: ' + (row.status || '')));
      }
      if (row.interview_date) result.append(el('p','career-interview','Your interview is on ' + interviewText(row.interview_date) + ' at JOOTRH. Please carry your original documents when coming for the interview.'));
    } catch (error) { result.replaceChildren(el('p','career-error',error.message || 'Could not check status. Please try again.')); }
    finally { submit.disabled = false; }
  };
}
function mountCareers() {
  const stories = $('publicStories'); if (!stories || $('publicCareers')) return;
  const section = el('section','career-public'); section.id = 'publicCareers';
  section.append(el('p','career-eyebrow','Work With Us'),el('h2','','Join the Afyalink Team'),
    el('p','','Serve citizens at JOOTRH, where our team provides support 24/7.'));
  const actions = el('div','career-actions'); const apply = button('Apply Now',true), track = button('Track My Application');
  apply.onclick = () => openApplication(); track.onclick = () => openTracking(); actions.append(apply,track); section.append(actions);
  const cards = el('div','career-positions');
  positions.forEach(([position,description]) => {
    const card = el('article','career-position'); const link = button('Apply for this Position');
    link.onclick = () => openApplication(position);
    card.append(el('h3','',position),el('p','',description),link); cards.append(card);
  });
  section.append(cards); stories.after(section);
  const footer = document.querySelector('.public-access-footer');
  if (footer && !footer.querySelector('[data-career-link]')) {
    const link = el('a','','Work With Us'); link.dataset.careerLink = 'true'; link.href = '#publicCareers'; footer.prepend(link);
  }
}
async function applicationRows() {
  const sb = await client(), rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from('job_applications').select('id,reference_code,full_name,phone,email,county,sub_county,job_position,education_level,institution,experience_years,current_occupation,skills,languages,computer_skills,availability,can_work_shifts,cover_letter,referee_name,referee_phone,cv_url,certificate_url,status,officer_rating,officer_notes,interview_date,created_at').order('created_at',{ascending:false}).range(offset,offset + 999);
    if (error) throw error; rows.push(...(data || [])); if ((data || []).length < 1000) return rows;
  }
}
async function updateBadge() {
  const badge = $('applicationCount'); if (!badge || $('appLayout')?.hidden) return;
  try {
    const sb = await client(); const { count,error } = await sb.from('job_applications').select('id',{count:'exact',head:true}).eq('status','Applied');
    if (!error) badge.textContent = String(count || 0);
  } catch {}
}
function isApplications() { return !$('appLayout')?.hidden && $('pagetitle')?.textContent === 'Applications'; }
function badge(status) { return el('span','career-badge career-status-' + String(status || '').toLowerCase().replace(/\s+/g,'-'),status || 'Unknown'); }
function csvDownload(rows) {
  const columns = ['reference_code','full_name','phone','email','job_position','county','status','created_at','officer_rating','interview_date'];
  const quote = value => { let s = String(value ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g,'""') + '"'; };
  const csv = [columns.map(quote).join(','),...rows.map(row => columns.map(key => quote(row[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv],{type:'text/csv;charset=utf-8'}));
  const a = el('a'); a.href = url; a.download = 'afyalink-applications.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}
export async function renderApplications() {
  if (!isApplications()) return;
  $('otherTitle').textContent = 'Applications'; $('otherText').hidden = true;
  const container = $('otherStats'); const shell = el('section','career-office');
  const search = input('search'); search.placeholder = 'Search name or reference code';
  const position = select(['All positions',...positions.map(p => p[0])]);
  const status = select(['All statuses',...statuses]);
  const filters = el('div','career-filters'); const exportButton = button('Download CSV');
  field(filters,'Search',search); field(filters,'Position',position); field(filters,'Status',status); filters.append(exportButton);
  const result = el('p','career-feedback','Loading applications…'); result.setAttribute('role','status');
  const list = el('div','career-app-list'); shell.append(filters,result,list); container.replaceChildren(shell);
  let rows = [], filtered = [];
  function draw() {
    const query = search.value.trim().toLowerCase();
    filtered = rows.filter(row => (!query || [row.full_name,row.reference_code].join(' ').toLowerCase().includes(query)) &&
      (position.selectedIndex === 0 || row.job_position === position.value) && (status.selectedIndex === 0 || row.status === status.value));
    result.textContent = filtered.length ? 'Showing ' + filtered.length + ' applications' : 'No applications found.';
    list.replaceChildren();
    filtered.forEach(row => {
      const card = el('article','career-app-card'); const title = el('h3','',row.full_name || 'Applicant');
      const details = button('View profile'); details.onclick = () => renderProfile(container,row,() => renderApplications());
      card.append(title,el('p','',row.job_position || ''),el('p','',[row.phone,row.reference_code,dateText(row.created_at)].filter(Boolean).join(' · ')),badge(row.status),details);
      title.tabIndex = 0; title.onclick = details.onclick; title.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); details.click(); } };
      list.append(card);
    });
  }
  search.oninput = position.onchange = status.onchange = draw; exportButton.onclick = () => csvDownload(filtered);
  try { rows = await applicationRows(); if (isApplications()) draw(); updateBadge(); }
  catch (error) { feedback(result,error.message || 'Could not load applications.',true); }
}
function renderProfile(container, row, back) {
  const section = el('section','career-office'); const backButton = button('Back to Applications'); backButton.onclick = back;
  section.append(backButton,el('h2','',row.full_name || 'Applicant'),el('p','',row.reference_code || ''),badge(row.status));
  const info = el('dl','career-profile-grid');
  const labels = { full_name:'Full name',phone:'Phone',email:'Email',county:'County',sub_county:'Sub-county',
    job_position:'Position',education_level:'Education level',institution:'Institution / year completed',experience_years:'Years of experience',
    current_occupation:'Current occupation',skills:'Skills',languages:'Languages',computer_skills:'Computer skills',availability:'Availability',
    can_work_shifts:'Night and weekend shifts',cover_letter:'Cover letter',referee_name:'Referee name',referee_phone:'Referee phone' };
  nameFields.forEach(key => { const item = el('div'); item.append(el('dt','',labels[key] || key),el('dd','',key === 'can_work_shifts' && typeof row[key] === 'boolean' ? (row[key] ? 'Yes' : 'No') : String(row[key] ?? '—'))); info.append(item); });
  section.append(info);
  const links = el('div','career-actions'); const number = phone254(row.phone);
  if (number) {
    const call = el('a','btn','Call applicant'); call.href = 'tel:+' + number;
    const chat = el('a','btn','WhatsApp'); chat.href = 'https://wa.me/' + number; chat.target = '_blank'; chat.rel = 'noopener noreferrer'; links.append(call,chat);
  }
  [['cv_url','View CV'],['certificate_url','View Certificate']].forEach(([key,label]) => {
    if (!row[key]) return;
    const a = button(label); a.onclick = async () => {
      a.disabled = true; a.textContent = 'Preparing secure link…';
      const popup = window.open('about:blank','_blank');
      try {
        const raw = String(row[key]).trim(), markers = [
          '/storage/v1/object/public/application-docs/',
          '/storage/v1/object/sign/application-docs/',
          '/storage/v1/object/authenticated/application-docs/'
        ];
        let path = raw;
        try {
          const parsed = new URL(raw,location.origin);
          const marker = markers.find(value => parsed.pathname.includes(value));
          if (marker) path = decodeURIComponent(parsed.pathname.slice(parsed.pathname.indexOf(marker) + marker.length));
          else path = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).join('/'));
        } catch {}
        if (path.startsWith('application-docs/')) path = path.slice('application-docs/'.length);
        if (!path || path.includes('..')) throw Error('The stored document path is invalid.');
        const sb = await client(), {data,error} = await sb.storage.from(bucket).createSignedUrl(path,3600);
        if (error || !data?.signedUrl) throw error || Error('Secure document link is unavailable.');
        if (popup) popup.location = data.signedUrl; else window.location.assign(data.signedUrl);
      } catch (error) { popup?.close(); a.title = error.message || 'Document could not be opened.'; a.textContent = 'Document unavailable'; }
      finally { a.disabled = false; if (a.textContent === 'Preparing secure link…') a.textContent = label; }
    }; links.append(a);
  });
  section.append(links);
  const form = el('form','career-form'); form.append(el('h3','','Officer review'));
  const status = select(statuses); status.value = row.status;
  let rating = row.officer_rating ? Number(row.officer_rating) : 0;
  const stars = el('div','career-stars'); stars.setAttribute('role','group'); stars.setAttribute('aria-label','Star rating');
  const starButtons = Array.from({length:5}, (_,i) => {
    const b = button('★'); b.setAttribute('aria-label',(i+1) + ' stars');
    b.onclick = () => { rating = i+1; drawStars(); }; stars.append(b); return b;
  });
  function drawStars() { starButtons.forEach((b,i) => b.setAttribute('aria-pressed',String(i < rating))); }
  drawStars();
  const notes = el('textarea'); notes.rows = 4; notes.value = row.officer_notes || '';
  const interview = input('datetime-local'); interview.value = localInterview(row.interview_date);
  field(form,'Status',status); const ratingLabel = el('div','career-field'); ratingLabel.append(el('span','','Star rating'),stars); form.append(ratingLabel); field(form,'Officer Notes',notes); field(form,'Interview Date and Time (EAT)',interview);
  const save = button('Save',true); save.type = 'submit'; const message = el('p','career-feedback'); message.setAttribute('role','status');
  form.append(save,message); section.append(form); container.replaceChildren(section);
  form.onsubmit = async event => {
    event.preventDefault(); save.disabled = true; feedback(message,'Saving…');
    try {
      const sb = await client(); const { error } = await sb.from('job_applications').update({
        status:status.value, officer_rating:rating || null, officer_notes:notes.value.trim() || null,
        interview_date:interview.value ? new Date(interview.value + '+03:00').toISOString() : null
      }).eq('id',row.id);
      if (error) throw error; feedback(message,'Application updated.'); updateBadge();
    } catch (error) { feedback(message,error.message || 'Could not save changes.',true); }
    finally { save.disabled = false; }
  };
}
mountCareers();
if (!$('publicCareers')) {
  const observer = new MutationObserver(() => { mountCareers(); if ($('publicCareers')) observer.disconnect(); });
  observer.observe(document.body,{childList:true,subtree:true});
}
const layout = $('appLayout');
if (layout) {
  new MutationObserver(() => { if (!layout.hidden) updateBadge(); }).observe(layout,{attributes:true,attributeFilter:['hidden']});
  if (!layout.hidden) updateBadge();
}
setInterval(() => { if (!layout?.hidden) updateBadge(); },30000);

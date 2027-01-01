import './document-checklist.css';

export const documentItemsByCategory = {
  'SHA Registration':['National ID','Phone number registered in your name','Birth certificates for children/dependants'],
  'SHA Activation':['National ID','SHA number if available','Phone used during registration'],
  Affidavit:['National ID','Details to be sworn','Witness if required'],
  Fingerprint:['National ID or birth certificate','Police abstract if required'],
  'ID Replacement':['Police abstract','Copy of lost ID if available','Birth certificate copy'],
  'Safaricom Line Registration':['National ID','Phone with SIM slot','Alternative contact number'],
  'Temporary ID Requirement':['Birth certificate','Parent/guardian ID copy','Passport photo if available']
};

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const parseCategories = value => String(value || '').split(/\s*\|\s*/).map(item=>item.trim()).filter(Boolean);
const checklistFor = categories => Object.fromEntries(categories.filter(category=>documentItemsByCategory[category]).map(category=>[category,documentItemsByCategory[category]]));

function mountInfo(container, id) {
  if (!container || container.dataset.documentInfoMounted) return;
  container.dataset.documentInfoMounted = 'true';
  container.addEventListener('change',()=>render(),true);
  const host = document.createElement('div'); host.id = id; host.className = 'document-info-checklist';
  container.closest('.category-picker,.field')?.append(host);
  function render() {
    const categories = [...container.querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value);
    const list = checklistFor(categories);
    host.replaceChildren();
    if (!Object.keys(list).length) { host.hidden = true; return; }
    host.hidden = false;
    const heading = document.createElement('strong'); heading.textContent = 'What to bring'; host.append(heading);
    const multi = Object.keys(list).length > 1;
    Object.entries(list).forEach(([category,items],index)=>{
      const details = document.createElement('details'); details.className = 'document-info-group';
      details.open = !multi && index === 0;
      const summary = document.createElement('summary'); summary.textContent = category; details.append(summary);
      const ul = document.createElement('ul'); items.forEach(item=>{const li=document.createElement('li');li.textContent=item;ul.append(li)});
      details.append(ul); host.append(details);
    });
  }
  render();
}

export function documentChecklistMissing(checklist) {
  const missing = [];
  Object.entries(checklist || {}).forEach(([category,items])=>{
    Object.entries(items || {}).forEach(([item,status])=>{if(status==='missing') missing.push({category,item})});
  });
  return missing;
}

async function loadChecklist(record) {
  if (record.document_checklist && typeof record.document_checklist === 'object') return record.document_checklist;
  const {data,error} = await window.sb.from('cases').select('document_checklist').eq('id',record.id).maybeSingle();
  if (error) throw error;
  record.document_checklist = data?.document_checklist || {};
  return record.document_checklist;
}

function renderEditor(container,record,checklist) {
  const categories = parseCategories(record.category).filter(category=>documentItemsByCategory[category]);
  container.replaceChildren();
  const heading = document.createElement('h3'); heading.textContent = 'Documents checklist'; container.append(heading);
  if (!categories.length) { const empty=document.createElement('p');empty.textContent='No document checklist is configured for this category.';container.append(empty);return; }
  const list = checklist || {};
  const multi = categories.length > 1;
  categories.forEach((category,index)=>{
    const details = document.createElement('details'); details.className = 'document-officer-group'; details.open = !multi && index===0;
    const summary = document.createElement('summary'); summary.textContent = category; details.append(summary);
    const rows = document.createElement('div'); rows.className = 'document-check-rows';
    documentItemsByCategory[category].forEach(item=>{
      const row = document.createElement('label'); row.className = 'document-check-row';
      const name = document.createElement('span'); name.textContent = item;
      const choices = document.createElement('span'); choices.className='document-check-choices';
      [['received','Received'],['missing','Missing']].forEach(([value,label])=>{
        const choice=document.createElement('label'); choice.className='document-check-choice';
        const input=document.createElement('input'); input.type='checkbox'; input.checked=list[category]?.[item]===value;
        input.dataset.checkCategory=category;input.dataset.checkItem=item;input.dataset.checkStatus=value;
        input.addEventListener('change',()=>{
          if (input.checked) choices.querySelectorAll('input').forEach(other=>{if(other!==input)other.checked=false});
        });
        const text=document.createElement('span');text.textContent=label;choice.append(input,text);choices.append(choice);
      });
      row.append(name,choices); rows.append(row);
    });
    details.append(rows); container.append(details);
  });
  const feedback = document.createElement('p'); feedback.className='document-check-feedback'; feedback.setAttribute('role','status');
  const save = document.createElement('button'); save.type='button'; save.className='btn primary'; save.textContent='Save checklist';
  save.addEventListener('click',async()=>{
    const next = {};
    container.querySelectorAll('[data-check-category]:checked').forEach(input=>{
      next[input.dataset.checkCategory] ||= {};
      next[input.dataset.checkCategory][input.dataset.checkItem] = input.dataset.checkStatus;
    });
    save.disabled=true;feedback.textContent='Saving checklist…';
    try {
      const {error} = await window.sb.from('cases').update({document_checklist:next,updated_at:new Date().toISOString()}).eq('id',record.id);
      if (error) throw error;
      record.document_checklist=next; feedback.textContent='Checklist saved.';
      window.__refreshOfficerCases?.();
      renderMissing(container.parentElement?.querySelector('.document-missing-list'),next);
    } catch (error) { feedback.textContent='Checklist could not be saved. '+(error.message || ''); }
    finally { save.disabled=false; }
  });
  container.append(save,feedback);
}

function renderMissing(target,checklist) {
  if (!target) return;
  const missing = documentChecklistMissing(checklist);
  target.replaceChildren(); target.hidden=!missing.length;
  if (!missing.length) return;
  const heading=document.createElement('strong');heading.textContent='Documents Missing';target.append(heading);
  const ul=document.createElement('ul');missing.forEach(entry=>{const li=document.createElement('li');li.textContent=entry.item+' ('+entry.category+')';ul.append(li)});target.append(ul);
}

async function mountDetail(record) {
  const body = $('detailbody'); if (!body || (body.dataset.documentChecklistCase===String(record.id) && body.querySelector('#documentChecklistSection'))) return;
  body.dataset.documentChecklistCase=String(record.id);
  body.querySelector('#documentChecklistSection')?.remove();
  const section=document.createElement('section');section.id='documentChecklistSection';section.className='document-case-section';
  const missing=document.createElement('div');missing.className='document-missing-list';section.append(missing);
  const editor=document.createElement('div');editor.className='document-check-editor';
  const detailsGrid=body.querySelector('.detailsgrid');
  if (detailsGrid) detailsGrid.after(section);
  else body.prepend(section);
  section.append(editor);
  editor.textContent='Loading checklist…';
  try { const checklist=await loadChecklist(record); renderMissing(missing,checklist); renderEditor(editor,record,checklist); }
  catch(error){ editor.textContent='Checklist could not be loaded. '+(error.message || ''); }
}

function addMissingBadge(row,record) {
  const missing=documentChecklistMissing(record.document_checklist);
  row.querySelector('.documents-missing-badge')?.remove();
  if (!missing.length) return;
  const badge=document.createElement('span');badge.className='documents-missing-badge';badge.textContent='Documents Missing';
  row.querySelector('.person')?.append(badge);
}

const listObserver=new Map();
function observeCaseRows(id) {
  const target=$(id); if (!target || target.dataset.documentChecklistObserved) return;
  target.dataset.documentChecklistObserved='true';
  const observer=new MutationObserver(()=>{
    const cases=window.__getCases?.() || [];
    const pairs=[...target.querySelectorAll('tr[data-id]')].map(row=>({row,record:cases.find(item=>String(item.tracking_code)===row.dataset.id)})).filter(pair=>pair.record);
    const needsLoad=pairs.filter(pair=>!Object.hasOwn(pair.record,'document_checklist'));
    if (needsLoad.length && !target.dataset.checklistLoading && window.sb) {
      target.dataset.checklistLoading='true';
      window.sb.from('cases').select('id,document_checklist').in('id',needsLoad.map(pair=>pair.record.id)).then(({data,error})=>{
        if (!error) (data || []).forEach(item=>{
          const record=cases.find(row=>String(row.id)===String(item.id));
          if (record) record.document_checklist=item.document_checklist || {};
        });
        target.dataset.checklistLoading='';
        if (!error) pairs.forEach(({row,record})=>addMissingBadge(row,record));
      }).catch(error=>{target.dataset.checklistLoading='';console.warn('Document checklist badges could not load:',error.message)});
    }
    pairs.forEach(({row,record})=>{
      if (Object.hasOwn(record,'document_checklist')) addMissingBadge(row,record);
    });
  });
  observer.observe(target,{childList:true,subtree:true}); listObserver.set(id,observer);
}

mountInfo($('publicCategoryOptions'),'publicDocumentInfo');
mountInfo($('officerReportCategories'),'officerDocumentInfo');
observeCaseRows('caserows'); observeCaseRows('recentRows');
const detailObserver=new MutationObserver(()=>{
  const id=$('detailbody')?.querySelector('.detailid')?.textContent?.trim();
  const record=(window.__getCases?.() || []).find(item=>String(item.tracking_code)===String(id));
  if (record) mountDetail(record);
});
if ($('detailbody')) detailObserver.observe($('detailbody'),{childList:true,subtree:true});

window.documentChecklistMissing=documentChecklistMissing;

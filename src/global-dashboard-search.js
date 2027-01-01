import './global-dashboard-search.css';
import {shaNumberForCase} from './case-export.js';

const $ = selector => document.querySelector(selector);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const digits = value => String(value || '').replace(/\D/g, '');
function phoneForms(value) {
  const raw = digits(value), local = raw.startsWith('254') ? '0' + raw.slice(3) : raw;
  const international = raw.startsWith('0') ? '254' + raw.slice(1) : raw;
  return [...new Set([raw, local, international].filter(Boolean))];
}
function text(value) { return String(value ?? ''); }
function normalize(value) { return text(value).toLocaleLowerCase(); }
function matchesPhone(value, query) {
  const q = digits(query); if (!q) return false;
  return phoneForms(value).some(candidate => candidate.includes(q) || q.includes(candidate));
}
function highlight(parent, value, query) {
  const source = text(value), at = normalize(source).indexOf(normalize(query));
  if (!query || at < 0) { parent.textContent = source; return; }
  parent.append(document.createTextNode(source.slice(0, at)));
  const mark = document.createElement('mark'); mark.textContent = source.slice(at, at + query.length); parent.append(mark);
  parent.append(document.createTextNode(source.slice(at + query.length)));
}
function date(value) {
  const parsed = new Date(value || '');
  return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat('en-KE', {dateStyle:'medium'}).format(parsed) : '';
}
function node(tag, cls, content) {
  const el = document.createElement(tag); if (cls) el.className = cls; if (content != null) el.textContent = content; return el;
}
function caseMatch(row, query) {
  const q = normalize(query);
  return [row.full_name,row.tracking_code,row.category,shaNumberForCase(row)]
    .some(value => normalize(value).includes(q)) || matchesPhone(row.phone, query);
}
function officerMatch(row, query) {
  const q = normalize(query);
  return [row.full_name,row.officer_code,row.station,row.phone].some(value=>normalize(value).includes(q)) || matchesPhone(row.phone,query);
}
function leadMatch(row, query) {
  const q = normalize(query);
  return [row.full_name,row.name,row.phone,row.message].some(value=>normalize(value).includes(q)) || matchesPhone(row.phone,query);
}
async function loadOfficers(client) {
  let result = await client.from('officer_profiles').select('id,user_id,full_name,officer_code,phone,station,photo_url,role').order('full_name').limit(500);
  if (result.error && /officer_code|column/i.test(result.error.message || '')) result = await client.from('officer_profiles').select('id,user_id,full_name,phone,station,photo_url,role').order('full_name').limit(500);
  if (result.error) throw result.error;
  return result.data || [];
}
async function loadLeads(client) {
  const result = await client.from('whatsapp_leads').select('*').order('created_at',{ascending:false}).limit(500);
  if (result.error) {
    // A missing optional leads table should simply omit that result group.
    if (['42P01','PGRST205'].includes(result.error.code) || /whatsapp_leads.*(not exist|schema cache)/i.test(result.error.message || '')) return null;
    throw result.error;
  }
  return result.data || [];
}
function appendResult(list, group, row, query, open) {
  const button = node('button','gsearch-result'); button.type = 'button'; button.onclick = open;
  const top = node('span','gsearch-result-top'), name = node('strong','gsearch-result-name');
  highlight(name, group === 'Cases' ? row.full_name || row.tracking_code : group === 'Officers' ? row.full_name : row.full_name || row.name || 'WhatsApp lead', query);
  top.append(name);
  if (group === 'Cases') {
    const badge = node('span','gsearch-status',row.status || ''); if (row.status === 'Resolved') badge.classList.add('resolved');
    top.append(badge);
    const meta = node('span','gsearch-result-meta');
    meta.textContent = [row.tracking_code, row.category, date(row.created_at)].filter(Boolean).join(' · ');
    button.append(top,meta);
  } else {
    const meta = node('span','gsearch-result-meta');
    meta.textContent = group === 'Officers' ? [row.officer_code,row.job_title,row.station,row.phone].filter(Boolean).join(' · ') : [row.phone,row.message].filter(Boolean).join(' · ');
    button.append(top,meta);
  }
  list.append(button);
}
function mount() {
  const layout = $('#appLayout');
  if (!layout || layout.hidden || !layout.dataset.workspace) return;
  const topbar = layout.querySelector('.topbar');
  if (!topbar || topbar.querySelector('.global-dashboard-search')) return;
  const wrap = node('div','global-dashboard-search'), form = document.createElement('div'); form.className='gsearch-control';
  const input = document.createElement('input'); input.type='search'; input.autocomplete='off'; input.placeholder='Search name, phone, reference, SHA number...'; input.setAttribute('aria-label','Search cases and officers'); input.setAttribute('aria-expanded','false');
  const spinner = node('span','gsearch-spinner',''); spinner.hidden=true;
  const clear = node('button','gsearch-clear','×'); clear.type='button'; clear.setAttribute('aria-label','Clear search'); clear.hidden=true;
  const panel = node('div','gsearch-panel'); panel.hidden=true; panel.setAttribute('role','listbox');
  form.append(input,spinner,clear); wrap.append(form,panel);
  const identity = topbar.querySelector('.headidentity');
  if (identity?.nextSibling) topbar.insertBefore(wrap,identity.nextSibling); else topbar.prepend(wrap);
  let timer=0, request=0, officers=null, leads=null, leadsChecked=false;
  function close(){panel.hidden=true;input.setAttribute('aria-expanded','false')}
  function group(title, rows){if(!rows.length)return null;const section=node('section','gsearch-group'), heading=node('h3','',title), list=node('div','gsearch-results');section.append(heading,list);panel.append(section);return list}
  async function run(query){
    const version=++request, client=window.sb; if(!client){spinner.hidden=true;return;}
    spinner.hidden=false; clear.hidden=false; panel.replaceChildren(); panel.hidden=false; input.setAttribute('aria-expanded','true');
    const cases=(window.__getCases?.()||[]).filter(row=>caseMatch(row,query)).slice(0,8);
    try { if(!officers) officers=await loadOfficers(client); } catch(error) { console.warn('Officer search unavailable:',error.message); officers=[]; }
    if(!leadsChecked){leadsChecked=true;try{leads=await loadLeads(client)}catch(error){console.warn('Optional WhatsApp leads search unavailable:',error.message);leads=null}}
    if(version!==request)return;
    spinner.hidden=true; panel.replaceChildren();
    const caseList=group('Cases',cases);
    cases.forEach(row=>appendResult(caseList,'Cases',row,query,()=>{close();window.dispatchEvent(new CustomEvent('afyalink-dashboard-navigation',{detail:{page:'case',tracking:row.tracking_code}}))}));
    const officerRows=officers.filter(row=>row.full_name&&officerMatch(row,query)).slice(0,8), officerList=group('Officers',officerRows);
    officerRows.forEach(row=>appendResult(officerList,'Officers',row,query,()=>{close();window.dispatchEvent(new CustomEvent('afyalink-open-officer-chat',{detail:{officerId:row.user_id||row.id}}))}));
    if(Array.isArray(leads)){
      const leadRows=leads.filter(row=>leadMatch(row,query)).slice(0,8),leadList=group('WhatsApp Leads',leadRows);
      leadRows.forEach(row=>appendResult(leadList,'WhatsApp Leads',row,query,()=>{close();window.dispatchEvent(new CustomEvent('afyalink-dashboard-navigation',{detail:{page:'whatsapp-leads',search:query}}))}));
    }
    if(!panel.childElementCount) panel.append(node('p','gsearch-empty','No results for '+query));
  }
  input.addEventListener('input',()=>{request++;clearTimeout(timer);const value=input.value.trim();clear.hidden=!value;if(value.length<3){spinner.hidden=true;panel.replaceChildren();close();return}timer=setTimeout(()=>run(value),300)});
  clear.onclick=()=>{input.value='';clear.hidden=true;panel.replaceChildren();close();input.focus()};
  document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!layout.hidden){event.preventDefault();input.focus();input.select()}else if(event.key==='Escape'&&!panel.hidden){close();input.blur()}});
  document.addEventListener('pointerdown',event=>{if(!wrap.contains(event.target))close()});
  new MutationObserver(()=>{if(layout.hidden){input.value='';clear.hidden=true;panel.replaceChildren();close();spinner.hidden=true;clearTimeout(timer)}}).observe(layout,{attributes:true,attributeFilter:['hidden']});
}
let observer;
export function mountGlobalDashboardSearch(){mount();if(observer)return;observer=new MutationObserver(mount);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']})}

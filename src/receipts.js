import './receipts.css';

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,char=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[char]));
const dateLabel = value => {
  const date = value ? new Date(value) : new Date();
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}).format(date)
    : '—';
};
function makeReceipt(record) {
  const ref = record.tracking_code || record.reference || '—';
  const root = document.createElement('section');
  root.id = 'printReceiptRoot'; root.setAttribute('aria-label','Case receipt');
  root.innerHTML = '<article class="receipt-paper"><header class="receipt-brand"><img src="/afyalink-logo.png" alt="Afyalink"><div><b>Afyalink</b><small>Verify. Connect. Place.</small></div></header>'+
    '<div class="receipt-rule"></div><p class="receipt-kicker">CASE RECEIPT</p><h1>'+escapeHtml(ref)+'</h1>'+
    '<dl><div><dt>Client Name</dt><dd>'+escapeHtml(record.full_name || '—')+'</dd></div>'+
    '<div><dt>Categories</dt><dd>'+escapeHtml(record.category || record.categories || '—')+'</dd></div>'+
    '<div><dt>Date</dt><dd>'+escapeHtml(dateLabel(record.created_at || record.date))+'</dd></div>'+
    '<div><dt>Status</dt><dd>'+escapeHtml(record.status || 'Received')+'</dd></div></dl>'+
    '<p class="receipt-track">Track your case on Afyalink using this reference or your phone number.</p>'+
    '<footer>Afyalink is a citizen support service. We are not SHA or a government agency. We help citizens access SHA and government services.</footer></article>';
  return root;
}
function printReceipt(record) {
  document.getElementById('printReceiptRoot')?.remove();
  const root = makeReceipt(record); document.body.append(root);
  const cleanup = () => { root.remove(); window.removeEventListener('afterprint',cleanup); };
  window.addEventListener('afterprint',cleanup);
  window.print();
}
function addPrintButton(parent,record) {
  if (!parent || parent.querySelector('[data-print-receipt]')) return;
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'btn receipt-print-btn'; button.textContent = 'Print Receipt';
  button.dataset.printReceipt = ''; button._receiptRecord = record;
  parent.append(button);
}

document.addEventListener('submit',event=>{
  if (event.target?.id !== 'publicSubmitForm') return;
  const selected = [...document.querySelectorAll('#publicCategoryOptions input[type="checkbox"]:checked')].map(input=>input.value);
  window.__receiptDraft = {full_name:document.getElementById('publicName')?.value.trim() || '',
    category:selected.join(' | '),created_at:new Date().toISOString(),status:'Received'};
},true);

document.addEventListener('click',event=>{
  const button = event.target.closest('[data-print-receipt]');
  if (!button) return;
  event.preventDefault(); event.stopPropagation();
  printReceipt(button._receiptRecord || window.__receiptDraft || {});
},true);

const success = document.getElementById('publicSubmitSuccess');
if (success) new MutationObserver(()=>{
  if (success.hidden || !success.textContent.trim()) return;
  const reference = success.textContent.match(/CASE-\d{4}-\d+/)?.[0];
  if (!reference) return;
  const draft = window.__receiptDraft || {};
  addPrintButton(success,{...draft,tracking_code:reference});
}).observe(success,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});

const details = document.getElementById('detailbody');
if (details) new MutationObserver(()=>{
  const heading = details.querySelector('.detailtop');
  const reference = details.querySelector('.detailid')?.textContent?.trim();
  if (!heading || !reference) return;
  const record = (window.__getCases?.() || []).find(row=>String(row.tracking_code)===reference);
  if (record) addPrintButton(heading,record);
}).observe(details,{childList:true,subtree:true});

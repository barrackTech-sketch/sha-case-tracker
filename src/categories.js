export const categoryGroups = [
  {name:'Registration and Account',items:[
    'Person without National ID','Deceased person still active in SHA','Lost phone or SIM',
    'Instant birth certificate request','Wrong personal details','OTP not received','Change phone number',
    'Name / ID / date of birth correction','Duplicate account','Forgot PIN / cannot login',
    'Membership number not received','Deceased member account closure','Indigent / sponsored registration'
  ]},
  {name:'Dependants',items:[
    'Dependants issue','Add spouse dependant','Add child dependant','Newborn registration',
    'Remove dependant','Dependant not showing at hospital','Student dependant issue'
  ]},
  {name:'Payment',items:[
    'SHA payment issue','Means testing / premium amount dispute','Employer deduction problem',
    'Paid to wrong ID number','Double payment / refund request','Account inactive despite payment',
    'Lipa pole pole instalment problem'
  ]},
  {name:'Hospital and Claims',items:[
    'Hospital SHA system not working','Claim denied','Pre-authorisation delayed','Pre-authorisation denied',
    'Referral problem','Asked to pay cash despite SHA cover','Discharge delayed due to SHA approval',
    'Maternity cover issue','Chronic illness treatment approval','Ambulance / emergency transfer',
    'Facility not contracted'
  ]},
  {name:'Other',items:['Complaint about staff','Suspected fraud','SHA Registration','SHA Activation','Affidavit','Fingerprint','ID Replacement','Safaricom Line Registration','Temporary ID Requirement','Other']}
];
export const caseCategories = categoryGroups.flatMap(group=>group.items);
export function parseCategories(value) {
  return String(value || '').split(/\s*\|\s*/).map(item=>item.trim()).filter(Boolean);
}
export function renderCategoryCheckboxes(container) {
  if (!container) return;
  container.replaceChildren();
  categoryGroups.forEach(group=>{
    const section = document.createElement('section'); section.className = 'category-group';
    const heading = document.createElement('h4'); heading.textContent = group.name; section.append(heading);
    group.items.forEach(value=>{
      const label = document.createElement('label'); label.className = 'category-option';
      const input = document.createElement('input'); input.type='checkbox'; input.value=value;
      const text = document.createElement('span'); text.textContent=value;
      label.append(input,text); section.append(label);
    });
    container.append(section);
  });
}
export function renderCategorySelect(select, placeholder = 'Choose a support issue') {
  if (!select) return;
  const previous=select.value; select.replaceChildren();
  const first=document.createElement('option'); first.value=''; first.textContent=placeholder; select.append(first);
  categoryGroups.forEach(group=>{
    const optgroup=document.createElement('optgroup'); optgroup.label=group.name;
    group.items.forEach(value=>{const option=document.createElement('option');option.value=value;option.textContent=value;optgroup.append(option)});
    select.append(optgroup);
  });
  if (caseCategories.includes(previous)) select.value=previous;
}
export function mountOtherDescription(container,id) {
  if (!container || document.getElementById(id)) return;
  const label=document.createElement('label'); label.className='category-other-field'; label.hidden=true;
  label.htmlFor=id; label.textContent='Please describe your issue type';
  const input=document.createElement('input'); input.id=id; input.type='text'; input.maxLength=240; input.placeholder='Describe the issue type';
  label.append(input); container.append(label);
  return {label,input};
}

import './public-stats.css';

const icons = [
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14v15H5zM8 8h8M8 12h8M8 16h5"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m7.5 12 3 3 6-6"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3.2 2.4-5 5.5-5s5 1.8 5.5 5M17 8h4M19 6v4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8 14h3M13 14h3"/></svg>'
];
const labels = ['Total cases handled','Cases resolved','Officers on duty now','Cases handled this month'];
const names = ['total_cases','cases_resolved','officers_on_duty','cases_this_month'];
const $ = id => document.getElementById(id);

function countUp(node,target) {
  const start=Number(node.dataset.current || 0), begin=performance.now(), duration=900;
  node.dataset.target=String(target);
  const step=now=>{
    if (!node.isConnected) return;
    const progress=Math.min(1,(now-begin)/duration), eased=1-Math.pow(1-progress,3);
    const value=Math.round(start+(target-start)*eased); node.textContent=value.toLocaleString('en-KE');
    node.dataset.current=String(value); if (progress<1) requestAnimationFrame(step);
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent=target.toLocaleString('en-KE');node.dataset.current=String(target); }
  else requestAnimationFrame(step);
}

function mount() {
  const home=$('publicHomePanel');
  if (!home || $('publicLiveStats')) return;
  const section=document.createElement('section');section.id='publicLiveStats';section.className='public-live-stats';
  const heading=document.createElement('h2');heading.textContent='Live service statistics';
  const grid=document.createElement('div');grid.className='public-live-stats-grid';
  labels.forEach((label,index)=>{
    const card=document.createElement('article');card.className='public-live-stat';
    const icon=document.createElement('span');icon.className='public-live-stat-icon';icon.innerHTML=icons[index];
    const value=document.createElement('strong');value.className='public-live-stat-value';value.textContent='…';
    const text=document.createElement('span');text.className='public-live-stat-label';text.textContent=label;
    card.append(icon,value,text);grid.append(card);
  });
  const trust=document.createElement('p');trust.className='public-live-trust';trust.textContent='Every case gets a reference number you can track.';
  section.append(heading,grid,trust);
  const intro=home.querySelector('.loginintro');intro ? intro.after(section) : home.prepend(section);
  let visible=false;
  const observer=new IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting);
    if (visible && section.dataset.loadedValues) animate(JSON.parse(section.dataset.loadedValues));
  },{threshold:.15});observer.observe(section);
  async function refresh() {
    if (home.hidden || document.hidden) return;
    try {
      for(let i=0;i<100&&!window.sb;i++) await new Promise(resolve=>setTimeout(resolve,50));
      if(!window.sb) throw new Error('Supabase is unavailable.');
      const {data,error}=await window.sb.rpc('public_home_stats');
      if(error) throw error;
      const row=Array.isArray(data)?data[0]:data;
      if(!row) throw new Error('Stats are unavailable.');
      const values=names.map(key=>Math.max(0,Number(row[key] ?? 0)));
      section.dataset.loadedValues=JSON.stringify(values);
      if(visible) animate(values);
      section.dataset.error='';
    } catch(error) {
      console.warn('Public live stats could not be loaded:',error.message);
      section.dataset.error='true';
      grid.querySelectorAll('.public-live-stat-value').forEach(node=>{node.textContent='—';node.dataset.current='0'});
      trust.textContent='Live statistics are temporarily unavailable.';
    }
  }
  function animate(values) { grid.querySelectorAll('.public-live-stat-value').forEach((node,index)=>countUp(node,values[index] || 0)); }
  refresh();setInterval(refresh,60000);
}

mount();
if (!$('publicHomePanel')) {
  const observer=new MutationObserver(()=>{mount();if($('publicLiveStats'))observer.disconnect()});
  observer.observe(document.body,{childList:true,subtree:true});
}

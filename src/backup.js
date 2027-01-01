import './backup.css';
import {findProfile} from './staff-level.js';

const $=id=>document.getElementById(id);
const el=(tag,cls='',value='')=>{const node=document.createElement(tag);if(cls)node.className=cls;if(value!==''&&value!=null)node.textContent=value;return node};
function active(){return !$('appLayout')?.hidden&&$('pagetitle')?.textContent==='Backup'}
function dateStamp(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>parts.find(x=>x.type===t).value;return `${get('year')}-${get('month')}-${get('day')}`}
function download(blob){const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=`afyalink-backup-${dateStamp()}.json`;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
export async function renderBackup(container){
  if(!active())return;
  container.replaceChildren(el('p','backup-message','Checking Super Admin access…'));
  try{
    const sb=window.sb;if(!sb)throw Error('Supabase is unavailable. Reload and sign in again.');
    const {data:auth,error:authError}=await sb.auth.getUser();if(authError||!auth?.user)throw Error('Sign in again to create a backup.');
    const profile=await findProfile(sb,auth.user.id,'id,user_id,role,approved');
    if(profile?.role!=='super_admin'||profile?.approved!==true){container.replaceChildren(el('h2','backup-denied','Access denied'),el('p','backup-message','Backup exports are restricted to approved Super Admins.'));return}
    const card=el('section','backup-card'),heading=el('h2','','Data backup'),intro=el('p','backup-message','Download a JSON snapshot of cases, officer profiles, WhatsApp leads, and notifications.'),warning=el('p','backup-warning','This file contains sensitive client and staff data. Store it securely and limit access.'),button=el('button','btn primary','Download JSON backup'),status=el('p','backup-status');button.type='button';status.setAttribute('role','status');
    button.onclick=async()=>{button.disabled=true;status.textContent='Preparing secure backup…';try{const {data:session,error:sessionError}=await sb.auth.getSession();if(sessionError||!session?.session?.access_token)throw Error('Your officer session has expired. Sign in again.');const response=await fetch('/api/admin/backup',{method:'POST',headers:{Authorization:'Bearer '+session.session.access_token}});if(!response.ok){let message='Backup could not be prepared.';try{message=(await response.json()).error||message}catch{}throw Error(message)}download(await response.blob());status.textContent='Backup downloaded. Keep this file secure.'}catch(error){status.textContent=error.message||'Backup could not be prepared.'}finally{button.disabled=false}};
    card.append(heading,intro,warning,button,status);container.replaceChildren(card);
  }catch(error){if(active())container.replaceChildren(el('p','backup-error',error.message||'Backup access could not be checked.'))}
}
function syncBackupPage(){
  const layout=$('appLayout'),slug=location.hash.replace(/^#/,'').split('?')[0];
  if(!layout||layout.hidden||slug!=='backup')return;
  const title=$('pagetitle'),other=$('otherView'),stats=$('otherStats');
  if(!title||!other||!stats||title.textContent==='Backup')return;
  title.textContent='Backup';other.hidden=false;
  const heading=$('otherTitle'),copy=$('otherText');if(heading)heading.textContent='Backup';if(copy)copy.hidden=true;
  renderBackup(stats);
}
window.addEventListener('afyalink-dashboard-navigation',event=>{if(event.detail?.page==='backup')location.hash='backup'});
window.addEventListener('hashchange',syncBackupPage);
window.addEventListener('popstate',syncBackupPage);
const titleObserver=new MutationObserver(syncBackupPage);
if($('pagetitle'))titleObserver.observe($('pagetitle'),{childList:true,subtree:true,characterData:true});

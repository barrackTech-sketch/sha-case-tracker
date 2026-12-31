const operationalTypes = ['help_request','help_requests','appointment','appointments','application','job_application','job_applications','gallery','gallery_photo','gallery_photos','testimonial','testimonials','video','public_video','public_videos','content','about','station','desk_status'];
function element(tag, cls, text) {
  const el = document.createElement(tag); if (cls) el.className = cls;
  if (text != null) el.textContent = text; return el;
}
function timeAgo(value) {
  const elapsed = Math.max(0,Date.now()-Date.parse(value));
  if (!Number.isFinite(elapsed)) return '';
  const minutes = Math.floor(elapsed/60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');
  const hours = Math.floor(minutes/60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours/24); return days + (days === 1 ? ' day ago' : ' days ago');
}
export function createOperationalNotice() {
  const card = element('button','workspace-activity-notice'); card.type = 'button'; card.hidden = true;
  card.onclick = () => document.querySelector('.workspace-nav [data-page="team-activity"]')?.click();
  let request = 0;
  async function refresh() {
    const version = ++request;
    try {
      const rows = [];
      for (let offset = 0; rows.length < 5; offset += 50) {
        const {data,error} = await window.sb.from('activity_logs')
          .select('officer_name,action,details,created_at')
          .in('target_type',operationalTypes).order('created_at',{ascending:false}).range(offset,offset+49);
        if (error) throw error;
        if (version !== request || !card.isConnected) return;
        const page = data || [];
        rows.push(...page.filter(row => !/device|login|logout|password|security|role|sign.?in|sign.?out/i.test(String(row.action || ''))));
        if (page.length < 50) break;
      }
      if (version !== request) return;
      const recent = rows.slice(0,5);
      card.replaceChildren(); card.hidden = !recent.length;
      if (!recent.length) return;
      card.append(element('strong','workspace-notice-title','Recent activity'));
      recent.forEach(row => {
        const line = element('span','workspace-notice-row');
        line.append(element('strong','', [row.officer_name || 'System',row.action].filter(Boolean).join(' · ')),
          element('span','',row.details || ''),element('small','',timeAgo(row.created_at)));
        card.append(line);
      });
      card.append(element('span','workspace-notice-link','View Team Activity →'));
    } catch { if (version === request) card.hidden = true; }
  }
  return {card,refresh};
}

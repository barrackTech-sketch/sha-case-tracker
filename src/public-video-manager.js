const columns = 'id,title,caption,video_url,created_at';

export async function getVideoClient() {
  for (let i = 0; i < 200 && !window.sb; i++) await new Promise(resolve => setTimeout(resolve, 50));
  if (!window.sb) throw Error('The video service is unavailable. Please reload the page.');
  return window.sb;
}

export async function listPublicVideos() {
  const sb = await getVideoClient();
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from('public_videos').select(columns).order('created_at', { ascending:false }).order('id', { ascending:false }).range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) return rows;
  }
}

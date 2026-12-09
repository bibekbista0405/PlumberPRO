import { apiRequest } from './apiClient';

// Voice note upload: init -> chunk(s) -> complete, then the chat message points at the stored file.
export async function uploadAudio(blob) {
  const init = await apiRequest('/media/audio/init', { method: 'POST', body: JSON.stringify({ size: blob.size }) });
  for (let i = 0; i < init.total_chunks; i += 1) {
    const part = blob.slice(i * init.chunk_bytes, Math.min(blob.size, (i + 1) * init.chunk_bytes));
    for (let attempt = 0; ; attempt += 1) {
      try { await apiRequest(`/media/audio/${init.token}/${i}`, { method: 'PUT', body: part, headers: { 'Content-Type': 'application/octet-stream' } }); break; }
      catch (e) { if (attempt >= 2 || (e.status && e.status < 500 && e.status !== 0)) throw e; await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); }
    }
  }
  return apiRequest(`/media/audio/${init.token}/complete`, { method: 'POST' });
}

export const sendVoiceMessage = (bookingId, url, ms) => apiRequest(`/messages/${bookingId}`, { method: 'POST', body: JSON.stringify({ message: '', attachment_url: url, attachment_ms: ms }) });

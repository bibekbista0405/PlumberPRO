// Voice notes: record with the phone microphone (MediaRecorder), show a live level, stop or cancel.
// Works in the Android WebView (RECORD_AUDIO is declared in the manifest) and in normal browsers.
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
export const MAX_VOICE_MS = 3 * 60 * 1000;
export const MIN_VOICE_MS = 700;

export const micSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
const pickType = () => TYPES.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } }) || '';

export class VoiceError extends Error {}
const explain = (e) => {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Microphone is off. Allow it in Settings > Apps > PlumbPro > Permissions.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No microphone was found on this phone.';
  if (n === 'NotReadableError') return 'The microphone is busy in another app. Close it and try again.';
  return 'Could not start the recording.';
};

// -> { stop(): Promise<{blob, ms}>, cancel(), ms(): number, level(): 0..1 }
export async function startRecording() {
  if (!micSupported()) throw new VoiceError('Voice notes are not supported on this phone.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { throw new VoiceError(explain(e)); }
  const mimeType = pickType();
  const rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 32000 } : undefined);
  const parts = []; const t0 = Date.now(); let done = false; let timer = null; let ctx = null; let analyser = null; let buf = null;
  try { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); const src = ctx.createMediaStreamSource(stream); analyser = ctx.createAnalyser(); analyser.fftSize = 256; src.connect(analyser); buf = new Uint8Array(analyser.fftSize); } catch { /* level meter is optional */ }
  const release = () => { clearTimeout(timer); stream.getTracks().forEach((t) => t.stop()); try { ctx && ctx.close(); } catch { /* ignore */ } };
  rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
  rec.start(250);
  let finish; const finished = new Promise((res) => { finish = res; });
  const autoStop = () => { if (!done) api.stop().then(() => {}); };
  const api = {
    ms: () => Date.now() - t0,
    level: () => { if (!analyser) return 0; analyser.getByteTimeDomainData(buf); let peak = 0; for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i] - 128)); return Math.min(1, peak / 64); },
    stop: () => {
      if (done) return finished; done = true; const ms = Math.min(Date.now() - t0, MAX_VOICE_MS);
      rec.onstop = () => { release(); finish({ blob: new Blob(parts, { type: rec.mimeType || mimeType || 'audio/webm' }), ms }); };
      try { rec.stop(); } catch { release(); finish({ blob: new Blob(parts, { type: mimeType || 'audio/webm' }), ms }); }
      return finished;
    },
    cancel: () => { if (done) return; done = true; rec.onstop = release; try { rec.stop(); } catch { release(); } finish({ blob: null, ms: 0 }); },
    onAutoStop: null,
  };
  timer = setTimeout(() => { autoStop(); api.onAutoStop && api.onAutoStop(); }, MAX_VOICE_MS);
  return api;
}

export const fmtVoice = (ms) => { const s = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

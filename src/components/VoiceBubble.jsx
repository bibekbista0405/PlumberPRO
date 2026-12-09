import React, { useMemo, useRef, useState } from 'react';
import Icon from './Icon';

const bars = (seed, n = 30) => { let h = 7; for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0; return Array.from({ length: n }, () => { h = (h * 1664525 + 1013904223) >>> 0; return 0.28 + ((h >>> 8) % 100) / 140; }); };
const clock = (ms) => { const s = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Voice message player: play / pause, tappable waveform, time left, 1x / 1.5x / 2x speed.
export default function VoiceBubble({ src, ms = 0 }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false); const [pos, setPos] = useState(0); const [rate, setRate] = useState(1); const [err, setErr] = useState(false);
  const shape = useMemo(() => bars(src || 'x'), [src]);
  const pct = ms ? Math.min(1, pos / ms) : 0;
  const toggle = async () => { const a = ref.current; if (!a) return; if (a.paused) { try { await a.play(); } catch { setErr(true); } } else a.pause(); };
  const seek = (e) => { const a = ref.current; if (!a || !ms) return; const r = e.currentTarget.getBoundingClientRect(); a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (ms / 1000); setPos(a.currentTime * 1000); };
  const speed = () => { const n = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(n); if (ref.current) ref.current.playbackRate = n; };
  return (
    <div className="voice-bubble">
      <audio ref={ref} src={src} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setPos(0); }} onTimeUpdate={(e) => setPos(e.currentTarget.currentTime * 1000)} onError={() => setErr(true)} />
      <button type="button" className="voice-play" onClick={toggle} aria-label={playing ? 'Pause voice message' : 'Play voice message'}><Icon name={playing ? 'pause' : 'play'} size={18} /></button>
      <div className="voice-body">
        <div className="voice-wave" onClick={seek} role="slider" tabIndex={0} aria-label="Voice message position" aria-valuemin={0} aria-valuemax={Math.round(ms / 1000)} aria-valuenow={Math.round(pos / 1000)}
          onKeyDown={(e) => { const a = ref.current; if (!a) return; if (e.key === 'ArrowRight') a.currentTime += 5; if (e.key === 'ArrowLeft') a.currentTime -= 5; }}>
          {shape.map((h, i) => <i key={i} style={{ height: `${h * 100}%` }} className={i / shape.length < pct ? 'on' : ''} />)}
        </div>
        <div className="voice-meta"><span>{err ? 'Can’t play' : clock(playing || pos ? Math.max(0, ms - pos) : ms)}</span><button type="button" onClick={speed} aria-label="Playback speed">{rate}x</button></div>
      </div>
    </div>
  );
}

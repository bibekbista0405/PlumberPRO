import React, { useEffect, useState } from 'react';
import { assetUrl } from '../api/apiClient';

// Round profile picture with an initial as the fallback (no photo, or the image failed to load).
export default function Avatar({ name, src, size = 36, className = '', title }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  const letter = String(name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={`pp-avatar ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} title={title}>
      {src && !bad ? <img src={assetUrl(src)} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : letter}
    </span>
  );
}

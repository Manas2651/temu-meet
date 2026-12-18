import { useEffect, useState } from 'react';

export function useAudioLevel(stream: MediaStream | null, enabled = true) {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!stream || !enabled) {
      setLevel(0);
      return;
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0 || !audioTracks.some((t) => t.enabled)) {
      setLevel(0);
      return;
    }

    let rafId = 0;
    let closed = false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.5;

    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (closed) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        sum += data[i];
      }
      const avg = sum / data.length;
      const normalized = Math.min(100, Math.round((avg / 90) * 100));
      setLevel(normalized);
      rafId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      closed = true;
      cancelAnimationFrame(rafId);
      source.disconnect();
      analyser.disconnect();
      ctx.close().catch(() => {});
    };
  }, [stream, enabled]);

  return {
    level,
    isSpeaking: level > 14,
  };
}

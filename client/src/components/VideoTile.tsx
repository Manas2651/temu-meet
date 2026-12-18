import { useEffect, useRef } from 'react';
import { MicOff, Hand, Monitor, Signal, Pin } from 'lucide-react';
import type { ConnectionQuality, Participant } from '../types/meet';
import { useAudioLevel } from '../hooks/useAudioLevel';

interface VideoTileProps {
  participant: Participant;
  stream: MediaStream | null;
  isSelf?: boolean;
  isPinned?: boolean;
  quality?: ConnectionQuality;
  speakerId?: string;
  backgroundBlur?: boolean;
  compact?: boolean;
  onPinToggle?: () => void;
}

export function VideoTile({
  participant,
  stream,
  isSelf = false,
  isPinned = false,
  quality = 'good',
  speakerId,
  backgroundBlur = false,
  compact = false,
  onPinToggle,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { isSpeaking } = useAudioLevel(stream, participant.audioEnabled);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) {
      el.play().catch(() => {});
    }

    if (!isSelf && speakerId && 'setSinkId' in el) {
      const sinkEl = el as HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> };
      sinkEl.setSinkId?.(speakerId).catch(() => {});
    }
  }, [stream, isSelf, speakerId]);

  const hasVideo =
    Boolean(stream && stream.getVideoTracks().length > 0) &&
    (participant.videoEnabled || participant.screenSharing);

  const initials = participant.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'G';

  const qualityColor =
    quality === 'good'
      ? 'text-emerald-400'
      : quality === 'fair'
      ? 'text-amber-400'
      : 'text-red-400';

  return (
    <div
      className={`animate-tile-in group relative w-full h-full rounded-2xl overflow-hidden bg-[#202124] border transition-all duration-200 ${
        isSpeaking && participant.audioEnabled
          ? 'border-blue-400 ring-2 ring-blue-400/50'
          : 'border-white/10'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSelf}
        className={`w-full h-full ${
          participant.screenSharing ? 'object-contain bg-black' : 'object-cover'
        } ${isSelf && !participant.screenSharing ? 'scale-x-[-1]' : ''} ${
          backgroundBlur && isSelf && !participant.screenSharing ? 'blur-[2px] brightness-95' : ''
        } ${hasVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {!hasVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#202124]">
          <div
            className={`${
              compact ? 'w-12 h-12 text-base' : 'w-20 h-20 text-2xl'
            } rounded-full bg-gradient-to-br from-blue-600/30 to-indigo-600/30 border border-blue-400/30 flex items-center justify-center font-semibold text-blue-200 select-none`}
          >
            {initials}
          </div>
        </div>
      )}

      {/* Top badges: Hand raised, Screen sharing, Pin */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-1.5">
          {participant.handRaised && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-black text-xs font-semibold shadow">
              <Hand className="w-3.5 h-3.5" />
              {!compact && 'Hand raised'}
            </span>
          )}
          {participant.screenSharing && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-600 text-white text-xs font-medium shadow">
              <Monitor className="w-3.5 h-3.5" />
              {!compact && 'Presenting'}
            </span>
          )}
        </div>

        {onPinToggle && (
          <button
            type="button"
            onClick={onPinToggle}
            title={isPinned ? 'Unpin' : 'Pin to stage'}
            className={`pointer-events-auto p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white transition opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer ${
              isPinned ? '!opacity-100 bg-blue-600 hover:bg-blue-500' : ''
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Bottom info bar */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-xs font-medium text-white max-w-[80%]">
          <span className="truncate">
            {participant.name}
            {isSelf ? ' (You)' : ''}
          </span>
          {participant.isHost && !compact && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-blue-200">Host</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!isSelf && (
            <span
              title={`Connection: ${quality}`}
              className="p-1.5 rounded-full bg-black/55 backdrop-blur-sm"
            >
              <Signal className={`w-3.5 h-3.5 ${qualityColor}`} />
            </span>
          )}
          {!participant.audioEnabled && (
            <span
              title="Muted"
              className="p-1.5 rounded-full bg-red-600/90 text-white"
            >
              <MicOff className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

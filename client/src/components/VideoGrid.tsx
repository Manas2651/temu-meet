import type { ConnectionQuality, LayoutMode, Participant } from '../types/meet';
import { VideoTile } from './VideoTile';

interface VideoGridProps {
  participants: Participant[];
  selfId: string;
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  remoteStreams: Map<string, MediaStream>;
  peerQuality: Map<string, ConnectionQuality>;
  layout: LayoutMode;
  pinnedId: string | null;
  onPinToggle: (id: string) => void;
  speakerId?: string;
  backgroundBlur?: boolean;
}

function getGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1 max-w-4xl mx-auto';
  if (count === 2) return 'grid-cols-1 md:grid-cols-2';
  if (count <= 4) return 'grid-cols-1 sm:grid-cols-2';
  if (count <= 6) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
}

export function VideoGrid({
  participants,
  selfId,
  localStream,
  screenStream,
  remoteStreams,
  peerQuality,
  layout,
  pinnedId,
  onPinToggle,
  speakerId,
  backgroundBlur = false,
}: VideoGridProps) {
  const getStream = (p: Participant): MediaStream | null => {
    if (p.id === selfId) {
      return p.screenSharing && screenStream ? screenStream : localStream;
    }
    return remoteStreams.get(p.id) ?? null;
  };

  // Determine primary participant for Spotlight / Sidebar / Screen share
  const presenter = participants.find((p) => p.screenSharing);
  const pinnedParticipant = pinnedId ? participants.find((p) => p.id === pinnedId) : undefined;
  const firstRemote = participants.find((p) => p.id !== selfId);
  const primary = pinnedParticipant || presenter || firstRemote || participants[0];

  const effectiveLayout: LayoutMode =
    presenter && layout === 'tiled' ? 'sidebar' : layout;

  if (effectiveLayout === 'spotlight' && primary) {
    const selfParticipant = participants.find((p) => p.id === selfId);
    const showPipSelf = selfParticipant && primary.id !== selfId;

    return (
      <div className="relative w-full h-full flex items-center justify-center p-2">
        <div className="w-full h-full max-w-6xl">
          <VideoTile
            participant={primary}
            stream={getStream(primary)}
            isSelf={primary.id === selfId}
            isPinned={pinnedId === primary.id}
            quality={peerQuality.get(primary.id)}
            speakerId={speakerId}
            backgroundBlur={backgroundBlur}
            onPinToggle={() => onPinToggle(primary.id)}
          />
        </div>

        {/* Picture-in-Picture self-view */}
        {showPipSelf && (
          <div className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 w-32 sm:w-44 md:w-56 aspect-video shadow-2xl z-10 rounded-2xl transition-all duration-200">
            <VideoTile
              participant={selfParticipant}
              stream={getStream(selfParticipant)}
              isSelf
              compact
              backgroundBlur={backgroundBlur}
              onPinToggle={() => onPinToggle(selfParticipant.id)}
            />
          </div>
        )}
      </div>
    );
  }

  if (effectiveLayout === 'sidebar' && primary && participants.length > 1) {
    const others = participants.filter((p) => p.id !== primary.id);
    return (
      <div className="w-full h-full flex flex-col lg:flex-row gap-3 p-2">
        <div className="flex-1 min-h-0">
          <VideoTile
            participant={primary}
            stream={getStream(primary)}
            isSelf={primary.id === selfId}
            isPinned={pinnedId === primary.id}
            quality={peerQuality.get(primary.id)}
            speakerId={speakerId}
            backgroundBlur={backgroundBlur}
            onPinToggle={() => onPinToggle(primary.id)}
          />
        </div>
        <div className="flex lg:flex-col gap-2.5 lg:w-64 overflow-x-auto lg:overflow-y-auto shrink-0">
          {others.map((p) => (
            <div key={p.id} className="w-44 lg:w-full aspect-video shrink-0">
              <VideoTile
                participant={p}
                stream={getStream(p)}
                isSelf={p.id === selfId}
                isPinned={pinnedId === p.id}
                quality={peerQuality.get(p.id)}
                speakerId={speakerId}
                backgroundBlur={backgroundBlur}
                compact
                onPinToggle={() => onPinToggle(p.id)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: Tiled grid
  return (
    <div className={`w-full h-full grid gap-3 p-2 auto-rows-fr ${getGridClass(participants.length)}`}>
      {participants.map((p) => (
        <VideoTile
          key={p.id}
          participant={p}
          stream={getStream(p)}
          isSelf={p.id === selfId}
          isPinned={pinnedId === p.id}
          quality={peerQuality.get(p.id)}
          speakerId={speakerId}
          backgroundBlur={backgroundBlur}
          onPinToggle={() => onPinToggle(p.id)}
        />
      ))}
    </div>
  );
}

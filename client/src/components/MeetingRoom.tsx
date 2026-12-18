import { useEffect, useRef, useState } from 'react';
import { Monitor, Loader2, WifiOff, X } from 'lucide-react';
import { useWebRTC } from '../hooks/useWebRTC';
import type { LayoutMode } from '../types/meet';
import { VideoGrid } from './VideoGrid';
import { ControlBar } from './ControlBar';
import { ChatPanel } from './ChatPanel';
import { ParticipantsPanel } from './ParticipantsPanel';

interface MeetingRoomProps {
  roomCode: string;
  displayName: string;
  localStream: MediaStream | null;
  initialAudioEnabled: boolean;
  initialVideoEnabled: boolean;
  speakerId: string;
  requireApproval: boolean;
  onCallEnded: (reason: 'left' | 'removed' | 'denied', durationSeconds: number) => void;
}

export function MeetingRoom({
  roomCode,
  displayName,
  localStream,
  initialAudioEnabled,
  initialVideoEnabled,
  speakerId,
  requireApproval: initialRequireApproval,
  onCallEnded,
}: MeetingRoomProps) {
  const joinedAtRef = useRef<number>(Date.now());
  const [layout, setLayout] = useState<LayoutMode>('tiled');
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<'chat' | 'people' | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [captionsEnabled, setCaptionsEnabled] = useState(false);
  const [captionText, setCaptionText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [backgroundBlur, setBackgroundBlur] = useState(false);

  const prevChatLenRef = useRef(0);

  const {
    selfId,
    isHost,
    isWaitingApproval,
    requireApproval,
    participants,
    waitingUsers,
    remoteStreams,
    peerQuality,
    chatMessages,
    reactions,
    audioEnabled,
    videoEnabled,
    screenSharing,
    screenStream,
    handRaised,
    connectionState,
    errorBanner,
    setErrorBanner,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    toggleHand,
    sendReaction,
    sendChatMessage,
    updateRequireApproval,
    admitUser,
    denyUser,
    muteParticipant,
    removeParticipant,
    leaveRoom,
  } = useWebRTC({
    roomCode,
    displayName,
    localStream,
    initialAudioEnabled,
    initialVideoEnabled,
    requireApproval: initialRequireApproval,
    onCallEnded: (reason) => {
      const durationSeconds = Math.max(0, Math.round((Date.now() - joinedAtRef.current) / 1000));
      localStream?.getTracks().forEach((t) => t.stop());
      onCallEnded(reason, durationSeconds);
    },
  });

  // Track unread chat messages when chat drawer is closed
  useEffect(() => {
    if (chatMessages.length > prevChatLenRef.current) {
      if (activeDrawer !== 'chat') {
        setUnreadChatCount((c) => c + (chatMessages.length - prevChatLenRef.current));
      }
      prevChatLenRef.current = chatMessages.length;
    }
  }, [chatMessages.length, activeDrawer]);

  // Keyboard shortcuts Ctrl/Cmd+D (mic) and Ctrl/Cmd+E (camera)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleAudio();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        toggleVideo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleAudio, toggleVideo]);

  // Optional browser Web Speech API live captions
  useEffect(() => {
    if (!captionsEnabled) {
      setCaptionText('');
      return;
    }

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setCaptionText('Live captions placeholder: SpeechRecognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        setCaptionText(`${displayName}: ${transcript.trim()}`);
      }
    };

    recognition.onerror = () => {
      setCaptionText('Listening for speech...');
    };

    try {
      recognition.start();
      setCaptionText('Listening for speech...');
    } catch {
      // Ignore start errors
    }

    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, [captionsEnabled, displayName]);

  const handleToggleChat = () => {
    setActiveDrawer((prev) => {
      const next = prev === 'chat' ? null : 'chat';
      if (next === 'chat') setUnreadChatCount(0);
      return next;
    });
  };

  const handleToggleParticipants = () => {
    setActiveDrawer((prev) => (prev === 'people' ? null : 'people'));
  };

  const handlePinToggle = (id: string) => {
    setPinnedId((prev) => (prev === id ? null : id));
  };

  if (isWaitingApproval) {
    return (
      <div className="min-h-screen bg-[#131314] text-[#e3e3e3] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#202124] border border-white/10 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <Loader2 className="w-10 h-10 text-blue-400 animate-spin mx-auto" />
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-white">Asking to be let in...</h2>
            <p className="text-sm text-[#9aa0a6]">
              You&apos;ll join the call as soon as the host admits you.
            </p>
          </div>
          <button
            type="button"
            onClick={leaveRoom}
            className="px-6 py-2.5 rounded-full bg-[#303134] hover:bg-[#3c4043] text-sm font-medium text-white transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#131314] text-[#e3e3e3] flex flex-col overflow-hidden">
      {/* Top Status Banners */}
      {screenSharing && (
        <div className="animate-slide-down px-4 py-2 bg-blue-600 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-4 shrink-0">
          <span className="flex items-center gap-2">
            <Monitor className="w-4 h-4" />
            You are presenting your screen to everyone
          </span>
          <button
            type="button"
            onClick={stopScreenShare}
            className="px-3 py-1 rounded-full bg-white text-blue-700 hover:bg-blue-50 text-xs font-semibold transition cursor-pointer"
          >
            Stop sharing
          </button>
        </div>
      )}

      {connectionState === 'connecting' && (
        <div className="px-4 py-2 bg-blue-500/15 border-b border-blue-500/30 text-blue-200 text-xs flex items-center justify-center gap-2 shrink-0">
          <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />
          Connecting to signaling server (free-tier servers may take ~30s to wake up)...
        </div>
      )}

      {connectionState === 'reconnecting' && (
        <div className="px-4 py-2 bg-amber-500/20 border-b border-amber-500/30 text-amber-200 text-xs flex items-center justify-center gap-2 shrink-0">
          <WifiOff className="w-4 h-4 text-amber-400" />
          Connection lost — attempting to reconnect...
        </div>
      )}

      {errorBanner && (
        <div className="px-4 py-2 bg-[#202124] border-b border-white/10 text-xs text-[#e3e3e3] flex items-center justify-between gap-2 shrink-0">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Stage + Side Drawer */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <main className="flex-1 min-w-0 h-full relative p-2 sm:p-4">
          <VideoGrid
            participants={participants}
            selfId={selfId}
            localStream={localStream}
            screenStream={screenStream}
            remoteStreams={remoteStreams}
            peerQuality={peerQuality}
            layout={layout}
            pinnedId={pinnedId}
            onPinToggle={handlePinToggle}
            speakerId={speakerId}
            backgroundBlur={backgroundBlur}
          />

          {/* Floating Reactions Overlay */}
          <div className="pointer-events-none absolute bottom-6 left-8 flex gap-3 z-20">
            {reactions.map((r) => (
              <div
                key={r.id}
                className="animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
                <span className="text-[10px] bg-black/70 text-white px-2 py-0.5 rounded-full mt-0.5">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Captions Overlay */}
          {captionsEnabled && (
            <div className="animate-pop-in pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 max-w-2xl w-[90%] z-20">
              <div className="bg-black/80 backdrop-blur-md border border-white/10 text-white text-sm px-4 py-2.5 rounded-xl text-center shadow-xl">
                {captionText || 'Live captions enabled'}
              </div>
            </div>
          )}
        </main>

        {activeDrawer === 'chat' && (
          <ChatPanel
            messages={chatMessages}
            selfId={selfId}
            onSendMessage={sendChatMessage}
            onClose={() => setActiveDrawer(null)}
          />
        )}

        {activeDrawer === 'people' && (
          <ParticipantsPanel
            roomCode={roomCode}
            participants={participants}
            waitingUsers={waitingUsers}
            selfId={selfId}
            isHost={isHost}
            requireApproval={requireApproval}
            onToggleRequireApproval={updateRequireApproval}
            onAdmitUser={admitUser}
            onDenyUser={denyUser}
            onMuteParticipant={muteParticipant}
            onRemoveParticipant={removeParticipant}
            onClose={() => setActiveDrawer(null)}
          />
        )}
      </div>

      {/* Bottom Control Bar */}
      <ControlBar
        roomCode={roomCode}
        audioEnabled={audioEnabled}
        videoEnabled={videoEnabled}
        screenSharing={screenSharing}
        handRaised={handRaised}
        captionsEnabled={captionsEnabled}
        isRecording={isRecording}
        backgroundBlur={backgroundBlur}
        layout={layout}
        chatOpen={activeDrawer === 'chat'}
        participantsOpen={activeDrawer === 'people'}
        unreadChatCount={unreadChatCount}
        participantCount={participants.length}
        waitingCount={isHost ? waitingUsers.length : 0}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onStartScreenShare={startScreenShare}
        onStopScreenShare={stopScreenShare}
        onToggleHand={toggleHand}
        onSendReaction={sendReaction}
        onToggleCaptions={() => setCaptionsEnabled((v) => !v)}
        onToggleRecording={() => setIsRecording((v) => !v)}
        onToggleBackgroundBlur={() => setBackgroundBlur((v) => !v)}
        onChangeLayout={setLayout}
        onToggleChat={handleToggleChat}
        onToggleParticipants={handleToggleParticipants}
        onLeave={leaveRoom}
      />
    </div>
  );
}

// Minimal SpeechRecognition type declarations for TypeScript
interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  start: () => void;
  stop: () => void;
}

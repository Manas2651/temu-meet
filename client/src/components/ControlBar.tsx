import { useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  Hand,
  Smile,
  Captions,
  MoreVertical,
  MessageSquare,
  Users,
  PhoneOff,
  LayoutGrid,
  Maximize2,
  PanelRight,
  Disc,
  Sparkles,
} from 'lucide-react';
import type { LayoutMode } from '../types/meet';

const REACTION_EMOJIS = ['👍', '👏', '😂', '❤️', '🎉', '😮'];

interface ControlBarProps {
  roomCode: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  captionsEnabled: boolean;
  isRecording: boolean;
  backgroundBlur: boolean;
  layout: LayoutMode;
  chatOpen: boolean;
  participantsOpen: boolean;
  unreadChatCount: number;
  participantCount: number;
  waitingCount: number;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onStartScreenShare: (includeSystemAudio: boolean) => void;
  onStopScreenShare: () => void;
  onToggleHand: () => void;
  onSendReaction: (emoji: string) => void;
  onToggleCaptions: () => void;
  onToggleRecording: () => void;
  onToggleBackgroundBlur: () => void;
  onChangeLayout: (layout: LayoutMode) => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onLeave: () => void;
}

export function ControlBar({
  roomCode,
  audioEnabled,
  videoEnabled,
  screenSharing,
  handRaised,
  captionsEnabled,
  isRecording,
  backgroundBlur,
  layout,
  chatOpen,
  participantsOpen,
  unreadChatCount,
  participantCount,
  waitingCount,
  onToggleAudio,
  onToggleVideo,
  onStartScreenShare,
  onStopScreenShare,
  onToggleHand,
  onSendReaction,
  onToggleCaptions,
  onToggleRecording,
  onToggleBackgroundBlur,
  onChangeLayout,
  onToggleChat,
  onToggleParticipants,
  onLeave,
}: ControlBarProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  return (
    <footer className="relative px-2 sm:px-4 py-2.5 sm:py-3 bg-[#131314] border-t border-white/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 select-none">
      {/* Left: Room code & recording badge */}
      <div className="hidden md:flex items-center gap-3 min-w-0">
        <span className="text-sm font-medium text-[#e3e3e3] font-mono">{roomCode}</span>
        {isRecording && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            REC
          </span>
        )}
      </div>

      {/* Center: Primary Call Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 mx-auto">
        <button
          type="button"
          onClick={onToggleAudio}
          title={audioEnabled ? 'Mute (Ctrl/Cmd+D)' : 'Unmute (Ctrl/Cmd+D)'}
          aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            audioEnabled
              ? 'bg-[#303134] hover:bg-[#3c4043] text-white'
              : 'bg-red-600 hover:bg-red-500 text-white'
          }`}
        >
          {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          title={videoEnabled ? 'Turn off camera (Ctrl/Cmd+E)' : 'Turn on camera (Ctrl/Cmd+E)'}
          aria-label={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            videoEnabled
              ? 'bg-[#303134] hover:bg-[#3c4043] text-white'
              : 'bg-red-600 hover:bg-red-500 text-white'
          }`}
        >
          {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </button>

        {/* Screen Share */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (screenSharing) {
                onStopScreenShare();
                setShowShareMenu(false);
              } else {
                setShowShareMenu((v) => !v);
                setShowReactions(false);
                setShowMore(false);
              }
            }}
            title={screenSharing ? 'Stop presenting' : 'Present screen'}
            aria-label={screenSharing ? 'Stop presenting' : 'Present screen'}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
              screenSharing
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'bg-[#303134] hover:bg-[#3c4043] text-white'
            }`}
          >
            {screenSharing ? <MonitorOff className="w-5 h-5" /> : <MonitorUp className="w-5 h-5" />}
          </button>

          {showShareMenu && !screenSharing && (
            <div className="animate-pop-in absolute bottom-14 left-1/2 -translate-x-1/2 w-56 bg-[#202124] border border-white/15 rounded-2xl p-1.5 shadow-2xl z-30">
              <button
                type="button"
                onClick={() => {
                  setShowShareMenu(false);
                  onStartScreenShare(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs hover:bg-white/10 text-white transition cursor-pointer"
              >
                Share screen with system audio
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowShareMenu(false);
                  onStartScreenShare(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs hover:bg-white/10 text-[#c4c7c5] transition cursor-pointer"
              >
                Share screen (video only)
              </button>
            </div>
          )}
        </div>

        {/* Raise Hand */}
        <button
          type="button"
          onClick={onToggleHand}
          title={handRaised ? 'Lower hand' : 'Raise hand'}
          aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            handRaised
              ? 'bg-amber-500 hover:bg-amber-400 text-black'
              : 'bg-[#303134] hover:bg-[#3c4043] text-white'
          }`}
        >
          <Hand className="w-5 h-5" />
        </button>

        {/* Reactions */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowReactions((v) => !v);
              setShowMore(false);
              setShowShareMenu(false);
            }}
            title="Send reaction"
            aria-label="Send reaction"
            className="w-11 h-11 rounded-full bg-[#303134] hover:bg-[#3c4043] text-white flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
          >
            <Smile className="w-5 h-5" />
          </button>

          {showReactions && (
            <div className="animate-pop-in absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#202124] border border-white/15 rounded-full px-2.5 py-1.5 shadow-2xl z-30">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onSendReaction(emoji);
                    setShowReactions(false);
                  }}
                  className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-lg transition cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Captions */}
        <button
          type="button"
          onClick={onToggleCaptions}
          title={captionsEnabled ? 'Turn off captions' : 'Turn on live captions'}
          aria-label="Toggle captions"
          className={`hidden sm:flex w-11 h-11 rounded-full items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            captionsEnabled
              ? 'bg-blue-600 hover:bg-blue-500 text-white'
              : 'bg-[#303134] hover:bg-[#3c4043] text-white'
          }`}
        >
          <Captions className="w-5 h-5" />
        </button>

        {/* More Options */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowMore((v) => !v);
              setShowReactions(false);
              setShowShareMenu(false);
            }}
            title="More options"
            aria-label="More options"
            className="w-11 h-11 rounded-full bg-[#303134] hover:bg-[#3c4043] text-white flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {showMore && (
            <div className="animate-pop-in absolute bottom-14 right-0 w-60 bg-[#202124] border border-white/15 rounded-2xl p-2 shadow-2xl z-30 space-y-1">
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#9aa0a6]">
                Layout
              </div>
              {(
                [
                  { id: 'tiled', label: 'Tiled view', icon: LayoutGrid },
                  { id: 'spotlight', label: 'Spotlight view', icon: Maximize2 },
                  { id: 'sidebar', label: 'Sidebar view', icon: PanelRight },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onChangeLayout(id);
                    setShowMore(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                    layout === id ? 'bg-blue-600/20 text-blue-300' : 'hover:bg-white/10 text-[#e3e3e3]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {label}
                  </span>
                  {layout === id && <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                </button>
              ))}

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                onClick={() => {
                  onToggleRecording();
                  setShowMore(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-white/10 text-[#e3e3e3] transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Disc className={`w-4 h-4 ${isRecording ? 'text-red-400' : ''}`} />
                  {isRecording ? 'Stop recording' : 'Record meeting'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleBackgroundBlur();
                  setShowMore(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-white/10 text-[#e3e3e3] transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className={`w-4 h-4 ${backgroundBlur ? 'text-blue-400' : ''}`} />
                  {backgroundBlur ? 'Disable background blur' : 'Apply background blur'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Leave Call */}
        <button
          type="button"
          onClick={onLeave}
          title="Leave call"
          aria-label="Leave call"
          className="px-5 h-11 rounded-full bg-red-600 hover:bg-red-500 active:bg-red-700 text-white flex items-center justify-center gap-2 transition focus:outline-none focus:ring-2 focus:ring-red-400 cursor-pointer ml-1"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>

      {/* Right: Side Panel Toggles */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleParticipants}
          title="People"
          aria-label="Toggle participants panel"
          className={`relative w-10 h-10 rounded-full flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            participantsOpen ? 'bg-blue-600/25 text-blue-300' : 'hover:bg-white/10 text-[#e3e3e3]'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#303134] text-[10px] font-semibold flex items-center justify-center text-white border border-[#131314]">
            {participantCount}
          </span>
          {waitingCount > 0 && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#131314]" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleChat}
          title="Chat with everyone"
          aria-label="Toggle chat panel"
          className={`relative w-10 h-10 rounded-full flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
            chatOpen ? 'bg-blue-600/25 text-blue-300' : 'hover:bg-white/10 text-[#e3e3e3]'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          {unreadChatCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-500 text-[10px] font-semibold flex items-center justify-center text-white">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>
      </div>
    </footer>
  );
}

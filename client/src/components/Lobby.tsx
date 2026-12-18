import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Copy,
  Check,
  ArrowLeft,
  AlertTriangle,
  Volume2,
  Camera,
} from 'lucide-react';
import { useMediaDevices } from '../hooks/useMediaDevices';
import { useAudioLevel } from '../hooks/useAudioLevel';
import { apiUrl } from '../config';

export interface LobbyJoinPayload {
  displayName: string;
  stream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  speakerId: string;
}

interface LobbyProps {
  roomCode: string;
  isCreating: boolean;
  onBack: () => void;
  onJoin: (payload: LobbyJoinPayload) => void;
}

export function Lobby({ roomCode, isCreating, onBack, onJoin }: LobbyProps) {
  const {
    cameras,
    mics,
    speakers,
    selection,
    setSelection,
    permissionError,
    acquireLocalStream,
  } = useMediaDevices();

  const [displayName, setDisplayName] = useState(() => localStorage.getItem('advent-meet-name') || '');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [roomRequiresApproval, setRoomRequiresApproval] = useState(false);
  const [copied, setCopied] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const joinedRef = useRef(false);

  const { level } = useAudioLevel(previewStream, audioEnabled);

  // Check if room already exists and requires host approval
  useEffect(() => {
    if (isCreating) return;
    fetch(apiUrl(`/api/rooms/${roomCode}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { exists?: boolean; requireApproval?: boolean } | null) => {
        if (data?.exists && data.requireApproval) {
          setRoomRequiresApproval(true);
        }
      })
      .catch(() => {});
  }, [roomCode, isCreating]);

  // Acquire preview stream whenever selected camera/mic changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stream = await acquireLocalStream({
        cameraId: selection.cameraId || undefined,
        micId: selection.micId || undefined,
        wantVideo: true,
        wantAudio: true,
      });
      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = stream;
      if (stream) {
        stream.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
        stream.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
      }
      setPreviewStream(stream);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection.cameraId, selection.micId]);

  // Cleanup preview stream only if user leaves Lobby without joining
  useEffect(() => {
    return () => {
      if (!joinedRef.current && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Attach preview stream to <video>
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = previewStream;
    }
  }, [previewStream]);

  const toggleMic = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
  };

  const toggleCam = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
  };

  // Keyboard shortcuts Ctrl/Cmd+D and Ctrl/Cmd+E
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleMic();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        toggleCam();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleEnterMeeting = () => {
    const cleanName = displayName.trim() || 'Guest';
    localStorage.setItem('advent-meet-name', cleanName);
    joinedRef.current = true;
    onJoin({
      displayName: cleanName,
      stream: streamRef.current,
      audioEnabled: audioEnabled && Boolean(streamRef.current?.getAudioTracks().length),
      videoEnabled: videoEnabled && Boolean(streamRef.current?.getVideoTracks().length),
      speakerId: selection.speakerId,
    });
  };

  const hasVideoTrack = Boolean(previewStream?.getVideoTracks().length) && videoEnabled;

  return (
    <div className="min-h-screen bg-[#131314] text-[#e3e3e3] flex flex-col">
      <header className="px-6 py-4 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#c4c7c5] hover:text-white transition focus:outline-none focus:ring-2 focus:ring-blue-400 rounded-lg px-2 py-1 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono text-[#9aa0a6] bg-[#202124] px-3 py-1.5 rounded-full border border-white/10">
            {roomCode}
          </span>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-[#202124] hover:bg-[#2c2e33] border border-white/10 transition cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied link' : 'Copy invite'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 grid lg:grid-cols-[1.4fr_1fr] gap-8 items-center">
        {/* Video Preview */}
        <div className="space-y-4">
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#202124] border border-white/10 shadow-2xl">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${hasVideoTrack ? 'block' : 'hidden'}`}
            />
            {!hasVideoTrack && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#202124]">
                <div className="w-20 h-20 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-2xl font-semibold text-blue-300">
                  {(displayName.trim()[0] || 'G').toUpperCase()}
                </div>
                <p className="text-sm text-[#9aa0a6]">
                  {previewStream?.getVideoTracks().length ? 'Camera is off' : 'No camera available'}
                </p>
              </div>
            )}

            {/* Mic level indicator pill */}
            <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
              {audioEnabled ? (
                <Mic className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <MicOff className="w-3.5 h-3.5 text-red-400" />
              )}
              <div className="w-16 h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${audioEnabled ? level : 0}%` }}
                />
              </div>
            </div>

            {/* Bottom-center quick toggles */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMic}
                aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
                title="Toggle microphone (Ctrl/Cmd+D)"
                className={`w-12 h-12 rounded-full flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
                  audioEnabled
                    ? 'bg-[#202124]/90 hover:bg-[#3c4043] text-white border border-white/20'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={toggleCam}
                aria-label={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
                title="Toggle camera (Ctrl/Cmd+E)"
                className={`w-12 h-12 rounded-full flex items-center justify-center transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer ${
                  videoEnabled
                    ? 'bg-[#202124]/90 hover:bg-[#3c4043] text-white border border-white/20'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Device selectors */}
          <div className="grid sm:grid-cols-3 gap-2.5">
            <label className="flex items-center gap-2 bg-[#202124] border border-white/10 rounded-xl px-3 py-2 text-xs">
              <Mic className="w-4 h-4 text-[#9aa0a6] shrink-0" />
              <select
                value={selection.micId}
                onChange={(e) => setSelection((s) => ({ ...s, micId: e.target.value }))}
                aria-label="Select microphone"
                className="bg-transparent text-[#e3e3e3] w-full focus:outline-none truncate"
              >
                {mics.length === 0 ? (
                  <option value="">No microphone</option>
                ) : (
                  mics.map((m, idx) => (
                    <option key={m.deviceId || idx} value={m.deviceId} className="bg-[#202124]">
                      {m.label || `Microphone ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="flex items-center gap-2 bg-[#202124] border border-white/10 rounded-xl px-3 py-2 text-xs">
              <Volume2 className="w-4 h-4 text-[#9aa0a6] shrink-0" />
              <select
                value={selection.speakerId}
                onChange={(e) => setSelection((s) => ({ ...s, speakerId: e.target.value }))}
                aria-label="Select speaker"
                className="bg-transparent text-[#e3e3e3] w-full focus:outline-none truncate"
              >
                {speakers.length === 0 ? (
                  <option value="">Default speaker</option>
                ) : (
                  speakers.map((s, idx) => (
                    <option key={s.deviceId || idx} value={s.deviceId} className="bg-[#202124]">
                      {s.label || `Speaker ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="flex items-center gap-2 bg-[#202124] border border-white/10 rounded-xl px-3 py-2 text-xs">
              <Camera className="w-4 h-4 text-[#9aa0a6] shrink-0" />
              <select
                value={selection.cameraId}
                onChange={(e) => setSelection((s) => ({ ...s, cameraId: e.target.value }))}
                aria-label="Select camera"
                className="bg-transparent text-[#e3e3e3] w-full focus:outline-none truncate"
              >
                {cameras.length === 0 ? (
                  <option value="">No camera</option>
                ) : (
                  cameras.map((c, idx) => (
                    <option key={c.deviceId || idx} value={c.deviceId} className="bg-[#202124]">
                      {c.label || `Camera ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          {permissionError && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{permissionError}</span>
            </div>
          )}
        </div>

        {/* Right Join Card */}
        <div className="bg-[#202124] border border-white/10 rounded-3xl p-7 space-y-6 text-center shadow-xl">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold text-white">Ready to join?</h2>
            <p className="text-sm text-[#9aa0a6]">
              {roomRequiresApproval
                ? 'This meeting has a waiting room. The host will admit you shortly.'
                : 'Choose your display name before entering the call.'}
            </p>
          </div>

          <div className="text-left space-y-1.5">
            <label htmlFor="display-name" className="text-xs font-medium text-[#c4c7c5]">
              Your name
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleEnterMeeting();
              }}
              placeholder="e.g. Alex Morgan"
              maxLength={48}
              className="w-full px-4 py-3 rounded-xl bg-[#131314] border border-white/15 text-sm text-white placeholder-[#5f6368] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
            />
          </div>

          <button
            type="button"
            onClick={handleEnterMeeting}
            className="w-full py-3.5 rounded-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-medium text-sm transition focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-[#202124] cursor-pointer"
          >
            {roomRequiresApproval ? 'Ask to join' : 'Join now'}
          </button>

          <p className="text-xs text-[#9aa0a6]">
            Shortcuts: <kbd className="px-1.5 py-0.5 rounded bg-[#131314] border border-white/10">Ctrl/Cmd+D</kbd> mic ·{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-[#131314] border border-white/10">Ctrl/Cmd+E</kbd> camera
          </p>
        </div>
      </main>
    </div>
  );
}

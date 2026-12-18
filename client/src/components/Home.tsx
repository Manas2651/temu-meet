import { useState, type FormEvent } from 'react';
import { Video, Keyboard, ShieldCheck, Users, MessageSquare, MonitorUp, ArrowRight } from 'lucide-react';
import { generateLocalMeetingCode, isValidMeetingCode, normalizeMeetingCode } from '../utils/meetingCode';
import { apiUrl } from '../config';

interface HomeProps {
  onProceedToLobby: (code: string, options: { isCreating: boolean; requireApproval: boolean }) => void;
}

export function Home({ onProceedToLobby }: HomeProps) {
  const [codeInput, setCodeInput] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreateMeeting = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/rooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requireApproval }),
      });
      if (res.ok) {
        const data = (await res.json()) as { code: string; requireApproval: boolean };
        onProceedToLobby(data.code, { isCreating: true, requireApproval: data.requireApproval });
        return;
      }
    } catch {
      // Fallback to local code generation if API proxy is unavailable
    } finally {
      setCreating(false);
    }
    const fallbackCode = generateLocalMeetingCode();
    onProceedToLobby(fallbackCode, { isCreating: true, requireApproval });
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeMeetingCode(codeInput);
    if (!isValidMeetingCode(normalized)) {
      setError('Enter a valid meeting code (e.g. abc-defg-hij) or full invite link.');
      return;
    }
    setError(null);
    onProceedToLobby(normalized, { isCreating: false, requireApproval: false });
  };

  return (
    <div className="min-h-screen bg-[#131314] text-[#e3e3e3] flex flex-col">
      {/* Top Navbar */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Video className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-white">Advent Meet</span>
        </div>
        <div className="text-xs text-[#9aa0a6] hidden sm:flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          WebRTC Peer-to-Peer Encrypted
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 grid lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-7">
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-tight">
              Video calls and meetings for everyone.
            </h1>
            <p className="text-base sm:text-lg text-[#9aa0a6] max-w-xl leading-relaxed">
              Connect, collaborate, and share your screen in real time with crystal-clear WebRTC audio, adaptive video layouts, and host controls.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleCreateMeeting}
                disabled={creating}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-medium transition focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-[#131314] disabled:opacity-60 cursor-pointer"
              >
                <Video className="w-5 h-5" />
                {creating ? 'Creating...' : 'New meeting'}
              </button>

              <form onSubmit={handleJoinSubmit} className="flex-1 flex items-center gap-2">
                <div className="relative flex-1">
                  <Keyboard className="w-4 h-4 text-[#9aa0a6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter a code or link (abc-defg-hij)"
                    aria-label="Meeting code or link"
                    className="w-full pl-10 pr-4 py-3.5 rounded-full bg-[#202124] border border-white/15 text-sm text-white placeholder-[#9aa0a6] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!codeInput.trim()}
                  className="px-5 py-3.5 rounded-full text-sm font-medium text-blue-400 hover:bg-blue-500/10 disabled:text-[#5f6368] disabled:hover:bg-transparent transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                >
                  Join
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Host waiting room toggle */}
            <label className="inline-flex items-center gap-2.5 text-sm text-[#c4c7c5] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-[#202124] text-blue-500 focus:ring-blue-500 focus:ring-offset-[#131314]"
              />
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Require host approval (waiting room) for new meetings</span>
            </label>

            {error && (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Feature Card */}
        <div className="bg-[#202124] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="aspect-video rounded-2xl bg-gradient-to-br from-[#1a1c20] to-[#131314] border border-white/10 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
            <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
              <div className="h-20 rounded-xl bg-[#2a2d32] border border-blue-500/50 flex items-center justify-center">
                <div className="w-9 h-9 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center font-semibold text-sm">
                  YN
                </div>
              </div>
              <div className="h-20 rounded-xl bg-[#2a2d32] border border-white/10 flex items-center justify-center">
                <div className="w-9 h-9 rounded-full bg-emerald-600/30 text-emerald-300 flex items-center justify-center font-semibold text-sm">
                  AK
                </div>
              </div>
            </div>
            <p className="text-xs text-[#9aa0a6] mt-4">
              Instant peer-to-peer rooms with adaptive Tiled, Spotlight &amp; Sidebar layouts
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-2xl bg-[#131314]/60 border border-white/5 space-y-1.5">
              <MonitorUp className="w-4 h-4 text-blue-400" />
              <div className="font-medium text-white">Screen Share</div>
              <div className="text-xs text-[#9aa0a6]">Share tabs or windows with system audio</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#131314]/60 border border-white/5 space-y-1.5">
              <Users className="w-4 h-4 text-emerald-400" />
              <div className="font-medium text-white">Host Controls</div>
              <div className="text-xs text-[#9aa0a6]">Waiting room, mute &amp; remove peers</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#131314]/60 border border-white/5 space-y-1.5">
              <MessageSquare className="w-4 h-4 text-purple-400" />
              <div className="font-medium text-white">Live Chat</div>
              <div className="text-xs text-[#9aa0a6]">Real-time messaging &amp; reactions</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

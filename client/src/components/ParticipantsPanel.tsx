import { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Mic,
  MicOff,
  Hand,
  UserX,
  ShieldCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { Participant, WaitingUser } from '../types/meet';

interface ParticipantsPanelProps {
  roomCode: string;
  participants: Participant[];
  waitingUsers: WaitingUser[];
  selfId: string;
  isHost: boolean;
  requireApproval: boolean;
  onToggleRequireApproval: (next: boolean) => void;
  onAdmitUser: (id: string) => void;
  onDenyUser: (id: string) => void;
  onMuteParticipant: (id: string) => void;
  onRemoveParticipant: (id: string) => void;
  onClose: () => void;
}

export function ParticipantsPanel({
  roomCode,
  participants,
  waitingUsers,
  selfId,
  isHost,
  requireApproval,
  onToggleRequireApproval,
  onAdmitUser,
  onDenyUser,
  onMuteParticipant,
  onRemoveParticipant,
  onClose,
}: ParticipantsPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <aside className="fixed inset-0 z-40 sm:static sm:inset-auto sm:z-auto w-full sm:w-80 lg:w-96 h-full bg-[#202124] border-l border-white/10 flex flex-col animate-drawer-in shadow-2xl sm:shadow-none">
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">People ({participants.length})</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close people panel"
          className="p-1.5 rounded-full hover:bg-white/10 text-[#9aa0a6] hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Invite link */}
        <button
          type="button"
          onClick={handleCopyInvite}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 text-xs font-medium transition cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Invite link copied!' : 'Copy invite link'}
        </button>

        {/* Host Waiting Room Toggle */}
        {isHost && (
          <div className="p-3 rounded-2xl bg-[#131314]/70 border border-white/10 space-y-2">
            <label className="flex items-center justify-between gap-2 text-xs text-[#e3e3e3] cursor-pointer">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                Waiting room approval
              </span>
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => onToggleRequireApproval(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-[#202124] text-blue-500 focus:ring-blue-500"
              />
            </label>
          </div>
        )}

        {/* Waiting Room Queue */}
        {isHost && waitingUsers.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Waiting to join ({waitingUsers.length})
            </div>
            <div className="space-y-2">
              {waitingUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25"
                >
                  <span className="text-sm text-white truncate">{u.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdmitUser(u.id)}
                      title="Admit"
                      className="p-1.5 rounded-full bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDenyUser(u.id)}
                      title="Deny"
                      className="p-1.5 rounded-full bg-red-600/20 hover:bg-red-600/40 text-red-300 transition cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* In Call List */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9aa0a6]">
            In call
          </div>
          <div className="space-y-1.5">
            {participants.map((p) => {
              const isSelf = p.id === selfId;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-white/5 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-blue-600/25 text-blue-200 flex items-center justify-center text-xs font-semibold shrink-0">
                      {(p.name[0] || 'G').toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm text-white truncate">
                        {p.name}
                        {isSelf ? ' (You)' : ''}
                      </div>
                      {p.isHost && (
                        <div className="text-[11px] text-blue-300">Meeting host</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {p.handRaised && (
                      <span title="Hand raised" className="p-1 text-amber-400">
                        <Hand className="w-4 h-4" />
                      </span>
                    )}
                    {p.audioEnabled ? (
                      <span className="p-1 text-emerald-400" title="Mic on">
                        <Mic className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="p-1 text-red-400" title="Muted">
                        <MicOff className="w-4 h-4" />
                      </span>
                    )}

                    {isHost && !isSelf && (
                      <>
                        {p.audioEnabled && (
                          <button
                            type="button"
                            onClick={() => onMuteParticipant(p.id)}
                            title={`Mute ${p.name}`}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#c4c7c5] hover:text-white transition cursor-pointer"
                          >
                            <MicOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveParticipant(p.id)}
                          title={`Remove ${p.name}`}
                          className="p-1.5 rounded-full hover:bg-red-500/20 text-[#c4c7c5] hover:text-red-400 transition cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}

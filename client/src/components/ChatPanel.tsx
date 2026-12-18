import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import type { ChatMessage } from '../types/meet';

interface ChatPanelProps {
  messages: ChatMessage[];
  selfId: string;
  onSendMessage: (text: string) => void;
  onClose: () => void;
}

export function ChatPanel({ messages, selfId, onSendMessage, onClose }: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <aside className="fixed inset-0 z-40 sm:static sm:inset-auto sm:z-auto w-full sm:w-80 lg:w-96 h-full bg-[#202124] border-l border-white/10 flex flex-col animate-drawer-in shadow-2xl sm:shadow-none">
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">In-call messages</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="p-1.5 rounded-full hover:bg-white/10 text-[#9aa0a6] hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center px-4">
            <p className="text-xs text-[#9aa0a6] leading-relaxed">
              Messages can only be seen by people in the call and are deleted when the call ends.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.senderId === selfId;
            const time = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div key={msg.id} className="space-y-1 animate-fade-in">
                <div className="flex items-baseline gap-2 text-xs">
                  <span className="font-semibold text-white">
                    {isSelf ? 'You' : msg.senderName}
                  </span>
                  <span className="text-[11px] text-[#9aa0a6]">{time}</span>
                </div>
                <p className="text-sm text-[#e3e3e3] bg-[#131314]/70 border border-white/5 rounded-2xl rounded-tl-sm px-3.5 py-2 break-words">
                  {msg.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-white/10 flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Send a message to everyone"
          maxLength={1000}
          className="flex-1 px-4 py-2.5 rounded-full bg-[#131314] border border-white/15 text-sm text-white placeholder-[#9aa0a6] focus:outline-none focus:border-blue-400"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send message"
          className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-500 disabled:bg-[#303134] disabled:text-[#5f6368] text-white flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}

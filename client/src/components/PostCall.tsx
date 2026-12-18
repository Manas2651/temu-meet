import { RotateCcw, Home as HomeIcon, Clock } from 'lucide-react';
import type { PostCallSummary } from '../types/meet';
import { formatDuration } from '../utils/meetingCode';

interface PostCallProps {
  summary: PostCallSummary;
  onRejoin: () => void;
  onReturnHome: () => void;
}

export function PostCall({ summary, onRejoin, onReturnHome }: PostCallProps) {
  const headline =
    summary.reason === 'removed'
      ? 'You were removed from the meeting'
      : summary.reason === 'denied'
      ? 'Your request to join was declined'
      : 'You left the meeting';

  return (
    <div className="min-h-screen bg-[#131314] text-[#e3e3e3] flex items-center justify-center p-6">
      <div className="animate-pop-in max-w-md w-full bg-[#202124] border border-white/10 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-white">{headline}</h1>
          <p className="text-sm text-[#9aa0a6] font-mono">{summary.code}</p>
        </div>

        {summary.reason !== 'denied' && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#131314] border border-white/10 text-xs text-[#c4c7c5]">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            Call duration: <span className="font-medium text-white">{formatDuration(summary.durationSeconds)}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          {summary.reason !== 'denied' && (
            <button
              type="button"
              onClick={onRejoin}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#303134] hover:bg-[#3c4043] text-white text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Rejoin
            </button>
          )}
          <button
            type="button"
            onClick={onReturnHome}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
          >
            <HomeIcon className="w-4 h-4" />
            Return to home screen
          </button>
        </div>
      </div>
    </div>
  );
}

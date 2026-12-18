import { useEffect, useState } from 'react';
import { Home } from './components/Home';
import { Lobby, type LobbyJoinPayload } from './components/Lobby';
import { MeetingRoom } from './components/MeetingRoom';
import { PostCall } from './components/PostCall';
import type { PostCallSummary } from './types/meet';
import { isValidMeetingCode, normalizeMeetingCode } from './utils/meetingCode';

type AppView =
  | { stage: 'home' }
  | { stage: 'lobby'; code: string; isCreating: boolean; requireApproval: boolean }
  | {
      stage: 'room';
      code: string;
      requireApproval: boolean;
      joinPayload: LobbyJoinPayload;
    }
  | { stage: 'postcall'; summary: PostCallSummary };

export function App() {
  const [view, setView] = useState<AppView>({ stage: 'home' });

  // Support direct invite links like /?room=abc-defg-hij or /abc-defg-hij
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('room');
    const candidate = normalizeMeetingCode(fromQuery || window.location.pathname);
    if (isValidMeetingCode(candidate)) {
      setView({ stage: 'lobby', code: candidate, isCreating: false, requireApproval: false });
    }
  }, []);

  if (view.stage === 'home') {
    return (
      <Home
        onProceedToLobby={(code, options) => {
          window.history.replaceState(null, '', `/?room=${code}`);
          setView({
            stage: 'lobby',
            code,
            isCreating: options.isCreating,
            requireApproval: options.requireApproval,
          });
        }}
      />
    );
  }

  if (view.stage === 'lobby') {
    return (
      <Lobby
        roomCode={view.code}
        isCreating={view.isCreating}
        onBack={() => {
          window.history.replaceState(null, '', '/');
          setView({ stage: 'home' });
        }}
        onJoin={(joinPayload) => {
          setView({
            stage: 'room',
            code: view.code,
            requireApproval: view.requireApproval,
            joinPayload,
          });
        }}
      />
    );
  }

  if (view.stage === 'room') {
    return (
      <MeetingRoom
        roomCode={view.code}
        displayName={view.joinPayload.displayName}
        localStream={view.joinPayload.stream}
        initialAudioEnabled={view.joinPayload.audioEnabled}
        initialVideoEnabled={view.joinPayload.videoEnabled}
        speakerId={view.joinPayload.speakerId}
        requireApproval={view.requireApproval}
        onCallEnded={(reason, durationSeconds) => {
          setView({
            stage: 'postcall',
            summary: { code: view.code, reason, durationSeconds },
          });
        }}
      />
    );
  }

  return (
    <PostCall
      summary={view.summary}
      onRejoin={() => {
        setView({
          stage: 'lobby',
          code: view.summary.code,
          isCreating: false,
          requireApproval: false,
        });
      }}
      onReturnHome={() => {
        window.history.replaceState(null, '', '/');
        setView({ stage: 'home' });
      }}
    />
  );
}

export default App;

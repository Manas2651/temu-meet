export type LayoutMode = 'tiled' | 'spotlight' | 'sidebar';

export type ConnectionQuality = 'good' | 'fair' | 'poor' | 'connecting';

export interface Participant {
  id: string;
  name: string;
  isHost: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface WaitingUser {
  id: string;
  name: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  requestedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface FloatingReaction {
  id: string;
  senderId: string;
  senderName: string;
  emoji: string;
  timestamp: number;
}

export interface MediaDeviceSelection {
  cameraId: string;
  micId: string;
  speakerId: string;
}

export interface PostCallSummary {
  code: string;
  durationSeconds: number;
  reason: 'left' | 'removed' | 'denied';
}

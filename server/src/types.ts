export interface ParticipantState {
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

export interface Room {
  code: string;
  hostId: string | null;
  requireApproval: boolean;
  participants: Map<string, ParticipantState>;
  waiting: Map<string, WaitingUser>;
  chatHistory: ChatMessage[];
  createdAt: number;
}

import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import type { ChatMessage, ParticipantState, Room, WaitingUser } from './types.js';

const PORT = Number(process.env.PORT ?? 3001);
const ALLOWED_ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const CODE_REGEX = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

const corsOrigin: cors.CorsOptions['origin'] = (origin, callback) => {
  if (!origin || ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
    callback(null, true);
    return;
  }
  callback(new Error(`Origin ${origin} not allowed by CORS`));
};

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

const rooms = new Map<string, Room>();

function randomSegment(length: number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateMeetingCode(): string {
  let code = '';
  do {
    code = `${randomSegment(3)}-${randomSegment(4)}-${randomSegment(3)}`;
  } while (rooms.has(code));
  return code;
}

function getOrCreateRoom(code: string, requireApproval = false): Room {
  const existing = rooms.get(code);
  if (existing) return existing;

  const room: Room = {
    code,
    hostId: null,
    requireApproval,
    participants: new Map(),
    waiting: new Map(),
    chatHistory: [],
    createdAt: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, activeRooms: rooms.size });
});

app.post('/api/rooms', (req, res) => {
  const requireApproval = Boolean(req.body?.requireApproval);
  const code = generateMeetingCode();
  getOrCreateRoom(code, requireApproval);
  res.status(201).json({ code, requireApproval });
});

app.get('/api/rooms/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toLowerCase();
  if (!CODE_REGEX.test(code)) {
    res.status(400).json({ valid: false, error: 'Invalid meeting code format (expected abc-defg-hij)' });
    return;
  }
  const room = rooms.get(code);
  res.json({
    valid: true,
    exists: Boolean(room),
    requireApproval: room?.requireApproval ?? false,
    participantCount: room?.participants.size ?? 0,
  });
});

function emitWaitingListToHost(room: Room) {
  if (!room.hostId) return;
  io.to(room.hostId).emit('room:waiting-list', {
    waiting: Array.from(room.waiting.values()),
  });
}

function removeUserFromRoom(socket: Socket, code: string) {
  const room = rooms.get(code);
  if (!room) return;

  if (room.waiting.has(socket.id)) {
    room.waiting.delete(socket.id);
    emitWaitingListToHost(room);
  }

  const existed = room.participants.delete(socket.id);
  if (!existed) return;

  socket.leave(code);
  io.to(code).emit('room:user-left', { id: socket.id });

  if (room.hostId === socket.id) {
    const nextHost = room.participants.values().next().value as ParticipantState | undefined;
    if (nextHost) {
      nextHost.isHost = true;
      room.hostId = nextHost.id;
      io.to(code).emit('room:host-changed', { newHostId: nextHost.id });
      emitWaitingListToHost(room);
    } else {
      room.hostId = null;
    }
  }

  if (room.participants.size === 0 && room.waiting.size === 0) {
    rooms.delete(code);
  }
}

io.on('connection', (socket) => {
  let joinedRoomCode: string | null = null;

  socket.on(
    'room:join',
    (payload: {
      code: string;
      name: string;
      audioEnabled: boolean;
      videoEnabled: boolean;
      requireApproval?: boolean;
    }) => {
      const code = String(payload.code || '').trim().toLowerCase();
      if (!CODE_REGEX.test(code)) {
        socket.emit('room:error', { message: 'Invalid meeting code format.' });
        return;
      }

      const name = String(payload.name || 'Guest').trim().slice(0, 48) || 'Guest';
      const room = getOrCreateRoom(code, Boolean(payload.requireApproval));
      const isFirstParticipant = room.participants.size === 0;

      if (isFirstParticipant && typeof payload.requireApproval === 'boolean') {
        room.requireApproval = payload.requireApproval;
      }

      joinedRoomCode = code;

      if (!isFirstParticipant && room.requireApproval && room.hostId) {
        const waitingUser: WaitingUser = {
          id: socket.id,
          name,
          audioEnabled: Boolean(payload.audioEnabled),
          videoEnabled: Boolean(payload.videoEnabled),
          requestedAt: Date.now(),
        };
        room.waiting.set(socket.id, waitingUser);
        socket.emit('room:waiting', { code });
        emitWaitingListToHost(room);
        return;
      }

      const participant: ParticipantState = {
        id: socket.id,
        name,
        isHost: isFirstParticipant || room.hostId === socket.id,
        audioEnabled: Boolean(payload.audioEnabled),
        videoEnabled: Boolean(payload.videoEnabled),
        screenSharing: false,
        handRaised: false,
      };

      if (participant.isHost) {
        room.hostId = socket.id;
      }

      room.participants.set(socket.id, participant);
      socket.join(code);

      socket.emit('room:joined', {
        code,
        selfId: socket.id,
        isHost: participant.isHost,
        requireApproval: room.requireApproval,
        participants: Array.from(room.participants.values()),
        waiting: participant.isHost ? Array.from(room.waiting.values()) : [],
        chatHistory: room.chatHistory,
      });

      socket.to(code).emit('room:user-joined', { participant });
    }
  );

  socket.on('room:set-approval', (payload: { code: string; requireApproval: boolean }) => {
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id) return;
    room.requireApproval = Boolean(payload.requireApproval);
    io.to(room.code).emit('room:approval-updated', { requireApproval: room.requireApproval });
  });

  socket.on('room:admit', (payload: { code: string; targetId: string }) => {
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id) return;
    const waitingUser = room.waiting.get(payload.targetId);
    if (!waitingUser) return;

    room.waiting.delete(payload.targetId);
    emitWaitingListToHost(room);

    const targetSocket = io.sockets.sockets.get(payload.targetId);
    if (!targetSocket) return;

    const participant: ParticipantState = {
      id: waitingUser.id,
      name: waitingUser.name,
      isHost: false,
      audioEnabled: waitingUser.audioEnabled,
      videoEnabled: waitingUser.videoEnabled,
      screenSharing: false,
      handRaised: false,
    };

    room.participants.set(participant.id, participant);
    targetSocket.join(room.code);

    targetSocket.emit('room:joined', {
      code: room.code,
      selfId: participant.id,
      isHost: false,
      requireApproval: room.requireApproval,
      participants: Array.from(room.participants.values()),
      waiting: [],
      chatHistory: room.chatHistory,
    });

    targetSocket.to(room.code).emit('room:user-joined', { participant });
  });

  socket.on('room:deny', (payload: { code: string; targetId: string }) => {
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id) return;
    if (!room.waiting.delete(payload.targetId)) return;
    emitWaitingListToHost(room);
    io.to(payload.targetId).emit('room:denied', { code: room.code });
  });

  socket.on('webrtc:offer', (payload: { to: string; sdp: RTCSessionDescriptionInit }) => {
    io.to(payload.to).emit('webrtc:offer', { from: socket.id, sdp: payload.sdp });
  });

  socket.on('webrtc:answer', (payload: { to: string; sdp: RTCSessionDescriptionInit }) => {
    io.to(payload.to).emit('webrtc:answer', { from: socket.id, sdp: payload.sdp });
  });

  socket.on('webrtc:ice-candidate', (payload: { to: string; candidate: RTCIceCandidateInit }) => {
    io.to(payload.to).emit('webrtc:ice-candidate', { from: socket.id, candidate: payload.candidate });
  });

  socket.on(
    'media:state',
    (payload: { code: string; audioEnabled: boolean; videoEnabled: boolean; screenSharing: boolean }) => {
      const room = rooms.get(payload.code);
      if (!room) return;
      const participant = room.participants.get(socket.id);
      if (!participant) return;

      participant.audioEnabled = Boolean(payload.audioEnabled);
      participant.videoEnabled = Boolean(payload.videoEnabled);
      participant.screenSharing = Boolean(payload.screenSharing);

      socket.to(room.code).emit('media:state-updated', {
        id: socket.id,
        audioEnabled: participant.audioEnabled,
        videoEnabled: participant.videoEnabled,
        screenSharing: participant.screenSharing,
      });
    }
  );

  socket.on('participant:hand', (payload: { code: string; raised: boolean }) => {
    const room = rooms.get(payload.code);
    if (!room) return;
    const participant = room.participants.get(socket.id);
    if (!participant) return;
    participant.handRaised = Boolean(payload.raised);
    io.to(room.code).emit('participant:hand-updated', {
      id: socket.id,
      raised: participant.handRaised,
    });
  });

  socket.on('participant:reaction', (payload: { code: string; emoji: string }) => {
    const room = rooms.get(payload.code);
    if (!room) return;
    const participant = room.participants.get(socket.id);
    if (!participant) return;
    io.to(room.code).emit('participant:reaction', {
      id: `${socket.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      senderName: participant.name,
      emoji: String(payload.emoji || '👍').slice(0, 8),
      timestamp: Date.now(),
    });
  });

  socket.on('host:mute-participant', (payload: { code: string; targetId: string }) => {
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id) return;
    const target = room.participants.get(payload.targetId);
    if (!target) return;
    target.audioEnabled = false;
    io.to(payload.targetId).emit('host:force-mute');
    io.to(room.code).emit('media:state-updated', {
      id: target.id,
      audioEnabled: false,
      videoEnabled: target.videoEnabled,
      screenSharing: target.screenSharing,
    });
  });

  socket.on('host:remove-participant', (payload: { code: string; targetId: string }) => {
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id || payload.targetId === socket.id) return;
    const targetSocket = io.sockets.sockets.get(payload.targetId);
    io.to(payload.targetId).emit('host:removed', { code: room.code });
    if (targetSocket) {
      removeUserFromRoom(targetSocket, room.code);
    } else {
      room.participants.delete(payload.targetId);
      io.to(room.code).emit('room:user-left', { id: payload.targetId });
    }
  });

  socket.on('chat:send', (payload: { code: string; text: string }) => {
    const room = rooms.get(payload.code);
    if (!room) return;
    const participant = room.participants.get(socket.id);
    if (!participant) return;
    const text = String(payload.text || '').trim().slice(0, 1000);
    if (!text) return;

    const message: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      senderId: socket.id,
      senderName: participant.name,
      text,
      timestamp: Date.now(),
    };
    room.chatHistory.push(message);
    if (room.chatHistory.length > 200) {
      room.chatHistory.shift();
    }
    io.to(room.code).emit('chat:message', message);
  });

  socket.on('room:leave', () => {
    if (joinedRoomCode) {
      removeUserFromRoom(socket, joinedRoomCode);
      joinedRoomCode = null;
    }
  });

  socket.on('disconnect', () => {
    if (joinedRoomCode) {
      removeUserFromRoom(socket, joinedRoomCode);
      joinedRoomCode = null;
    }
  });
});

server.listen(PORT, () => {
  console.log(`Advent Meet signaling server listening on http://localhost:${PORT}`);
});

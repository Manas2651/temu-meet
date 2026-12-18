import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  ChatMessage,
  ConnectionQuality,
  FloatingReaction,
  Participant,
  WaitingUser,
} from '../types/meet';

import { SIGNALING_URL as CONFIG_SIGNALING_URL } from '../config';

const SIGNALING_URL =
  CONFIG_SIGNALING_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    // Free public OpenRelay TURN fallback for symmetric NAT / mobile networks
    {
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turn:openrelay.metered.ca:443?transport=tcp',
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ];
  const turnUrl = import.meta.env.VITE_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME,
      credential: import.meta.env.VITE_TURN_CREDENTIAL,
    });
  }
  return servers;
}

interface PeerEntry {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
}

export interface UseWebRTCOptions {
  roomCode: string;
  displayName: string;
  localStream: MediaStream | null;
  initialAudioEnabled: boolean;
  initialVideoEnabled: boolean;
  requireApproval?: boolean;
  onCallEnded: (reason: 'left' | 'removed' | 'denied') => void;
}

export function useWebRTC({
  roomCode,
  displayName,
  localStream,
  initialAudioEnabled,
  initialVideoEnabled,
  requireApproval: initialRequireApproval = false,
  onCallEnded,
}: UseWebRTCOptions) {
  const [selfId, setSelfId] = useState<string>('');
  const [isHost, setIsHost] = useState(false);
  const [isWaitingApproval, setIsWaitingApproval] = useState(false);
  const [requireApproval, setRequireApprovalState] = useState(initialRequireApproval);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [waitingUsers, setWaitingUsers] = useState<WaitingUser[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [peerQuality, setPeerQuality] = useState<Map<string, ConnectionQuality>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [audioEnabled, setAudioEnabled] = useState(initialAudioEnabled);
  const [videoEnabled, setVideoEnabled] = useState(initialVideoEnabled);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [handRaised, setHandRaised] = useState(false);
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const selfIdRef = useRef<string>('');
  const audioEnabledRef = useRef(initialAudioEnabled);
  const videoEnabledRef = useRef(initialVideoEnabled);
  const screenSharingRef = useRef(false);
  const onCallEndedRef = useRef(onCallEnded);

  onCallEndedRef.current = onCallEnded;
  localStreamRef.current = localStream;

  const syncMediaState = useCallback(
    (audio: boolean, video: boolean, sharing: boolean) => {
      socketRef.current?.emit('media:state', {
        code: roomCode,
        audioEnabled: audio,
        videoEnabled: video,
        screenSharing: sharing,
      });
    },
    [roomCode]
  );

  const closePeer = useCallback((peerId: string) => {
    const entry = peersRef.current.get(peerId);
    if (entry) {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
      peersRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => {
      if (!prev.has(peerId)) return prev;
      const next = new Map(prev);
      next.delete(peerId);
      return next;
    });
    setPeerQuality((prev) => {
      if (!prev.has(peerId)) return prev;
      const next = new Map(prev);
      next.delete(peerId);
      return next;
    });
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string, initiateOffer: boolean) => {
      if (peersRef.current.has(peerId)) {
        return peersRef.current.get(peerId)!;
      }

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      const entry: PeerEntry = {
        pc,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
      };
      peersRef.current.set(peerId, entry);

      setPeerQuality((prev) => new Map(prev).set(peerId, 'connecting'));

      // Attach local camera/mic tracks
      const stream = localStreamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      // If currently screen sharing, replace video track with screen track
      const activeScreen = screenStreamRef.current;
      if (activeScreen) {
        const screenVideo = activeScreen.getVideoTracks()[0];
        if (screenVideo) {
          const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(screenVideo).catch(() => {});
          } else {
            pc.addTrack(screenVideo, activeScreen);
          }
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketRef.current?.emit('webrtc:ice-candidate', {
            to: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const inboundStream = event.streams[0];
        setRemoteStreams((prev) => {
          const next = new Map(prev);
          if (inboundStream) {
            next.set(peerId, new MediaStream(inboundStream.getTracks()));
          } else {
            const existing = next.get(peerId);
            const tracks = existing
              ? Array.from(new Set([...existing.getTracks(), event.track]))
              : [event.track];
            next.set(peerId, new MediaStream(tracks));
          }
          return next;
        });
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          setPeerQuality((prev) => new Map(prev).set(peerId, 'good'));
        } else if (state === 'disconnected') {
          setPeerQuality((prev) => new Map(prev).set(peerId, 'poor'));
        } else if (state === 'failed') {
          setPeerQuality((prev) => new Map(prev).set(peerId, 'poor'));
          pc.restartIce();
        }
      };

      pc.onnegotiationneeded = async () => {
        // Prevent initial offer glare: only the designated offerer initiates the first offer
        if (!initiateOffer && !pc.currentRemoteDescription) {
          return;
        }
        if (entry.makingOffer || pc.signalingState !== 'stable') {
          return;
        }
        try {
          entry.makingOffer = true;
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          if (pc.localDescription) {
            socketRef.current?.emit('webrtc:offer', {
              to: peerId,
              sdp: pc.localDescription,
            });
          }
        } catch {
          // Ignore transient negotiation errors
        } finally {
          entry.makingOffer = false;
        }
      };

      if (initiateOffer) {
        // Trigger initial offer even if peer has 0 local tracks (receive-only)
        if (!stream || stream.getTracks().length === 0) {
          pc.addTransceiver('audio', { direction: 'recvonly' });
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      return entry;
    },
    []
  );

  // Sync local tracks when localStream changes (e.g. device switch)
  useEffect(() => {
    if (!localStream) return;
    for (const [, entry] of peersRef.current) {
      const senders = entry.pc.getSenders();
      for (const track of localStream.getTracks()) {
        if (track.kind === 'video' && screenSharingRef.current) continue;
        const existingSender = senders.find((s) => s.track?.kind === track.kind);
        if (existingSender) {
          existingSender.replaceTrack(track).catch(() => {});
        } else {
          entry.pc.addTrack(track, localStream);
        }
      }
    }
  }, [localStream]);

  // Connect to signaling server and join room
  useEffect(() => {
    const socket = io(SIGNALING_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 20,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 5000,
      timeout: 45000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionState('connected');
      setErrorBanner(null);
      socket.emit('room:join', {
        code: roomCode,
        name: displayName,
        audioEnabled: audioEnabledRef.current,
        videoEnabled: videoEnabledRef.current,
        requireApproval: initialRequireApproval,
      });
    });

    socket.on('disconnect', () => {
      setConnectionState('reconnecting');
    });

    socket.on('connect_error', () => {
      setConnectionState('reconnecting');
      setErrorBanner('Unable to reach signaling server. Retrying...');
    });

    socket.on('room:waiting', () => {
      setIsWaitingApproval(true);
    });

    socket.on('room:denied', () => {
      onCallEndedRef.current('denied');
    });

    socket.on(
      'room:joined',
      (payload: {
        selfId: string;
        isHost: boolean;
        requireApproval: boolean;
        participants: Participant[];
        waiting: WaitingUser[];
        chatHistory: ChatMessage[];
      }) => {
        setIsWaitingApproval(false);
        selfIdRef.current = payload.selfId;
        setSelfId(payload.selfId);
        setIsHost(payload.isHost);
        setRequireApprovalState(payload.requireApproval);
        setParticipants(payload.participants);
        setWaitingUsers(payload.waiting || []);
        setChatMessages(payload.chatHistory || []);

        // Initiate WebRTC connections to existing peers
        for (const p of payload.participants) {
          if (p.id !== payload.selfId) {
            createPeerConnection(p.id, true);
          }
        }
      }
    );

    socket.on('room:user-joined', ({ participant }: { participant: Participant }) => {
      setParticipants((prev) => {
        if (prev.some((p) => p.id === participant.id)) return prev;
        return [...prev, participant];
      });
      createPeerConnection(participant.id, false);
    });

    socket.on('room:user-left', ({ id }: { id: string }) => {
      setParticipants((prev) => prev.filter((p) => p.id !== id));
      closePeer(id);
    });

    socket.on('room:host-changed', ({ newHostId }: { newHostId: string }) => {
      setIsHost(newHostId === selfIdRef.current);
      setParticipants((prev) =>
        prev.map((p) => ({ ...p, isHost: p.id === newHostId }))
      );
    });

    socket.on('room:waiting-list', ({ waiting }: { waiting: WaitingUser[] }) => {
      setWaitingUsers(waiting);
    });

    socket.on('room:approval-updated', ({ requireApproval: nextVal }: { requireApproval: boolean }) => {
      setRequireApprovalState(nextVal);
    });

    socket.on('room:error', ({ message }: { message: string }) => {
      setErrorBanner(message);
    });

    socket.on('webrtc:offer', async ({ from, sdp }: { from: string; sdp: RTCSessionDescriptionInit }) => {
      const entry = createPeerConnection(from, false);
      const polite = selfIdRef.current < from;
      const offerCollision = entry.makingOffer || entry.pc.signalingState !== 'stable';
      entry.ignoreOffer = !polite && offerCollision;
      if (entry.ignoreOffer) return;

      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        for (const cand of entry.pendingCandidates) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        entry.pendingCandidates = [];

        await entry.pc.setLocalDescription();
        if (entry.pc.localDescription) {
          socket.emit('webrtc:answer', {
            to: from,
            sdp: entry.pc.localDescription,
          });
        }
      } catch {
        // Ignore transient SDP errors
      }
    });

    socket.on('webrtc:answer', async ({ from, sdp }: { from: string; sdp: RTCSessionDescriptionInit }) => {
      const entry = peersRef.current.get(from);
      if (!entry) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        for (const cand of entry.pendingCandidates) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        entry.pendingCandidates = [];
      } catch {
        // Ignore transient answer errors
      }
    });

    socket.on(
      'webrtc:ice-candidate',
      async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
        const entry = peersRef.current.get(from);
        if (!entry) return;
        if (!entry.pc.remoteDescription) {
          entry.pendingCandidates.push(candidate);
          return;
        }
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore invalid candidate
        }
      }
    );

    socket.on(
      'media:state-updated',
      (payload: { id: string; audioEnabled: boolean; videoEnabled: boolean; screenSharing: boolean }) => {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === payload.id
              ? {
                  ...p,
                  audioEnabled: payload.audioEnabled,
                  videoEnabled: payload.videoEnabled,
                  screenSharing: payload.screenSharing,
                }
              : p
          )
        );
      }
    );

    socket.on('participant:hand-updated', ({ id, raised }: { id: string; raised: boolean }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.id === id ? { ...p, handRaised: raised } : p))
      );
    });

    socket.on('participant:reaction', (reaction: FloatingReaction) => {
      setReactions((prev) => [...prev.slice(-20), reaction]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2800);
    });

    socket.on('host:force-mute', () => {
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          track.enabled = false;
        }
      }
      audioEnabledRef.current = false;
      setAudioEnabled(false);
      setErrorBanner('The host muted your microphone.');
      setTimeout(() => setErrorBanner(null), 4000);
    });

    socket.on('host:removed', () => {
      onCallEndedRef.current('removed');
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev, msg]);
    });

    return () => {
      socket.emit('room:leave');
      socket.disconnect();
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
    };
  }, [roomCode, displayName, initialRequireApproval, createPeerConnection, closePeer]);

  // Periodically poll WebRTC stats for connection quality indicator
  useEffect(() => {
    const interval = setInterval(async () => {
      for (const [peerId, entry] of peersRef.current) {
        if (entry.pc.iceConnectionState !== 'connected' && entry.pc.iceConnectionState !== 'completed') {
          continue;
        }
        try {
          const stats = await entry.pc.getStats();
          let rttMs = 0;
          stats.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.currentRoundTripTime) {
              rttMs = report.currentRoundTripTime * 1000;
            }
          });
          const quality: ConnectionQuality = rttMs > 300 ? 'poor' : rttMs > 140 ? 'fair' : 'good';
          setPeerQuality((prev) => {
            if (prev.get(peerId) === quality) return prev;
            return new Map(prev).set(peerId, quality);
          });
        } catch {
          // Ignore stats error
        }
      }
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const toggleAudio = useCallback(() => {
    const next = !audioEnabledRef.current;
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = next;
      }
    }
    audioEnabledRef.current = next;
    setAudioEnabled(next);
    setParticipants((prev) =>
      prev.map((p) => (p.id === selfIdRef.current ? { ...p, audioEnabled: next } : p))
    );
    syncMediaState(next, videoEnabledRef.current, screenSharingRef.current);
  }, [syncMediaState]);

  const toggleVideo = useCallback(() => {
    const next = !videoEnabledRef.current;
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getVideoTracks()) {
        track.enabled = next;
      }
    }
    videoEnabledRef.current = next;
    setVideoEnabled(next);
    setParticipants((prev) =>
      prev.map((p) => (p.id === selfIdRef.current ? { ...p, videoEnabled: next } : p))
    );
    syncMediaState(audioEnabledRef.current, next, screenSharingRef.current);
  }, [syncMediaState]);

  const stopScreenShare = useCallback(() => {
    const activeScreen = screenStreamRef.current;
    if (activeScreen) {
      activeScreen.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
    screenSharingRef.current = false;
    setScreenSharing(false);

    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
    for (const [, entry] of peersRef.current) {
      const videoSender = entry.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        videoSender.replaceTrack(camTrack).catch(() => {});
      }
    }

    setParticipants((prev) =>
      prev.map((p) => (p.id === selfIdRef.current ? { ...p, screenSharing: false } : p))
    );
    syncMediaState(audioEnabledRef.current, videoEnabledRef.current, false);
  }, [syncMediaState]);

  const startScreenShare = useCallback(
    async (includeSystemAudio = true) => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setErrorBanner('Screen sharing is not supported in this browser.');
        return;
      }
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: includeSystemAudio,
        });
        screenStreamRef.current = displayStream;
        setScreenStream(displayStream);
        screenSharingRef.current = true;
        setScreenSharing(true);

        const screenTrack = displayStream.getVideoTracks()[0];
        if (screenTrack) {
          for (const [, entry] of peersRef.current) {
            const videoTransceiver = entry.pc
              .getTransceivers()
              .find((t) => t.sender.track?.kind === 'video' || t.receiver.track?.kind === 'video');
            if (videoTransceiver) {
              if (videoTransceiver.direction === 'recvonly') {
                videoTransceiver.direction = 'sendrecv';
              }
              await videoTransceiver.sender.replaceTrack(screenTrack);
            } else {
              entry.pc.addTrack(screenTrack, displayStream);
            }
          }
          screenTrack.onended = () => {
            stopScreenShare();
          };
        }

        setParticipants((prev) =>
          prev.map((p) => (p.id === selfIdRef.current ? { ...p, screenSharing: true } : p))
        );
        syncMediaState(audioEnabledRef.current, videoEnabledRef.current, true);
      } catch {
        // User cancelled screen share picker
      }
    },
    [stopScreenShare, syncMediaState]
  );

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    socketRef.current?.emit('participant:hand', { code: roomCode, raised: next });
  }, [handRaised, roomCode]);

  const sendReaction = useCallback(
    (emoji: string) => {
      socketRef.current?.emit('participant:reaction', { code: roomCode, emoji });
    },
    [roomCode]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      socketRef.current?.emit('chat:send', { code: roomCode, text });
    },
    [roomCode]
  );

  const updateRequireApproval = useCallback(
    (nextVal: boolean) => {
      socketRef.current?.emit('room:set-approval', { code: roomCode, requireApproval: nextVal });
    },
    [roomCode]
  );

  const admitUser = useCallback(
    (targetId: string) => {
      socketRef.current?.emit('room:admit', { code: roomCode, targetId });
    },
    [roomCode]
  );

  const denyUser = useCallback(
    (targetId: string) => {
      socketRef.current?.emit('room:deny', { code: roomCode, targetId });
    },
    [roomCode]
  );

  const muteParticipant = useCallback(
    (targetId: string) => {
      socketRef.current?.emit('host:mute-participant', { code: roomCode, targetId });
    },
    [roomCode]
  );

  const removeParticipant = useCallback(
    (targetId: string) => {
      socketRef.current?.emit('host:remove-participant', { code: roomCode, targetId });
    },
    [roomCode]
  );

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    onCallEndedRef.current('left');
  }, []);

  return {
    selfId,
    isHost,
    isWaitingApproval,
    requireApproval,
    participants,
    waitingUsers,
    remoteStreams,
    peerQuality,
    chatMessages,
    reactions,
    audioEnabled,
    videoEnabled,
    screenSharing,
    screenStream,
    handRaised,
    connectionState,
    errorBanner,
    setErrorBanner,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    toggleHand,
    sendReaction,
    sendChatMessage,
    updateRequireApproval,
    admitUser,
    denyUser,
    muteParticipant,
    removeParticipant,
    leaveRoom,
  };
}

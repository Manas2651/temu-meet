import { useCallback, useEffect, useState } from 'react';
import type { MediaDeviceSelection } from '../types/meet';

export interface MediaDevicesState {
  cameras: MediaDeviceInfo[];
  mics: MediaDeviceInfo[];
  speakers: MediaDeviceInfo[];
  selection: MediaDeviceSelection;
  permissionError: string | null;
  hasCamera: boolean;
  hasMic: boolean;
}

function describeMediaError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Camera or microphone permission was denied. Allow access in your browser settings, or join with mic/camera off.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'No camera or microphone was detected on this device. You can still join to listen and chat.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'Your camera or microphone is currently in use by another application.';
    }
    return err.message || 'Unable to access media devices.';
  }
  return 'Unable to access media devices.';
}

export function useMediaDevices() {
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [selection, setSelection] = useState<MediaDeviceSelection>({
    cameraId: '',
    micId: '',
    speakerId: '',
  });
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');
      const audioOutputs = devices.filter((d) => d.kind === 'audiooutput');

      setCameras(videoInputs);
      setMics(audioInputs);
      setSpeakers(audioOutputs);

      setSelection((prev) => ({
        cameraId:
          prev.cameraId && videoInputs.some((d) => d.deviceId === prev.cameraId)
            ? prev.cameraId
            : videoInputs[0]?.deviceId ?? '',
        micId:
          prev.micId && audioInputs.some((d) => d.deviceId === prev.micId)
            ? prev.micId
            : audioInputs[0]?.deviceId ?? '',
        speakerId:
          prev.speakerId && audioOutputs.some((d) => d.deviceId === prev.speakerId)
            ? prev.speakerId
            : audioOutputs[0]?.deviceId ?? '',
      }));
    } catch (err) {
      setPermissionError(describeMediaError(err));
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  const acquireLocalStream = useCallback(
    async (opts: { cameraId?: string; micId?: string; wantVideo: boolean; wantAudio: boolean }) => {
      setPermissionError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError('Media devices API is unavailable in this browser context (requires HTTPS or localhost).');
        return null;
      }

      const audioConstraint: boolean | MediaTrackConstraints = opts.wantAudio
        ? opts.micId
          ? { deviceId: { exact: opts.micId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true }
        : false;

      const videoConstraint: boolean | MediaTrackConstraints = opts.wantVideo
        ? opts.cameraId
          ? { deviceId: { exact: opts.cameraId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } }
        : false;

      if (!audioConstraint && !videoConstraint) {
        return new MediaStream();
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraint,
          video: videoConstraint,
        });
        await refreshDevices();
        return stream;
      } catch (err) {
        // Fallback: if video+audio failed (e.g. no camera), try audio-only
        if (opts.wantVideo && opts.wantAudio) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              audio: audioConstraint,
              video: false,
            });
            setPermissionError('Camera unavailable — joined with audio only.');
            await refreshDevices();
            return audioOnly;
          } catch (audioErr) {
            setPermissionError(describeMediaError(audioErr));
            return null;
          }
        }
        setPermissionError(describeMediaError(err));
        return null;
      }
    },
    [refreshDevices]
  );

  return {
    cameras,
    mics,
    speakers,
    selection,
    setSelection,
    permissionError,
    setPermissionError,
    hasCamera: cameras.length > 0,
    hasMic: mics.length > 0,
    refreshDevices,
    acquireLocalStream,
  };
}

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, LoaderCircle, SwitchCamera, X } from 'lucide-react';
import Button from './Button';

interface CameraCaptureModalProps {
  /** Receives the captured photo as a JPEG file. */
  onCapture: (file: File) => void;
  onClose: () => void;
  /** Base name for the produced file, e.g. "id" → "id-1731500000000.jpg". */
  fileNamePrefix?: string;
}

/** Live webcam preview with a capture button and camera switcher, for taking photos from front/back cameras. */
const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({ onCapture, onClose, fileNamePrefix = 'photo' }) => {
  const { t } = useTranslation(['studies']);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  
  // Store available video devices and the current device index
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [currentDeviceIndex, setCurrentDeviceIndex] = useState<number>(0);

  const startCamera = useCallback((deviceId?: string) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setReady(false);
    setError('');

    let cancelled = false;
    const constraints: MediaStreamConstraints = {
      video: deviceId 
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        : { width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          const playing = video.play?.();
          if (playing) void playing.catch(() => undefined);
        }

        // Fetch available devices once stream is permitted so we get full labels/IDs
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const cams = devices.filter((d) => d.kind === 'videoinput');
          setVideoDevices(cams);
        } catch {
          /* ignore enumeration errors */
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : '';
        setError(
          name === 'NotAllowedError' || name === 'SecurityError'
            ? t('studies:requestForm.cameraDenied')
            : t('studies:requestForm.cameraUnavailable'),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    const cleanup = startCamera();
    return () => {
      cleanup();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [startCamera]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleCamera = () => {
    if (videoDevices.length <= 1) return;
    const nextIndex = (currentDeviceIndex + 1) % videoDevices.length;
    setCurrentDeviceIndex(nextIndex);
    startCamera(videoDevices[nextIndex].deviceId);
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError(t('studies:requestForm.cameraUnavailable'));
          return;
        }
        onCapture(new File([blob], `${fileNamePrefix}-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.92,
    );
  };

  // Clean up raw hardware strings into user-friendly camera names
  const getFriendlyCamName = (device: MediaDeviceInfo, index: number) => {
    const label = device.label.toLowerCase();
    if (label.includes('5m') || label.includes('back') || label.includes('rear') || label.includes('environment')) {
      return 'Back Camera';
    }
    if (label.includes('front') || label.includes('user') || label.includes('webcam')) {
      return 'Front Camera';
    }
    // Fallback: if label contains technical vendor codes, use generic numbering or simplified name
    return `Camera ${index + 1}`;
  };

  const activeCamLabel = videoDevices[currentDeviceIndex] 
    ? getFriendlyCamName(videoDevices[currentDeviceIndex], currentDeviceIndex) 
    : 'Switch Camera';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={t('studies:requestForm.cameraTitle')}>
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">{t('studies:requestForm.cameraTitle')}</h2>
          <button type="button" onClick={onClose} aria-label={t('studies:requestForm.cameraCancel')} className="rounded-lg p-1 text-slate-300 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-red-950/60 p-4 text-sm text-red-200">{error}</p>
        ) : (
          <div className="relative overflow-hidden rounded-xl bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              onLoadedData={() => setReady(true)}
              className="max-h-[60vh] w-full object-contain"
            />
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-300">
                <LoaderCircle className="animate-spin" size={24} />
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          {/* Switch camera button (only shows if multiple cameras are detected) */}
          {!error && videoDevices.length > 1 && (
            <Button type="button" variant="ghost" onClick={toggleCamera} className="gap-2 text-slate-200 border border-slate-700 hover:bg-slate-800">
              <SwitchCamera size={16} />
              Switch to {activeCamLabel}
            </Button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <Button type="button" variant="ghost" onClick={onClose} className="text-slate-300">{t('studies:requestForm.cameraCancel')}</Button>
            {!error && (
              <Button type="button" onClick={capture} disabled={!ready} className="gap-2">
                <Camera size={16} />
                {t('studies:requestForm.cameraCapture')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CameraCaptureModal;
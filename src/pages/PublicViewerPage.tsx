import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const OHIF_BASE = 'https://ohif-viewer-157257014255.us-central1.run.app/viewer';
const API_BASE =
  import.meta.env.VITE_API_URL ||
  'https://sudarad-api-prod-157257014255.me-central1.run.app/api/v1';

function decodeJwtPayload(token: string): { studyId?: string; studyInstanceUID?: string } | null {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64 + '=='.slice((2 - b64.length % 4) % 4)));
  } catch {
    return null;
  }
}

const PublicViewerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing viewer token.');
      return;
    }

    const payload = decodeJwtPayload(token);
    if (!payload?.studyId || !payload?.studyInstanceUID) {
      setError('Token is missing required study information.');
      return;
    }

    const configUrl = `${API_BASE}/dicom/config/study/${payload.studyId}?token=${encodeURIComponent(token)}`;
    const src = `${OHIF_BASE}?StudyInstanceUIDs=${encodeURIComponent(payload.studyInstanceUID)}&configUrl=${encodeURIComponent(configUrl)}`;
    setIframeSrc(src);
  }, [token]);

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100vw', height: '100vh', background: '#0f172a' }}>
        <p style={{ color: '#ef4444', fontFamily: 'sans-serif' }}>{error}</p>
      </div>
    );
  }

  if (!iframeSrc) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100vw', height: '100vh', background: '#0f172a', gap: 16 }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', border: '4px solid #3b82f6', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: '#94a3b8', fontFamily: 'sans-serif', fontSize: 16 }}>Loading Secure Medical Viewer...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#0f172a' }}>
      <iframe
        src={iframeSrc}
        style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
        allow="cross-origin-isolated; fullscreen; autoplay; clipboard-read; clipboard-write"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
        title="Secure Medical Viewer"
      />
    </div>
  );
};

export default PublicViewerPage;

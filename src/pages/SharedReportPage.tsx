import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import Button from '../components/common/Button';

const API_BASE =
  (import.meta.env.VITE_API_URL as string) || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';

/**
 * Public page a patient's link opens: asks for the 6-digit PIN they gave the
 * recipient, then shows the report PDF. Deliberately uses a bare `fetch`, not
 * the shared axios instance — there is no session here and a 401/403 must not
 * trigger the app's sign-out/refresh handling. The PIN goes in a POST body so
 * it never lands in a URL or access log.
 */
const SharedReportPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { t } = useTranslation('common');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Free the blob when leaving.
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);

  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/shared-reports/${encodeURIComponent(token)}/pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        setPdfUrl(URL.createObjectURL(await res.blob()));
        setPin('');
        return;
      }
      if (res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as { attemptsLeft?: number };
        setError(
          body.attemptsLeft === 0
            ? t('shared.locked')
            : t('shared.wrongPin', { count: body.attemptsLeft ?? 0 }),
        );
      } else if (res.status === 429) {
        setError(t('shared.tooMany'));
      } else {
        setError(t('shared.invalid'));
      }
    } catch {
      setError(t('shared.network'));
    } finally {
      setBusy(false);
    }
  };

  if (pdfUrl) {
    // Phones/tablets can't show a PDF inside a page (Chrome swaps in a bare
    // "PDF… Open" placeholder that may do nothing), so give them real buttons.
    const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    if (touch) {
      return (
        <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6 text-center">
          <h1 className="text-xl font-semibold">{t('shared.ready')}</h1>
          <a href={pdfUrl} target="_blank" rel="noreferrer" className="btn-primary rounded-xl px-5 py-3 text-center font-medium">
            {t('shared.openReport')}
          </a>
          <a href={pdfUrl} download="report.pdf" className="rounded-xl border border-secondary-200 px-5 py-3 text-center font-medium">
            {t('shared.download')}
          </a>
        </div>
      );
    }
    return (
      <div className="flex h-screen flex-col">
        <iframe title={t('shared.title')} src={pdfUrl} className="flex-1 w-full border-0" />
        <a href={pdfUrl} download="report.pdf" className="p-3 text-center text-sm underline">
          {t('shared.download')}
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <div className="flex items-center gap-2">
        <Lock size={22} />
        <h1 className="text-xl font-semibold">{t('shared.title')}</h1>
      </div>
      <p className="text-sm text-secondary-600">{t('shared.explain')}</p>
      <form onSubmit={open} className="space-y-3">
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          dir="ltr"
          aria-label="PIN"
          className="w-full border border-secondary-200 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={pin.length !== 6 || busy} loading={busy}>
          {t('shared.open')}
        </Button>
      </form>
    </div>
  );
};

export default SharedReportPage;

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck } from 'lucide-react';
import { getErrorMessage } from '../../lib/utils';
import {
  confirmAppointment,
  declineAppointment,
  getCenterAppointments,
  type AppointmentStatus,
  type CenterAppointment,
} from '../../api/appointments';
import Button from '../common/Button';

const FILTERS: Array<AppointmentStatus | 'ALL'> = ['PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'ALL'];

/** `<input type="datetime-local">` value → ISO string (local time interpreted by the browser). */
const toIso = (local: string) => new Date(local).toISOString();

/**
 * Center admin's inbox of patient appointment requests: confirm with an
 * exact time or decline with a note. The patient is notified either way.
 */
const CenterAppointments: React.FC = () => {
  const { t, i18n } = useTranslation('common');
  const [filter, setFilter] = useState<AppointmentStatus | 'ALL'>('PENDING');
  const [items, setItems] = useState<CenterAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [when, setWhen] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setError('');
      setItems(await getCenterAppointments(filter === 'ALL' ? undefined : filter));
    } catch (e) {
      setError(getErrorMessage(e, t('appointments.loadFailed')));
    } finally {
      setLoading(false);
    }
  }, [filter, t]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      setError('');
      await fn();
      await load();
    } catch (e) {
      setError(getErrorMessage(e, t('appointments.actionFailed')));
    } finally {
      setBusyId(null);
    }
  };

  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(i18n.language, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarCheck size={22} />
          <h1 className="text-xl font-semibold">{t('appointments.title')}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Button key={f} size="xs" variant={filter === f ? 'primary' : 'secondary'} onClick={() => setFilter(f)}>
              {t(`appointments.filter.${f}`)}
            </Button>
          ))}
        </div>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {loading ? (
          <p>{t('appointments.loading')}</p>
        ) : items.length === 0 ? (
          <p className="text-secondary-500">{t('appointments.empty')}</p>
        ) : (
          <ul className="space-y-3">
            {items.map((a) => (
              <li key={a.id} className="card p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-medium">
                    {/* Accounts created from a study carry the placeholder name "Patient <phone>" — show the phone once. */}
                    {a.patient.user.firstName === 'Patient' ? null : <>{a.patient.user.firstName} {a.patient.user.lastName} · </>}
                    <span dir="ltr">{a.patient.phone}</span>
                  </div>
                  <span className="text-xs rounded-full bg-secondary-100 px-2 py-0.5">{t(`appointments.status.${a.status}`)}</span>
                </div>
                <div className="mt-1 text-sm">
                  {a.scanType} · {day(a.preferredDate)} · {t(`appointments.window.${a.preferredWindow}`)}
                </div>
                {a.notes && <p className="mt-1 text-sm text-secondary-600">{a.notes}</p>}
                {a.confirmedFor && (
                  <p className="mt-1 text-sm text-emerald-700">
                    {t('appointments.confirmedFor')}: {new Date(a.confirmedFor).toLocaleString(i18n.language)}
                  </p>
                )}

                {(a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    {a.status === 'PENDING' && (
                      <input
                        type="datetime-local"
                        aria-label={t('appointments.exactTime')}
                        className="border border-secondary-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                        value={when[a.id] ?? ''}
                        onChange={(e) => setWhen((w) => ({ ...w, [a.id]: e.target.value }))}
                      />
                    )}
                    <input
                      type="text"
                      maxLength={500}
                      placeholder={t('appointments.notePlaceholder')}
                      className="flex-1 min-w-[10rem] border border-secondary-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                      value={note[a.id] ?? ''}
                      onChange={(e) => setNote((n) => ({ ...n, [a.id]: e.target.value }))}
                    />
                    {a.status === 'PENDING' && (
                      <Button
                        size="xs"
                        variant="success"
                        disabled={!when[a.id] || busyId === a.id}
                        onClick={() => act(a.id, () => confirmAppointment(a.id, toIso(when[a.id]), note[a.id]?.trim() || undefined))}
                      >
                        {t('appointments.confirm')}
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="destructive"
                      disabled={busyId === a.id}
                      onClick={() => act(a.id, () => declineAppointment(a.id, note[a.id]?.trim() || undefined))}
                    >
                      {t('appointments.decline')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};

export default CenterAppointments;

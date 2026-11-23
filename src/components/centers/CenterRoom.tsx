import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import { Crown, Gauge, Search, ShieldCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import Button from '../common/Button';
import ShiftCoverage from './ShiftCoverage';
import { centerRoomApi, SHIFT_MODALITIES } from '../../api/centerRoom';
import type { Room, RoomContract, RoomCoverage, ShiftModality } from '../../api/centerRoom';
import { getMyCenter, getCenterById } from '../../api/centers';
import { dateFnsLocale } from '../../lib/formatters';
import { getErrorMessage } from '../../lib/utils';

interface SearchResult {
  id: string;
  name: string;
  email: string;
}

/** A room member row, normalized from either a contract or a coverage entry. */
interface Member {
  radiologistId: string;
  name: string;
  email: string;
  kind: 'contract' | 'coverage';
  since: string;
  coverageId?: string;
}

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const memberName = (r: { user: { firstName: string; lastName: string } }) =>
  `${r.user.firstName} ${r.user.lastName}`.trim();

const toMembers = (room: Room): Member[] => [
  ...room.contracts.map((c: RoomContract): Member => ({
    radiologistId: c.radiologistId,
    name: memberName(c.radiologist),
    email: c.radiologist.user.email,
    kind: 'contract',
    since: c.startDate,
  })),
  ...room.coverages.map((c: RoomCoverage): Member => ({
    radiologistId: c.radiologistId,
    name: memberName(c.radiologist),
    email: c.radiologist.user.email,
    kind: 'coverage',
    since: c.startedAt,
    coverageId: c.id,
  })),
];

/**
 * A center room: its contracted + temporary-covering radiologists, the room
 * lead, and the shared daily claim quota (backend `center-room` module).
 * Reused as the center admin's own `/center/room` page (no `centerId` prop —
 * fetches via `getMyCenter`) and as a system-admin tab on a specific
 * center's detail page (`centerId` passed in).
 */
interface CenterRoomProps {
  /** Omit for the center admin's own room (fetched via getMyCenter). Pass in for the system-admin center-detail tab (fetched via getCenterById) or the radiologist-lead panel. */
  centerId?: string;
  /**
   * Show the lead/quota controls, and fetch full center detail internally
   * (getMyCenter/getCenterById) to source them — center admin (own center)
   * or system admin only. A RADIOLOGIST is forbidden from getCenterById, so
   * this must be false for the lead panel, which instead passes `leadId`/
   * `quota` in directly (a radiologist lead already knows both from their
   * own profile response).
   */
  canManage?: boolean;
  /** Show add/remove-coverage controls — true only when the logged-in radiologist is this room's lead. */
  isLead?: boolean;
  /** Required when `isLead` (i.e. `canManage` is false) — the caller's own already-known lead/quota values. Ignored when `canManage` is true. */
  leadId?: string | null;
  quota?: number | null;
}

const CenterRoom: React.FC<CenterRoomProps> = ({
  centerId: centerIdProp,
  canManage = true,
  isLead = false,
  leadId: leadIdProp = null,
  quota: quotaProp = null,
}) => {
  const { t } = useTranslation(['centerRoom', 'common']);
  const [centerId, setCenterId] = useState<string | null>(centerIdProp ?? null);
  const [room, setRoom] = useState<Room | null>(null);
  const [leadId, setLeadId] = useState<string | null>(leadIdProp);
  const [quota, setQuota] = useState<number | null>(quotaProp);
  const [loading, setLoading] = useState(true);
  const [savingLead, setSavingLead] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);
  const [quotaInput, setQuotaInput] = useState(quotaProp ? String(quotaProp) : '');
  const [addOpen, setAddOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [weekdayDrafts, setWeekdayDrafts] = useState<Record<string, number[]>>({});
  const [durationDrafts, setDurationDrafts] = useState<Record<string, 8 | 12 | 24>>({});
  const [startHourDrafts, setStartHourDrafts] = useState<Record<string, number>>({});
  // Which scan type's schedule each member card is editing (default: any scan).
  const [scanTypeDrafts, setScanTypeDrafts] = useState<Record<string, ShiftModality>>({});
  const scanTypeOf = (radiologistId: string): ShiftModality => scanTypeDrafts[radiologistId] ?? 'ALL';
  const dk = (radiologistId: string) => `${radiologistId}:${scanTypeOf(radiologistId)}`;
  const [savingWeekdayId, setSavingWeekdayId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let id = centerIdProp ?? null;
      if (canManage) {
        const center = id ? await getCenterById(id) : await getMyCenter();
        id = center.id;
        setLeadId(center.roomLeadRadiologistId ?? null);
        setQuota(center.contractedDailyQuota ?? null);
        setQuotaInput(center.contractedDailyQuota ? String(center.contractedDailyQuota) : '');
      }
      if (!id) throw new Error('centerId is required when canManage is false');
      setCenterId(id);
      const r = await centerRoomApi.getRoom(id);
      setRoom(r);
      setWeekdayDrafts(Object.fromEntries(
        (r.weekdayAssignments ?? []).map((assignment) => [`${assignment.radiologistId}:${assignment.modality ?? 'ALL'}`, assignment.weekdays]),
      ));
      setDurationDrafts(Object.fromEntries(
        (r.weekdayAssignments ?? []).map((assignment) => [`${assignment.radiologistId}:${assignment.modality ?? 'ALL'}`, assignment.durationHours ?? 8]),
      ));
      setStartHourDrafts(Object.fromEntries(
        (r.weekdayAssignments ?? []).map((assignment) => [`${assignment.radiologistId}:${assignment.modality ?? 'ALL'}`, assignment.startHour ?? 8]),
      ));
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:loadError')));
    } finally {
      setLoading(false);
    }
  }, [centerIdProp, canManage, t]);

  useEffect(() => { void load(); }, [load]);

  const members = useMemo(() => (room ? toMembers(room) : []), [room]);

  const setLead = async (radiologistId: string) => {
    if (!centerId) return;
    setSavingLead(true);
    try {
      await centerRoomApi.setLead(centerId, radiologistId);
      setLeadId(radiologistId);
      toast.success(t('centerRoom:lead.saved'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:lead.saveError')));
    } finally {
      setSavingLead(false);
    }
  };

  const saveQuota = async () => {
    if (!centerId) return;
    const value = quotaInput.trim() === '' ? null : Number(quotaInput);
    if (value !== null && (!Number.isInteger(value) || value <= 0)) {
      toast.error(t('centerRoom:quota.invalid'));
      return;
    }
    setSavingQuota(true);
    try {
      await centerRoomApi.setQuota(centerId, value);
      setQuota(value);
      toast.success(t('centerRoom:quota.saved'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:quota.saveError')));
    } finally {
      setSavingQuota(false);
    }
  };

  const runSearch = useCallback(async () => {
    if (!searchTerm.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const raw = await centerRoomApi.searchCoverageCandidates(centerId!, searchTerm);
      const list: SearchResult[] = Array.isArray(raw)
        ? raw.map((r) => ({
            id: r.id,
            name: r.user.firstName && r.user.lastName ? `${r.user.firstName} ${r.user.lastName}` : r.user.email,
            email: r.user.email,
          }))
        : [];
      setSearchResults(list.filter((r) => !members.some((m) => m.radiologistId === r.id)));
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:searchError')));
    } finally {
      setSearching(false);
    }
  }, [centerId, searchTerm, members, t]);

  useEffect(() => {
    const handle = setTimeout(() => { void runSearch(); }, 350);
    return () => clearTimeout(handle);
  }, [runSearch]);

  const addCoverage = async (radiologistId: string) => {
    if (!centerId) return;
    setAddingId(radiologistId);
    try {
      await centerRoomApi.addCoverage(centerId, radiologistId);
      toast.success(t('centerRoom:coverageInvitationSent'));
      setAddOpen(false);
      setSearchTerm('');
      setSearchResults([]);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:coverage.addError')));
    } finally {
      setAddingId(null);
    }
  };

  const removeCoverage = async (coverageId: string) => {
    if (!centerId) return;
    setRemovingId(coverageId);
    try {
      await centerRoomApi.removeCoverage(centerId, coverageId);
      toast.success(t('centerRoom:coverage.removed'));
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:coverage.removeError')));
    } finally {
      setRemovingId(null);
    }
  };

  const toggleWeekday = (radiologistId: string, weekday: number, checked: boolean) => {
    const key = dk(radiologistId);
    setWeekdayDrafts((current) => {
      const selected = current[key] ?? [];
      return {
        ...current,
        [key]: checked
          ? [...selected, weekday].sort()
          : selected.filter((day) => day !== weekday),
      };
    });
  };

  const saveWeekdays = async (radiologistId: string) => {
    if (!centerId) return;
    setSavingWeekdayId(radiologistId);
    try {
      const assignment = await centerRoomApi.setWeekdayAssignment(
        centerId,
        radiologistId,
        weekdayDrafts[dk(radiologistId)] ?? [],
        durationDrafts[dk(radiologistId)] ?? 8,
        startHourDrafts[dk(radiologistId)] ?? 8,
        scanTypeOf(radiologistId),
      );
      const key = dk(radiologistId);
      setWeekdayDrafts((current) => ({ ...current, [key]: assignment.weekdays }));
      setDurationDrafts((current) => ({ ...current, [key]: assignment.durationHours }));
      setStartHourDrafts((current) => ({ ...current, [key]: assignment.startHour ?? 8 }));
      if (assignment.coverage || assignment.coverageByModality) {
        const { coverage, coverageByModality } = assignment;
        setRoom((current) => (current ? { ...current, coverage, coverageByModality } : current));
      }
      toast.success(t('centerRoom:schedule.saved'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('centerRoom:schedule.saveError')));
    } finally {
      setSavingWeekdayId(null);
    }
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{t('centerRoom:title')}</h1>
        <p className="text-sm text-slate-500">{t('centerRoom:subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <p className="flex items-center gap-1.5 text-sm text-slate-500"><Crown size={14} /> {t('centerRoom:lead.title')}</p>
          <p className="mt-1 text-lg font-semibold text-slate-800">
            {members.find((m) => m.radiologistId === leadId)?.name ?? t('centerRoom:lead.none')}
          </p>
          {canManage && (
            <select
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300 disabled:opacity-50"
              value={leadId ?? ''}
              disabled={savingLead || members.length === 0}
              onChange={(e) => e.target.value && void setLead(e.target.value)}
            >
              <option value="">{t('centerRoom:lead.pick')}</option>
              {members.map((m) => (
                <option key={m.radiologistId} value={m.radiologistId}>{m.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="card p-5">
          <p className="flex items-center gap-1.5 text-sm text-slate-500"><Gauge size={14} /> {t('centerRoom:quota.title')}</p>
          <p className="mt-1 text-lg font-semibold text-slate-800">
            {quota == null ? t('centerRoom:quota.uncapped') : t('centerRoom:quota.perDay', { count: quota })}
          </p>
          {canManage && (
            <div className="mt-2 flex gap-2">
              <input
                type="number"
                min={1}
                dir="ltr"
                value={quotaInput}
                onChange={(e) => setQuotaInput(e.target.value)}
                placeholder={t('centerRoom:quota.uncapped') as string}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
              />
              <Button variant="primary" size="sm" onClick={saveQuota} disabled={savingQuota}>
                {t('common:actions.save')}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
            <Users size={18} /> {t('centerRoom:members.title', { count: members.length })}
          </h2>
          {isLead && (
            <Button variant="secondary" size="sm" className="gap-2" onClick={() => setAddOpen((v) => !v)}>
              <UserPlus size={16} /> {t('centerRoom:coverage.add')}
            </Button>
          )}
        </div>

        {addOpen && isLead && (
          <div className="mb-4 rounded-xl border border-slate-200 p-3">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('centerRoom:coverage.searchPlaceholder') as string}
                className="w-full rounded-xl border border-slate-200 py-2 ps-9 pe-3 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            {searching && <p className="mt-2 text-xs text-slate-400">{t('common:status.loading')}</p>}
            {!searching && searchTerm && searchResults.length === 0 && (
              <p className="mt-2 text-xs text-slate-400">{t('centerRoom:coverage.noResults')}</p>
            )}
            <div className="mt-2 space-y-1">
              {searchResults.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => void addCoverage(r.id)}
                  disabled={addingId === r.id}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  <span>
                    <span className="font-medium">{r.name}</span>{' '}
                    <span className="text-slate-400">{r.email}</span>
                  </span>
                  <UserPlus size={14} className="text-emerald-600" />
                </button>
              ))}
            </div>
          </div>
        )}

        {room && (room.coverageByModality || room.coverage) && (
          <ShiftCoverage coverageByModality={room.coverageByModality ?? { ALL: room.coverage ?? [] }} />
        )}

        {members.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">{t('centerRoom:members.empty')}</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <div key={`${m.kind}-${m.radiologistId}`} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-semibold text-slate-600">
                      {m.name.charAt(0) || '?'}
                    </div>
                    <div>
                      <p className="flex items-center gap-1.5 font-medium text-slate-800">
                        {m.name}
                        {m.radiologistId === leadId && (
                          <span title={t('centerRoom:lead.badge') as string}><Crown size={14} className="text-amber-500" /></span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                      {m.kind === 'contract' ? <ShieldCheck size={12} /> : <Users size={12} />}
                      {m.kind === 'contract' ? t('centerRoom:members.contracted') : t('centerRoom:members.covering')}
                    </span>
                    <span className="text-xs text-slate-400">
                      {t('centerRoom:members.since', { date: format(new Date(m.since), 'dd MMM yyyy', { locale: dateFnsLocale() }) })}
                    </span>
                    {isLead && m.kind === 'coverage' && m.coverageId && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50"
                        onClick={() => void removeCoverage(m.coverageId as string)}
                        disabled={removingId === m.coverageId}
                        title={t('centerRoom:coverage.remove') as string}
                      >
                        <UserMinus size={16} />
                      </Button>
                    )}
                  </div>
                </div>
                {isLead && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <label className="mb-3 block text-xs font-semibold text-slate-600">
                      {t('centerRoom:schedule.scanType')}
                      <select
                        value={scanTypeOf(m.radiologistId)}
                        onChange={(event) => setScanTypeDrafts((current) => ({
                          ...current,
                          [m.radiologistId]: event.target.value as ShiftModality,
                        }))}
                        aria-label={t('centerRoom:schedule.scanType') as string}
                        className="ms-2 rounded-md border border-slate-300 bg-slate-100 px-2 py-1 text-sm font-normal text-slate-700"
                      >
                        {SHIFT_MODALITIES.map((modality) => (
                          <option key={modality} value={modality}>
                            {t(`centerRoom:schedule.scanType${modality === 'ALL' ? 'All' : modality}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="mb-2 text-xs font-semibold text-slate-600">{t('centerRoom:schedule.title')}</p>
                    <div className="flex flex-wrap gap-2">
                      {weekdays.map((day, weekday) => (
                        <label key={day} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={(weekdayDrafts[dk(m.radiologistId)] ?? []).includes(weekday)}
                            onChange={(event) => toggleWeekday(m.radiologistId, weekday, event.target.checked)}
                            aria-label={t(`centerRoom:schedule.days.${day}`)}
                            className="accent-emerald-600"
                          />
                          {t(`centerRoom:schedule.days.${day}`)}
                        </label>
                      ))}
                    </div>
                    <fieldset className="mt-3">
                      <legend className="mb-2 text-xs font-semibold text-slate-600">
                        {t('centerRoom:schedule.hoursPerDay')}
                      </legend>
                      <div className="inline-flex overflow-hidden rounded-md border border-slate-300">
                        {([8, 12, 24] as const).map((hours) => (
                          <button
                            key={hours}
                            type="button"
                            aria-pressed={(durationDrafts[dk(m.radiologistId)] ?? 8) === hours}
                            onClick={() => setDurationDrafts((current) => ({
                              ...current,
                              [dk(m.radiologistId)]: hours,
                            }))}
                            className={`px-3 py-1.5 text-sm ${
                              (durationDrafts[dk(m.radiologistId)] ?? 8) === hours
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {t('centerRoom:schedule.hours', { count: hours })}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <label className="mt-3 block text-xs font-semibold text-slate-600">
                      {t('centerRoom:schedule.startsAt')}
                      <select
                        value={startHourDrafts[dk(m.radiologistId)] ?? 8}
                        onChange={(event) => setStartHourDrafts((current) => ({
                          ...current,
                          [dk(m.radiologistId)]: Number(event.target.value),
                        }))}
                        className="ms-2 rounded-md border border-slate-300 bg-slate-100 px-2 py-1 text-sm font-normal text-slate-700"
                      >
                        {Array.from({ length: 24 }, (_, hour) => (
                          <option key={hour} value={hour}>{`${String(hour).padStart(2, '0')}:00`}</option>
                        ))}
                      </select>
                      <span className="ms-2 font-normal text-slate-500">
                        {t('centerRoom:schedule.endsAt', {
                          time: `${String(((startHourDrafts[dk(m.radiologistId)] ?? 8) + (durationDrafts[dk(m.radiologistId)] ?? 8)) % 24).padStart(2, '0')}:00`,
                        })}
                        {(startHourDrafts[dk(m.radiologistId)] ?? 8) + (durationDrafts[dk(m.radiologistId)] ?? 8) >= 24
                          ? ` (${t('centerRoom:schedule.nextDay')})`
                          : ''}
                      </span>
                    </label>
                    <div className="mt-2 flex justify-end">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void saveWeekdays(m.radiologistId)}
                        disabled={savingWeekdayId === m.radiologistId}
                      >
                        {t('common:actions.save')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CenterRoom;

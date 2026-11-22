import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import { Users, Plus, Trash2, CheckCircle, XCircle, Search, Stethoscope } from 'lucide-react';
import { registrarApi } from '../../api/registrars';
import type { SpecialistRegistrar, RegistrarCase, RegistrarProfile, PendingApprovalReport } from '../../api/registrars';
import { toast } from 'react-toastify';
import { getErrorMessage } from '../../lib/utils';
import Button from '../common/Button';

type Tab = 'registrars' | 'cases' | 'approvals';

/**
 * Specialist radiologist's console for supervising registrars: manage the
 * roster (add/remove, set revenue share), assign studies as cases, and
 * approve/reject registrar-drafted reports — the three tabs mirror the three
 * concerns in `api/registrars.ts`'s teaching endpoints.
 */
const TeachingPanel: React.FC = () => {
  const { t } = useTranslation(['teaching', 'common']);
  const [tab, setTab] = useState<Tab>('registrars');
  const [registrars, setRegistrars] = useState<SpecialistRegistrar[]>([]);
  const [cases, setCases] = useState<RegistrarCase[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Add registrar
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<RegistrarProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [addRevenue, setAddRevenue] = useState<number | ''>('');

  // Assign case
  const [studyIdInput, setStudyIdInput] = useState('');
  const [assignRegistrarId, setAssignRegistrarId] = useState('');

  // Approve modal
  const [approveTarget, setApproveTarget] = useState<{ id: string; approve: boolean } | null>(null);
  const [approvalNote, setApprovalNote] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      registrarApi.getMyRegistrars().catch(() => []),
      registrarApi.getSpecialistCases().catch(() => []),
      registrarApi.getPendingApprovals().catch(() => []),
    ]).then(([r, c, a]) => {
      setRegistrars(r as SpecialistRegistrar[]);
      setCases(c as RegistrarCase[]);
      setPendingApprovals(a as PendingApprovalReport[]);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSearch = async () => {
    if (!searchQ.trim()) return;
    setSearching(true);
    try {
      const results = await registrarApi.searchRegistrars(searchQ);
      setSearchResults(results);
    } catch {
      toast.error(t('panel.registrars.searchFailed'));
    } finally {
      setSearching(false);
    }
  };

  const handleAdd = async (registrarUserId: string) => {
    try {
      await registrarApi.addRegistrar(registrarUserId, addRevenue !== '' ? Number(addRevenue) : undefined);
      toast.success(t('panel.registrars.addSuccess'));
      setSearchResults([]);
      setSearchQ('');
      setAddRevenue('');
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, t('panel.registrars.addFailed')));
    }
  };

  const { confirm, confirmDialog } = useConfirm();

  const handleRemove = async (registrarUserId: string) => {
    const ok = await confirm({
      title: t('common:confirm.removeRegistrar.title'),
      message: t('panel.registrars.removeConfirm'),
      confirmLabel: t('common:confirm.removeRegistrar.action'),
    });
    if (!ok) return;
    try {
      await registrarApi.removeRegistrar(registrarUserId);
      toast.success(t('panel.registrars.removeSuccess'));
      load();
    } catch {
      toast.error(t('panel.registrars.removeFailed'));
    }
  };

  const handleAssignCase = async () => {
    if (!studyIdInput.trim() || !assignRegistrarId) return;
    try {
      await registrarApi.assignCase(studyIdInput.trim(), assignRegistrarId);
      toast.success(t('panel.cases.assignSuccess'));
      setStudyIdInput('');
      setAssignRegistrarId('');
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, t('panel.cases.assignFailed')));
    }
  };

  const handleApprove = async () => {
    if (!approveTarget) return;
    try {
      await registrarApi.approveReport(approveTarget.id, approveTarget.approve, approvalNote || undefined);
      toast.success(approveTarget.approve ? t('panel.approvals.approveSuccess') : t('panel.approvals.rejectSuccess'));
      setApproveTarget(null);
      setApprovalNote('');
      load();
    } catch {
      toast.error(t('panel.approvals.approveFailed'));
    }
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'registrars', label: t('panel.tabs.registrars'), count: registrars.length },
    { id: 'cases', label: t('panel.tabs.cases'), count: cases.length },
    { id: 'approvals', label: t('panel.tabs.approvals'), count: pendingApprovals.length },
  ];

  return (
    <div className="space-y-6">
      {confirmDialog}
      <h1 className="text-2xl font-bold text-slate-800">{t('panel.title')}</h1>
      <p className="text-slate-500 text-sm -mt-4">
        {t('panel.subtitle')}
      </p>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <Button
            key={t.id}
            variant="ghost"
            onClick={() => setTab(t.id)}
            className={`gap-2 rounded-lg text-sm ${
              tab === t.id
                ? 'bg-slate-100 text-slate-800 shadow-sm hover:bg-slate-100'
                : 'text-slate-500 hover:text-slate-700 hover:bg-transparent'
            }`}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                t.id === 'approvals' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
              }`}>
                {t.count}
              </span>
            )}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* ── Registrars Tab ── */}
          {tab === 'registrars' && (
            <div className="space-y-4">
              {/* Search & Add */}
              <div className="bg-slate-100 rounded-xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-semibold text-slate-700 flex items-center gap-2">
                  <Plus size={16} /> {t('panel.registrars.addRegistrar')}
                  <span className="text-xs font-normal text-slate-400 ms-1">
                    {t('panel.registrars.activeCount', { active: registrars.filter(r => r.isActive).length })}
                  </span>
                </h3>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={searchQ}
                    onChange={e => setSearchQ(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                    placeholder={t('panel.registrars.searchPlaceholder') as string}
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <input
                    type="number"
                    value={addRevenue}
                    onChange={e => setAddRevenue(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder={t('panel.registrars.revenuePlaceholder') as string}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 sm:w-36"
                    min={0}
                    max={100}
                  />
                  <Button
                    variant="primary"
                    onClick={handleSearch}
                    disabled={searching}
                    className="w-full rounded-lg text-sm gap-1 sm:w-auto"
                  >
                    <Search size={14} /> {t('common:actions.search')}
                  </Button>
                </div>
                {searchResults.length > 0 && (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {searchResults.map(r => (
                      <div key={r.id} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50">
                        <div>
                          <p className="font-medium text-sm text-slate-800">
                            {r.user.firstName} {r.user.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{r.user.email}{r.institution ? ` • ${r.institution}` : ''}</p>
                        </div>
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => handleAdd(r.userId)}
                          className="rounded-lg py-1"
                        >
                          {t('panel.registrars.add')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* List */}
              <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {registrars.length === 0 ? (
                  <div className="p-12 text-center text-slate-400">
                    <Users size={36} className="mx-auto mb-3 opacity-40" />
                    <p>{t('panel.registrars.empty')}</p>
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                        <tr>
                          <th className="px-5 py-3 text-start">{t('panel.registrars.table.registrar')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.registrars.table.institution')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.registrars.table.revenue')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.registrars.table.status')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.registrars.table.action')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {registrars.map(r => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-medium text-slate-800">
                              {r.registrar.user.firstName} {r.registrar.user.lastName}
                            </td>
                            <td className="px-5 py-3 text-slate-500">
                              {r.registrar.institution ?? '—'}
                            </td>
                            <td className="px-5 py-3 text-slate-600">
                              {r.revenueSharePercent != null ? `${r.revenueSharePercent}%` : t('panel.registrars.noRevenue')}
                            </td>
                            <td className="px-5 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                r.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                              }`}>
                                {r.isActive ? t('panel.registrars.active') : t('panel.registrars.inactive')}
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              <Button
                                variant="ghost"
                                icon
                                size="xs"
                                onClick={() => handleRemove(r.registrar.userId)}
                                className="text-red-500 hover:text-red-700 hover:bg-transparent"
                                title={t('panel.registrars.remove') as string}
                              >
                                <Trash2 size={15} />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>

                    <div className="divide-y divide-slate-100 sm:hidden">
                      {registrars.map(r => (
                        <div key={r.id} className="space-y-2 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {r.registrar.user.firstName} {r.registrar.user.lastName}
                              </p>
                              <p className="truncate text-xs text-slate-500">{r.registrar.institution ?? '—'}</p>
                            </div>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                              r.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {r.isActive ? t('panel.registrars.active') : t('panel.registrars.inactive')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm text-slate-600">
                              {r.revenueSharePercent != null ? `${r.revenueSharePercent}%` : t('panel.registrars.noRevenue')}
                            </span>
                            <Button
                              variant="ghost"
                              icon
                              size="xs"
                              onClick={() => handleRemove(r.registrar.userId)}
                              className="shrink-0 text-red-500 hover:text-red-700 hover:bg-transparent"
                              title={t('panel.registrars.remove') as string}
                            >
                              <Trash2 size={15} />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Cases Tab ── */}
          {tab === 'cases' && (
            <div className="space-y-4">
              {/* Assign form */}
              <div className="bg-slate-100 rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-semibold text-slate-700 flex items-center gap-2">
                  <Stethoscope size={16} /> {t('panel.cases.assignTitle')}
                </h3>
                <div className="flex gap-2">
                  <input
                    value={studyIdInput}
                    onChange={e => setStudyIdInput(e.target.value)}
                    placeholder={t('panel.cases.studyIdPlaceholder') as string}
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <select
                    value={assignRegistrarId}
                    onChange={e => setAssignRegistrarId(e.target.value)}
                    className="w-48 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  >
                    <option value="">{t('panel.cases.selectRegistrar')}</option>
                    {registrars.filter(r => r.isActive).map(r => (
                      <option key={r.id} value={r.registrar.userId}>
                        {r.registrar.user.firstName} {r.registrar.user.lastName}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    onClick={handleAssignCase}
                    disabled={!studyIdInput.trim() || !assignRegistrarId}
                    className="rounded-lg text-sm"
                  >
                    {t('panel.cases.assign')}
                  </Button>
                </div>
              </div>

              <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {cases.length === 0 ? (
                  <div className="p-12 text-center text-slate-400">
                    <Stethoscope size={36} className="mx-auto mb-3 opacity-40" />
                    <p>{t('panel.cases.empty')}</p>
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                        <tr>
                          <th className="px-5 py-3 text-start">{t('panel.cases.table.patient')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.cases.table.modality')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.cases.table.center')}</th>
                          <th className="px-5 py-3 text-start">{t('panel.cases.table.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {cases.map(c => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-medium text-slate-800">{c.study.patientName}</td>
                            <td className="px-5 py-3 text-slate-600">{c.study.modality}</td>
                            <td className="px-5 py-3 text-slate-500">{c.study.center?.name ?? '—'}</td>
                            <td className="px-5 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                c.study.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                              }`}>
                                {c.study.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>

                    <div className="divide-y divide-slate-100 sm:hidden">
                      {cases.map(c => (
                        <div key={c.id} className="space-y-1 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <p className="truncate font-medium text-slate-800">{c.study.patientName}</p>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                              c.study.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {c.study.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>{c.study.modality}</span>
                            <span>{c.study.center?.name ?? '—'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Approvals Tab ── */}
          {tab === 'approvals' && (
            <div className="space-y-3">
              {pendingApprovals.length === 0 ? (
                <div className="bg-slate-100 rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                  <CheckCircle size={36} className="mx-auto mb-3 opacity-40" />
                  <p>{t('panel.approvals.empty')}</p>
                </div>
              ) : (
                pendingApprovals.map((r) => (
                  <div key={r.id} className="bg-slate-100 rounded-xl border border-slate-200 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800">
                          {r.study?.patientName ?? t('panel.approvals.unknownPatient')}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {t('panel.approvals.submittedBy', {
                            modality: r.study?.modality,
                            firstName: r.registrar?.user?.firstName,
                            lastName: r.registrar?.user?.lastName,
                          })}
                        </p>
                        {r.content && (
                          <p className="mt-2 text-sm text-slate-600 line-clamp-3 whitespace-pre-wrap">
                            {r.content}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => setApproveTarget({ id: r.id, approve: true })}
                          className="gap-1 rounded-lg"
                        >
                          <CheckCircle size={13} /> {t('panel.approvals.approve')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setApproveTarget({ id: r.id, approve: false })}
                          className="gap-1 rounded-lg bg-red-500 text-white hover:bg-red-600"
                        >
                          <XCircle size={13} /> {t('panel.approvals.reject')}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Approval confirm modal */}
      {approveTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-semibold text-slate-800 text-lg">
              {approveTarget.approve ? t('panel.approvals.approveTitle') : t('panel.approvals.rejectTitle')}
            </h3>
            <textarea
              value={approvalNote}
              onChange={e => setApprovalNote(e.target.value)}
              placeholder={approveTarget.approve ? (t('panel.approvals.feedbackPlaceholder') as string) : (t('panel.approvals.rejectReasonPlaceholder') as string)}
              rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="link"
                onClick={() => { setApproveTarget(null); setApprovalNote(''); }}
                className="text-sm text-slate-600 hover:text-slate-800"
              >
                {t('common:actions.cancel')}
              </Button>
              <Button
                variant="ghost"
                onClick={handleApprove}
                className={`rounded-lg text-sm text-white ${
                  approveTarget.approve ? 'bg-green-600 hover:bg-green-700' : 'bg-red-500 hover:bg-red-600'
                }`}
              >
                {approveTarget.approve ? t('panel.approvals.confirmApprove') : t('panel.approvals.confirmReject')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeachingPanel;

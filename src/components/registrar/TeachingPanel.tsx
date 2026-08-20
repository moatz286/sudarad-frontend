import React, { useEffect, useState, useCallback } from 'react';
import { Users, Plus, Trash2, CheckCircle, XCircle, Search, Stethoscope } from 'lucide-react';
import { registrarApi } from '../../api/registrars';
import type { SpecialistRegistrar, RegistrarCase, RegistrarProfile, PendingApprovalReport } from '../../api/registrars';
import { toast } from 'react-toastify';
import { getErrorMessage } from '../../lib/utils';

type Tab = 'registrars' | 'cases' | 'approvals';

const TeachingPanel: React.FC = () => {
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
      toast.error('Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleAdd = async (registrarUserId: string) => {
    try {
      await registrarApi.addRegistrar(registrarUserId, addRevenue !== '' ? Number(addRevenue) : undefined);
      toast.success('Registrar added');
      setSearchResults([]);
      setSearchQ('');
      setAddRevenue('');
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to add registrar'));
    }
  };

  const handleRemove = async (registrarUserId: string) => {
    if (!confirm('Remove this registrar from your teaching roster?')) return;
    try {
      await registrarApi.removeRegistrar(registrarUserId);
      toast.success('Registrar removed');
      load();
    } catch {
      toast.error('Failed to remove');
    }
  };

  const handleAssignCase = async () => {
    if (!studyIdInput.trim() || !assignRegistrarId) return;
    try {
      await registrarApi.assignCase(studyIdInput.trim(), assignRegistrarId);
      toast.success('Case assigned');
      setStudyIdInput('');
      setAssignRegistrarId('');
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to assign case'));
    }
  };

  const handleApprove = async () => {
    if (!approveTarget) return;
    try {
      await registrarApi.approveReport(approveTarget.id, approveTarget.approve, approvalNote || undefined);
      toast.success(approveTarget.approve ? 'Report approved' : 'Report rejected');
      setApproveTarget(null);
      setApprovalNote('');
      load();
    } catch {
      toast.error('Failed to process approval');
    }
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'registrars', label: 'My Registrars', count: registrars.length },
    { id: 'cases', label: 'Assigned Cases', count: cases.length },
    { id: 'approvals', label: 'Pending Approvals', count: pendingApprovals.length },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Teaching Panel</h1>
      <p className="text-slate-500 text-sm -mt-4">
        Manage your registrars, assign cases, and approve their preliminary reports.
      </p>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
              tab === t.id
                ? 'bg-slate-100 text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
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
          </button>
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
                  <Plus size={16} /> Add Registrar
                  <span className="text-xs font-normal text-slate-400 ml-1">
                    ({registrars.filter(r => r.isActive).length}/5 active)
                  </span>
                </h3>
                <div className="flex gap-2">
                  <input
                    value={searchQ}
                    onChange={e => setSearchQ(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                    placeholder="Search by name or email..."
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <input
                    type="number"
                    value={addRevenue}
                    onChange={e => setAddRevenue(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="Revenue % (optional)"
                    className="w-36 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                    min={0}
                    max={100}
                  />
                  <button
                    onClick={handleSearch}
                    disabled={searching}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Search size={14} /> Search
                  </button>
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
                        <button
                          onClick={() => handleAdd(r.userId)}
                          className="px-3 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Add
                        </button>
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
                    <p>No registrars added yet</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-5 py-3 text-left">Registrar</th>
                        <th className="px-5 py-3 text-left">Institution</th>
                        <th className="px-5 py-3 text-left">Revenue %</th>
                        <th className="px-5 py-3 text-left">Status</th>
                        <th className="px-5 py-3 text-left">Action</th>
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
                            {r.revenueSharePercent != null ? `${r.revenueSharePercent}%` : 'None'}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              r.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {r.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <button
                              onClick={() => handleRemove(r.registrar.userId)}
                              className="text-red-500 hover:text-red-700 p-1"
                              title="Remove"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
                  <Stethoscope size={16} /> Assign Case to Registrar
                </h3>
                <div className="flex gap-2">
                  <input
                    value={studyIdInput}
                    onChange={e => setStudyIdInput(e.target.value)}
                    placeholder="Study ID"
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <select
                    value={assignRegistrarId}
                    onChange={e => setAssignRegistrarId(e.target.value)}
                    className="w-48 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                  >
                    <option value="">Select registrar</option>
                    {registrars.filter(r => r.isActive).map(r => (
                      <option key={r.id} value={r.registrar.userId}>
                        {r.registrar.user.firstName} {r.registrar.user.lastName}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAssignCase}
                    disabled={!studyIdInput.trim() || !assignRegistrarId}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
                  >
                    Assign
                  </button>
                </div>
              </div>

              <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {cases.length === 0 ? (
                  <div className="p-12 text-center text-slate-400">
                    <Stethoscope size={36} className="mx-auto mb-3 opacity-40" />
                    <p>No cases assigned yet</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-5 py-3 text-left">Patient</th>
                        <th className="px-5 py-3 text-left">Modality</th>
                        <th className="px-5 py-3 text-left">Center</th>
                        <th className="px-5 py-3 text-left">Status</th>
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
                  <p>No pending approvals</p>
                </div>
              ) : (
                pendingApprovals.map((r) => (
                  <div key={r.id} className="bg-slate-100 rounded-xl border border-slate-200 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800">
                          {r.study?.patientName ?? 'Unknown Patient'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {r.study?.modality} • Submitted by {r.registrar?.user?.firstName} {r.registrar?.user?.lastName}
                        </p>
                        {r.content && (
                          <p className="mt-2 text-sm text-slate-600 line-clamp-3 whitespace-pre-wrap">
                            {r.content}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          onClick={() => setApproveTarget({ id: r.id, approve: true })}
                          className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700"
                        >
                          <CheckCircle size={13} /> Approve
                        </button>
                        <button
                          onClick={() => setApproveTarget({ id: r.id, approve: false })}
                          className="flex items-center gap-1 px-3 py-1.5 bg-red-500 text-white text-xs rounded-lg hover:bg-red-600"
                        >
                          <XCircle size={13} /> Reject
                        </button>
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
              {approveTarget.approve ? 'Approve Report' : 'Reject Report'}
            </h3>
            <textarea
              value={approvalNote}
              onChange={e => setApprovalNote(e.target.value)}
              placeholder={approveTarget.approve ? 'Optional feedback...' : 'Reason for rejection (optional)...'}
              rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setApproveTarget(null); setApprovalNote(''); }}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleApprove}
                className={`px-4 py-2 text-sm text-white rounded-lg ${
                  approveTarget.approve ? 'bg-green-600 hover:bg-green-700' : 'bg-red-500 hover:bg-red-600'
                }`}
              >
                {approveTarget.approve ? 'Confirm Approve' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeachingPanel;

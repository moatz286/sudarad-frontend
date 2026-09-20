import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, CheckCircle2, XCircle, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { accountantApi } from '../../api/accountant';
import type { AccountantPayout } from '../../api/accountant';
import type { Radiologist } from '../../types';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import Button from '../../components/common/Button';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';

const STATUS_BADGE: Record<string, string> = {
  PENDING:   'bg-amber-100 text-amber-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
};

/**
 * Accountant payout management: status-filtered list plus a manual
 * payout-creation form. This manual path coexists with the automated
 * 23/14/9 revenue-split payout job — it's for corrections/ad-hoc payouts,
 * not the primary payout mechanism.
 */
export default function PayoutsPage() {
  const [payouts, setPayouts]     = useState<AccountantPayout[]>([]);
  const [radiologists, setRads]   = useState<Radiologist[]>([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ radiologistId: '', amount: '', studyId: '', notes: '', referenceId: '' });
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, r] = await Promise.all([
        accountantApi.listPayouts({ status: filter || undefined, page: page + 1, limit: PAGE_SIZE }),
        accountantApi.listRadiologists(),
      ]);
      setPayouts(p.data); setMeta(p.meta); setRads(r);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [filter, page]);

  useEffect(() => { load(); }, [load]);

  // A status-filter change starts back at page 0.
  useEffect(() => { setPage(0); }, [filter]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.radiologistId || !form.amount) { toast.error('Radiologist and amount required'); return; }
    try {
      await accountantApi.createPayout({
        radiologistId: form.radiologistId,
        amount: parseFloat(form.amount),
        studyId: form.studyId || undefined,
        notes: form.notes || undefined,
        referenceId: form.referenceId || undefined,
      });
      toast.success('Payout created');
      setShowCreate(false);
      setForm({ radiologistId: '', amount: '', studyId: '', notes: '', referenceId: '' });
      load();
    } catch { toast.error('Failed to create'); }
  };

  const markComplete = async (id: string) => {
    try { await accountantApi.markPayoutComplete(id); toast.success('Marked as completed'); load(); }
    catch { toast.error('Failed'); }
  };

  const cancel = async (id: string) => {
    try { await accountantApi.cancelPayout(id); toast.success('Cancelled'); load(); }
    catch { toast.error('Failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Filter size={16} className="text-slate-400" />
          {['', 'PENDING', 'COMPLETED', 'CANCELLED'].map(s => (
            <Button key={s} variant="ghost" size="xs" onClick={() => setFilter(s)}
              className={filter === s ? 'bg-emerald-600 text-white hover:bg-emerald-600' : 'bg-slate-100 border border-slate-200 text-slate-600 hover:border-emerald-300'}>
              {s || 'All'}
            </Button>
          ))}
        </div>
        <Button variant="success" onClick={() => setShowCreate(true)} className="gap-2">
          <Plus size={15} /> New Payout
        </Button>
      </div>

      {loading ? <div className="h-48 bg-slate-100 animate-pulse rounded-2xl" /> : (
        <div className="bg-slate-100 rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Table — sm and up */}
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>{['Date', 'Radiologist', 'Amount', 'Status', 'Reference', 'Paid At', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-start text-xs font-semibold text-slate-500 uppercase">{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {payouts.map(p => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-slate-600">{format(new Date(p.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{p.radiologist?.user?.firstName} {p.radiologist?.user?.lastName}</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{formatCurrency(p.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_BADGE[p.status]}`}>{p.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">{p.referenceId ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-500">{p.paidAt ? format(new Date(p.paidAt), 'dd MMM yyyy', { locale: dateFnsLocale() }) : '—'}</td>
                  <td className="px-4 py-3">
                    {p.status === 'PENDING' && (
                      <div className="flex gap-1.5">
                        <Button variant="ghost" icon size="sm" onClick={() => markComplete(p.id)} title="Mark Complete" className="rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"><CheckCircle2 size={15} /></Button>
                        <Button variant="ghost" icon size="sm" onClick={() => cancel(p.id)} title="Cancel" className="rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><XCircle size={15} /></Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {payouts.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No payouts found</td></tr>}
            </tbody>
          </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-slate-50 sm:hidden">
            {payouts.map(p => (
              <div key={p.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{p.radiologist?.user?.firstName} {p.radiologist?.user?.lastName}</p>
                    <p className="text-xs text-slate-500">{format(new Date(p.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[p.status]}`}>{p.status}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm text-slate-700">{formatCurrency(p.amount)}</span>
                  {p.status === 'PENDING' && (
                    <div className="flex shrink-0 gap-1.5">
                      <Button variant="ghost" icon size="sm" onClick={() => markComplete(p.id)} title="Mark Complete" className="rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"><CheckCircle2 size={15} /></Button>
                      <Button variant="ghost" icon size="sm" onClick={() => cancel(p.id)} title="Cancel" className="rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><XCircle size={15} /></Button>
                    </div>
                  )}
                </div>
                {(p.referenceId || p.paidAt) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {p.referenceId && <span className="font-mono">Ref: {p.referenceId}</span>}
                    {p.paidAt && <span>Paid: {format(new Date(p.paidAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}</span>}
                  </div>
                )}
              </div>
            ))}
            {payouts.length === 0 && <div className="px-4 py-10 text-center text-slate-400">No payouts found</div>}
          </div>
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="ghost" icon size="md" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="rounded-lg">
            <ChevronLeft size={18} />
          </Button>
          <span className="px-4 py-2 bg-slate-100 rounded-lg text-sm">Page {page + 1} of {meta.totalPages}</span>
          <Button variant="ghost" icon size="md" onClick={() => setPage(p => p + 1)} disabled={page + 1 >= meta.totalPages} className="rounded-lg">
            <ChevronRight size={18} />
          </Button>
        </div>
      )}

      <AnimatePresence>
        {showCreate && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-md p-6">
              <h2 className="font-semibold text-lg mb-4">Create Payout</h2>
              <form onSubmit={create} className="space-y-3">
                <div>
                  <label htmlFor="payout-radiologist" className="block text-xs font-medium text-slate-600 mb-1">Radiologist *</label>
                  <select id="payout-radiologist" value={form.radiologistId} onChange={e => setForm(f => ({ ...f, radiologistId: e.target.value }))} required
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300">
                    <option value="">Select radiologist…</option>
                    {radiologists.map(r => <option key={r.id} value={r.id}>{r.user?.firstName} {r.user?.lastName}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="payout-amount" className="block text-xs font-medium text-slate-600 mb-1">Amount (SDG) *</label>
                  <input id="payout-amount" type="number" step="0.01" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="payout-reference-id" className="block text-xs font-medium text-slate-600 mb-1">Reference ID</label>
                  <input id="payout-reference-id" value={form.referenceId} onChange={e => setForm(f => ({ ...f, referenceId: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" placeholder="Bank ref / transaction ID" />
                </div>
                <div>
                  <label htmlFor="payout-notes" className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
                  <textarea id="payout-notes" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300 resize-none" />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button type="button" variant="ghost" onClick={() => setShowCreate(false)} className="flex-1 py-2 bg-slate-100 text-sm hover:bg-slate-200">Cancel</Button>
                  <Button type="submit" variant="success" className="flex-1 py-2 text-sm">Create</Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, Eye, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { accountantApi } from '../../api/accountant';
import type { Receipt } from '../../api/accountant';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import Button from '../../components/common/Button';
import { useConfirm } from '../../components/common/ConfirmDialog';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';

const STATUS_BADGE: Record<string, string> = {
  PENDING:  'bg-amber-100 text-amber-700',
  APPROVED: 'bg-emerald-100 text-emerald-700',
  REJECTED: 'bg-rose-100 text-rose-700',
};

/** Accountant queue for reviewing uploaded payment receipts: approve, or reject with a required reason. */
export default function ReceiptsPage() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason]     = useState('');
  const [filter, setFilter]     = useState('');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: pageMeta } = await accountantApi.listReceipts({
        status: filter || undefined,
        page: page + 1,
        limit: PAGE_SIZE,
      });
      setReceipts(data);
      setMeta(pageMeta);
    } catch { toast.error('Failed to load receipts'); }
    finally { setLoading(false); }
  }, [filter, page]);

  useEffect(() => { load(); }, [load]);

  // A status-filter change starts back at page 0.
  useEffect(() => { setPage(0); }, [filter]);

  const { confirm, confirmDialog } = useConfirm();

  const approve = async (r: Receipt) => {
    const ok = await confirm({
      title: 'Approve receipt',
      message: `Approve this receipt of ${formatCurrency(r.amount)}${r.center?.name ? ` from ${r.center.name}` : ''}? The amount is counted as received and the study it pays for is treated as paid.`,
      confirmLabel: 'Approve receipt',
      tone: 'primary',
    });
    if (!ok) return;
    try {
      await accountantApi.approveReceipt(r.id);
      toast.success('Receipt approved');
      load();
    } catch { toast.error('Failed to approve'); }
  };

  const reject = async () => {
    if (!rejectId || !reason.trim()) { toast.error('Reason required'); return; }
    try {
      await accountantApi.rejectReceipt(rejectId, reason);
      toast.success('Receipt rejected');
      setRejectId(null); setReason('');
      load();
    } catch { toast.error('Failed to reject'); }
  };

  return (
    <div className="space-y-4">
      {confirmDialog}
      <div className="flex flex-wrap items-center gap-3">
        <Filter size={16} className="text-slate-400" />
        {['', 'PENDING', 'APPROVED', 'REJECTED'].map(s => (
          <Button key={s} variant="ghost" size="xs" onClick={() => setFilter(s)}
            className={filter === s ? 'bg-emerald-600 text-white hover:bg-emerald-600' : 'bg-slate-100 border border-slate-200 text-slate-600 hover:border-emerald-300'}>
            {s || 'All'}
          </Button>
        ))}
      </div>

      {loading ? <div className="h-48 bg-slate-100 animate-pulse rounded-2xl" /> : (
        <div className="bg-slate-100 rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Table — sm and up */}
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>{['Date', 'Center', 'Amount', 'Status', 'Uploaded By', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-start text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {receipts.map(r => (
                <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3 text-slate-600">{format(new Date(r.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{r.center?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-700 font-mono">{formatCurrency(r.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.uploadedBy?.firstName} {r.uploadedBy?.lastName}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" icon size="sm" onClick={() => setSelected(r)} className="rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50" title="View"><Eye size={15} /></Button>
                      {r.status === 'PENDING' && (
                        <>
                          <Button variant="ghost" icon size="sm" onClick={() => approve(r)} className="rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50" title="Approve"><CheckCircle2 size={15} /></Button>
                          <Button variant="ghost" icon size="sm" onClick={() => setRejectId(r.id)} className="rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Reject"><XCircle size={15} /></Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {receipts.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">No receipts found</td></tr>
              )}
            </tbody>
          </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-slate-50 sm:hidden">
            {receipts.map(r => (
              <div key={r.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{r.center?.name ?? '—'}</p>
                    <p className="text-xs text-slate-500">{format(new Date(r.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm text-slate-700">{formatCurrency(r.amount)}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button variant="ghost" icon size="sm" onClick={() => setSelected(r)} className="rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50" title="View"><Eye size={15} /></Button>
                    {r.status === 'PENDING' && (
                      <>
                        <Button variant="ghost" icon size="sm" onClick={() => approve(r)} className="rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50" title="Approve"><CheckCircle2 size={15} /></Button>
                        <Button variant="ghost" icon size="sm" onClick={() => setRejectId(r.id)} className="rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Reject"><XCircle size={15} /></Button>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>By: {r.uploadedBy?.firstName} {r.uploadedBy?.lastName}</span>
                </div>
              </div>
            ))}
            {receipts.length === 0 && <div className="px-4 py-10 text-center text-slate-400">No receipts found</div>}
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

      {/* Detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelected(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-lg p-6" onClick={e => e.stopPropagation()}>
              <h2 className="font-semibold text-lg mb-4">Receipt Details</h2>
              <img src={selected.imageUrl} alt="receipt" className="w-full rounded-xl mb-4 object-contain max-h-64 bg-slate-100" />
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[['Amount', `SDG ${selected.amount}`], ['Status', selected.status], ['Center', selected.center?.name ?? '—'],
                  ['Uploaded By', `${selected.uploadedBy?.firstName} ${selected.uploadedBy?.lastName}`],
                  ['Date', format(new Date(selected.createdAt), 'dd MMM yyyy HH:mm', { locale: dateFnsLocale() })],
                  ...(selected.rejectionReason ? [['Rejection Reason', selected.rejectionReason]] : []),
                ].map(([k, v]) => (
                  <div key={k}><dt className="text-xs text-slate-400 font-medium">{k}</dt><dd className="text-slate-800 font-medium">{v}</dd></div>
                ))}
              </dl>
              <Button variant="ghost" onClick={() => setSelected(null)} className="mt-5 w-full py-2 bg-slate-100 text-sm hover:bg-slate-200">Close</Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reject modal */}
      <AnimatePresence>
        {rejectId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-sm p-6">
              <h2 className="font-semibold text-lg mb-3">Reject Receipt</h2>
              <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} placeholder="Reason for rejection…"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-300 resize-none mb-3" />
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => { setRejectId(null); setReason(''); }} className="flex-1 py-2 bg-slate-100 text-sm hover:bg-slate-200">Cancel</Button>
                <Button variant="ghost" onClick={reject} className="flex-1 py-2 bg-rose-600 text-white text-sm hover:bg-rose-700">Reject</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

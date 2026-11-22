import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pencil, ToggleLeft, ToggleRight, ChevronDown, ChevronUp } from 'lucide-react';
import { accountantApi } from '../../api/accountant';
import type { MedicalCenter } from '../../types';
import { toast } from 'react-toastify';
import Button from '../../components/common/Button';
import { formatCurrency } from '../../lib/formatters';
import { useConfirm } from '../../components/common/ConfirmDialog';

/** Accountant view of medical centers: suspend/unsuspend toggle and a pricing-override form (with a required reason, logged to the audit trail). */
export default function CentersPage() {
  const [centers, setCenters] = useState<MedicalCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editPricing, setEditPricing] = useState<{ id: string; price: number; reason: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try { setCenters(await accountantApi.listCenters()); }
    catch { toast.error('Failed to load centers'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const { confirm, confirmDialog } = useConfirm();

  const suspend = async (c: MedicalCenter) => {
    const ok = await confirm({
      title: c.isSuspended ? 'Unsuspend center' : 'Suspend center',
      message: c.isSuspended
        ? `Unsuspend ${c.name}? It will be able to upload and use the platform again.`
        : `Suspend ${c.name}? Its staff will lose access to the platform until it is unsuspended.`,
      confirmLabel: c.isSuspended ? 'Unsuspend' : 'Suspend center',
      tone: c.isSuspended ? 'primary' : 'danger',
    });
    if (!ok) return;
    try { await accountantApi.toggleSuspend(c.id); toast.success('Center suspension toggled'); load(); }
    catch { toast.error('Failed'); }
  };

  const savePrice = async () => {
    if (!editPricing) return;
    try {
      await accountantApi.updatePricing(editPricing.id, editPricing.price, editPricing.reason);
      toast.success('Price updated');
      setEditPricing(null);
      load();
    } catch { toast.error('Failed to update price'); }
  };

  if (loading) return <div className="h-48 bg-slate-100 animate-pulse rounded-2xl" />;

  return (
    <div className="space-y-3">
      {confirmDialog}
      {centers.map(c => (
        <div key={c.id} className="bg-slate-100 rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-4 px-5 py-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-900 truncate">{c.name}</h3>
                {c.isSuspended && <span className="px-2 py-0.5 text-xs font-semibold bg-rose-100 text-rose-700 rounded-full">Suspended</span>}
                {c.isVerified && <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-700 rounded-full">Verified</span>}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{c.city} · {c._count?.studies ?? 0} studies · {c.pricing?.length ?? 0} pricing entries</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="ghost" icon size="md" onClick={() => suspend(c)} title={c.isSuspended ? 'Unsuspend' : 'Suspend'}
                className={c.isSuspended ? 'text-emerald-600 hover:bg-emerald-50' : 'text-rose-500 hover:bg-rose-50'}>
                {c.isSuspended ? <ToggleLeft size={20} /> : <ToggleRight size={20} />}
              </Button>
              <Button variant="ghost" icon size="md" onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                className="text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                {expanded === c.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </Button>
            </div>
          </div>

          <AnimatePresence>
            {expanded === c.id && (c.pricing?.length ?? 0) > 0 && (
              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                <div className="border-t border-slate-100 px-5 pb-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-3 mb-2">Service Pricing</p>
                  <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-slate-500">
                        <th className="text-start pb-1">Modality</th>
                        <th className="text-start pb-1">Subtype</th>
                        <th className="text-start pb-1">Price (SDG)</th>
                        <th className="text-start pb-1">Status</th>
                        <th className="pb-1" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {c.pricing?.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="py-2 text-slate-700 font-medium">{p.modality}</td>
                          <td className="py-2 text-slate-500">{p.modalitySubtype}</td>
                          <td className="py-2 font-mono text-slate-800">{formatCurrency(p.price)}</td>
                          <td className="py-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.isApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                              {p.isApproved ? 'Approved' : 'Pending'}
                            </span>
                          </td>
                          <td className="py-2">
                            <Button variant="ghost" icon size="xs" onClick={() => setEditPricing({ id: p.id, price: p.price, reason: '' })}
                              className="rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"><Pencil size={13} /></Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>

                  <div className="divide-y divide-slate-50 sm:hidden">
                    {c.pricing?.map((p) => (
                      <div key={p.id} className="space-y-1 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-700">{p.modality}</p>
                            <p className="truncate text-xs text-slate-500">{p.modalitySubtype}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.isApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {p.isApproved ? 'Approved' : 'Pending'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono text-sm text-slate-800">{formatCurrency(p.price)}</span>
                          <Button variant="ghost" icon size="xs" onClick={() => setEditPricing({ id: p.id, price: p.price, reason: '' })}
                            className="shrink-0 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"><Pencil size={13} /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}

      <AnimatePresence>
        {editPricing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-sm p-6">
              <h2 className="font-semibold text-lg mb-4">Update Price</h2>
              <div className="space-y-3">
                <div>
                  <label htmlFor="center-pricing-price" className="block text-xs font-medium text-slate-600 mb-1">New Price (SDG)</label>
                  <input id="center-pricing-price" type="number" step="0.01" value={editPricing.price}
                    onChange={e => setEditPricing(p => p ? { ...p, price: parseFloat(e.target.value) } : p)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 font-mono" />
                </div>
                <div>
                  <label htmlFor="center-pricing-reason" className="block text-xs font-medium text-slate-600 mb-1">Reason</label>
                  <input id="center-pricing-reason" value={editPricing.reason}
                    onChange={e => setEditPricing(p => p ? { ...p, reason: e.target.value } : p)}
                    placeholder="e.g. Market rate adjustment"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button variant="ghost" onClick={() => setEditPricing(null)} className="flex-1 py-2 bg-slate-100 text-sm hover:bg-slate-200">Cancel</Button>
                  <Button variant="primary" onClick={savePrice} className="flex-1 py-2 text-sm">Save</Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

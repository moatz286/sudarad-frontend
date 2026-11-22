import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import { Award, History, Pencil, Search } from 'lucide-react';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import Button from '../common/Button';
import { billingApi } from '../../api/billing';
import type { RadiologistRates as Rates, RateChange, RatesPolicy } from '../../api/billing';
import { dateFnsLocale } from '../../lib/formatters';
import { cn, getErrorMessage } from '../../lib/utils';

const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300';

interface Form {
  studySharePercent: string;
  secondOpinionSharePercent: string;
  isSubspecialist: boolean;
  subspecialtyCertificate: string;
  reason: string;
}

/**
 * SYSTEM_ADMIN "promotion" screen: every radiologist's share of the case
 * price for studies and second opinions, and their sub-specialist status
 * (which earns the higher second-opinion rate on MR/CT). Ranges come from the
 * backend policy so business numbers live in one place.
 */
const RadiologistRates: React.FC = () => {
  const { t } = useTranslation(['billing', 'common']);
  const [rows, setRows] = useState<Rates[]>([]);
  const [policy, setPolicy] = useState<RatesPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Rates | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [historyFor, setHistoryFor] = useState<Rates | null>(null);
  const [history, setHistory] = useState<RateChange[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billingApi.listRates();
      setRows(res.rates);
      setPolicy(res.policy);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  const openEdit = (r: Rates) => {
    setEditing(r);
    setForm({
      studySharePercent: String(r.studySharePercent),
      secondOpinionSharePercent: String(r.secondOpinionSharePercent),
      isSubspecialist: r.isSubspecialist,
      subspecialtyCertificate: r.subspecialtyCertificate ?? '',
      reason: '',
    });
  };

  const openHistory = async (r: Rates) => {
    setHistoryFor(r);
    setHistory([]);
    try { setHistory(await billingApi.rateHistory(r.radiologistId)); }
    catch (err) { toast.error(getErrorMessage(err, 'Failed to load')); }
  };

  const save = async () => {
    if (!editing || !form) return;
    if (form.isSubspecialist && !form.subspecialtyCertificate.trim()) {
      toast.error(t('billing:rates.certificateRequired'));
      return;
    }
    setSaving(true);
    try {
      await billingApi.updateRates(editing.radiologistId, {
        studySharePercent: parseFloat(form.studySharePercent),
        secondOpinionSharePercent: parseFloat(form.secondOpinionSharePercent),
        isSubspecialist: form.isSubspecialist,
        subspecialtyCertificate: form.subspecialtyCertificate.trim(),
        reason: form.reason.trim() || undefined,
      });
      toast.success(t('billing:rates.saved'));
      setEditing(null);
      void load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  const describe = (v: Partial<Rates>) =>
    `${t('billing:rates.studyShare')} ${v.studySharePercent ?? '—'}% · ${t('billing:rates.soShare')} ${v.secondOpinionSharePercent ?? '—'}%${v.isSubspecialist ? ` · ${t('billing:rates.subspecialist')}` : ''}`;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{t('billing:rates.title')}</h1>
        <p className="text-sm text-slate-500">{t('billing:rates.subtitle')}</p>
        {policy && (
          <p className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600">
            {t('billing:rates.policy', {
              studyDefault: policy.study.defaultPercent,
              studyMax: policy.study.maxPercent,
              commission: policy.study.centerCommissionPercent,
              soMin: policy.secondOpinion.generalMinPercent,
              soMax: policy.secondOpinion.generalMaxPercent,
              sub: policy.secondOpinion.subspecialistPercent,
              modalities: policy.secondOpinion.subspecialtyModalities.join('/'),
              platform: policy.secondOpinion.platformPercent,
            })}
          </p>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input aria-label={t('billing:rates.search')} placeholder={t('billing:rates.search')} value={query}
          onChange={(e) => setQuery(e.target.value)} className={cn(inputCls, 'ps-9')} />
      </div>

      {loading ? <div className="h-48 animate-pulse rounded-2xl bg-slate-100" /> : (
        <div className="card overflow-hidden">
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50">
                <tr>
                  {[t('billing:rates.radiologist'), t('billing:rates.studyShare'), t('billing:rates.soShare'), t('billing:rates.subspecialist'), ''].map((h, i) => (
                    <th key={i} className="px-4 py-3 text-start text-xs font-semibold uppercase text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((r) => (
                  <tr key={r.radiologistId}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{r.name}</p>
                      <p className="text-xs text-slate-500">{r.email} · {r.tier}</p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {r.studySharePercent}%{' '}
                      <span className="font-sans text-xs text-slate-400">({r.studyShareIsCustom ? t('billing:rates.custom') : t('billing:rates.default')})</span>
                    </td>
                    <td className="px-4 py-3 font-mono">{r.secondOpinionSharePercent}%</td>
                    <td className="px-4 py-3">
                      {r.isSubspecialist ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700" title={r.subspecialtyCertificate ?? ''}>
                          <Award size={12} /> {policy?.secondOpinion.subspecialistPercent}% MR/CT
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" icon size="sm" title={t('billing:rates.edit')} aria-label={t('billing:rates.edit')} onClick={() => openEdit(r)}><Pencil size={15} /></Button>
                        <Button variant="ghost" icon size="sm" title={t('billing:rates.history')} aria-label={t('billing:rates.history')} onClick={() => openHistory(r)}><History size={15} /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-slate-100 sm:hidden">
            {filtered.map((r) => (
              <li key={r.radiologistId} className="space-y-1 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-slate-800">{r.name}</p>
                  <div className="flex gap-1">
                    <Button variant="ghost" icon size="sm" aria-label={t('billing:rates.edit')} onClick={() => openEdit(r)}><Pencil size={15} /></Button>
                    <Button variant="ghost" icon size="sm" aria-label={t('billing:rates.history')} onClick={() => openHistory(r)}><History size={15} /></Button>
                  </div>
                </div>
                <p className="text-xs text-slate-600">{describe(r)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('billing:rates.editTitle', { name: editing?.name })}</DialogTitle>
        {form && policy && (
          <DialogContent className="space-y-3">
            <div>
              <label htmlFor="rate-study" className="mb-1 block text-xs font-medium text-slate-600">
                {t('billing:rates.studyShare')} ({policy.study.minPercent}-{policy.study.maxPercent}%)
              </label>
              <input id="rate-study" type="number" step="0.5" min={policy.study.minPercent} max={policy.study.maxPercent} dir="ltr"
                value={form.studySharePercent} onChange={(e) => setForm({ ...form, studySharePercent: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label htmlFor="rate-so" className="mb-1 block text-xs font-medium text-slate-600">
                {t('billing:rates.soShare')} ({policy.secondOpinion.generalMinPercent}-{policy.secondOpinion.generalMaxPercent}%)
              </label>
              <input id="rate-so" type="number" step="0.5" min={policy.secondOpinion.generalMinPercent} max={policy.secondOpinion.generalMaxPercent} dir="ltr"
                value={form.secondOpinionSharePercent} onChange={(e) => setForm({ ...form, secondOpinionSharePercent: e.target.value })} className={inputCls} />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.isSubspecialist} onChange={(e) => setForm({ ...form, isSubspecialist: e.target.checked })} />
              {t('billing:rates.subspecialist')} ({policy.secondOpinion.subspecialistPercent}% · {policy.secondOpinion.subspecialtyModalities.join('/')})
            </label>
            {form.isSubspecialist && (
              <div>
                <label htmlFor="rate-cert" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:rates.certificate')}</label>
                <input id="rate-cert" value={form.subspecialtyCertificate} onChange={(e) => setForm({ ...form, subspecialtyCertificate: e.target.value })} className={inputCls} />
              </div>
            )}
            <div>
              <label htmlFor="rate-reason" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:rates.reason')}</label>
              <input id="rate-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputCls} />
            </div>
          </DialogContent>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={() => setEditing(null)}>{t('common:actions.cancel')}</Button>
          <Button variant="success" disabled={saving} onClick={save}>{t('common:actions.save')}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!historyFor} onClose={() => setHistoryFor(null)} fullWidth maxWidth="sm">
        <DialogTitle>{t('billing:rates.history')} · {historyFor?.name}</DialogTitle>
        <DialogContent>
          {history.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">{t('billing:rates.noHistory')}</p> : (
            <ul className="divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.id} className="py-2 text-sm">
                  <p className="text-xs text-slate-500">{format(new Date(h.createdAt), 'dd MMM yyyy HH:mm', { locale: dateFnsLocale() })}{h.reason ? ` · ${h.reason}` : ''}</p>
                  <p className="text-slate-500 line-through">{describe(h.previous)}</p>
                  <p className="font-medium text-slate-800">{describe(h.next)}</p>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
        <DialogActions><Button variant="ghost" onClick={() => setHistoryFor(null)}>{t('common:actions.close')}</Button></DialogActions>
      </Dialog>
    </div>
  );
};

export default RadiologistRates;

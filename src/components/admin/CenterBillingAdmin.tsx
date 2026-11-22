import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import { CheckCircle2, History, Scale, XCircle } from 'lucide-react';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import Button from '../common/Button';
import { useConfirm } from '../common/ConfirmDialog';
import { billingApi } from '../../api/billing';
import type { BillingAccount, LedgerEntry } from '../../api/billing';
import { useAuth } from '../../hooks/useAuth';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';
import { cn, getErrorMessage } from '../../lib/utils';

const fmtDate = (iso: string | null) => (iso ? format(new Date(iso), 'dd MMM yyyy', { locale: dateFnsLocale() }) : '—');
const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300';

type Dialogs =
  | { kind: 'reject'; account: BillingAccount }
  | { kind: 'adjust'; account: BillingAccount }
  | { kind: 'history'; account: BillingAccount }
  | null;

/**
 * Center billing accounts. SYSTEM_ADMIN approves/rejects the payment period
 * each center chose at onboarding; SYSTEM_ADMIN and ACCOUNTANT can credit a
 * bank transfer (or correct a charge) and view each center's balance history.
 */
const CenterBillingAdmin: React.FC = () => {
  const { t } = useTranslation(['billing', 'common']);
  const { confirm, confirmDialog } = useConfirm();
  const { user } = useAuth();
  const canApprove = user?.role === 'SYSTEM_ADMIN';
  const [tab, setTab] = useState<'pending' | 'all'>(canApprove ? 'pending' : 'all');
  const [accounts, setAccounts] = useState<BillingAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [reason, setReason] = useState('');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjNote, setAdjNote] = useState('');
  const [history, setHistory] = useState<LedgerEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await billingApi.listAccounts(tab === 'pending' ? 'PENDING_APPROVAL' : undefined));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load'));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { void load(); }, [load]);

  const close = () => { setDialog(null); setReason(''); setAdjAmount(''); setAdjNote(''); setHistory([]); };

  const run = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try { await fn(); toast.success(success); close(); void load(); }
    catch (err) { toast.error(getErrorMessage(err, 'Failed')); }
    finally { setBusy(false); }
  };

  const openHistory = async (account: BillingAccount) => {
    setDialog({ kind: 'history', account });
    try { setHistory((await billingApi.getLedger(account.centerId)).data); }
    catch (err) { toast.error(getErrorMessage(err, 'Failed to load')); }
  };

  return (
    <div className="space-y-4">
      {confirmDialog}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{t('billing:admin.title')}</h1>
        <p className="text-sm text-slate-500">{t('billing:admin.subtitle')}</p>
      </div>

      <div className="flex gap-2">
        {(canApprove ? (['pending', 'all'] as const) : (['all'] as const)).map((k) => (
          <Button key={k} variant="ghost" size="xs" onClick={() => setTab(k)}
            className={tab === k ? 'bg-emerald-600 text-white hover:bg-emerald-600' : 'border border-slate-200 bg-slate-100 text-slate-600'}>
            {t(`billing:admin.${k}`)}
          </Button>
        ))}
      </div>

      {loading ? <div className="h-48 animate-pulse rounded-2xl bg-slate-100" /> : accounts.length === 0 ? (
        <p className="card px-4 py-10 text-center text-slate-400">{t('billing:admin.empty')}</p>
      ) : (
        <ul className="grid gap-3">
          {accounts.map((a) => (
            <li key={a.centerId} className="card flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-[12rem] flex-1">
                <p className="font-semibold text-slate-800">{a.centerName}</p>
                <p className="text-xs text-slate-500">
                  {a.billingPlanStatus ? t(`billing:status.${a.billingPlanStatus}`) : t('billing:status.none')}
                  {a.requestedBillingPeriodDays && a.billingPlanStatus === 'PENDING_APPROVAL'
                    ? ` · ${t('billing:admin.requestedPeriod')}: ${t('billing:period.days', { count: a.requestedBillingPeriodDays })}`
                    : ''}
                  {a.billingPeriodDays ? ` · ${t('billing:admin.activePeriod')}: ${t('billing:period.days', { count: a.billingPeriodDays })}` : ''}
                </p>
                {a.uploadsBlocked && <span className="mt-1 inline-block rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">{t('billing:admin.blocked')}</span>}
                {!a.uploadsBlocked && a.paymentOverdueSince && <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">{t('billing:admin.overdue')}</span>}
              </div>
              {a.onPlan && (
                <div className="text-end">
                  <p className="text-xs text-slate-500">{t('billing:center.balance')}</p>
                  <p className={cn('font-mono font-semibold', a.balance < 0 ? 'text-rose-600' : 'text-emerald-600')}>{formatCurrency(a.balance)}</p>
                  <p className="text-xs text-slate-500">{t('billing:center.nextPaymentDay')}: {fmtDate(a.nextPaymentDueAt)}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {canApprove && a.billingPlanStatus === 'PENDING_APPROVAL' && (
                  <>
                    <Button variant="success" size="sm" className="gap-1" disabled={busy}
                      onClick={async () => {
                        const ok = await confirm({
                          title: t('common:confirm.approvePlan.title'),
                          message: t('common:confirm.approvePlan.body', { name: a.centerName, days: a.requestedBillingPeriodDays }),
                          confirmLabel: t('common:confirm.approvePlan.action'),
                          tone: 'primary',
                        });
                        if (ok) run(() => billingApi.approvePlan(a.centerId), t('billing:admin.approved'));
                      }}>
                      <CheckCircle2 size={14} /> {t('billing:admin.approve')}
                    </Button>
                    <Button variant="ghost" size="sm" className="gap-1 text-rose-600" onClick={() => setDialog({ kind: 'reject', account: a })}>
                      <XCircle size={14} /> {t('billing:admin.reject')}
                    </Button>
                  </>
                )}
                {a.onPlan && (
                  <Button variant="ghost" size="sm" className="gap-1" onClick={() => setDialog({ kind: 'adjust', account: a })}>
                    <Scale size={14} /> {t('billing:admin.adjust')}
                  </Button>
                )}
                <Button variant="ghost" size="sm" className="gap-1" onClick={() => openHistory(a)}>
                  <History size={14} /> {t('billing:admin.viewHistory')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={dialog?.kind === 'reject'} onClose={close} fullWidth maxWidth="xs">
        <DialogTitle>{t('billing:admin.reject')} · {dialog?.account.centerName}</DialogTitle>
        <DialogContent>
          <label htmlFor="reject-reason" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:admin.rejectReason')}</label>
          <textarea id="reject-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={cn(inputCls, 'resize-none')} />
        </DialogContent>
        <DialogActions>
          <Button variant="ghost" onClick={close}>{t('common:actions.cancel')}</Button>
          <Button variant="destructive" disabled={!reason.trim() || busy}
            onClick={() => dialog && run(() => billingApi.rejectPlan(dialog.account.centerId, reason.trim()), t('billing:admin.rejected'))}>
            {t('billing:admin.reject')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog?.kind === 'adjust'} onClose={close} fullWidth maxWidth="xs">
        <DialogTitle>{t('billing:admin.adjust')} · {dialog?.account.centerName}</DialogTitle>
        <DialogContent className="space-y-3">
          <div>
            <label htmlFor="adj-amount" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:admin.adjustAmount')}</label>
            <input id="adj-amount" type="number" step="0.01" dir="ltr" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="adj-note" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:admin.adjustNote')}</label>
            <input id="adj-note" value={adjNote} onChange={(e) => setAdjNote(e.target.value)} className={inputCls} />
          </div>
        </DialogContent>
        <DialogActions>
          <Button variant="ghost" onClick={close}>{t('common:actions.cancel')}</Button>
          <Button variant="success" disabled={!parseFloat(adjAmount) || !adjNote.trim() || busy}
            onClick={() => dialog && run(() => billingApi.adjustBalance(dialog.account.centerId, parseFloat(adjAmount), adjNote.trim()), t('billing:admin.adjusted'))}>
            {t('common:actions.save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog?.kind === 'history'} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>{t('billing:center.history')} · {dialog?.account.centerName}</DialogTitle>
        <DialogContent>
          {history.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">{t('billing:center.noHistory')}</p> : (
            <ul className="divide-y divide-slate-100">
              {history.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{t(`billing:ledgerType.${e.type}`)}</p>
                    <p className="truncate text-xs text-slate-500">{fmtDate(e.createdAt)}{e.note ? ` · ${e.note}` : ''}</p>
                  </div>
                  <div className="text-end font-mono">
                    <p className={e.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}>{e.amount > 0 ? '+' : ''}{formatCurrency(e.amount)}</p>
                    <p className="text-xs text-slate-400">{formatCurrency(e.balanceAfter)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
        <DialogActions><Button variant="ghost" onClick={close}>{t('common:actions.close')}</Button></DialogActions>
      </Dialog>
    </div>
  );
};

export default CenterBillingAdmin;

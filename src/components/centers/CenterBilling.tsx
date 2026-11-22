import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight, Clock, Wallet } from 'lucide-react';
import Button from '../common/Button';
import PaymentOtpModal from '../common/PaymentOtpModal';
import { billingApi, BILLING_PERIOD_OPTIONS } from '../../api/billing';
import type { BillingAccount, BillingPeriodDays, LedgerEntry, PageMeta } from '../../api/billing';
import { paymentsApi, saveCenterWallet, initiateWalletVerification } from '../../api/payments';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';
import { getErrorMessage, cn } from '../../lib/utils';

/** Platform commission charged per uploaded case — mirrors the backend's STUDY_PLATFORM_COMMISSION_PERCENT. */
const CASE_COMMISSION_PERCENT = 23;

const fmtDate = (iso: string | null) => (iso ? format(new Date(iso), 'dd MMM yyyy', { locale: dateFnsLocale() }) : '—');

/** Payment-period picker shared by this page and center onboarding. */
export const PeriodPicker: React.FC<{
  value: BillingPeriodDays | null;
  onChange: (v: BillingPeriodDays) => void;
  tone?: 'light' | 'dark';
}> = ({ value, onChange, tone = 'light' }) => {
  const { t } = useTranslation('billing');
  return (
    <div role="radiogroup" className="grid grid-cols-3 gap-2">
      {BILLING_PERIOD_OPTIONS.map((d) => {
        const selected = value === d;
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(d)}
            className={cn(
              'rounded-xl border px-3 py-3 text-sm font-semibold transition',
              tone === 'dark'
                ? selected
                  ? 'border-white bg-white text-blue-900'
                  : 'border-white/20 bg-white/10 text-white/80 hover:bg-white/20'
                : selected
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-100 text-slate-600 hover:border-emerald-300',
            )}
          >
            {t(`period.options.${d}`)}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Center admin billing page: balance, amount due and grace deadline, Bravo
 * top-up, payment-period choice (subject to system-admin approval) and the
 * balance history. Cases are charged here automatically on upload once the
 * payment period is approved.
 */
const CenterBilling: React.FC = () => {
  const { t } = useTranslation(['billing', 'common']);
  const [account, setAccount] = useState<BillingAccount | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [meta, setMeta] = useState<PageMeta>({ total: 0, page: 1, limit: 20, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<BillingPeriodDays | null>(null);
  const [changingPeriod, setChangingPeriod] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpOpen, setTopUpOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, l] = await Promise.all([billingApi.getMyAccount(), billingApi.getMyLedger(page)]);
      setAccount(acc);
      setLedger(l.data);
      setMeta(l.meta);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load billing'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { void load(); }, [load]);

  const submitPeriod = async () => {
    if (!period) return;
    try {
      setAccount(await billingApi.requestPlan(period));
      setChangingPeriod(false);
      toast.success(t('billing:center.requested'));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit'));
    }
  };

  const openTopUp = (amount?: number) => {
    if (amount) setTopUpAmount(amount.toFixed(2));
    const value = amount ?? parseFloat(topUpAmount);
    if (!(value >= 1)) { toast.error(t('billing:center.topUpAmount')); return; }
    setTopUpOpen(true);
  };

  if (loading && !account) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;
  if (!account) return null;

  const topUpValue = parseFloat(topUpAmount) || 0;
  const showPlanForm = !account.billingPlanStatus || account.billingPlanStatus === 'REJECTED' || changingPeriod;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{t('billing:center.title')}</h1>
        <p className="text-sm text-slate-500">{t('billing:center.subtitle', { percent: CASE_COMMISSION_PERCENT })}</p>
      </div>

      {account.uploadsBlocked && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-700">
          <AlertTriangle className="mt-0.5 shrink-0" size={18} />
          <div className="flex-1 text-sm">
            {t('billing:center.blocked', { amount: formatCurrency(account.amountDue), since: fmtDate(account.paymentOverdueSince) })}
          </div>
          <Button variant="destructive" size="sm" onClick={() => openTopUp(account.amountDue)}>{t('billing:center.payDue')}</Button>
        </div>
      )}
      {!account.uploadsBlocked && account.amountDue > 0 && account.uploadsBlockedFrom && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
          <Clock className="mt-0.5 shrink-0" size={18} />
          <div className="flex-1 text-sm">
            {t('billing:center.grace', { amount: formatCurrency(account.amountDue), date: fmtDate(account.uploadsBlockedFrom) })}
          </div>
          <Button variant="primary" size="sm" onClick={() => openTopUp(account.amountDue)}>{t('billing:center.payDue')}</Button>
        </div>
      )}

      {account.onPlan && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <p className="text-sm text-slate-500">{t('billing:center.balance')}</p>
            <p className={cn('mt-1 font-mono text-2xl font-bold', account.balance < 0 ? 'text-rose-600' : 'text-emerald-600')}>
              {formatCurrency(account.balance)}
            </p>
          </div>
          <div className="card p-5">
            <p className="text-sm text-slate-500">{t('billing:center.amountDue')}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-800">{formatCurrency(account.amountDue)}</p>
          </div>
          <div className="card p-5">
            <p className="flex items-center gap-1.5 text-sm text-slate-500"><CalendarClock size={14} /> {t('billing:center.nextPaymentDay')}</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{fmtDate(account.nextPaymentDueAt)}</p>
            <p className="text-xs text-slate-500">{t('billing:period.days', { count: account.billingPeriodDays ?? 0 })}</p>
          </div>
        </div>
      )}

      {account.onPlan && (
        <div className="card flex flex-wrap items-end gap-3 p-5">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="topup-amount" className="mb-1 block text-xs font-medium text-slate-600">{t('billing:center.topUpAmount')}</label>
            <input
              id="topup-amount"
              type="number"
              min={1}
              step="0.01"
              dir="ltr"
              value={topUpAmount}
              onChange={(e) => setTopUpAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
              placeholder={account.amountDue > 0 ? account.amountDue.toFixed(2) : '0.00'}
            />
          </div>
          <Button variant="success" className="gap-2" onClick={() => openTopUp()}>
            <Wallet size={16} /> {t('billing:center.topUp')}
          </Button>
        </div>
      )}

      <div className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">{t('billing:center.paymentPeriod')}</h2>
          {account.billingPlanStatus && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {t(`billing:status.${account.billingPlanStatus}`)}
            </span>
          )}
        </div>
        {account.onPlan && !changingPeriod && account.billingPlanStatus === 'APPROVED' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span>{t('billing:period.days', { count: account.billingPeriodDays ?? 0 })}</span>
            <Button variant="ghost" size="sm" onClick={() => setChangingPeriod(true)}>{t('billing:center.changePeriod')}</Button>
          </div>
        )}
        {account.billingPlanStatus === 'PENDING_APPROVAL' && !changingPeriod && (
          <p className="text-sm text-slate-600">{t('billing:center.pendingBody', { count: account.requestedBillingPeriodDays ?? 0 })}</p>
        )}
        {account.billingPlanStatus === 'REJECTED' && (
          <p className="text-sm text-rose-600">{t('billing:center.rejectedBody', { reason: account.billingPlanRejectionReason ?? '' })}</p>
        )}
        {showPlanForm && (
          <div className="space-y-3">
            {!account.billingPlanStatus && (
              <>
                <p className="font-medium text-slate-800">{t('billing:center.noPlanTitle')}</p>
                <p className="text-sm text-slate-500">{t('billing:center.noPlanBody')}</p>
              </>
            )}
            <PeriodPicker value={period} onChange={setPeriod} />
            <div className="flex gap-2">
              {changingPeriod && <Button variant="ghost" onClick={() => setChangingPeriod(false)}>{t('common:actions.cancel')}</Button>}
              <Button variant="success" disabled={!period} onClick={submitPeriod}>{t('billing:center.request')}</Button>
            </div>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-800">{t('billing:center.history')}</h2>
        {ledger.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">{t('billing:center.noHistory')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {ledger.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-800">{t(`billing:ledgerType.${e.type}`)}</p>
                  <p className="truncate text-xs text-slate-500">
                    {fmtDate(e.createdAt)}{e.note ? ` · ${e.note}` : ''}
                  </p>
                </div>
                {e.amount < 0 && (
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', e.settledAt ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                    {e.settledAt ? t('billing:center.settled') : t('billing:center.unsettled')}
                  </span>
                )}
                <div className="text-end">
                  <p className={cn('font-mono font-semibold', e.amount < 0 ? 'text-rose-600' : 'text-emerald-600')}>
                    {e.amount > 0 ? '+' : ''}{formatCurrency(e.amount)}
                  </p>
                  <p className="font-mono text-xs text-slate-400">{formatCurrency(e.balanceAfter)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 border-t border-slate-100 p-3">
            <Button variant="ghost" icon size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button>
            <span className="text-sm text-slate-600">{page} / {meta.totalPages}</span>
            <Button variant="ghost" icon size="sm" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></Button>
          </div>
        )}
      </div>

      {topUpOpen && (
        <PaymentOtpModal
          open
          onClose={() => setTopUpOpen(false)}
          title={t('billing:center.topUpTitle')}
          amountLabel={t('billing:center.topUpLabel', { amount: formatCurrency(topUpValue) })}
          askAccount={false}
          onSaveWallet={saveCenterWallet}
          onInitiateVerification={initiateWalletVerification}
          onInitiate={() => paymentsApi.initiateCenterTopup(topUpValue)}
          onSuccess={() => {
            toast.success(t('billing:center.topUpSuccess'));
            setTopUpAmount('');
            void load();
          }}
        />
      )}
    </div>
  );
};

export default CenterBilling;

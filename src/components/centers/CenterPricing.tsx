import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn, getErrorMessage } from '../../lib/utils';
import { Plus, Edit2, CheckCircle, XCircle, RefreshCw, Save, LoaderCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import VerificationGuard from '../common/VerificationGuard';
import { addCenterPricing, getCenterPricing, getMyCenter, updateCenterPricing } from '../../api/centers';
import { MODALITY_SUBTYPES } from '../../lib/modalitySubtypes';
import type { CenterPricing as CenterPricingType } from '../../types';
import Button from '../common/Button';
import { formatDate } from '../../lib/formatters';

const MODALITIES = Object.keys(MODALITY_SUBTYPES);

/**
 * Lets a medical center admin view and edit their per-modality pricing,
 * gated behind {@link VerificationGuard} since unverified centers can't
 * manage pricing. New/changed prices go through `addCenterPricing`/
 * `updateCenterPricing`, which create rows in an unapproved state pending
 * system-admin review (see {@link PricingApproval}).
 */
const CenterPricing: React.FC = () => {
    const { t } = useTranslation(['pricing', 'common']);
    useAuth();
    const [pricing, setPricing] = useState<CenterPricingType[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editPrice, setEditPrice] = useState<number>(0);
    const [newModality, setNewModality] = useState('');
    const [newSubtype, setNewSubtype] = useState('');
    const [newPrice, setNewPrice] = useState(0);
    const [showAddForm, setShowAddForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');
    const [centerId, setCenterId] = useState<string | null>(null);

    const fetchPricing = useCallback(async (id: string) => {
        try {
            setError('');
            const response = await getCenterPricing(id);
            setPricing(Array.isArray(response) ? response : []);
        } catch {
            setError(t('pricing:errors.loadFailed'));
            setPricing([]);
        } finally {
            setLoading(false);
        }
    }, [t]);

    const fetchCenterId = useCallback(async () => {
        setLoading(true);
        try {
            const response = await getMyCenter();
            if (response?.id) {
                setCenterId(response.id);
                await fetchPricing(response.id);
            } else {
                throw new Error('No center found');
            }
        } catch {
            setError(t('pricing:errors.centerLoadFailed'));
            setLoading(false);
        }
    }, [fetchPricing, t]);

    useEffect(() => { fetchCenterId(); }, [fetchCenterId]);

    const handleUpdate = async (item: CenterPricingType) => {
        if (!centerId) return;
        setSaving(true);
        setError('');
        try {
            await updateCenterPricing(item.id, item.modality, item.modalitySubtype, editPrice);
            setPricing(pricing.map(p => p.id === item.id ? { ...p, price: editPrice, isApproved: false } : p));
            setEditingId(null);
            setSuccess(t('pricing:success.updated'));
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(getErrorMessage(err, t('pricing:errors.updateFailed')));
        } finally {
            setSaving(false);
        }
    };

    const handleAdd = async () => {
        if (!centerId) return;
        if (!newModality || !newSubtype || !newPrice) {
            setError(t('pricing:errors.validation'));
            return;
        }
        if (pricing.some(p => p.modality === newModality && p.modalitySubtype === newSubtype)) {
            setError(t('pricing:errors.duplicate', { modality: newModality, subtype: newSubtype }));
            return;
        }
        setSaving(true);
        setError('');
        try {
            const response = await addCenterPricing(centerId, newModality, newSubtype, newPrice);
            setPricing([...pricing, response]);
            setNewModality('');
            setNewSubtype('');
            setNewPrice(0);
            setShowAddForm(false);
            setSuccess(t('pricing:success.added'));
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(getErrorMessage(err, t('pricing:errors.addFailed')));
        } finally {
            setSaving(false);
        }
    };

    // Group pricing by modality for display
    const grouped = MODALITIES.reduce<Record<string, CenterPricingType[]>>((acc, mod) => {
        const items = pricing.filter(p => p.modality === mod);
        if (items.length > 0) acc[mod] = items;
        return acc;
    }, {});

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <LoaderCircle className="animate-spin" size={32} />
            </div>
        );
    }

    return (
        <VerificationGuard action="pricing">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-secondary-900">{t('pricing:title')}</h1>
                        <p className="mt-1 text-secondary-500">{t('pricing:subtitle')}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" icon size="md" onClick={() => centerId && fetchPricing(centerId)} title={t('pricing:refresh') as string}>
                            <RefreshCw size={20} className="text-secondary-600" />
                        </Button>
                        <Button variant="primary" onClick={() => setShowAddForm(true)} className="inline-flex items-center gap-2" disabled={!centerId}>
                            <Plus size={16} /> {t('pricing:addPricing')}
                        </Button>
                    </div>
                </div>

                {error && <div className="bg-red-50 border border-red-200 rounded-2xl p-4"><p className="text-red-700 text-sm">{error}</p></div>}
                {success && <div className="bg-green-50 border border-green-200 rounded-2xl p-4"><p className="text-green-700 text-sm">{success}</p></div>}

                {pricing.length === 0 ? (
                    <div className="card p-12 text-center">
                        <p className="text-secondary-500">{t('pricing:noPricingConfigured')}</p>
                        <Button variant="primary" onClick={() => setShowAddForm(true)} className="mt-4 inline-block" disabled={!centerId}>
                            {t('pricing:addFirstPricing')}
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {Object.entries(grouped).map(([modality, items]) => (
                            <div key={modality} className="card overflow-hidden">
                                <div className="px-6 py-3 bg-secondary-50 border-b border-secondary-100">
                                    <span className="font-semibold text-secondary-800 text-sm tracking-wide">{modality}</span>
                                </div>
                                <div className="hidden overflow-x-auto sm:block">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-secondary-100">
                                            <th className="px-6 py-3 text-start text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('pricing:table.studyType')}</th>
                                            <th className="px-6 py-3 text-start text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('pricing:table.price')}</th>
                                            <th className="px-6 py-3 text-start text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('pricing:table.status')}</th>
                                            <th className="px-6 py-3 text-start text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('pricing:table.approvedAt')}</th>
                                            <th className="px-6 py-3 text-end text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('pricing:table.actions')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-secondary-100">
                                        {items.map(item => (
                                            <tr key={item.id} className="hover:bg-secondary-50 transition-colors">
                                                <td className="px-6 py-4 text-secondary-900">{item.modalitySubtype}</td>
                                                <td className="px-6 py-4">
                                                    {editingId === item.id ? (
                                                        <input
                                                            type="number"
                                                            value={editPrice}
                                                            onChange={e => setEditPrice(parseFloat(e.target.value))}
                                                            className="w-32 px-3 py-1 border border-secondary-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                                        />
                                                    ) : (
                                                        <span className="text-secondary-900">SDG {item.price}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={cn(
                                                        'px-2 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1',
                                                        item.isApproved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                                                    )}>
                                                        {item.isApproved ? <CheckCircle size={12} /> : <XCircle size={12} />}
                                                        {item.isApproved ? t('pricing:status.approved') : t('pricing:status.pendingApproval')}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-secondary-500 text-sm">
                                                    {item.approvedAt ? formatDate(item.approvedAt) : '-'}
                                                </td>
                                                <td className="px-6 py-4 text-end">
                                                    {editingId === item.id ? (
                                                        <Button variant="ghost" icon size="xs" onClick={() => handleUpdate(item)} disabled={saving} className="text-green-600 hover:text-green-700 hover:bg-transparent">
                                                            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={18} />}
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            variant="ghost"
                                                            icon
                                                            size="xs"
                                                            onClick={() => { setEditingId(item.id); setEditPrice(item.price); }}
                                                            className="text-blue-600 hover:text-blue-400 hover:bg-transparent"
                                                        >
                                                            <Edit2 size={18} />
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                </div>

                                <div className="divide-y divide-secondary-100 sm:hidden">
                                    {items.map(item => (
                                        <div key={item.id} className="space-y-2 p-4">
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="truncate text-secondary-900 font-medium">{item.modalitySubtype}</p>
                                                <span className={cn(
                                                    'shrink-0 px-2 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1',
                                                    item.isApproved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                                                )}>
                                                    {item.isApproved ? <CheckCircle size={12} /> : <XCircle size={12} />}
                                                    {item.isApproved ? t('pricing:status.approved') : t('pricing:status.pendingApproval')}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-3">
                                                {editingId === item.id ? (
                                                    <input
                                                        type="number"
                                                        value={editPrice}
                                                        onChange={e => setEditPrice(parseFloat(e.target.value))}
                                                        className="w-32 px-3 py-1 border border-secondary-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-secondary-900">SDG {item.price}</span>
                                                )}
                                                {editingId === item.id ? (
                                                    <Button variant="ghost" icon size="xs" onClick={() => handleUpdate(item)} disabled={saving} className="shrink-0 text-green-600 hover:text-green-700 hover:bg-transparent">
                                                        {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={18} />}
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        variant="ghost"
                                                        icon
                                                        size="xs"
                                                        onClick={() => { setEditingId(item.id); setEditPrice(item.price); }}
                                                        className="shrink-0 text-blue-600 hover:text-blue-400 hover:bg-transparent"
                                                    >
                                                        <Edit2 size={18} />
                                                    </Button>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                                                <span>{t('pricing:table.approvedAt')}: {item.approvedAt ? formatDate(item.approvedAt) : '-'}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Add Pricing Modal */}
                <AnimatePresence>
                    {showAddForm && (
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                            onClick={() => setShowAddForm(false)}
                        >
                            <motion.div
                                initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
                                className="bg-slate-100 rounded-3xl max-w-md w-full"
                                onClick={e => e.stopPropagation()}
                            >
                                <div className="p-6 space-y-4">
                                    <h2 className="text-2xl font-bold text-secondary-900">{t('pricing:addForm.title')}</h2>

                                    <div>
                                        <label htmlFor="center-pricing-new-modality" className="block text-sm font-medium text-secondary-700 mb-1">{t('pricing:addForm.modalityLabel')}</label>
                                        <select
                                            id="center-pricing-new-modality"
                                            value={newModality}
                                            onChange={e => { setNewModality(e.target.value); setNewSubtype(''); }}
                                            className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                        >
                                            <option value="">{t('pricing:addForm.selectModality')}</option>
                                            {MODALITIES.map(m => <option key={m} value={m}>{m}</option>)}
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="center-pricing-new-subtype" className="block text-sm font-medium text-secondary-700 mb-1">{t('pricing:addForm.studyTypeLabel')}</label>
                                        <select
                                            id="center-pricing-new-subtype"
                                            value={newSubtype}
                                            onChange={e => setNewSubtype(e.target.value)}
                                            disabled={!newModality}
                                            className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none disabled:opacity-50 disabled:bg-secondary-50"
                                        >
                                            <option value="">{t('pricing:addForm.selectStudyType')}</option>
                                            {(MODALITY_SUBTYPES[newModality] ?? [])
                                                .filter(s => !pricing.some(p => p.modality === newModality && p.modalitySubtype === s))
                                                .map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="center-pricing-new-price" className="block text-sm font-medium text-secondary-700 mb-1">{t('pricing:addForm.priceLabel')}</label>
                                        <input
                                            id="center-pricing-new-price"
                                            type="number"
                                            min={0}
                                            value={newPrice || ''}
                                            onChange={e => setNewPrice(parseFloat(e.target.value) || 0)}
                                            className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                            placeholder={t('pricing:addForm.pricePlaceholder') as string}
                                        />
                                    </div>

                                    <div className="flex justify-end gap-3 pt-2">
                                        <Button variant="ghost" onClick={() => setShowAddForm(false)} className="bg-secondary-100 text-secondary-700 hover:bg-secondary-200">
                                            {t('common:actions.cancel')}
                                        </Button>
                                        <Button variant="primary"
                                            onClick={handleAdd}
                                            disabled={saving || !newModality || !newSubtype || !newPrice}
                                            className="disabled:opacity-50"
                                        >
                                            {saving ? <LoaderCircle className="animate-spin" size={16} /> : t('pricing:addPricing')}
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </VerificationGuard>
    );
};

export default CenterPricing;

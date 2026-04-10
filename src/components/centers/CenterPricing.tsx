import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { Plus, Edit2, CheckCircle, XCircle, RefreshCw, Save, LoaderCircle } from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';
import VerificationGuard from '../common/VerificationGuard';
import { addCenterPricing, getCenterPricing, getMyCenter, updateCenterPricing } from '../../api/centers';

interface Pricing {
    id: string;
    modality: string;
    price: number;
    isApproved: boolean;
    approvedAt?: string;
    notes?: string;
}

const modalities = ['CT', 'MRI', 'XRAY', 'FLUOROSCOPY'];

const CenterPricing: React.FC = () => {
    const { user } = useAuth();
    const [pricing, setPricing] = useState<Pricing[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editPrice, setEditPrice] = useState<number>(0);
    const [editModality, setEditModality] = useState<string>('');
    const [newModality, setNewModality] = useState('');
    const [newPrice, setNewPrice] = useState(0);
    const [showAddForm, setShowAddForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');
    const [centerId, setCenterId] = useState<string | null>(null);

    useEffect(() => {
        fetchCenterId();
    }, []);

    const fetchCenterId = async () => {
        setLoading(true);
        try {
            const response = await getMyCenter();
            if (response && response.id) {
                setCenterId(response.id);
                await fetchPricing(response.id);
            } else {
                throw new Error('No center found');
            }
        } catch (err) {
            console.error('Failed to fetch center:', err);
            setError('Unable to load center information. Please ensure you have a medical center.');
            setLoading(false);
        }
    };

    const fetchPricing = async (id: string) => {
        try {
            setError('');
            const response = await getCenterPricing(id);
            // const data = response.data?.data || response.data;
            setPricing(Array.isArray(response) ? response : []);
        } catch (err) {
            console.error('Failed to fetch pricing:', err);
            setError('Failed to load pricing data');
            setPricing([]);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async (id: string, modality: string) => {
    if (!centerId) {
        setError('Center ID not available');
        return;
    }

    setSaving(true);
    setError('');
    try {
        // Use the updated API function that sends both modality and price
        await updateCenterPricing(id, modality, editPrice);
        
        setPricing(pricing.map(p => p.id === id ? { ...p, price: editPrice, isApproved: false } : p));
        setEditingId(null);
        setSuccess('Pricing updated successfully. Waiting for admin approval.');
        setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
        console.error('Failed to update pricing:', err);
        setError(err.response?.data?.message || 'Failed to update pricing');
    } finally {
        setSaving(false);
    }
};

    const handleAdd = async () => {
        if (!centerId) {
            setError('Center ID not available');
            return;
        }

        if (!newModality || !newPrice) {
            setError('Please select a modality and enter a price');
            return;
        }

        if (pricing.some(p => p.modality === newModality)) {
            setError(`Pricing for ${newModality} already exists`);
            return;
        }

        setSaving(true);
        setError('');

        try {
            const response = await addCenterPricing(centerId, newModality, newPrice);
            setPricing([...pricing, response]);
            setNewModality('');
            setNewPrice(0);
            setShowAddForm(false);
            setSuccess('Pricing added successfully. Waiting for admin approval.');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            console.error('Failed to add pricing:', err);
            setError(err.response?.data?.message || 'Failed to add pricing');
        } finally {
            setSaving(false);
        }
    };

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
                        <h1 className="text-3xl font-bold text-secondary-900">Pricing Management</h1>
                        <p className="mt-1 text-secondary-500">Set and manage pricing for different imaging modalities</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => centerId && fetchPricing(centerId)}
                            className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
                            title="Refresh"
                        >
                            <RefreshCw size={20} className="text-secondary-600" />
                        </button>
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="btn-primary inline-flex items-center gap-2"
                            disabled={!centerId}
                        >
                            <Plus size={16} />
                            Add Pricing
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
                        <p className="text-red-700 text-sm">{error}</p>
                    </div>
                )}
                {success && (
                    <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
                        <p className="text-green-700 text-sm">{success}</p>
                    </div>
                )}

                {pricing.length === 0 && !error ? (
                    <div className="card p-12 text-center">
                        <p className="text-secondary-500">No pricing configured yet</p>
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="btn-primary mt-4 inline-block"
                            disabled={!centerId}
                        >
                            Add Your First Pricing
                        </button>
                    </div>
                ) : pricing.length > 0 ? (
                    <div className="card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-secondary-50">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-sm font-semibold text-secondary-600">Modality</th>
                                        <th className="px-6 py-4 text-left text-sm font-semibold text-secondary-600">Price (USD)</th>
                                        <th className="px-6 py-4 text-left text-sm font-semibold text-secondary-600">Status</th>
                                        <th className="px-6 py-4 text-left text-sm font-semibold text-secondary-600">Approved At</th>
                                        <th className="px-6 py-4 text-right text-sm font-semibold text-secondary-600">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-secondary-100">
                                    {pricing.map((item) => (
                                        <tr key={item.id} className="hover:bg-secondary-50 transition-colors">
                                            <td className="px-6 py-4 font-medium text-secondary-900">{item.modality}</td>
                                            <td className="px-6 py-4">
                                                {editingId === item.id ? (
                                                    <input
                                                        type="number"
                                                        value={editPrice}
                                                        onChange={(e) => setEditPrice(parseInt(e.target.value))}
                                                        className="w-32 px-3 py-1 border border-secondary-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-secondary-900">${item.price}</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={cn(
                                                    "px-2 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1",
                                                    item.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                                                )}>
                                                    {item.isApproved ? <CheckCircle size={12} /> : <XCircle size={12} />}
                                                    {item.isApproved ? 'Approved' : 'Pending Approval'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-secondary-500">
                                                {item.approvedAt ? new Date(item.approvedAt).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                {editingId === item.id ? (
                                                    <button
                                                        onClick={() => handleUpdate(item.id, item.modality)}
                                                        disabled={saving}
                                                        className="text-green-600 hover:text-green-700 p-1 disabled:opacity-50"
                                                    >
                                                        <Save size={18} />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => { 
                                                            setEditingId(item.id); 
                                                            setEditPrice(item.price);
                                                            setEditModality(item.modality);
                                                        }}
                                                        className="text-blue-600 hover:text-blue-700 p-1 mr-2"
                                                    >
                                                        <Edit2 size={18} />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : null}

                {/* Add Pricing Modal */}
                <AnimatePresence>
                    {showAddForm && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                            onClick={() => setShowAddForm(false)}
                        >
                            <motion.div
                                initial={{ scale: 0.9 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0.9 }}
                                className="bg-white rounded-3xl max-w-md w-full"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="p-6">
                                    <h2 className="text-2xl font-bold text-secondary-900 mb-4">Add Pricing</h2>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-secondary-700 mb-1">Modality</label>
                                            <select
                                                value={newModality}
                                                onChange={(e) => setNewModality(e.target.value)}
                                                className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                            >
                                                <option value="">Select Modality</option>
                                                {modalities.filter(m => !pricing.some(p => p.modality === m)).map(mod => (
                                                    <option key={mod} value={mod}>{mod}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-secondary-700 mb-1">Price (USD)</label>
                                            <input
                                                type="number"
                                                value={newPrice}
                                                onChange={(e) => setNewPrice(parseInt(e.target.value))}
                                                className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                                placeholder="Enter price"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-3 mt-6">
                                        <button
                                            onClick={() => setShowAddForm(false)}
                                            className="px-4 py-2 bg-secondary-100 text-secondary-700 rounded-xl hover:bg-secondary-200 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleAdd}
                                            disabled={saving || !newModality || !newPrice}
                                            className="btn-primary disabled:opacity-50"
                                        >
                                            {saving ? <LoaderCircle className="animate-spin" size={16} /> : 'Add Pricing'}
                                        </button>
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
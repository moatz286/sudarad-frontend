import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import {
    Search,
    Stethoscope,
    Star,
    Clock,
    Mail,
    Phone,
    Eye,
    UserPlus,
    RefreshCw,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import VerificationGuard from '../common/VerificationGuard';

interface ContractedRadiologist {
    id: string;
    radiologistId: string;
    name: string;
    email: string;
    phone?: string;
    specialization: string[];
    rating: number;
    totalReviews: number;
    completedCases: number;
    avgTurnaround: number;
    contractStart: string;
    contractEnd: string;
    status: 'active' | 'expiring' | 'expired';
    avatar?: string;
}

interface AvailableRadiologist {
    id: string;
    name: string;
    email: string;
    specialization: string[];
    rating: number;
    totalReviews: number;
    availableSlots: number;
    workPreference: 'PER_CASE' | 'CONTRACTED';
    hourlyRate?: number;
    perCaseRate?: number;
}

const CenterRadiologists: React.FC = () => {
    const { user } = useAuth();
    const [contractedRadiologists, setContractedRadiologists] = useState<ContractedRadiologist[]>([]);
    const [availableRadiologists, setAvailableRadiologists] = useState<AvailableRadiologist[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'contracted' | 'available'>('contracted');
    const [searchTerm, setSearchTerm] = useState('');
    const [filterSpecialization, setFilterSpecialization] = useState<string>('all');
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [selectedRadiologist, setSelectedRadiologist] = useState<AvailableRadiologist | null>(null);
    const [contractTerms, setContractTerms] = useState({
        type: 'PER_CASE',
        rate: 0,
        duration: 12,
    });

    useEffect(() => {
        fetchRadiologists();
    }, []);

    const fetchRadiologists = async () => {
        setLoading(true);
        try {
            // Fetch contracted radiologists
            const contractsRes = await api.get(`/centers/${user?.medicalCenter?.id}/contracts`);
            const contracts = contractsRes.data?.data || contractsRes.data || [];

            // Safely map contracted radiologists
            const contractedData = Array.isArray(contracts) ? contracts.map((contract: any) => ({
                id: contract.id || '',
                radiologistId: contract.radiologistId || contract.radiologist?.id || '',
                name: contract.radiologistName || contract.radiologist?.user?.firstName + ' ' + contract.radiologist?.user?.lastName || contract.name || 'Unknown Radiologist',
                email: contract.radiologistEmail || contract.radiologist?.user?.email || '',
                phone: contract.radiologistPhone || '',
                specialization: contract.specialization || contract.radiologist?.specialization || [],
                rating: contract.rating || contract.radiologist?.rating || 0,
                totalReviews: contract.totalReviews || contract.radiologist?.totalReviews || 0,
                completedCases: contract.completedCases || 0,
                avgTurnaround: contract.avgTurnaround || 0,
                contractStart: contract.startDate || contract.contractStart || new Date().toISOString(),
                contractEnd: contract.endDate || contract.contractEnd || new Date().toISOString(),
                status: contract.status || 'active',
            })) : [];

            setContractedRadiologists(contractedData);

            // Fetch available radiologists for hiring
            const availableRes = await api.get('/radiologists/search', {
                params: { isVerified: true, workPreference: 'PER_CASE' }
            });
            const available = availableRes.data?.data || availableRes.data || [];

            // Safely map available radiologists
            const availableData = Array.isArray(available) ? available.map((rad: any) => ({
                id: rad.id || '',
                name: rad.user?.firstName && rad.user?.lastName
                    ? `${rad.user.firstName} ${rad.user.lastName}`
                    : rad.name || rad.user?.email?.split('@')[0] || 'Unknown Radiologist',
                email: rad.user?.email || rad.email || '',
                specialization: rad.specialization || [],
                rating: rad.rating || 0,
                totalReviews: rad.totalReviews || 0,
                availableSlots: rad.slots || rad.availableSlots || 3,
                workPreference: rad.workPreference || 'PER_CASE',
                perCaseRate: rad.perCaseRate || 100,
                hourlyRate: rad.hourlyRate,
            })) : [];

            setAvailableRadiologists(availableData);
        } catch (error) {
            console.error('Failed to fetch radiologists:', error);
            // Use mock data as fallback
            //   setContractedRadiologists(generateMockContractedRadiologists());
            //   setAvailableRadiologists(generateMockAvailableRadiologists());
        } finally {
            setLoading(false);
        }
    };

    //   const generateMockContractedRadiologists = (): ContractedRadiologist[] => {
    //     return [
    //       {
    //         id: 'c1',
    //         radiologistId: 'r1',
    //         name: 'Dr. Sarah Johnson',
    //         email: 'sarah.johnson@example.com',
    //         phone: '+249123456001',
    //         specialization: ['NEURORADIOLOGY', 'MSK'],
    //         rating: 4.9,
    //         totalReviews: 127,
    //         completedCases: 234,
    //         avgTurnaround: 3.2,
    //         contractStart: '2024-01-01T00:00:00Z',
    //         contractEnd: '2024-12-31T00:00:00Z',
    //         status: 'active',
    //       },
    //       {
    //         id: 'c2',
    //         radiologistId: 'r2',
    //         name: 'Dr. Michael Chen',
    //         email: 'michael.chen@example.com',
    //         specialization: ['CHEST', 'CARDIAC'],
    //         rating: 4.7,
    //         totalReviews: 89,
    //         completedCases: 156,
    //         avgTurnaround: 4.1,
    //         contractStart: '2024-02-01T00:00:00Z',
    //         contractEnd: '2025-01-31T00:00:00Z',
    //         status: 'active',
    //       },
    //       {
    //         id: 'c3',
    //         radiologistId: 'r3',
    //         name: 'Dr. Emily Brown',
    //         email: 'emily.brown@example.com',
    //         specialization: ['PEDIATRIC'],
    //         rating: 4.8,
    //         totalReviews: 112,
    //         completedCases: 89,
    //         avgTurnaround: 3.8,
    //         contractStart: '2024-03-01T00:00:00Z',
    //         contractEnd: '2024-08-31T00:00:00Z',
    //         status: 'expiring',
    //       },
    //     ];
    //   };

    //   const generateMockAvailableRadiologists = (): AvailableRadiologist[] => {
    //     return [
    //       {
    //         id: 'r4',
    //         name: 'Dr. Maria Santos',
    //         email: 'maria.santos@example.com',
    //         specialization: ['BREAST', 'GYNECOLOGIC'],
    //         rating: 4.9,
    //         totalReviews: 156,
    //         availableSlots: 3,
    //         workPreference: 'PER_CASE',
    //         perCaseRate: 120,
    //       },
    //       {
    //         id: 'r5',
    //         name: 'Dr. Ahmed Ali',
    //         email: 'ahmed.ali@example.com',
    //         specialization: ['MSK', 'SPINE'],
    //         rating: 4.6,
    //         totalReviews: 78,
    //         availableSlots: 2,
    //         workPreference: 'PER_CASE',
    //         perCaseRate: 100,
    //       },
    //       {
    //         id: 'r6',
    //         name: 'Dr. Lisa Wang',
    //         email: 'lisa.wang@example.com',
    //         specialization: ['ABDOMINAL', 'PELVIC'],
    //         rating: 4.8,
    //         totalReviews: 134,
    //         availableSlots: 4,
    //         workPreference: 'CONTRACTED',
    //         hourlyRate: 85,
    //       },
    //     ];
    //   };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'active':
                return 'badge-success';
            case 'expiring':
                return 'badge-warning';
            case 'expired':
                return 'badge-error';
            default:
                return 'badge-info';
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'active': return 'Active';
            case 'expiring': return 'Expiring Soon';
            case 'expired': return 'Expired';
            default: return status;
        }
    };

    // Safely get unique specializations
    const allSpecializations = [
        ...contractedRadiologists.flatMap(r => r.specialization || []),
        ...availableRadiologists.flatMap(r => r.specialization || [])
    ];
    const specializations = [...new Set(allSpecializations)];

    const filteredContracted = contractedRadiologists.filter(rad => {
        const name = rad.name || '';
        const email = rad.email || '';
        const matchesSearch = name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            email.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSpec = filterSpecialization === 'all' || (rad.specialization || []).includes(filterSpecialization);
        return matchesSearch && matchesSpec;
    });

    const filteredAvailable = availableRadiologists.filter(rad => {
        const name = rad.name || '';
        const email = rad.email || '';
        const matchesSearch = name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            email.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSpec = filterSpecialization === 'all' || (rad.specialization || []).includes(filterSpecialization);
        return matchesSearch && matchesSpec;
    });

    const handleInvite = (radiologist: AvailableRadiologist) => {
        setSelectedRadiologist(radiologist);
        setShowInviteModal(true);
    };

    const sendInvitation = async () => {
        if (!selectedRadiologist) return;
        try {
            await api.post(`/centers/${user?.medicalCenter?.id}/contracts/${selectedRadiologist.id}`, contractTerms);
            setShowInviteModal(false);
            fetchRadiologists();
        } catch (error) {
            console.error('Failed to send invitation:', error);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <VerificationGuard action="invite">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-secondary-900">Radiologists</h1>
                        <p className="mt-1 text-secondary-500">Manage contracted radiologists and find new specialists</p>
                    </div>
                    <button onClick={fetchRadiologists} className="p-2 hover:bg-secondary-100 rounded-xl">
                        <RefreshCw size={20} className="text-secondary-600" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="border-b border-secondary-200">
                    <nav className="flex gap-6">
                        <button
                            onClick={() => setActiveTab('contracted')}
                            className={cn(
                                "pb-3 text-sm font-medium transition-colors relative",
                                activeTab === 'contracted' ? "text-blue-600" : "text-secondary-500 hover:text-secondary-700"
                            )}
                        >
                            Contracted ({contractedRadiologists.length})
                            {activeTab === 'contracted' && (
                                <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('available')}
                            className={cn(
                                "pb-3 text-sm font-medium transition-colors relative",
                                activeTab === 'available' ? "text-blue-600" : "text-secondary-500 hover:text-secondary-700"
                            )}
                        >
                            Available ({availableRadiologists.length})
                            {activeTab === 'available' && (
                                <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                            )}
                        </button>
                    </nav>
                </div>

                {/* Search and Filters */}
                <div className="card p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
                            <input
                                type="text"
                                placeholder="Search by name or email..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl"
                            />
                        </div>
                        <select
                            value={filterSpecialization}
                            onChange={(e) => setFilterSpecialization(e.target.value)}
                            className="px-4 py-2 border border-secondary-200 rounded-xl bg-white"
                        >
                            <option value="all">All Specializations</option>
                            {specializations.map(spec => (
                                <option key={spec} value={spec}>{spec}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Contracted Radiologists */}
                {activeTab === 'contracted' && (
                    <div className="space-y-4">
                        {filteredContracted.length === 0 ? (
                            <div className="card p-12 text-center">
                                <Stethoscope size={48} className="mx-auto mb-4 text-secondary-300" />
                                <p className="text-secondary-500">No contracted radiologists yet</p>
                                <button onClick={() => setActiveTab('available')} className="btn-primary mt-4 inline-block">
                                    Find Radiologists
                                </button>
                            </div>
                        ) : (
                            filteredContracted.map((rad) => (
                                <div key={rad.id} className="card p-5 hover:shadow-md transition-all">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="flex items-start gap-4">
                                            <div className="w-14 h-14 rounded-2xl bg-liner-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl">
                                                {rad.name?.charAt(0) || '?'}
                                            </div>
                                            <div>
                                                <h3 className="font-semibold text-secondary-900">{rad.name || 'Unknown'}</h3>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    {(rad.specialization || []).map((spec, i) => (
                                                        <span key={i} className="px-2 py-0.5 bg-secondary-100 rounded-lg text-xs">{spec}</span>
                                                    ))}
                                                </div>
                                                <div className="flex flex-wrap gap-4 mt-2 text-sm text-secondary-500">
                                                    <div className="flex items-center gap-1"><Mail size={14} />{rad.email || 'No email'}</div>
                                                    {rad.phone && <div className="flex items-center gap-1"><Phone size={14} />{rad.phone}</div>}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-4">
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Rating</p>
                                                <div className="flex items-center gap-1"><Star size={16} className="text-amber-400 fill-amber-400" /><span className="font-semibold">{rad.rating}</span></div>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Cases</p>
                                                <p className="font-semibold">{rad.completedCases || 0}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Avg Time</p>
                                                <p className="font-semibold">{rad.avgTurnaround || 0}h</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Contract</p>
                                                <p className="text-xs">{rad.contractStart ? format(new Date(rad.contractStart), 'MMM yyyy') : 'N/A'} - {rad.contractEnd ? format(new Date(rad.contractEnd), 'MMM yyyy') : 'N/A'}</p>
                                            </div>
                                            <span className={cn("px-3 py-1 rounded-full text-xs font-medium", getStatusBadge(rad.status))}>
                                                {getStatusText(rad.status)}
                                            </span>
                                            <Link to={`/center/radiologists/${rad.radiologistId}`} className="p-2 hover:bg-secondary-100 rounded-lg">
                                                <Eye size={18} />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Available Radiologists */}
                {activeTab === 'available' && (
                    <div className="space-y-4">
                        {filteredAvailable.length === 0 ? (
                            <div className="card p-12 text-center">
                                <Search size={48} className="mx-auto mb-4 text-secondary-300" />
                                <p className="text-secondary-500">No radiologists found matching your criteria</p>
                            </div>
                        ) : (
                            filteredAvailable.map((rad) => (
                                <div key={rad.id} className="card p-5 hover:shadow-md transition-all">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="flex items-start gap-4">
                                            <div className="w-14 h-14 rounded-2xl bg-liner-to-br from-green-500 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                                                {rad.name?.charAt(0) || '?'}
                                            </div>
                                            <div>
                                                <h3 className="font-semibold text-secondary-900">{rad.name || 'Unknown'}</h3>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    {(rad.specialization || []).map((spec, i) => (
                                                        <span key={i} className="px-2 py-0.5 bg-secondary-100 rounded-lg text-xs">{spec}</span>
                                                    ))}
                                                </div>
                                                <div className="flex items-center gap-4 mt-2 text-sm text-secondary-500">
                                                    <div className="flex items-center gap-1"><Mail size={14} />{rad.email || 'No email'}</div>
                                                    <div className="flex items-center gap-1"><Clock size={14} />{rad.availableSlots || 0} slots available</div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-4">
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Rating</p>
                                                <div className="flex items-center gap-1"><Star size={16} className="text-amber-400 fill-amber-400" /><span className="font-semibold">{rad.rating}</span></div>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Reviews</p>
                                                <p className="font-semibold">{rad.totalReviews || 0}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs text-secondary-500">Rate</p>
                                                <p className="font-semibold">${rad.perCaseRate || rad.hourlyRate || 100}/{rad.workPreference === 'PER_CASE' ? 'case' : 'hour'}</p>
                                            </div>
                                            <button onClick={() => handleInvite(rad)} className="btn-primary inline-flex items-center gap-2">
                                                <UserPlus size={16} />
                                                Invite
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Invite Modal */}
                <AnimatePresence>
                    {showInviteModal && selectedRadiologist && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                            onClick={() => setShowInviteModal(false)}
                        >
                            <motion.div
                                initial={{ scale: 0.9 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0.9 }}
                                className="bg-white rounded-3xl max-w-md w-full"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="p-6">
                                    <h2 className="text-2xl font-bold text-secondary-900 mb-4">Invite Radiologist</h2>
                                    <p className="text-secondary-600 mb-4">Send contract invitation to {selectedRadiologist.name}</p>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Contract Type</label>
                                            <select
                                                value={contractTerms.type}
                                                onChange={(e) => setContractTerms({ ...contractTerms, type: e.target.value })}
                                                className="w-full px-4 py-2 border rounded-xl"
                                            >
                                                <option value="PER_CASE">Per Case</option>
                                                <option value="CONTRACTED">Contracted (Monthly)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Rate (USD)</label>
                                            <input
                                                type="number"
                                                value={contractTerms.rate}
                                                onChange={(e) => setContractTerms({ ...contractTerms, rate: parseInt(e.target.value) })}
                                                className="w-full px-4 py-2 border rounded-xl"
                                                placeholder="Enter rate"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Contract Duration (months)</label>
                                            <select
                                                value={contractTerms.duration}
                                                onChange={(e) => setContractTerms({ ...contractTerms, duration: parseInt(e.target.value) })}
                                                className="w-full px-4 py-2 border rounded-xl"
                                            >
                                                <option value={3}>3 months</option>
                                                <option value={6}>6 months</option>
                                                <option value={12}>12 months</option>
                                                <option value={24}>24 months</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-3 mt-6">
                                        <button onClick={() => setShowInviteModal(false)} className="btn-secondary">Cancel</button>
                                        <button onClick={sendInvitation} className="btn-primary">Send Invitation</button>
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

export default CenterRadiologists;
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import {
  Search,
  RefreshCw,
  Eye,
  CheckCircle,
  XCircle,
  Star,
  GraduationCap,
  Mail,
  Calendar,
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';

interface Radiologist {
  id: string;
  userId: string;
  licenseNumber: string;
  certificate: string;
  specialization: string[];
  workPreference: 'PER_CASE' | 'CONTRACTED';
  specialInterests: string[];
  rating: number;
  totalReviews: number;
  slots: number;
  tier: string;
  isVerified: boolean;
  bio: string;
  profileImage?: string;
  createdAt: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
  };
}

const RadiologistManagement: React.FC = () => {
  const [radiologists, setRadiologists] = useState<Radiologist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'pending'>('all');
  const [selectedRadiologist, setSelectedRadiologist] = useState<Radiologist | null>(null);

  useEffect(() => {
    fetchRadiologists();
  }, []);

  const fetchRadiologists = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/radiologists');
      const data = response.data?.data || response.data || [];
      setRadiologists(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch radiologists:', error);
      setError('Failed to load radiologists');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRadiologist = async (radiologistId: string) => {
    try {
      await api.post(`/radiologists/${radiologistId}/verify`);
      setRadiologists(prev =>
        prev.map(r => r.id === radiologistId ? { ...r, isVerified: true } : r)
      );
      if (selectedRadiologist?.id === radiologistId) {
        setSelectedRadiologist({ ...selectedRadiologist, isVerified: true });
      }
    } catch (error) {
      console.error('Failed to verify radiologist:', error);
      setError('Failed to verify radiologist');
    }
  };

  const getTierColor = (tier: string) => {
    return tier === 'PERFORMANCE' ? 'badge-success' : 'badge-info';
  };

  const filteredRadiologists = radiologists.filter(rad => {
    const matchesSearch = 
      rad.user.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rad.user.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rad.user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rad.licenseNumber.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterStatus === 'verified') return matchesSearch && rad.isVerified;
    if (filterStatus === 'pending') return matchesSearch && !rad.isVerified;
    return matchesSearch;
  });

  const paginatedRadiologists = filteredRadiologists.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Radiologist Management</h1>
          <p className="text-secondary-500 mt-1">Verify and manage radiologist profiles</p>
        </div>
        <button
          onClick={fetchRadiologists}
          className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
        >
          <RefreshCw size={20} className="text-secondary-600" />
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
            <input
              type="text"
              placeholder="Search radiologists by name, email, or license..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={cn(
                "px-4 py-2 rounded-xl font-medium transition-colors",
                filterStatus === 'all' 
                  ? "bg-blue-600 text-white" 
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              All ({radiologists.length})
            </button>
            <button
              onClick={() => setFilterStatus('verified')}
              className={cn(
                "px-4 py-2 rounded-xl font-medium transition-colors",
                filterStatus === 'verified' 
                  ? "bg-green-600 text-white" 
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              Verified ({radiologists.filter(r => r.isVerified).length})
            </button>
            <button
              onClick={() => setFilterStatus('pending')}
              className={cn(
                "px-4 py-2 rounded-xl font-medium transition-colors",
                filterStatus === 'pending' 
                  ? "bg-amber-600 text-white" 
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              Pending ({radiologists.filter(r => !r.isVerified).length})
            </button>
          </div>
        </div>
      </div>

      {/* Radiologists Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence>
          {paginatedRadiologists.map((rad, index) => (
            <motion.div
              key={rad.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card p-6 hover:shadow-lg transition-all cursor-pointer"
              onClick={() => setSelectedRadiologist(rad)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                    {rad.user.firstName[0]}{rad.user.lastName[0]}
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900">
                      Dr. {rad.user.firstName} {rad.user.lastName}
                    </h3>
                    <p className="text-sm text-secondary-500">{rad.user.email}</p>
                  </div>
                </div>
                {rad.isVerified ? (
                  <CheckCircle size={20} className="text-green-500" />
                ) : (
                  <XCircle size={20} className="text-amber-500" />
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <GraduationCap size={16} className="text-secondary-400" />
                  <span className="text-secondary-600">{rad.licenseNumber}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Star size={16} className="text-amber-400" />
                  <span className="text-sm font-medium">{rad.rating.toFixed(1)}</span>
                  <span className="text-sm text-secondary-500">({rad.totalReviews} reviews)</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rad.specialization.slice(0, 2).map((spec, i) => (
                    <span key={i} className="px-2 py-1 bg-secondary-100 text-secondary-600 rounded-lg text-xs">
                      {spec}
                    </span>
                  ))}
                  {rad.specialization.length > 2 && (
                    <span className="px-2 py-1 bg-secondary-100 text-secondary-600 rounded-lg text-xs">
                      +{rad.specialization.length - 2}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-secondary-100">
                  <span className={cn("badge", getTierColor(rad.tier))}>
                    {rad.tier}
                  </span>
                  <span className="text-sm text-secondary-500">
                    {rad.slots} slots
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-secondary-500">
          Showing {page * rowsPerPage + 1} to {Math.min((page + 1) * rowsPerPage, filteredRadiologists.length)} of {filteredRadiologists.length} radiologists
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
            className="p-2 hover:bg-secondary-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="px-4 py-2 bg-secondary-100 rounded-lg text-sm">
            Page {page + 1} of {Math.ceil(filteredRadiologists.length / rowsPerPage)}
          </span>
          <button
            onClick={() => setPage(p => p + 1)}
            disabled={(page + 1) * rowsPerPage >= filteredRadiologists.length}
            className="p-2 hover:bg-secondary-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Radiologist Details Modal */}
      <AnimatePresence>
        {selectedRadiologist && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedRadiologist(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-secondary-900">Radiologist Profile</h2>
                  <button
                    onClick={() => setSelectedRadiologist(null)}
                    className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
                  >
                    <XCircle size={20} />
                  </button>
                </div>

                <div className="space-y-6">
                  {/* Header */}
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-2xl font-bold">
                      {selectedRadiologist.user.firstName[0]}{selectedRadiologist.user.lastName[0]}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-secondary-900">
                        Dr. {selectedRadiologist.user.firstName} {selectedRadiologist.user.lastName}
                      </h3>
                      <p className="text-secondary-500">{selectedRadiologist.user.email}</p>
                    </div>
                    <span className={cn(
                      "badge text-sm px-4 py-2",
                      selectedRadiologist.isVerified ? "badge-success" : "badge-warning"
                    )}>
                      {selectedRadiologist.isVerified ? 'Verified' : 'Pending Verification'}
                    </span>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Award size={24} className="mx-auto mb-2 text-blue-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.rating}</p>
                      <p className="text-xs text-secondary-500">Rating</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Star size={24} className="mx-auto mb-2 text-amber-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.totalReviews}</p>
                      <p className="text-xs text-secondary-500">Reviews</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <GraduationCap size={24} className="mx-auto mb-2 text-purple-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.slots}</p>
                      <p className="text-xs text-secondary-500">Slots</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Calendar size={24} className="mx-auto mb-2 text-green-600" />
                      <p className="text-sm font-medium text-secondary-900">
                        {format(new Date(selectedRadiologist.createdAt), 'MMM yyyy')}
                      </p>
                      <p className="text-xs text-secondary-500">Joined</p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">License Number</p>
                      <p className="font-medium">{selectedRadiologist.licenseNumber}</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">Work Preference</p>
                      <p className="font-medium">{selectedRadiologist.workPreference}</p>
                    </div>
                  </div>

                  {/* Specializations */}
                  <div className="p-4 bg-secondary-50 rounded-xl">
                    <p className="text-sm text-secondary-500 mb-2">Specializations</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedRadiologist.specialization.map((spec, i) => (
                        <span key={i} className="px-3 py-1 bg-white rounded-lg text-sm">
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Special Interests */}
                  {selectedRadiologist.specialInterests?.length > 0 && (
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">Special Interests</p>
                      <p>{selectedRadiologist.specialInterests.join(', ')}</p>
                    </div>
                  )}

                  {/* Bio */}
                  {selectedRadiologist.bio && (
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">Biography</p>
                      <p className="text-secondary-700">{selectedRadiologist.bio}</p>
                    </div>
                  )}

                  {/* Certificate */}
                  <div className="p-4 bg-secondary-50 rounded-xl">
                    <p className="text-sm text-secondary-500 mb-2">Certificate</p>
                    <a
                      href={selectedRadiologist.certificate}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700"
                    >
                      <FileText size={18} />
                      View Certificate
                      <Download size={16} />
                    </a>
                  </div>

                  {/* Actions */}
                  {!selectedRadiologist.isVerified && (
                    <div className="flex justify-end gap-3 pt-4 border-t border-secondary-100">
                      <button
                        onClick={() => setSelectedRadiologist(null)}
                        className="btn-secondary"
                      >
                        Close
                      </button>
                      <button
                        onClick={() => handleVerifyRadiologist(selectedRadiologist.id)}
                        className="btn-primary bg-green-600 hover:bg-green-700"
                      >
                        Verify Radiologist
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default RadiologistManagement;
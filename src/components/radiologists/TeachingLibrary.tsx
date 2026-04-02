// src/components/radiologists/TeachingLibrary.tsx
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Search, Filter, Star, Eye, Calendar, Activity, BookmarkPlus } from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

interface TeachingCase {
  id: string;
  studyId: string;
  study: {
    id: string;
    studyInstanceUID: string;
    patientName: string;
    modality: string;
    description: string;
    createdAt: string;
    reports: Array<{ id: string; impression: string }>;
  };
  notes: string;
  radiologist: {
    user: { firstName: string; lastName: string };
  };
  favoriteCount: number;
  createdAt: string;
}

const TeachingLibrary: React.FC = () => {
  const [cases, setCases] = useState<TeachingCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModality, setFilterModality] = useState('all');

  useEffect(() => {
    fetchPublicCases();
  }, []);

  const fetchPublicCases = async () => {
    try {
      const response = await api.get('/teaching-library/public');
      setCases(response.data.data || response.data || []);
    } catch (error) {
      console.error('Failed to fetch teaching library:', error);
    } finally {
      setLoading(false);
    }
  };

  const addToFavorites = async (studyId: string) => {
    try {
      await api.post('/teaching-library/favorites', { studyId });
    } catch (error) {
      console.error('Failed to add to favorites:', error);
    }
  };

  const filteredCases = cases.filter(c => {
    const matchesSearch = c.study.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.study.modality.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesModality = filterModality === 'all' || c.study.modality === filterModality;
    return matchesSearch && matchesModality;
  });

  const modalities = [...new Set(cases.map(c => c.study.modality))];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">Teaching Library</h1>
        <p className="mt-1 text-secondary-500">Educational cases shared by radiologists</p>
      </div>

      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
            <input type="text" placeholder="Search by patient or modality..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border rounded-xl" />
          </div>
          <select value={filterModality} onChange={(e) => setFilterModality(e.target.value)} className="px-4 py-2 border rounded-xl bg-white">
            <option value="all">All Modalities</option>
            {modalities.map(mod => <option key={mod} value={mod}>{mod}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCases.map((case_) => (
          <div key={case_.id} className="card overflow-hidden hover:shadow-xl transition-all">
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 p-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GraduationCap size={18} />
                  <span className="font-mono text-sm">{case_.study.studyInstanceUID.slice(-8)}</span>
                </div>
                <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded-full text-xs">
                  <Star size={12} className="fill-yellow-400 text-yellow-400" />
                  <span>{case_.favoriteCount || 0}</span>
                </div>
              </div>
            </div>

            <div className="p-5">
              <h3 className="font-semibold text-secondary-900 mb-1">{case_.study.patientName}</h3>
              <div className="flex items-center gap-2 text-sm text-secondary-500 mb-3">
                <Activity size={14} />
                <span>{case_.study.modality}</span>
              </div>

              {case_.study.reports[0]?.impression && (
                <p className="text-sm text-secondary-600 bg-secondary-50 p-3 rounded-xl mb-4 line-clamp-3">
                  {case_.study.reports[0].impression}
                </p>
              )}

              {case_.notes && (
                <p className="text-xs text-secondary-500 italic mb-3">"{case_.notes}"</p>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-secondary-100">
                <div className="flex items-center gap-1 text-xs text-secondary-400">
                  <Calendar size={12} />
                  <span>Added {format(new Date(case_.createdAt), 'MMM dd, yyyy')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => addToFavorites(case_.studyId)} className="p-1 hover:bg-blue-50 rounded-lg text-blue-600">
                    <BookmarkPlus size={16} />
                  </button>
                  <Link to={`/radiologist/studies/${case_.studyId}`} className="p-1 hover:bg-secondary-100 rounded-lg text-secondary-600">
                    <Eye size={16} />
                  </Link>
                </div>
              </div>

              <div className="mt-3 text-xs text-secondary-400">
                Shared by Dr. {case_.radiologist.user.firstName} {case_.radiologist.user.lastName}
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default TeachingLibrary;
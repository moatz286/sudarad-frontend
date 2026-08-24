// src/components/radiologists/TeachingLibrary.tsx
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  GraduationCap,
  Search,
  Star,
  Eye,
  Calendar,
  Activity,
  BookmarkPlus,
  BookmarkCheck,
  CheckCircle2,
} from 'lucide-react';
import api from '../../api/axios';
import { getErrorMessage } from '../../lib/utils';
import { format } from 'date-fns';
import { dateFnsLocale } from '../../lib/formatters';
import { Link } from 'react-router-dom';
import Button from '../common/Button';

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
  const { t } = useTranslation('teaching');
  const [cases, setCases] = useState<TeachingCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModality, setFilterModality] = useState('all');
  // ✅ NEW: track which studies have been bookmarked in this session
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  // ✅ NEW: toast feedback state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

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

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const addToFavorites = async (studyId: string) => {
    // ✅ FIX: Prevent duplicate bookmark calls (was silently re-posting with no feedback)
    if (bookmarkedIds.has(studyId)) return;
    try {
      await api.post('/teaching-library/favorites', { studyId });
      setBookmarkedIds((prev) => new Set(prev).add(studyId));
      showToast(t('cases.bookmarkSuccess'), 'success');
    } catch (error) {
      console.error('Failed to add to favorites:', error);
      showToast(
        getErrorMessage(error, t('cases.bookmarkError')),
        'error'
      );
    }
  };

  const filteredCases = cases.filter((c) => {
    const matchesSearch =
      c.study.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.study.modality.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesModality = filterModality === 'all' || c.study.modality === filterModality;
    return matchesSearch && matchesModality;
  });

  const modalities = [...new Set(cases.map((c) => c.study.modality))];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* ✅ NEW: Toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-lg text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-green-600 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            <CheckCircle2 size={16} />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        <h1 className="text-3xl font-bold text-secondary-900">{t('cases.title')}</h1>
        <p className="mt-1 text-secondary-500">{t('cases.subtitle')}</p>
      </div>

      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400"
              size={20}
            />
            <input
              type="text"
              placeholder={t('cases.searchPlaceholder') as string}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-xl"
            />
          </div>
          <select
            value={filterModality}
            onChange={(e) => setFilterModality(e.target.value)}
            className="px-4 py-2 border rounded-xl bg-slate-100"
          >
            <option value="all">{t('cases.allModalities')}</option>
            {modalities.map((mod) => (
              <option key={mod} value={mod}>
                {mod}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredCases.length === 0 ? (
        <div className="card p-12 text-center">
          <GraduationCap size={48} className="mx-auto mb-4 text-secondary-300" />
          <p className="text-secondary-500">{t('cases.empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCases.map((case_) => {
            const isBookmarked = bookmarkedIds.has(case_.studyId);
            return (
              <div key={case_.id} className="card overflow-hidden hover:shadow-xl transition-all">
                <div className="bg-linear-to-r from-indigo-500 to-purple-600 p-4 text-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GraduationCap size={18} />
                      <span className="font-mono text-sm">
                        {case_.study.studyInstanceUID.slice(-8)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded-full text-xs">
                      <Star size={12} className="fill-yellow-400 text-yellow-400" />
                      <span>{case_.favoriteCount || 0}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <h3 className="font-semibold text-secondary-900 mb-1">
                    {case_.study.patientName}
                  </h3>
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
                    <p className="text-xs text-secondary-500 italic mb-3">
                      "{case_.notes}"
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-secondary-100">
                    <div className="flex items-center gap-1 text-xs text-secondary-400">
                      <Calendar size={12} />
                      <span>{t('cases.addedOn', { date: format(new Date(case_.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) })}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* ✅ NEW: visual state for already-bookmarked cases */}
                      <Button
                        variant="ghost"
                        icon
                        size="xs"
                        onClick={() => addToFavorites(case_.studyId)}
                        disabled={isBookmarked}
                        className={
                          isBookmarked
                            ? 'text-blue-600 bg-blue-50 cursor-default hover:bg-blue-50 disabled:opacity-100 disabled:cursor-default'
                            : 'hover:bg-blue-50 text-blue-600'
                        }
                        title={isBookmarked ? (t('cases.alreadyBookmarked') as string) : (t('cases.bookmarkThisCase') as string)}
                      >
                        {isBookmarked ? (
                          <BookmarkCheck size={16} />
                        ) : (
                          <BookmarkPlus size={16} />
                        )}
                      </Button>
                      <Link
                        to={`/radiologist/studies/${case_.studyId}`}
                        className="p-1 hover:bg-secondary-100 rounded-lg text-secondary-600"
                        title={t('cases.viewStudy') as string}
                      >
                        <Eye size={16} />
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-secondary-400">
                    {t('cases.sharedBy', {
                      firstName: case_.radiologist.user.firstName,
                      lastName: case_.radiologist.user.lastName,
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

export default TeachingLibrary;
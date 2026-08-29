// src/components/radiologists/BookmarkList.tsx
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bookmark, FileText, Trash2, Eye, Calendar, Activity } from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';
import { dateFnsLocale } from '../../lib/formatters';
import { Link } from 'react-router-dom';
import Button from '../common/Button';

interface Bookmark {
  id: string;
  studyId: string;
  study: {
    id: string;
    studyInstanceUID: string;
    patientName: string;
    modality: string;
    createdAt: string;
  };
  notes: string;
  createdAt: string;
}

/** A radiologist's saved teaching-library favorites (`/teaching-library/favorites`), with notes and quick links back to the bookmarked content. */
const BookmarkList: React.FC = () => {
  const { t } = useTranslation('radiologists');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookmarks();
  }, []);

  const fetchBookmarks = async () => {
    try {
      const response = await api.get('/teaching-library/favorites');
      setBookmarks(response.data.data || response.data || []);
    } catch (error) {
      console.error('Failed to fetch bookmarks:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteBookmark = async (id: string) => {
    try {
      await api.delete(`/teaching-library/favorites/${id}`);
      setBookmarks(bookmarks.filter(b => b.id !== id));
    } catch (error) {
      console.error('Failed to delete bookmark:', error);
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">{t('bookmarks.title')}</h1>
        <p className="mt-1 text-secondary-500">{t('bookmarks.subtitle')}</p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="card p-12 text-center">
          <Bookmark size={48} className="mx-auto mb-4 text-secondary-300" />
          <p className="text-secondary-500">{t('bookmarks.emptyTitle')}</p>
          <Link to="/radiologist/available" className="btn-primary inline-block mt-4">{t('bookmarks.browseStudies')}</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {bookmarks.map((bookmark) => (
            <div key={bookmark.id} className="card p-6 hover:shadow-lg transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FileText size={18} className="text-blue-600" />
                  <span className="font-mono text-sm">{bookmark.study.studyInstanceUID.slice(-8)}</span>
                </div>
                <Button variant="ghost" icon size="xs" onClick={() => deleteBookmark(bookmark.id)} className="rounded-lg hover:bg-red-50 text-red-500">
                  <Trash2 size={16} />
                </Button>
              </div>

              <h3 className="font-semibold text-secondary-900 mb-1">{bookmark.study.patientName}</h3>
              <div className="flex items-center gap-2 text-sm text-secondary-500 mb-3">
                <Activity size={14} />
                <span>{bookmark.study.modality}</span>
              </div>

              {bookmark.notes && (
                <p className="text-sm text-secondary-600 bg-secondary-50 p-3 rounded-xl mb-4">{bookmark.notes}</p>
              )}

              <div className="flex items-center justify-between text-xs text-secondary-400">
                <div className="flex items-center gap-1">
                  <Calendar size={12} />
                  <span>{t('bookmarks.savedOn', { date: format(new Date(bookmark.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) })}</span>
                </div>
                <Link to={`/radiologist/studies/${bookmark.studyId}`} className="text-blue-600 hover:text-blue-700 flex items-center gap-1">
                  {t('bookmarks.view')} <Eye size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default BookmarkList;
// src/components/radiologists/BookmarkList.tsx
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bookmark, FileText, Trash2, Eye, Calendar, Activity, Pencil, X } from 'lucide-react';
import api from '../../api/axios';
import { libraryApi } from '../../api/library';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import { Link } from 'react-router-dom';
import Button from '../common/Button';
import BookmarkReleaseToggle from './BookmarkReleaseToggle';
import type { TeachingFavorite } from '../../api/library';

interface Bookmark {
  id: string;
  studyId: string;
  releasedToLibrary: boolean;
  releasedAt?: string | null;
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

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

  const startEditingNotes = (bookmark: Bookmark) => {
    setEditingId(bookmark.id);
    setEditingNotes(bookmark.notes ?? '');
  };

  const handleReleaseUpdated = (bookmarkId: string, updated: { releasedToLibrary: boolean; releasedAt?: string | null }) => {
    setBookmarks((prev) =>
      prev.map((b) =>
        b.id === bookmarkId
          ? { ...b, releasedToLibrary: updated.releasedToLibrary, releasedAt: updated.releasedAt }
          : b,
      ),
    );
  };

  const saveNotes = async () => {
    if (!editingId) return;
    setSavingNotes(true);
    try {
      const updated = await libraryApi.updateFavorite(editingId, editingNotes);
      setBookmarks(bookmarks.map(b => (b.id === editingId ? { ...b, notes: updated.notes ?? '' } : b)));
      setEditingId(null);
    } catch (error) {
      console.error('Failed to update bookmark notes:', error);
    } finally {
      setSavingNotes(false);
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
                <div className="flex items-center gap-1">
                  <Button variant="ghost" icon size="xs" onClick={() => startEditingNotes(bookmark)} className="rounded-lg hover:bg-secondary-100 text-secondary-400">
                    <Pencil size={16} />
                  </Button>
                  <Button variant="ghost" icon size="xs" onClick={() => deleteBookmark(bookmark.id)} className="rounded-lg hover:bg-red-50 text-red-500">
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>

              <h3 className="font-semibold text-secondary-900 mb-1">{bookmark.study.patientName}</h3>
              <div className="flex items-center gap-2 text-sm text-secondary-500 mb-3">
                <Activity size={14} />
                <span>{bookmark.study.modality}</span>
              </div>

              {bookmark.notes && (
                <p className="text-sm text-secondary-600 bg-secondary-50 p-3 rounded-xl mb-3">{bookmark.notes}</p>
              )}
              <BookmarkReleaseToggle
                favorite={bookmark as unknown as TeachingFavorite}
                onUpdated={(updated) => handleReleaseUpdated(bookmark.id, updated)}
              />

              <div className="flex items-center justify-between text-xs text-secondary-400">
                <div className="flex items-center gap-1">
                  <Calendar size={12} />
                  <span>{t('bookmarks.savedOn', { date: format(new Date(bookmark.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) })}</span>
                </div>
                <Link to={`/radiologist/studies/${bookmark.studyId}`} className="text-blue-600 hover:text-blue-400 flex items-center gap-1">
                  {t('bookmarks.view')} <Eye size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditingId(null)}>
          <div className="card p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-secondary-900">{t('bookmarks.editNoteTitle')}</h3>
              <Button variant="ghost" icon size="sm" onClick={() => setEditingId(null)} className="rounded-lg hover:bg-secondary-100 text-secondary-400">
                <X size={16} />
              </Button>
            </div>
            <textarea
              value={editingNotes}
              onChange={e => setEditingNotes(e.target.value)}
              placeholder={t('bookmarks.notePlaceholder')}
              className="w-full rounded-xl border border-secondary-200 p-3 text-sm text-secondary-700 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]"
            />
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="secondary" onClick={() => setEditingId(null)} className="text-sm px-4 py-2">
                {t('bookmarks.cancel')}
              </Button>
              <Button variant="primary" onClick={saveNotes} disabled={savingNotes} className="text-sm px-4 py-2">
                {savingNotes ? t('bookmarks.saving') : t('bookmarks.saveNote')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default BookmarkList;
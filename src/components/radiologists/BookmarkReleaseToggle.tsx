import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Lock } from 'lucide-react';
import { libraryApi, type TeachingFavorite } from '../../api/library';
import Button from '../common/Button';

interface BookmarkReleaseToggleProps {
  favorite: TeachingFavorite;
  onUpdated: (updated: TeachingFavorite) => void;
}

/**
 * Inline toggle: radiologists choose whether a bookmark appears in the public
 * teaching library. It only takes effect when they click; a bookmark stays
 * private by default.
 */
const BookmarkReleaseToggle: React.FC<BookmarkReleaseToggleProps> = ({
  favorite,
  onUpdated,
}) => {
  const { t } = useTranslation('radiologists');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const released = favorite.releasedToLibrary;

  const toggle = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await libraryApi.setFavoriteReleased(
        favorite.id,
        !released,
      );
      onUpdated(updated);
    } catch {
      setError(t('bookmarks.releaseError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-0.5">
      <Button
        variant="ghost"
        size="xs"
        loading={saving}
        onClick={toggle}
        className={
          released
            ? 'gap-1 text-green-700 hover:bg-green-50 hover:text-green-800'
            : 'gap-1 text-secondary-400 hover:bg-secondary-100 hover:text-secondary-700'
        }
        title={
          released
            ? t('bookmarks.clickToMakePrivate')
            : t('bookmarks.clickToRelease')
        }
      >
        {released ? <Globe size={14} /> : <Lock size={14} />}
        <span>
          {released
            ? t('bookmarks.releasedToLibrary')
            : t('bookmarks.private')}
        </span>
      </Button>
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default BookmarkReleaseToggle;

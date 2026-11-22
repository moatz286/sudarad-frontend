import React, { useState } from 'react';
import { ExternalLink, MonitorPlay } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { getWeasisLaunchLink } from '../../api/studies';
import { getErrorMessage } from '../../lib/utils';
import Button from '../common/Button';

interface WeasisViewerButtonProps {
  studyInstanceUID: string;
}

const WeasisViewerButton: React.FC<WeasisViewerButtonProps> = ({
  studyInstanceUID,
}) => {
  const { t } = useTranslation(['studies', 'common']);
  const [loading, setLoading] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const [launchError, setLaunchError] = useState('');

  const launch = async () => {
    if (loading) return;
    setLoading(true);
    setShowFallback(false);
    setLaunchError('');

    // Open a same-origin blank tab within the click gesture so browsers don't
    // block the native protocol navigation after the authenticated API call.
    const launchWindow = window.open('about:blank', '_blank');
    if (!launchWindow) {
      setLoading(false);
      setShowFallback(true);
      const message = t('studies:details.weasisPopupBlocked');
      setLaunchError(message);
      toast.error(message);
      return;
    }

    try {
      const { launchUrl } = await getWeasisLaunchLink(studyInstanceUID);
      if (!launchUrl.startsWith('weasis://?')) {
        throw new Error('The server returned an invalid Weasis launch link');
      }
      launchWindow.opener = null;
      launchWindow.location.replace(launchUrl);
      setShowFallback(true);
    } catch (error) {
      launchWindow.close();
      const message = getErrorMessage(
        error,
        t('studies:details.weasisLaunchFailed'),
      );
      setLaunchError(message);
      toast.error(message);
      setShowFallback(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        onClick={() => void launch()}
        loading={loading}
        aria-label={t('studies:details.openInWeasis')}
      >
        <MonitorPlay size={16} />
        {loading
          ? t('studies:details.openingWeasis')
          : t('studies:details.openInWeasis')}
        <ExternalLink size={14} />
      </Button>
      {launchError && (
        <p role="alert" className="max-w-xs text-xs text-rose-700">
          {launchError}
        </p>
      )}
      {showFallback && (
        <p role="status" className="max-w-xs text-xs text-secondary-500">
          {t('studies:details.weasisFallback')}{' '}
          <a
            href="https://weasis.org/en/getting-started/"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-blue-600 underline"
          >
            {t('studies:details.installWeasis')}
          </a>
        </p>
      )}
    </div>
  );
};

export default WeasisViewerButton;
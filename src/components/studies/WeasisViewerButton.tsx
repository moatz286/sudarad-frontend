import React from 'react';
import { ExternalLink, MonitorPlay } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeasisLauncher } from '../../hooks/useWeasisLauncher';
import Button from '../common/Button';

interface WeasisViewerButtonProps {
  studyInstanceUID: string;
}

const INSTALL_URL = 'https://weasis.org/en/getting-started/';

/**
 * "Open in Weasis": requests a launch link for the study from the API and
 * hands it to the locally installed Weasis via the `weasis://` protocol.
 * If nothing visibly happens, shows install/retry help plus a manual link
 * (a real user click is always allowed to open a protocol handler).
 */
const WeasisViewerButton: React.FC<WeasisViewerButtonProps> = ({
  studyInstanceUID,
}) => {
  const { t } = useTranslation(['studies', 'common']);
  const { status, error, manualLaunchUrl, isBusy, launch } = useWeasisLauncher(
    studyInstanceUID,
    t('studies:details.weasisLaunchFailed'),
  );

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        onClick={() => void launch()}
        loading={isBusy}
        aria-label={t('studies:details.openInWeasis')}
      >
        <MonitorPlay size={16} />
        {isBusy
          ? t('studies:details.openingWeasis')
          : t('studies:details.openInWeasis')}
        <ExternalLink size={14} />
      </Button>

      {status === 'error' && error && (
        <p role="alert" className="max-w-xs text-xs text-rose-700">
          {error}
        </p>
      )}

      {status === 'opened' && (
        <p role="status" className="max-w-xs text-xs text-secondary-500">
          {t('studies:details.weasisOpening')}
        </p>
      )}

      {status === 'not-opened' && (
        <div
          role="alert"
          className="max-w-xs space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <p className="font-semibold">
            {t('studies:details.weasisNotOpenedTitle')}
          </p>
          <p>{t('studies:details.weasisFallback')}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <a
              href={INSTALL_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-blue-700 underline"
            >
              {t('studies:details.installWeasis')}
            </a>
            {manualLaunchUrl && (
              <a
                href={manualLaunchUrl}
                className="font-medium text-blue-700 underline"
              >
                {t('studies:details.weasisOpenManually')}
              </a>
            )}
            <button
              type="button"
              onClick={() => void launch()}
              className="font-medium text-blue-700 underline"
            >
              {t('studies:details.weasisTryAgain')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeasisViewerButton;

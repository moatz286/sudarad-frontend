import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import * as reportsApi from '../../api/reports';
import { getConsultUrl } from '../../api/reports';
import { getStudyById, getViewerQrUrl } from '../../api/studies';
import Button from '../common/Button';
import type { Report, Study } from '../../types';
import ReportDocument from './ReportDocument';

/**
 * Full view of a single report (rendered via {@link ReportDocument}) with a
 * print action. Fetches the report, then its study, then — in parallel and
 * non-blocking (`Promise.allSettled`) — a public viewer QR URL and a
 * doctor-consult URL, so a failure in either supplementary fetch doesn't
 * hold up showing the report itself. `returnPath` (where "back" goes) is
 * derived from the viewer's role rather than passed in, since this route is
 * shared across roles.
 */
const ReportDetails: React.FC = () => {
  const { t } = useTranslation(['reports', 'common']);
  const { reportId } = useParams<{ reportId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [report, setReport] = useState<Report | null>(null);
  const [study, setStudy] = useState<Study | null>(null);
  const [publicViewerUrl, setPublicViewerUrl] = useState<string | undefined>();
  const [consultUrl, setConsultUrl] = useState<string | undefined>();
  const [loadingUrls, setLoadingUrls] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const printRef = useRef<HTMLDivElement>(null);

  const role = user?.role ?? 'RADIOLOGIST';
  const returnPath =
    role === 'SYSTEM_ADMIN' ? '/admin/reports' :
    role === 'RADIOLOGIST' ? '/radiologist/reports' :
    '/center/reports';

  // setLoading(true) must re-arm on every reportId change so the spinner
  // reappears between reports; genuine refetch-on-param-change, not redundant.
  useEffect(() => {
    if (!reportId) return;
    setLoading(true);
    reportsApi.getReportById(reportId)
      .then(async (r) => {
        setReport(r);
        const s = await getStudyById(r.studyId);
        setStudy(s);

        Promise.allSettled([
          getViewerQrUrl(s.id).then((url) => { if (url) setPublicViewerUrl(url); }),
          getConsultUrl(r.id).then((url) => {
            if (url) setConsultUrl(url);
          }).catch((err) => {
            console.warn('[ReportDetails] consultUrl failed:', err?.response?.status, err?.message);
          }),
        ]).finally(() => setLoadingUrls(false));

      })
      .catch(() => setError(t('reports:details.loadError')))
      .finally(() => setLoading(false));
  }, [reportId, t]);

  const handlePrint = useCallback(() => {
    if (!report) return;
    window.print();
  }, [report]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !report || !study) {
    return (
      <div className="text-center text-secondary-500 py-16">
        {error || t('reports:details.notFound')}
      </div>
    );
  }

  const rad = report.radiologist;
  const claimRad = study.claims?.[0]?.radiologist;
  const radiologist = {
    firstName: rad?.user?.firstName ?? claimRad?.user?.firstName ?? user?.firstName ?? '',
    lastName: rad?.user?.lastName ?? claimRad?.user?.lastName ?? user?.lastName ?? '',
    licenseNumber: rad?.licenseNumber ?? claimRad?.licenseNumber,
    specialization: rad?.specialization ?? claimRad?.specialization,
    title: rad?.title ?? claimRad?.title,
    signatureUrl: rad?.signatureUrl ?? claimRad?.signatureUrl,
    email: claimRad?.user?.email ?? rad?.user?.email,
    phone: claimRad?.phone ?? rad?.phone,
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <Button
          variant="link"
          onClick={() => navigate(returnPath)}
          className="gap-2 text-sm text-secondary-600 hover:text-secondary-900"
        >
          <ArrowLeft size={16} />
          {t('reports:details.backToReports')}
        </Button>
        <Button
          variant="ghost"
          onClick={handlePrint}
          className="gap-2 border border-secondary-200 text-secondary-700 text-sm hover:border-secondary-300 hover:bg-secondary-50"
        >
          <Printer size={15} />
          {t('reports:details.print')}
        </Button>
      </div>

      {/* Report */}
      <div className="bg-slate-100 rounded-2xl p-6">
        <div className="shadow-xl rounded-lg overflow-hidden">
          <ReportDocument
            study={study}
            report={report}
            radiologist={radiologist}
            printRef={printRef}
            publicViewerUrl={publicViewerUrl}
            consultUrl={consultUrl}
            loadingUrls={loadingUrls}
          />
        </div>
      </div>
    </motion.div>
  );
};

export default ReportDetails;

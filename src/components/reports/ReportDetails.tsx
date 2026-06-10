import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import * as reportsApi from '../../api/reports';
import { getConsultUrl } from '../../api/reports';
import { getStudyById, getViewerQrUrl } from '../../api/studies';
import type { Report, Study } from '../../types';
import ReportDocument from './ReportDocument';

const ReportDetails: React.FC = () => {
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
            console.debug('[ReportDetails] consultUrl resolved:', url);
            if (url) setConsultUrl(url);
          }).catch((err) => {
            console.warn('[ReportDetails] consultUrl failed:', err?.response?.status, err?.message);
          }),
        ]).finally(() => setLoadingUrls(false));

      })
      .catch(() => setError('Unable to load report.'))
      .finally(() => setLoading(false));
  }, [reportId]);

  const handlePrint = useCallback(() => {
    const el = printRef.current;
    if (!el || !report) return;

    const pageStyles = Array.from(document.styleSheets)
      .map((sheet) => {
        try { return Array.from(sheet.cssRules).map((r) => r.cssText).join('\n'); }
        catch { return ''; }
      }).join('\n');

    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) return;

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Radiology Report — ${study?.patientName ?? ''}</title>
          <style>
            ${pageStyles}
            * { box-sizing: border-box; }
            body { margin: 0; background: white; }
            @page { size: A4; margin: 1.2cm 1.5cm; }
            @media print {
              body::before {
                content: "SUDARAD";
                position: fixed; top: 50%; left: 50%;
                transform: translate(-50%, -50%) rotate(-45deg);
                font-size: 120px; font-weight: 900; letter-spacing: 18px;
                color: rgba(59,130,246,0.05);
                pointer-events: none; user-select: none;
                white-space: nowrap; z-index: 0;
              }
              #__report_document { padding: 0 !important; }
            }
          </style>
        </head>
        <body>${el.outerHTML}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 600);
  }, [report, study]);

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
        {error || 'Report not found.'}
      </div>
    );
  }

  const rad = (report as any).radiologist;
  const claimRad = study.claims?.[0] && (study.claims[0] as any).radiologist;
  const radiologist = {
    firstName: rad?.user?.firstName ?? claimRad?.user?.firstName ?? user?.firstName ?? '',
    lastName: rad?.user?.lastName ?? claimRad?.user?.lastName ?? user?.lastName ?? '',
    licenseNumber: rad?.licenseNumber ?? claimRad?.licenseNumber,
    specialization: rad?.specialization ?? claimRad?.specialization,
    signatureUrl: rad?.signatureUrl ?? claimRad?.signatureUrl,
    email: claimRad?.user?.email ?? rad?.user?.email,
    phone: claimRad?.phone ?? rad?.phone,
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(returnPath)}
          className="flex items-center gap-2 text-sm text-secondary-600 hover:text-secondary-900 transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Reports
        </button>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-secondary-200 text-secondary-700 text-sm font-medium hover:border-secondary-300 hover:bg-secondary-50 transition-colors"
        >
          <Printer size={15} />
          Print / Save PDF
        </button>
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

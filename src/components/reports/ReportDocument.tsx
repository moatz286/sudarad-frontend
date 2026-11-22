import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import type { Report, Study } from '../../types';
import { formatDateTime, formatDateLong } from '../../lib/formatters';

/** Rendered size (px) of every QR code on the report — compact so the footer stays tidy. */
const QR_SIZE = 96;
/** Google Play listing for the Sudarad app (override at build time with VITE_PLAY_STORE_URL). */
const PLAY_STORE_URL =
  (import.meta.env.VITE_PLAY_STORE_URL as string | undefined) ||
  'https://play.google.com/store/apps/details?id=io.sudarad.app';


export interface ReportRadiologist {
  firstName: string;
  lastName: string;
  licenseNumber?: string;
  specialization?: string[];
  title?: string;
  signatureUrl?: string;
  email?: string;
  phone?: string;
}

export interface ReportDocumentProps {
  study: Study;
  /** A persisted report to render; omit when previewing an in-progress `draft` instead (e.g. before submission). */
  report?: Report;
  /** In-progress content/impression to preview before a report exists yet — used by the report editor's live preview. */
  draft?: { content: string; impression: string };
  radiologist: ReportRadiologist;
  /** Attach to the printable container so `ReportDetails`'s print action targets only this document, not the whole page. */
  printRef?: React.RefObject<HTMLDivElement | null>;
  viewerUrl?: string;
  /** URL encoded into the QR code so a physical/printed copy can open the DICOM viewer from another device (e.g. a phone at bedside). */
  publicViewerUrl?: string;
  consultUrl?: string;
  loadingUrls?: boolean;
}

/** Titled section block (uppercase heading with a bottom rule) used throughout the printed report layout. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{
        borderBottom: '2px solid #1e40af',
        paddingBottom: '4px',
        marginBottom: '10px',
        fontSize: '11px',
        fontWeight: '700',
        color: '#1e40af',
        letterSpacing: '0.08em',
        textTransform: 'uppercase' as const,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (!value) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', marginBottom: '4px', fontSize: '12px' }}>
      <span style={{ color: '#64748b', width: '160px', flexShrink: 0 }}>{label}:</span>
      <span style={{ color: '#0f172a', fontWeight: '500', minWidth: 0, flex: '1 1 auto', overflowWrap: 'break-word' }}>{value}</span>
    </div>
  );
}

/**
 * Renders a formal, printable radiology report document — patient/study
 * info, findings/impression, radiologist signature block, and a QR code
 * linking to the study viewer. Shared between the live report view
 * ({@link ReportDetails}) and any draft-preview UI, switching on whether
 * `report` or `draft` is supplied.
 */
const ReportDocument: React.FC<ReportDocumentProps> = ({
  study,
  report,
  draft,
  radiologist,
  printRef,
  viewerUrl,
  publicViewerUrl,
  consultUrl,
  loadingUrls = false,
}) => {
  const { t } = useTranslation(['reports', 'common']);
  const content = report?.content ?? draft?.content ?? '';
  const impression = report?.impression ?? draft?.impression ?? '';
  const reportDate = report?.createdAt ?? report?.submittedAt ?? new Date().toISOString();
  const statusLabel = report
    ? (report.status === 'FINAL' ? t('reports:document.statusFinal') : report.status === 'AMENDED' ? t('reports:document.statusAmended') : t('reports:document.statusDraft'))
    : t('reports:document.statusPreview');
  const isFinal = report?.status === 'FINAL';
  // `title` is the professional title (e.g. "Consultant Radiologist"), shown on
  // its own line under the name — not a name prefix. The prefix is always "Dr.".
  const doctorPrefix = `${t('reports:document.doctorTitle')} `;
  const professionalTitle = radiologist.title?.trim() || undefined;

  const contactQrValue = consultUrl || (
    (radiologist.email || radiologist.phone)
      ? [
          'BEGIN:VCARD', 'VERSION:3.0',
          `FN:${doctorPrefix}${radiologist.firstName} ${radiologist.lastName}`,
          radiologist.email ? `EMAIL:${radiologist.email}` : '',
          radiologist.phone ? `TEL:${radiologist.phone}` : '',
          professionalTitle
            ? `TITLE:${professionalTitle}`
            : radiologist.specialization?.length ? `TITLE:${radiologist.specialization[0]}` : '',
          'END:VCARD',
        ].filter(Boolean).join('\n')
      : undefined
  );

  return (
    <div
      ref={printRef}
      id="__report_document"
      style={{
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
        color: '#0f172a',
        background: 'white',
        padding: 'clamp(16px, 5vw, 40px) clamp(16px, 6vw, 48px)',
        maxWidth: '800px',
        overflowWrap: 'break-word',
        margin: '0 auto',
        lineHeight: '1.6',
        position: 'relative',
      }}
    >
      {/* Watermark */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) rotate(-45deg)',
          fontSize: '100px',
          fontWeight: '900',
          letterSpacing: '16px',
          color: 'rgba(59, 130, 246, 0.05)',
          pointerEvents: 'none',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          zIndex: 0,
        }}
      >
        SUDARAD
      </div>

      {/* Content above watermark */}
      <div style={{ position: 'relative', zIndex: 1 }}>

        {/* ── Header ── */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '3px solid #1e40af',
          paddingBottom: '16px',
          marginBottom: '24px',
        }}>
          <div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#1e40af', letterSpacing: '-0.5px' }}>
              {t('common:app.name')}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
              {t('reports:document.platformTagline')}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: '4px',
              fontSize: '11px',
              fontWeight: '700',
              letterSpacing: '0.06em',
              background: isFinal ? '#dcfce7' : '#fef3c7',
              color: isFinal ? '#166534' : '#92400e',
              border: `1px solid ${isFinal ? '#86efac' : '#fcd34d'}`,
            }}>
              {statusLabel}
            </div>
            {report?.version && (
              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                {t('reports:document.version', { version: report.version })}
              </div>
            )}
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
              {formatDateTime(reportDate)}
            </div>
          </div>
        </div>

        {/* ── Patient Information ── */}
        <Section title={t('reports:document.patientInformation')}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
            <InfoRow label={t('reports:document.patientName')} value={study.patientName} />
            <InfoRow label={t('reports:document.patientId')} value={study.patientId} />
            <InfoRow label={t('reports:document.age')} value={study.patientAge ? t('reports:document.ageYears', { age: study.patientAge }) : undefined} />
            <InfoRow label={t('reports:document.gender')} value={study.patientGender} />
          </div>
        </Section>

        {/* ── Modality Subtype Heading ── */}
        {study.modalitySubtype && (
          <div style={{
            textAlign: 'center',
            padding: '10px 0',
            margin: '4px 0 8px',
            borderTop: '1px solid #e2e8f0',
            borderBottom: '1px solid #e2e8f0',
          }}>
            <span style={{
              fontSize: '13px',
              fontWeight: '700',
              color: '#1e40af',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}>
              {study.modalitySubtype}
            </span>
          </div>
        )}

        {/* ── Study Information ── */}
        <Section title={t('reports:document.studyInformation')}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
            <InfoRow label={t('reports:document.modality')} value={study.modality} />
            <InfoRow label={t('reports:document.studyDate')} value={formatDateLong(study.createdAt)} />
            <InfoRow label={t('reports:document.requestingCenter')} value={study.center?.name} />
            <InfoRow label={t('reports:document.studyInstanceUID')} value={study.studyInstanceUID} />
            {study.description && <InfoRow label={t('reports:document.clinicalIndication')} value={study.description} />}
            <InfoRow label={t('reports:document.priority')} value={study.isUrgent ? t('reports:document.priorityUrgent') : t('reports:document.priorityRoutine')} />
          </div>
        </Section>

        {/* ── Technique ── */}
        <Section title={t('reports:document.technique')}>
          <p style={{ fontSize: '12px', color: '#334155' }}>
            {study.modality === 'CT' && t('reports:document.techniqueCT')}
            {study.modality === 'MRI' && t('reports:document.techniqueMRI')}
            {study.modality === 'CR' || study.modality === 'DX' ? t('reports:document.techniqueXray') : ''}
            {study.modality === 'US' && t('reports:document.techniqueUS')}
            {study.modality === 'PET' && t('reports:document.techniquePET')}
            {!['CT', 'MRI', 'CR', 'DX', 'US', 'PET'].includes(study.modality) &&
              t('reports:document.techniqueDefault', { modality: study.modality })}
          </p>
        </Section>

        {/* ── Findings ── */}
        <Section title={t('reports:document.findings')}>
          <div style={{
            fontSize: '12.5px',
            color: '#1e293b',
            lineHeight: '1.8',
            whiteSpace: 'pre-wrap',
            minHeight: '60px',
          }}>
            {content || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>{t('reports:document.noFindings')}</span>}
          </div>
        </Section>

        {/* ── Impression ── */}
        <Section title={t('reports:document.impression')}>
          <div style={{
            background: '#f8faff',
            border: '1px solid #bfdbfe',
            borderLeft: '4px solid #1e40af',
            borderRadius: '4px',
            padding: '12px 16px',
            fontSize: '12.5px',
            color: '#1e293b',
            lineHeight: '1.8',
            whiteSpace: 'pre-wrap',
            minHeight: '48px',
          }}>
            {impression || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>{t('reports:document.noImpression')}</span>}
          </div>
        </Section>

        {/* ── QR Codes ── */}
        {(loadingUrls || publicViewerUrl || viewerUrl || contactQrValue) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'flex-start' }}>
            {/* QR codes are kept compact (96px). The viewer link is a short redirect URL, so modules stay large enough to scan when printed. */}
            {(publicViewerUrl || viewerUrl) ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <QRCodeSVG
                  value={publicViewerUrl || viewerUrl!}
                  size={QR_SIZE}
                  level="M"
                  includeMargin={false}
                  fgColor="#1e40af"
                  bgColor="transparent"
                />
                <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', maxWidth: `${QR_SIZE + 24}px` }}>
                  {t('reports:document.scanToView')}
                </span>
              </div>
            ) : loadingUrls ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: QR_SIZE, height: QR_SIZE,
                  background: 'linear-gradient(90deg, #f0f4ff 25%, #dbeafe 50%, #f0f4ff 75%)',
                  backgroundSize: '400% 100%',
                  animation: 'shimmer 1.4s ease infinite',
                  borderRadius: '4px',
                }} />
                <span style={{ fontSize: '9px', color: '#94a3b8', textAlign: 'center' }}>{t('reports:document.loadingViewerQr')}</span>
              </div>
            ) : null}
            {/* Radiologist contact QR — consultUrl when available, vCard fallback */}
            {contactQrValue ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <QRCodeSVG value={contactQrValue} size={QR_SIZE} fgColor="#0f172a" bgColor="transparent" level="M" />
                <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', maxWidth: `${QR_SIZE + 24}px` }}>
                  {t('reports:document.scanToContact')}
                </span>
              </div>
            ) : loadingUrls ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: QR_SIZE, height: QR_SIZE,
                  background: 'linear-gradient(90deg, #f8fafc 25%, #e2e8f0 50%, #f8fafc 75%)',
                  backgroundSize: '400% 100%',
                  animation: 'shimmer 1.4s ease infinite',
                  borderRadius: '4px',
                }} />
                <span style={{ fontSize: '9px', color: '#94a3b8', textAlign: 'center' }}>{t('reports:document.loadingContactQr')}</span>
              </div>
            ) : null}
            {/* App download QR — Google Play listing */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <QRCodeSVG value={PLAY_STORE_URL} size={QR_SIZE} fgColor="#0f172a" bgColor="transparent" level="M" />
              <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', maxWidth: `${QR_SIZE + 24}px` }}>
                {t('reports:document.getTheApp')}
              </span>
            </div>
          </div>
        )}
        <style>{`@keyframes shimmer { 0%{background-position:100% 0} 100%{background-position:-100% 0} }`}</style>

        {/* ── Radiologist Attestation ── */}
        <Section title={t('reports:document.attestation')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              {radiologist.signatureUrl && (
                <img
                  src={radiologist.signatureUrl}
                  alt="Signature"
                  style={{ height: '48px', marginBottom: '6px', display: 'block' }}
                />
              )}
              {!radiologist.signatureUrl && (
                <div style={{
                  width: '180px',
                  borderBottom: '1px solid #94a3b8',
                  marginBottom: '6px',
                  height: '36px',
                }} />
              )}
              <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                {doctorPrefix}
                {radiologist.firstName} {radiologist.lastName}
              </div>
              {radiologist.licenseNumber && (
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  {t('reports:document.license', { number: radiologist.licenseNumber })}
                </div>
              )}
              {professionalTitle ? (
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  {professionalTitle}
                </div>
              ) : (
                radiologist.specialization && radiologist.specialization.length > 0 && (
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    {radiologist.specialization.join(', ')}
                  </div>
                )
              )}
            </div>
            <div style={{ textAlign: 'right', fontSize: '11px', color: '#64748b' }}>
              <div>{t('reports:document.generatedVia')}</div>
              <div>{formatDateLong(reportDate)}</div>
            </div>
          </div>
        </Section>

        {/* ── Footer ── */}
        <div style={{
          borderTop: '1px solid #e2e8f0',
          marginTop: '24px',
          paddingTop: '12px',
          fontSize: '10px',
          color: '#94a3b8',
          textAlign: 'center',
        }}>
          {t('reports:document.confidentialFooter')}
        </div>

      </div>
    </div>
  );
};

export default ReportDocument;

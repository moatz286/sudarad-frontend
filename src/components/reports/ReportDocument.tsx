import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Report, Study } from '../../types';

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
  report?: Report;
  draft?: { content: string; impression: string };
  radiologist: ReportRadiologist;
  printRef?: React.RefObject<HTMLDivElement | null>;
  viewerUrl?: string;
  publicViewerUrl?: string;
  consultUrl?: string;
  loadingUrls?: boolean;
}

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
    <div style={{ display: 'flex', marginBottom: '4px', fontSize: '12px' }}>
      <span style={{ color: '#64748b', width: '160px', flexShrink: 0 }}>{label}:</span>
      <span style={{ color: '#0f172a', fontWeight: '500' }}>{value}</span>
    </div>
  );
}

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
  const content = report?.content ?? draft?.content ?? '';
  const impression = report?.impression ?? draft?.impression ?? '';
  const reportDate = report?.createdAt ?? report?.submittedAt ?? new Date().toISOString();
  const statusLabel = report ? (report.status === 'FINAL' ? 'FINAL REPORT' : report.status === 'AMENDED' ? 'AMENDED REPORT' : 'DRAFT') : 'DRAFT PREVIEW';
  const isFinal = report?.status === 'FINAL';

  console.debug('[ReportDocument] viewerUrl:', viewerUrl, '| publicViewerUrl:', publicViewerUrl, '| consultUrl:', consultUrl);

  const contactQrValue = consultUrl || (
    (radiologist.email || radiologist.phone)
      ? [
          'BEGIN:VCARD', 'VERSION:3.0',
          `FN:${radiologist.title ? radiologist.title + ' ' : 'Dr. '}${radiologist.firstName} ${radiologist.lastName}`,
          radiologist.email ? `EMAIL:${radiologist.email}` : '',
          radiologist.phone ? `TEL:${radiologist.phone}` : '',
          radiologist.specialization?.length ? `TITLE:${radiologist.specialization[0]}` : '',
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
        padding: '40px 48px',
        maxWidth: '800px',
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
              Sudarad
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
              Digital Radiology Platform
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
                Version {report.version}
              </div>
            )}
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
              {new Date(reportDate).toLocaleString('en-US', {
                dateStyle: 'long', timeStyle: 'short',
              })}
            </div>
          </div>
        </div>

        {/* ── Patient Information ── */}
        <Section title="Patient Information">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
            <InfoRow label="Patient Name" value={study.patientName} />
            <InfoRow label="Patient ID / MRN" value={study.patientId} />
            <InfoRow label="Age" value={study.patientAge ? `${study.patientAge} years` : undefined} />
            <InfoRow label="Gender" value={study.patientGender} />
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
        <Section title="Study Information">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
            <InfoRow label="Modality" value={study.modality} />
            <InfoRow label="Study Date" value={new Date(study.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' })} />
            <InfoRow label="Requesting Center" value={study.center?.name} />
            <InfoRow label="Study Instance UID" value={study.studyInstanceUID} />
            {study.description && <InfoRow label="Clinical Indication" value={study.description} />}
            <InfoRow label="Priority" value={study.isUrgent ? 'URGENT' : 'Routine'} />
          </div>
        </Section>

        {/* ── Technique ── */}
        <Section title="Technique">
          <p style={{ fontSize: '12px', color: '#334155' }}>
            {study.modality === 'CT' && 'CT examination performed using standard protocol. Images acquired in axial plane with multiplanar reconstructions.'}
            {study.modality === 'MRI' && 'MRI examination performed using standard sequences including T1, T2, and FLAIR-weighted images in multiple planes.'}
            {study.modality === 'CR' || study.modality === 'DX' ? 'Standard radiographic projections obtained.' : ''}
            {study.modality === 'US' && 'Ultrasound examination performed using high-frequency transducer with grayscale and Doppler imaging.'}
            {study.modality === 'PET' && 'PET/CT examination performed following standard preparation protocol.'}
            {!['CT', 'MRI', 'CR', 'DX', 'US', 'PET'].includes(study.modality) &&
              `${study.modality} examination performed using standard departmental protocol.`}
          </p>
        </Section>

        {/* ── Findings ── */}
        <Section title="Findings">
          <div style={{
            fontSize: '12.5px',
            color: '#1e293b',
            lineHeight: '1.8',
            whiteSpace: 'pre-wrap',
            minHeight: '60px',
          }}>
            {content || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No findings recorded.</span>}
          </div>
        </Section>

        {/* ── Impression ── */}
        <Section title="Impression">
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
            {impression || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No impression recorded.</span>}
          </div>
        </Section>

        {/* ── QR Codes ── */}
        {(loadingUrls || publicViewerUrl || viewerUrl || contactQrValue) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'flex-start' }}>
            {/* Viewer QR — 200px gives ~3px per module, reliably scannable */}
            {(publicViewerUrl || viewerUrl) ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <QRCodeSVG
                  value={publicViewerUrl || viewerUrl!}
                  size={200}
                  level="M"
                  includeMargin={false}
                  fgColor="#1e40af"
                  bgColor="transparent"
                />
                <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', maxWidth: '200px' }}>
                  Scan to View Images
                </span>
              </div>
            ) : loadingUrls ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: 200, height: 200,
                  background: 'linear-gradient(90deg, #f0f4ff 25%, #dbeafe 50%, #f0f4ff 75%)',
                  backgroundSize: '400% 100%',
                  animation: 'shimmer 1.4s ease infinite',
                  borderRadius: '4px',
                }} />
                <span style={{ fontSize: '9px', color: '#94a3b8', textAlign: 'center' }}>Loading viewer QR…</span>
              </div>
            ) : null}
            {/* Radiologist contact QR — consultUrl when available, vCard fallback */}
            {contactQrValue ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <QRCodeSVG value={contactQrValue} size={200} fgColor="#0f172a" bgColor="transparent" level="M" />
                <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', maxWidth: '200px' }}>
                  Scan to contact radiologist
                </span>
              </div>
            ) : loadingUrls ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: 200, height: 200,
                  background: 'linear-gradient(90deg, #f8fafc 25%, #e2e8f0 50%, #f8fafc 75%)',
                  backgroundSize: '400% 100%',
                  animation: 'shimmer 1.4s ease infinite',
                  borderRadius: '4px',
                }} />
                <span style={{ fontSize: '9px', color: '#94a3b8', textAlign: 'center' }}>Loading contact QR…</span>
              </div>
            ) : null}
          </div>
        )}
        <style>{`@keyframes shimmer { 0%{background-position:100% 0} 100%{background-position:-100% 0} }`}</style>

        {/* ── Radiologist Attestation ── */}
        <Section title="Radiologist Attestation">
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
                {radiologist.title ? `${radiologist.title} ` : 'Dr. '}
                {radiologist.firstName} {radiologist.lastName}
              </div>
              {radiologist.licenseNumber && (
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  License: {radiologist.licenseNumber}
                </div>
              )}
              {radiologist.specialization && radiologist.specialization.length > 0 && (
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  {radiologist.specialization.join(', ')}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right', fontSize: '11px', color: '#64748b' }}>
              <div>Report generated via Sudarad</div>
              <div>{new Date(reportDate).toLocaleDateString('en-US', { dateStyle: 'long' })}</div>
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
          CONFIDENTIAL — This report is intended solely for the requesting physician and the named patient.
          Unauthorised disclosure is strictly prohibited. Generated by Sudarad Digital Radiology Platform.
        </div>

      </div>
    </div>
  );
};

export default ReportDocument;

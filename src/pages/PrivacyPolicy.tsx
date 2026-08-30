import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

const EFFECTIVE_DATE = 'July 11, 2026';

/** Titled block used to lay out each policy section on this static page. */
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
    <div className="space-y-3 text-sm leading-relaxed text-secondary-600">{children}</div>
  </section>
);

/** Static, publicly-accessible privacy policy page — no data fetching, content is hardcoded inline. */
const PrivacyPolicy: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ShieldCheck size={22} />
          </div>
          <div>
            <p className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-lg font-bold text-transparent">
              Sudarad
            </p>
            <p className="text-xs text-secondary-400">Privacy Policy</p>
          </div>
        </div>

        <div className="card space-y-8 p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-secondary-400">
              Effective date: {EFFECTIVE_DATE}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-secondary-600">
              This Privacy Policy describes how T2h2Soft ("<strong>we</strong>", "<strong>us</strong>", or
              "<strong>our</strong>"), the operator of Sudarad, a cloud-based teleradiology platform, collects,
              uses, and protects information when you use our website, the Sudarad web application, and the
              Sudarad mobile app (together, the "<strong>Service</strong>"). Sudarad connects medical centers,
              scanning technicians, and radiologists to enable remote diagnostic imaging review and reporting.
            </p>
          </div>

          <Section title="1. Who we are">
            <p>
              Sudarad is operated by T2h2Soft, based in Sudan. For any question about this policy or your data,
              contact us at{' '}
              <a href="mailto:support@sudarad.io" className="text-blue-600 hover:underline">
                support@sudarad.io
              </a>
              .
            </p>
          </Section>

          <Section title="2. Information we collect">
            <p>We collect different categories of information depending on how you use the Service:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Account information</strong>: name, email address, phone number, professional
                credentials (for radiologists), and role, provided when you or your organization register.
              </li>
              <li>
                <strong>Patient and medical imaging data</strong>: when a medical center creates a study
                request or uploads a study, we process patient identifiers (such as patient name and patient
                ID), clinical history and clinical questions, DICOM medical imaging files, and the radiology
                reports produced from them. This is health-related data entered by medical centers and their
                staff, not collected directly from patients by us.
              </li>
              <li>
                <strong>Receipt and document images</strong>: photos captured in the app to document payment
                receipts or supporting patient documents.
              </li>
              <li>
                <strong>Device and technical data</strong>: IP address, device type and operating system,
                app version, and diagnostic logs, used to keep the Service secure and reliable.
              </li>
              <li>
                <strong>Push notification tokens</strong>: a device token (Firebase Cloud Messaging) used to
                deliver in-app and push notifications, such as study-assignment or report-ready alerts.
              </li>
            </ul>
          </Section>

          <Section title="3. How we use information">
            <p>We use the information described above to:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Provide the core teleradiology workflow: creating study requests, transmitting DICOM
                studies, assigning them to radiologists, and delivering reports back to medical centers;</li>
              <li>Authenticate users and secure accounts;</li>
              <li>Send transactional and operational notifications (e.g. a study was assigned, a report is
                ready, an upload deadline is approaching);</li>
              <li>Maintain, troubleshoot, and improve the reliability and security of the Service;</li>
              <li>Comply with applicable legal and professional record-keeping obligations.</li>
            </ul>
            <p>
              We do not sell personal information or medical data, and we do not use patient medical data for
              advertising.
            </p>
          </Section>

          <Section title="4. Third parties that process data on our behalf">
            <p>
              We rely on the following infrastructure providers to operate the Service. Each processes data
              only as needed to provide their service to us, under their own security commitments:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Google Cloud Platform</strong> — application hosting (Cloud Run), database (Cloud
                SQL), and file storage (Cloud Storage), primarily in the me-central1 (Doha) region;
              </li>
              <li>
                <strong>Google Cloud Healthcare API</strong> — DICOM medical imaging storage and retrieval;
              </li>
              <li>
                <strong>Firebase Cloud Messaging</strong> — delivery of push notifications to the mobile app.
              </li>
            </ul>
          </Section>

          <Section title="5. Data retention">
            <p>
              We retain account information for as long as an account is active. Medical imaging studies and
              radiology reports are retained for as long as reasonably necessary to support the medical center's
              and radiologist's ongoing clinical and record-keeping needs, or as required by applicable law,
              whichever is longer. You can request deletion of your account information as described in Section
              7, subject to any retention obligations that apply to clinical records.
            </p>
          </Section>

          <Section title="6. Security">
            <p>
              We use industry-standard safeguards to protect information, including encryption of data in
              transit (TLS), access controls limiting who can view patient data, and secure cloud
              infrastructure. No method of transmission or storage is completely secure, and we cannot
              guarantee absolute security.
            </p>
          </Section>

          <Section title="7. Your rights">
            <p>
              Depending on your role and applicable law, you may be able to request access to, correction of,
              or deletion of your personal information. Medical centers are responsible for handling
              patient-level data-subject requests related to studies they submit, in line with their own
              obligations to their patients. To make a request regarding your own account, email{' '}
              <a href="mailto:support@sudarad.io" className="text-blue-600 hover:underline">
                support@sudarad.io
              </a>
              .
            </p>
          </Section>

          <Section title="8. Children's privacy">
            <p>
              The Service is intended for use by medical center staff, technicians, and radiologists, and is
              not directed at children. Patient records processed through the Service may relate to
              individuals of any age, submitted and managed by the treating medical center.
            </p>
          </Section>

          <Section title="9. Changes to this policy">
            <p>
              We may update this Privacy Policy from time to time. We will update the effective date above
              when we do. Continued use of the Service after changes take effect constitutes acceptance of the
              revised policy.
            </p>
          </Section>

          <Section title="10. Contact us">
            <p>
              Questions about this Privacy Policy or how your data is handled can be sent to{' '}
              <a href="mailto:support@sudarad.io" className="text-blue-600 hover:underline">
                support@sudarad.io
              </a>
              .
            </p>
          </Section>
        </div>

        <p className="mt-6 text-center text-xs text-secondary-400">
          <Link to="/login" className="text-blue-600 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default PrivacyPolicy;

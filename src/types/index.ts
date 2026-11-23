// src/types/index.ts
export type UserRole = 'MEDICAL_CENTER_ADMIN' | 'RADIOLOGIST' | 'SYSTEM_ADMIN' | 'REGISTRAR' | 'ACCOUNTANT' | 'SUPPORT_AGENT';
export type WorkPreference = 'PER_CASE' | 'CONTRACTED';
export type StudyStatus = 'PENDING' | 'CLAIMED' | 'IN_PROGRESS' | 'COMPLETED' | 'REBOUND' | 'URGENT' | 'CANCELLED';
export type ReportStatus = 'DRAFT' | 'FINAL' | 'AMENDED';
export type ReleaseStatus = 'NOT_RELEASED' | 'RELEASED' | 'REVOKED';
export type ReleasePolicy = 'MANUAL' | 'AUTO_ON_FINALIZE';
export type ReportTemplateSectionType = 'clinical' | 'findings' | 'impression' | 'recommendation' | 'custom';
export type PatientIdType = 'NATIONAL_ID' | 'PASSPORT' | 'GUARDIAN_ID';

// types/index.ts or wherever your User type is defined
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
  onboardingComplete?: boolean;
  emailVerified?: boolean;
  adminRole?: 'SUPER_ADMIN' | 'RAD_MANAGER' | 'LIBRARY_MANAGER' | 'REPORTS_VIEWER' | null;
  medicalCenter?: {
    id: string;
    name: string;
  };
  radiologist?: {
    specialization?: string[];
  };
}

export interface MedicalCenter {
  id: string;
  name: string;
  licenseNumber: string;
  address: string;
  phone: string;
  city?: string;
  isVerified: boolean;
  isSuspended?: boolean;
  logo?: string;
  adminId: string;
  email?: string;
  website?: string;
  createdAt?: string;
  updatedAt?: string;
  admin?: User;
  pricing?: CenterPricing[];
  contracts?: Contract[];
  /** The center room's shared daily claim quota — null means uncapped. */
  contractedDailyQuota?: number | null;
  /** The center room's lead radiologist (Radiologist.id, not User.id) — null means unset. */
  roomLeadRadiologistId?: string | null;
  _count?: {
    studies: number;
    contracts: number;
  };
}

// Add CenterPricing interface
export interface CenterPricing {
  id: string;
  centerId: string;
  modality: string;
  modalitySubtype: string;
  price: number;
  isApproved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  comments?: string;
  createdAt: string;
  updatedAt: string;
  center?: MedicalCenter;
}

// Add Contract interface
export interface Contract {
  id: string;
  centerId: string;
  radiologistId: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  terms?: string;
  createdAt: string;
  updatedAt: string;
  center?: MedicalCenter;
  radiologist?: Radiologist;
  radiologistName?: string;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

export interface Radiologist {
  id: string;
  userId: string;
  licenseNumber: string;
  certificate: string;
  specialization: string[];
  workPreference: WorkPreference;
  specialInterests: string[];
  rating: number;
  totalReviews: number;
  slots: number;
  tier: string;
  isVerified: boolean;
  bio?: string;
  profileImage?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  phone?: string;
  title?: string;
  signatureUrl?: string;
}

export interface DicomViewerSeriesItem {
  id: string;
  label: string;
  seriesNumber?: number;
  modality?: string;
  thumbnailUrl?: string;
  imageCount?: number;
}

export interface DicomViewerMetadata {
  viewerUrl?: string;
  wadoUrl?: string;
  studyUid?: string;
  patientOrientation?: string;
  windowLevel?: string;
  notes?: string;
  series?: DicomViewerSeriesItem[];
}

export interface Study {
  id: string;
  studyInstanceUID: string;
  patientId: string;
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  patientIdType?: PatientIdType;
  guardianRelationship?: string;
  modality: string;
  modalitySubtype?: string;
  description?: string;
  isTumorCase: boolean;
  isUrgent: boolean;
  status: StudyStatus;
  /** What the center is billed. The API omits it for RADIOLOGIST and REGISTRAR callers — use `myShare` there. */
  price: number;
  /** The caller's own share in SDG. Sent only to RADIOLOGIST (null for REGISTRAR until the registrar-share rule exists). */
  myShare?: number | null;
  dicomPath: string;
  deadline: string;
  createdAt: string;
  centerId: string;
  center: {
    id: string;
    name: string;
  };
  patientPhone?: string;
  claims?: StudyClaim[];
  reports?: Report[];
  viewerMetadata?: DicomViewerMetadata;
  cancelledAt?: string | null;
  cancelledById?: string | null;
  /** Main study this is a follow-up of (e.g. the same exam repeated with contrast). */
  linkedTo?: { id: string; modality: string; modalitySubtype?: string; status: string; description?: string; createdAt: string } | null;
  /** Follow-up scans that come with this study (same radiologist, same deadline). */
  linkedStudies?: Array<{ id: string; modality: string; modalitySubtype?: string; status: string; description?: string; createdAt: string }>;
  cancelReason?: string | null;
  /** Room-shift escalation: OWNER = reserved for the radiologist on shift, ROOM = open to the room's members only, null = ordinary pool. */
  shiftStage?: 'OWNER' | 'ROOM' | null;
  /** End of the current shift window (the next escalation step happens then). */
  shiftDeadlineAt?: string | null;
}

export interface ReleaseStatusInfo {
  status: ReleaseStatus;
  maskedPhone: string | null;
  consentCaptured: boolean;
  consentCapturedAt: string | null;
  releasedAt: string | null;
  releasedById: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  recommendClinicalDelivery: boolean;
}

export interface PendingReleaseItem {
  studyId: string;
  studyInstanceUID: string;
  maskedPhone: string | null;
  consentCaptured: boolean;
  recommendClinicalDelivery: boolean;
  finalizedAt: string | null;
}

export interface StudyClaim {
  id: string;
  studyId: string;
  radiologistId: string;
  claimedAt: string;
  expiresAt: string;
  isActive: boolean;
  reboundAt?: string;
  radiologist?: Radiologist;
}

export interface ReportTemplateSection {
  key: string;
  label: string;
  type: ReportTemplateSectionType;
  placeholder?: string;
  defaultValue?: string;
}

export interface ReportTemplate {
  id: string;
  modality: string;
  title: string;
  description?: string;
  sections: ReportTemplateSection[];
  footer?: string;
  isDefault?: boolean;
}

export interface SpeechToTextState {
  supported: boolean;
  listening: boolean;
  transcript: string;
  error?: string;
}

export interface ReportQrData {
  reportId?: string;
  studyId: string;
  reportVersion?: number;
  verifyUrl: string;
  codeValue: string;
  imageDataUrl?: string;
}

export interface Report {
  id: string;
  studyId: string;
  radiologistId: string;
  content: string;
  findings?: Record<string, unknown>;
  impression?: string;
  qrCode?: string;
  qrData?: ReportQrData;
  metadata?: { viewerQrCode?: string; [key: string]: unknown };
  templateId?: string;
  templateModality?: string;
  dicomViewerSnapshotUrl?: string;
  status: ReportStatus;
  recommendClinicalDelivery?: boolean;
  archivedAt?: string | null;
  version: number;
  previousVersion?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  radiologist?: Radiologist;
  study?: Pick<Study, 'modality'>;
}

export type StudyRequestStatus = 'PENDING' | 'UPLOADED' | 'CANCELLED';

export interface StudyRequest {
  id: string;
  centerId: string;
  center: { id: string; name: string };
  createdById: string;
  createdBy: { id: string; firstName: string; lastName: string };
  patientName: string;
  patientId?: string;
  patientAge?: number;
  patientGender?: string;
  patientIdType?: PatientIdType;
  guardianRelationship?: string;
  modality: string;
  modalitySubtype?: string;
  clinicalData: string;
  clinicalQuestion: string;
  requestImageUrl?: string;
  /** Amount on the payment receipt (SDG). */
  price?: number | null;
  /** Payment receipt image the price is taken from. Absent on requests created before receipts were required. */
  receiptUrl?: string | null;
  /** Date read off the receipt; always the day the request was created. */
  receiptDate?: string | null;
  status: StudyRequestStatus;
  studyId?: string;
  study?: { id: string; status: string; createdAt: string } | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BaseProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  title?: string;
  avatarUrl?: string;
  signatureUrl?: string;
}

export interface SystemAdminProfile extends BaseProfile {
  role: 'SYSTEM_ADMIN';
  department?: string;
  permissions?: string[];
  bio?: string;
}

export interface CenterAdminProfile extends BaseProfile {
  position: string;
  center: MedicalCenter;
  role: 'MEDICAL_CENTER_ADMIN';
  centerName?: string;
  centerLicenseNumber?: string;
  address?: string;
  isVerified?: boolean;
  bio?: string;
}

export interface RadiologistProfileData extends BaseProfile {
  role: 'RADIOLOGIST';
  licenseNumber: string;
  specialization: string[];
  workPreference: WorkPreference;
  specialInterests: string[];
  reportableModalities?: string[];
  bio?: string;
  certificate?: string;
  profileImage?: string;
  avatarUrl?: string;
  rating?: number;
  totalReviews?: number;
  tier?: string;
  isVerified?: boolean;
  phone?: string;
  title?: string;
  signatureUrl?: string;
  accountNumber?: string;
  /** Bravo wallet number payouts are credited to (8-15 digits). */
  bravoWalletId?: string;
  /** Set once the wallet owner confirmed a Bravo OTP; cleared whenever bravoWalletId changes. */
  bravoWalletVerifiedAt?: string | null;
  nationalId?: string;
  /** Radiologist.id (not User.id) — needed to check against a center's roomLeadRadiologistId. */
  id?: string;
  /** The center this radiologist is under a permanent contract with, if any — used to show room-lead controls when applicable. */
  contractedCenter?: {
    center?: {
      id: string;
      name: string;
      roomLeadRadiologistId?: string | null;
      contractedDailyQuota?: number | null;
    };
  } | null;
}

export type ProfileData = SystemAdminProfile | CenterAdminProfile | RadiologistProfileData;

export interface UpdateSystemAdminProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  title?: string;
  department?: string;
  bio?: string;
  avatarUrl?: string;
  signatureUrl?: string;
}

export interface UpdateCenterAdminProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  title?: string;
  centerName?: string;
  centerLicenseNumber?: string;
  address?: string;
  bio?: string;
  avatarUrl?: string;
  signatureUrl?: string;
}

export interface UpdateRadiologistProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  title?: string;
  licenseNumber?: string;
  nationalId?: string;
  specialization?: string[];
  workPreference?: WorkPreference;
  specialInterests?: string[];
  /** Scan types this radiologist reports (CT, MRI, XRAY, FLUOROSCOPY); empty = all. */
  reportableModalities?: string[];
  bio?: string;
  avatarUrl?: string;
  signatureUrl?: string;
  accountNumber?: string;
  /** Bravo wallet number payouts are credited to (8-15 digits). */
  bravoWalletId?: string;
  certificate?: string;
  onboardingComplete?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  centerName?: string;
  licenseNumber?: string;
  institution?: string;
  graduationYear?: number;
  /** Required by the backend when role is RADIOLOGIST (400 if missing). */
  contractType?: 'FLEXIBLE' | 'FIXED';
  /** Required by the backend when role is RADIOLOGIST (400 if missing). */
  credentialBoard?: 'SMSB' | 'ARAB_BOARD' | 'EGYPTIAN_BOARD';
}

// Add Notification interface
export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  performedBy: {
    id: string;
    email: string;
    role: UserRole;
  };
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface SystemMetrics {
  totalUsers: number;
  activeUsers: number;
  totalStudies: number;
  studiesByStatus: {
    pending: number;
    claimed: number;
    inProgress: number;
    completed: number;
    rebound: number;
    urgent: number;
  };
  averageReportTurnaroundTime: string; // e.g., "2h 30m"
}
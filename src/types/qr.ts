export type UserRole = 'admin_qr' | 'approver' | 'user_unit';

export type HospitalUnit =
  | 'IGD'
  | 'ICU'
  | 'Farmasi'
  | 'Keperawatan'
  | 'FMS/GA'
  | 'Rekam Medis'
  | 'Laboratorium'
  | 'QR';

export const HOSPITAL_UNITS: HospitalUnit[] = [
  'IGD',
  'ICU',
  'Farmasi',
  'Keperawatan',
  'FMS/GA',
  'Rekam Medis',
  'Laboratorium',
  'QR',
];

export type DocumentCategory = 'Kebijakan' | 'Pedoman' | 'Panduan' | 'SPO' | 'SK';

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Kebijakan',
  'Pedoman',
  'Panduan',
  'SPO',
  'SK',
];

export type LifecycleStage =
  | 'draft'
  | 'review'
  | 'approval'
  | 'release'
  | 'evaluation'
  | 'archived';

export type DocumentHealthStatus =
  | 'berlaku'
  | 'mendekati_expired'
  | 'perlu_review'
  | 'expired'
  | 'obsolete'
  | 'dalam_proses';

export type ExpiryAlertWindow = 'H-1 Bulan' | 'H-3 Bulan' | 'H-6 Bulan' | 'Expired' | null;

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  title: string; // e.g., Admin QR, Direktur Medis, Kanit IGD, Kadept Keperawatan, Kadiv Farmasi
  unit: HospitalUnit;
  active: boolean;
  createdAt: string;
}

export interface ControlCopyLogEntry {
  id: string;
  userId: string;
  userName: string;
  userUnit: HospitalUnit;
  action: 'view' | 'download';
  timestamp: string;
}

export interface LifecycleHistoryEntry {
  stage: LifecycleStage;
  actorName: string;
  actorRole: string;
  timestamp: string;
  note: string;
}

export interface HospitalDocument {
  id: string;
  docNumber: string;
  sequenceNumber: number;
  title: string;
  category: DocumentCategory;
  unit: HospitalUnit;
  version: string; // e.g., "v1.0", "v2.0"
  inputType: 'baru' | 'migrasi';
  description: string;
  tags: string[];
  fileName: string;
  fileType: 'PDF' | 'DOCX';
  externalLink?: string;
  createdAt: string;
  effectiveDate: string;
  expiryDate: string;
  lastReviewedAt: string;
  createdBy: string;

  // 6-stage lifecycle state
  stage: LifecycleStage;
  requiresDirectorQr: boolean;
  assignedReviewer: string;
  assignedApproverUnit: string;

  // Approval signatures
  kanitSigned: boolean;
  kanitSignedBy?: string;
  kanitSignedAt?: string;
  kanitSignatureFile?: string;

  directorQrSigned: boolean;
  directorSignedBy?: string;
  directorSignedAt?: string;
  directorQrPayload?: string;

  // Release: Distribution + Socialization
  distributed: boolean;
  controlCopyStampCode?: string;
  ccUnits: HospitalUnit[];
  distributedAt?: string;
  socialized: boolean;
  linkedUmandId?: string;
  socializedAt?: string;

  // Evaluation decision
  obsoleteReason?: string;
  supersededByDocNumber?: string;

  // Control Copy Analytics (Admin QR)
  visitorsCount: number;
  accessLogs: ControlCopyLogEntry[];
  history: LifecycleHistoryEntry[];
  uploadedPdfBase64?: string;
}

export type AuditActionType =
  | 'view'
  | 'preview'
  | 'download'
  | 'create'
  | 'edit'
  | 'review'
  | 'approval'
  | 'release'
  | 'status_change';

export interface DocumentAuditEntry {
  id: string;
  docId: string;
  docNumber: string;
  docTitle: string;
  docUnit: HospitalUnit;
  action: AuditActionType;
  actionLabel: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  actorUnit: HospitalUnit;
  timestamp: string; // YYYY-MM-DD HH:mm
  details: string;
  previousStatus?: string;
  newStatus?: string;
}

export interface UmandRecord {
  id: string;
  eventTitle: string;
  unit: HospitalUnit;
  eventDate: string;
  location: string;
  relatedDocId?: string;
  undanganFile: string;
  materiFile: string;
  absensiFile: string;
  notulenSummary: string;
  dokumentasiFile: string;
  participantCount: number;
  submittedBy: string;
  createdAt: string;
}

export interface AccreditationItem {
  id: string;
  standardCode: string; // e.g., TKRS 1, SKP 6, MFK 4, PKPO 3
  pokja: string;
  requirementTitle: string;
  requiredCategory: DocumentCategory;
  ownerUnit: HospitalUnit;
  linkedDocId?: string;
  notes?: string;
}

export interface QrTraining {
  id: string;
  title: string;
  date: string;
  trainer: string;
  targetUnits: HospitalUnit[];
  materialFile: string;
  status: 'Terjadwal' | 'Selesai';
  participants: number;
  notes: string;
}

export interface EmailReminderLog {
  id: string;
  docId: string;
  docNumber: string;
  docTitle: string;
  unit: HospitalUnit;
  recipientEmail: string;
  alertType: string;
  sentBy: string;
  sentAt: string;
  subject: string;
}

export type MainModule =
  | 'dashboard'
  | 'documents'
  | 'project'
  | 'accounts'
  | 'timesheets'
  | 'audit_log';
export type DocumentSubTab = 'files' | 'smart-search' | 'input' | 'approvals' | 'analytics';
export type ProjectSubTab = 'akreditasi' | 'umand' | 'training';

export interface SmartSearchMatch {
  documentId: string;
  relevanceScore: number;
  reason: string;
}

export interface SmartSearchResponse {
  mode: 'gemini' | 'fallback';
  reason?: string;
  incidentSummary: string;
  quickActions: string[];
  matches: SmartSearchMatch[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

export type NotificationCategory = 'expiry' | 'approval';
export type NotificationSeverity = 'critical' | 'warning' | 'info';

export interface PortalNotification {
  id: string;
  docId: string;
  docNumber: string;
  docTitle: string;
  unit: HospitalUnit;
  category: NotificationCategory;
  severity: NotificationSeverity;
  badgeLabel: string;
  title: string;
  description: string;
  deadlineDate: string;
  daysRemaining: number;
  targetAction: 'approval_queue' | 'document_detail' | 'timesheets';
}

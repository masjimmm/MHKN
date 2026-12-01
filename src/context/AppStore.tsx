import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AccreditationItem,
  AuditActionType,
  DocumentAuditEntry,
  DocumentCategory,
  DocumentSubTab,
  EmailReminderLog,
  HospitalDocument,
  HospitalUnit,
  LifecycleStage,
  MainModule,
  ProjectSubTab,
  QrTraining,
  ToastMessage,
  UmandRecord,
  UserAccount,
  UserRole,
} from '../types/qr';
import {
  createSeedAccreditation,
  createSeedAuditLogs,
  createSeedDocuments,
  createSeedReminders,
  createSeedTrainings,
  createSeedUmands,
  createSeedUsers,
} from '../data/seedData';
import {
  analyzeDocumentHealth,
  applyEvaluationDecision,
  canAccessModule,
  getNextDocumentNumber,
} from '../utils/documentLogic';

const STORAGE_KEY = 'mhkn_qr_portal_state_v2';
const LEGACY_STORAGE_KEY = 'meddoc_qr_portal_state_v1';

interface PersistedState {
  users: UserAccount[];
  documents: HospitalDocument[];
  umands: UmandRecord[];
  accreditation: AccreditationItem[];
  trainings: QrTraining[];
  reminders: EmailReminderLog[];
  auditLogs: DocumentAuditEntry[];
  dismissedNotificationIds: string[];
  readNotificationIds: string[];
  activeUserId: string | null;
}

export interface FilesFilterPreset {
  unit?: HospitalUnit | 'ALL';
  category?: DocumentCategory | 'ALL';
  statusFilter?: 'ALL' | 'berlaku' | 'warning' | 'expired_obsolete' | 'annual_review';
}

interface AppStoreValue {
  users: UserAccount[];
  documents: HospitalDocument[];
  umands: UmandRecord[];
  accreditation: AccreditationItem[];
  trainings: QrTraining[];
  reminders: EmailReminderLog[];
  auditLogs: DocumentAuditEntry[];
  currentUser: UserAccount | null;

  activeModule: MainModule;
  docSubTab: DocumentSubTab;
  projectSubTab: ProjectSubTab;
  filesPreset: FilesFilterPreset;
  focusedDocId: string | null;

  dismissedNotificationIds: string[];
  readNotificationIds: string[];

  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  setActiveModule: (module: MainModule) => void;
  setDocSubTab: (tab: DocumentSubTab) => void;
  setProjectSubTab: (tab: ProjectSubTab) => void;
  setFilesPreset: (preset: FilesFilterPreset) => void;
  jumpToDocuments: (subTab: DocumentSubTab, preset?: FilesFilterPreset) => void;
  jumpToProject: (subTab: ProjectSubTab) => void;
  openDocumentById: (docId: string) => void;
  clearFocusedDoc: () => void;

  dismissNotification: (id: string) => void;
  clearNotifications: (ids: string[]) => void;
  restoreNotifications: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids: string[]) => void;

  loginWithCredentials: (email: string, password: string) => { ok: boolean; error?: string };
  quickLoginRole: (role: UserRole) => void;
  switchUserById: (userId: string) => void;
  logout: () => void;

  createDocument: (input: {
    inputType: 'baru' | 'migrasi';
    category: DocumentCategory;
    unit: HospitalUnit;
    title: string;
    description: string;
    tags: string[];
    manualDocNumber?: string;
    externalLink?: string;
    effectiveDate: string;
    expiryDate: string;
    fileName: string;
    fileType: 'PDF' | 'DOCX';
    uploadedPdfBase64?: string;
    requiresDirectorQr: boolean;
    assignedApproverUnit: string;
  }) => HospitalDocument;

  updateDocument: (
    docId: string,
    updates: {
      title: string;
      description: string;
      expiryDate: string;
    }
  ) => void;

  submitQrReview: (docId: string, approved: boolean, note: string) => void;
  submitApprovalAction: (
    docId: string,
    payload: {
      kanitSignatureFile?: string;
      generateDirectorQr?: boolean;
      finalizeApproval?: boolean;
      note?: string;
    }
  ) => void;
  submitReleaseAction: (
    docId: string,
    payload: {
      ccUnits: HospitalUnit[];
      controlCopyStampCode: string;
      linkedUmandId?: string;
      markDistributed?: boolean;
      markSocialized?: boolean;
    }
  ) => void;
  recordDocumentAccess: (docId: string, action: 'view' | 'preview' | 'download') => void;
  runPeriodicEvaluation: (docId: string, decision: 'revision' | 'obsolete', reason: string) => void;
  markAnnualReviewVerified: (docId: string, note: string) => void;

  createUmand: (input: Omit<UmandRecord, 'id' | 'submittedBy' | 'createdAt'>) => UmandRecord;
  linkAccreditationDocument: (accId: string, docId: string | undefined, notes?: string) => void;
  createTraining: (input: Omit<QrTraining, 'id'>) => void;
  createUserAccount: (input: Omit<UserAccount, 'id' | 'createdAt' | 'active'>) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => void;
  sendReminderEmail: (input: {
    docId: string;
    recipientEmail: string;
    alertType: string;
    subject: string;
  }) => void;
  resetDemoData: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function migrateLegacyBranding(rawJson: string): string {
  return rawJson
    .replace(/rsharapanmedika\.id/g, 'mayapadahospital.com')
    .replace(/RSHM-DIR-QR/g, 'MHKN-DIR-QR')
    .replace(/RS-HM/g, 'MHKN')
    .replace(/RS_HarapanMedika/g, 'MHKN')
    .replace(/RS Harapan Medika/g, 'Mayapada Hospital Kuningan')
    .replace(/MedDoc QR/g, 'QR Portal MHKN');
}

function loadInitialState(): PersistedState {
  try {
    const rawCurrent = window.localStorage.getItem(STORAGE_KEY);
    const rawLegacy = !rawCurrent ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null;
    const raw = rawCurrent ?? (rawLegacy ? migrateLegacyBranding(rawLegacy) : null);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.documents)) {
        return {
          users: parsed.users,
          documents: parsed.documents,
          umands: Array.isArray(parsed.umands) ? parsed.umands : createSeedUmands(),
          accreditation: Array.isArray(parsed.accreditation)
            ? parsed.accreditation
            : createSeedAccreditation(),
          trainings: Array.isArray(parsed.trainings) ? parsed.trainings : createSeedTrainings(),
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : createSeedReminders(),
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : createSeedAuditLogs(),
          dismissedNotificationIds: Array.isArray(parsed.dismissedNotificationIds)
            ? parsed.dismissedNotificationIds
            : [],
          readNotificationIds: Array.isArray(parsed.readNotificationIds)
            ? parsed.readNotificationIds
            : [],
          activeUserId: parsed.activeUserId ?? null,
        };
      }
    }
  } catch {
    // Fallback to clean seed state if localStorage is unavailable or malformed
  }

  return {
    users: createSeedUsers(),
    documents: createSeedDocuments(),
    umands: createSeedUmands(),
    accreditation: createSeedAccreditation(),
    trainings: createSeedTrainings(),
    reminders: createSeedReminders(),
    auditLogs: createSeedAuditLogs(),
    dismissedNotificationIds: [],
    readNotificationIds: [],
    activeUserId: null,
  };
}

const AUDIT_ACTION_LABELS: Record<AuditActionType, string> = {
  view: 'Melihat Dokumen',
  preview: 'Pratinjau PDF',
  download: 'Unduh Salinan',
  create: 'Input Dokumen',
  edit: 'Edit Dokumen',
  review: 'Tinjauan QR',
  approval: 'Persetujuan & TTD',
  release: 'Rilis & Distribusi',
  status_change: 'Perubahan Status',
};

function makeAuditEntry(params: {
  doc: Pick<HospitalDocument, 'id' | 'docNumber' | 'title' | 'unit'>;
  actor: Pick<UserAccount, 'id' | 'name' | 'title' | 'unit'>;
  action: AuditActionType;
  details: string;
  previousStatus?: string;
  newStatus?: string;
  timestamp?: string;
}): DocumentAuditEntry {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    docId: params.doc.id,
    docNumber: params.doc.docNumber,
    docTitle: params.doc.title,
    docUnit: params.doc.unit,
    action: params.action,
    actionLabel: AUDIT_ACTION_LABELS[params.action],
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.title,
    actorUnit: params.actor.unit,
    timestamp: params.timestamp ?? new Date().toISOString().slice(0, 16).replace('T', ' '),
    details: params.details,
    previousStatus: params.previousStatus,
    newStatus: params.newStatus,
  };
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => {
    const loaded = loadInitialState();
    // Support ?autostart=1 for immediate Admin QR view during automated testing
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !loaded.activeUserId) {
        const admin = loaded.users.find((u) => u.role === 'admin_qr');
        if (admin) {
          loaded.activeUserId = admin.id;
        }
      }
    }
    return loaded;
  });

  const [activeModule, setActiveModuleState] = useState<MainModule>('dashboard');
  const [docSubTab, setDocSubTab] = useState<DocumentSubTab>('files');
  const [projectSubTab, setProjectSubTab] = useState<ProjectSubTab>('akreditasi');
  const [filesPreset, setFilesPreset] = useState<FilesFilterPreset>({});
  const [focusedDocId, setFocusedDocId] = useState<string | null>(null);
  const [pendingDeepLinkDocId, setPendingDeepLinkDocId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('doc');
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.activeUserId) ?? null,
    [state.users, state.activeUserId]
  );

  useEffect(() => {
    if (!currentUser || !pendingDeepLinkDocId) return;
    const target = state.documents.find((d) => d.id === pendingDeepLinkDocId);
    if (target) {
      setActiveModuleState('documents');
      setDocSubTab('files');
      setFilesPreset({
        unit: target.unit,
        category: 'ALL',
        statusFilter: 'ALL',
      });
      setFocusedDocId(target.id);
    }
    setPendingDeepLinkDocId(null);
  }, [currentUser, pendingDeepLinkDocId, state.documents]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-1), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const setActiveModule = useCallback(
    (module: MainModule) => {
      if (currentUser && !canAccessModule(currentUser, module)) {
        addToast({
          type: 'warning',
          title: 'Akses Terbatas',
          description: 'Menu ini khusus untuk Admin Departemen QR.',
        });
        return;
      }
      setActiveModuleState(module);
    },
    [currentUser, addToast]
  );

  const jumpToDocuments = useCallback(
    (subTab: DocumentSubTab, preset?: FilesFilterPreset) => {
      setActiveModuleState('documents');
      setDocSubTab(subTab);
      if (preset) {
        setFilesPreset(preset);
      }
    },
    []
  );

  const jumpToProject = useCallback((subTab: ProjectSubTab) => {
    setActiveModuleState('project');
    setProjectSubTab(subTab);
  }, []);

  const clearFocusedDoc = useCallback(() => {
    setFocusedDocId(null);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      dismissedNotificationIds: prev.dismissedNotificationIds.includes(id)
        ? prev.dismissedNotificationIds
        : [...prev.dismissedNotificationIds, id],
    }));
  }, []);

  const clearNotifications = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setState((prev) => ({
        ...prev,
        dismissedNotificationIds: Array.from(new Set([...prev.dismissedNotificationIds, ...ids])),
      }));
      addToast({
        type: 'info',
        title: `${ids.length} Peringatan Dibersihkan`,
        description: 'Anda dapat memulihkan peringatan kapan saja dari panel notifikasi.',
      });
    },
    [addToast]
  );

  const restoreNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      dismissedNotificationIds: [],
      readNotificationIds: [],
    }));
    addToast({
      type: 'info',
      title: 'Semua Peringatan Dipulihkan',
      description: 'Daftar peringatan kedaluwarsa dan approval aktif ditampilkan kembali.',
    });
  }, [addToast]);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      readNotificationIds: prev.readNotificationIds.includes(id)
        ? prev.readNotificationIds
        : [...prev.readNotificationIds, id],
    }));
  }, []);

  const markAllNotificationsRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setState((prev) => ({
      ...prev,
      readNotificationIds: Array.from(new Set([...prev.readNotificationIds, ...ids])),
    }));
  }, []);

  const loginWithCredentials = useCallback(
    (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      const found = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!found) {
        return { ok: false, error: 'Akun email tidak terdaftar. Hubungi Admin QR untuk pembuatan akun.' };
      }
      if (!found.active) {
        return { ok: false, error: 'Akun Anda sedang dinonaktifkan oleh Admin QR.' };
      }
      if (found.password !== password) {
        return { ok: false, error: 'Kata sandi salah. Silakan periksa kembali.' };
      }
      setState((prev) => ({ ...prev, activeUserId: found.id }));
      setActiveModuleState('dashboard');
      addToast({
        type: 'success',
        title: `Selamat datang, ${found.name}`,
        description: `Masuk sebagai ${found.title} (${found.unit})`,
      });
      return { ok: true };
    },
    [state.users, addToast]
  );

  const quickLoginRole = useCallback(
    (role: UserRole) => {
      const target =
        role === 'admin_qr'
          ? state.users.find((u) => u.role === 'admin_qr' && u.active)
          : role === 'approver'
          ? state.users.find((u) => u.role === 'approver' && u.active)
          : state.users.find((u) => u.role === 'user_unit' && u.unit === 'IGD' && u.active) ??
            state.users.find((u) => u.role === 'user_unit' && u.active);

      if (!target) return;
      const wasLoggedOut = !state.activeUserId;
      setState((prev) => ({ ...prev, activeUserId: target.id }));
      if (wasLoggedOut || !canAccessModule(target, activeModule)) {
        setActiveModuleState('dashboard');
      }
      addToast({
        type: 'success',
        title: `Masuk sebagai ${target.title}`,
        description: `${target.name} · Unit ${target.unit}`,
      });
    },
    [state.users, state.activeUserId, activeModule, addToast]
  );

  const switchUserById = useCallback(
    (userId: string) => {
      const target = state.users.find((u) => u.id === userId && u.active);
      if (!target) return;
      setState((prev) => ({ ...prev, activeUserId: target.id }));
      if (!canAccessModule(target, activeModule)) {
        setActiveModuleState('dashboard');
      }
      addToast({
        type: 'info',
        title: `Peran dialihkan ke ${target.title}`,
        description: `${target.name} · Unit ${target.unit}`,
      });
    },
    [state.users, activeModule, addToast]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, activeUserId: null }));
    setActiveModuleState('dashboard');
    addToast({
      type: 'info',
      title: 'Berhasil keluar',
      description: 'Sesi Anda telah diakhiri dengan aman.',
    });
  }, [addToast]);

  const createDocument: AppStoreValue['createDocument'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const year = new Date(input.effectiveDate || nowIso).getFullYear();
      const { docNumber, sequenceNumber } = getNextDocumentNumber(
        state.documents,
        input.category,
        input.unit,
        year,
        input.manualDocNumber
      );

      const actorName = currentUser?.name ?? 'Admin QR';
      const actorTitle = currentUser?.title ?? 'Admin QR';

      const newDoc: HospitalDocument = {
        id: `doc-${Date.now()}`,
        docNumber,
        sequenceNumber,
        title: input.title.trim(),
        category: input.category,
        unit: input.unit,
        version: 'v1.0',
        inputType: input.inputType,
        description: input.description.trim(),
        tags: input.tags.filter(Boolean),
        fileName: input.fileName,
        fileType: input.fileType,
        uploadedPdfBase64: input.uploadedPdfBase64,
        externalLink: input.externalLink?.trim() || undefined,
        createdAt: nowIso.slice(0, 10),
        effectiveDate: input.effectiveDate,
        expiryDate: input.expiryDate,
        lastReviewedAt: input.effectiveDate,
        createdBy: actorName,
        stage: 'review',
        requiresDirectorQr: input.requiresDirectorQr,
        assignedReviewer: 'dr. Hendra Wijaya, MARS',
        assignedApproverUnit: input.assignedApproverUnit,
        kanitSigned: false,
        directorQrSigned: false,
        distributed: false,
        ccUnits: [input.unit, 'QR'],
        socialized: false,
        visitorsCount: 1,
        accessLogs: [],
        history: [
          {
            stage: 'draft',
            actorName,
            actorRole: actorTitle,
            timestamp: nowIso.slice(0, 16).replace('T', ' '),
            note:
              input.inputType === 'migrasi'
                ? `Migrasi dokumen lama (${docNumber}) diunggah dan dikirim ke antrean Review QR.`
                : `Dokumen baru (${docNumber}) dibuat dan dikirim otomatis ke tahap Review QR.`,
          },
        ],
      };

      const auditEntry = makeAuditEntry({
        doc: newDoc,
        actor: currentUser ?? {
          id: 'system',
          name: actorName,
          title: actorTitle,
          unit: input.unit,
        },
        action: 'create',
        timestamp: nowIso.slice(0, 16).replace('T', ' '),
        previousStatus: 'Baru',
        newStatus: 'Tinjauan QR',
        details:
          input.inputType === 'migrasi'
            ? `Migrasi dokumen lama (${docNumber}) diunggah dan dikirim ke antrean Tinjauan QR.`
            : `Dokumen baru (${docNumber}) dibuat dan masuk tahap Tinjauan QR.`,
      });

      setState((prev) => ({
        ...prev,
        documents: [newDoc, ...prev.documents],
        auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 250),
      }));

      addToast({
        type: 'success',
        title: 'Dokumen Masuk Antrean Review QR',
        description: `${newDoc.docNumber} — ${newDoc.title}`,
      });

      return newDoc;
    },
    [state.documents, currentUser, addToast]
  );

  const updateDocument: AppStoreValue['updateDocument'] = useCallback(
    (docId, updates) => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        if (!target) return prev;
        const cleanTitle = updates.title.trim() || target.title;
        const cleanDesc = updates.description.trim() || target.description;
        const cleanExpiry = updates.expiryDate || target.expiryDate;

        const updatedDoc: HospitalDocument = {
          ...target,
          title: cleanTitle,
          description: cleanDesc,
          expiryDate: cleanExpiry,
          history: [
            ...target.history,
            {
              stage: target.stage,
              actorName: currentUser.name,
              actorRole: currentUser.title,
              timestamp: nowLabel,
              note: `Metadata dokumen diperbarui (Judul / Deskripsi / Masa Berlaku hingga ${cleanExpiry}).`,
            },
          ],
        };

        const auditEntry = makeAuditEntry({
          doc: updatedDoc,
          actor: currentUser,
          action: 'edit',
          timestamp: nowLabel,
          details: `Pembaruan informasi dokumen (${updatedDoc.docNumber}): masa berlaku ${cleanExpiry}.`,
        });

        return {
          ...prev,
          documents: prev.documents.map((d) => (d.id === docId ? updatedDoc : d)),
          auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 250),
        };
      });

      addToast({
        type: 'success',
        title: 'Informasi Dokumen Diperbarui',
        description: 'Perubahan tersimpan dan tercatat otomatis pada Document Audit Log.',
      });
    },
    [currentUser, addToast]
  );

  const submitQrReview = useCallback(
    (docId: string, approved: boolean, note: string) => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        const auditEntry = target
          ? makeAuditEntry({
              doc: target,
              actor: currentUser,
              action: 'review',
              timestamp: nowLabel,
              previousStatus: 'Tinjauan QR',
              newStatus: approved ? 'Menunggu Approval' : 'Draft',
              details: approved
                ? note.trim() || 'Lolos tinjauan QR dan diteruskan ke Waiting for Approval.'
                : `Dikembalikan ke Draft unit: ${note.trim() || 'Perlu penyesuaian format.'}`,
            })
          : null;

        return {
          ...prev,
          documents: prev.documents.map((doc) => {
            if (doc.id !== docId) return doc;
            if (approved) {
              return {
                ...doc,
                stage: 'approval',
                history: [
                  ...doc.history,
                  {
                    stage: 'review',
                    actorName: currentUser.name,
                    actorRole: currentUser.title,
                    timestamp: nowLabel,
                    note: note.trim() || 'Tinjauan QR selesai — diteruskan ke Waiting for Approval.',
                  },
                ],
              };
            }
            return {
              ...doc,
              stage: 'draft',
              history: [
                ...doc.history,
                {
                  stage: 'draft',
                  actorName: currentUser.name,
                  actorRole: currentUser.title,
                  timestamp: nowLabel,
                  note: `Dikembalikan ke Unit untuk perbaikan: ${note.trim() || 'Perlu penyesuaian format.'}`,
                },
              ],
            };
          }),
          auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs].slice(0, 250) : prev.auditLogs,
        };
      });

      addToast({
        type: approved ? 'success' : 'warning',
        title: approved ? 'Lolos Tinjauan QR' : 'Dokumen Dikembalikan ke Draft',
        description: approved
          ? 'Dokumen naik ke tahap Waiting for Approval.'
          : 'Catatan revisi telah dikirim ke unit pemilik.',
      });
    },
    [currentUser, addToast]
  );

  const submitApprovalAction: AppStoreValue['submitApprovalAction'] = useCallback(
    (docId, payload) => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');

      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        let auditEntry: DocumentAuditEntry | null = null;

        const nextDocuments = prev.documents.map((doc) => {
          if (doc.id !== docId) return doc;

          const kanitSigned = payload.kanitSignatureFile ? true : doc.kanitSigned;
          const kanitSignatureFile = payload.kanitSignatureFile ?? doc.kanitSignatureFile;
          const kanitSignedBy = payload.kanitSignatureFile ? currentUser.name : doc.kanitSignedBy;
          const kanitSignedAt = payload.kanitSignatureFile ? nowLabel : doc.kanitSignedAt;

          const directorQrSigned = payload.generateDirectorQr ? true : doc.directorQrSigned;
          const directorSignedBy = payload.generateDirectorQr
            ? 'dr. Sari Kusumawardani, Sp.PD, MARS'
            : doc.directorSignedBy;
          const directorSignedAt = payload.generateDirectorQr ? nowLabel : doc.directorSignedAt;
          const directorQrPayload = payload.generateDirectorQr
            ? `MHKN-DIR-QR|${doc.docNumber}|${doc.version}|${nowLabel}`
            : doc.directorQrPayload;

          const readyToRelease =
            payload.finalizeApproval &&
            kanitSigned &&
            (!doc.requiresDirectorQr || directorQrSigned);

          const nextStage = readyToRelease ? 'release' : doc.stage;
          const historyEntries = [...doc.history];
          if (payload.kanitSignatureFile) {
            historyEntries.push({
              stage: 'approval',
              actorName: currentUser.name,
              actorRole: currentUser.title,
              timestamp: nowLabel,
              note: `Scan TTD manual Kanit/Kadept diunggah (${payload.kanitSignatureFile}).`,
            });
          }
          if (payload.generateDirectorQr) {
            historyEntries.push({
              stage: 'approval',
              actorName: directorSignedBy ?? currentUser.name,
              actorRole: 'Direktur Rumah Sakit',
              timestamp: nowLabel,
              note: 'TTD Barcode QR Direktur diterbitkan & diverifikasi.',
            });
          }
          if (readyToRelease) {
            historyEntries.push({
              stage: 'release',
              actorName: currentUser.name,
              actorRole: currentUser.title,
              timestamp: nowLabel,
              note:
                payload.note?.trim() ||
                'Persetujuan lengkap. Masuk tahap Distribusi Control Copy & Sosialisasi UMAND.',
            });
          }

          const detailText = readyToRelease
            ? payload.note?.trim() || 'Persetujuan final selesai. Dokumen masuk tahap Distribusi & Sosialisasi.'
            : payload.generateDirectorQr
            ? 'TTD Barcode QR Direktur diterbitkan & diverifikasi.'
            : `Scan TTD manual Kanit/Kadept diunggah (${payload.kanitSignatureFile}).`;

          auditEntry = makeAuditEntry({
            doc,
            actor: currentUser,
            action: 'approval',
            timestamp: nowLabel,
            previousStatus: readyToRelease ? 'Menunggu Approval' : undefined,
            newStatus: readyToRelease ? 'Distribusi & Sosialisasi' : undefined,
            details: detailText,
          });

          return {
            ...doc,
            stage: nextStage,
            kanitSigned,
            kanitSignatureFile,
            kanitSignedBy,
            kanitSignedAt,
            directorQrSigned,
            directorSignedBy,
            directorSignedAt,
            directorQrPayload,
            history: historyEntries,
          };
        });

        return {
          ...prev,
          documents: nextDocuments,
          auditLogs: target && auditEntry ? [auditEntry, ...prev.auditLogs].slice(0, 250) : prev.auditLogs,
        };
      });

      addToast({
        type: 'success',
        title: payload.finalizeApproval
          ? 'Persetujuan Selesai — Siap Distribusi'
          : payload.generateDirectorQr
          ? 'TTD Barcode QR Direktur Diterbitkan'
          : 'Scan TTD Kanit/Kadept Tersimpan',
        description: 'Status siklus hidup dokumen diperbarui secara real-time.',
      });
    },
    [currentUser, addToast]
  );

  const submitReleaseAction: AppStoreValue['submitReleaseAction'] = useCallback(
    (docId, payload) => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');

      setState((prev) => {
        let auditEntry: DocumentAuditEntry | null = null;

        const nextDocuments = prev.documents.map((doc) => {
          if (doc.id !== docId) return doc;
          const distributed = payload.markDistributed ? true : doc.distributed;
          const socialized = payload.markSocialized ? true : doc.socialized;
          const fullyReleased = distributed && socialized;
          const nextStage: LifecycleStage = fullyReleased ? 'evaluation' : 'release';

          auditEntry = makeAuditEntry({
            doc,
            actor: currentUser,
            action: 'release',
            timestamp: nowLabel,
            previousStatus: fullyReleased ? 'Distribusi & Sosialisasi' : undefined,
            newStatus: fullyReleased ? 'Berlaku (Aktif)' : undefined,
            details: fullyReleased
              ? `Distribusi Control Copy (${payload.controlCopyStampCode}) & Sosialisasi UMAND selesai. CC: ${(payload.ccUnits.length > 0 ? payload.ccUnits : doc.ccUnits).join(', ')}.`
              : 'Progres distribusi/sosialisasi dokumen diperbarui oleh Tim QR.',
          });

          return {
            ...doc,
            distributed,
            ccUnits: payload.ccUnits.length > 0 ? payload.ccUnits : doc.ccUnits,
            controlCopyStampCode: payload.controlCopyStampCode || doc.controlCopyStampCode,
            distributedAt: payload.markDistributed ? nowLabel : doc.distributedAt,
            socialized,
            linkedUmandId: payload.linkedUmandId ?? doc.linkedUmandId,
            socializedAt: payload.markSocialized ? nowLabel : doc.socializedAt,
            stage: nextStage,
            lastReviewedAt: fullyReleased ? nowLabel.slice(0, 10) : doc.lastReviewedAt,
            history: [
              ...doc.history,
              {
                stage: nextStage,
                actorName: currentUser.name,
                actorRole: currentUser.title,
                timestamp: nowLabel,
                note: fullyReleased
                  ? `Distribusi Control Copy (${payload.controlCopyStampCode}) & Sosialisasi UMAND selesai. Dokumen resmi BERLAKU.`
                  : 'Progres distribusi/sosialisasi dokumen diperbarui oleh Tim QR.',
              },
            ],
          };
        });

        return {
          ...prev,
          documents: nextDocuments,
          auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs].slice(0, 250) : prev.auditLogs,
        };
      });

      addToast({
        type: 'success',
        title:
          payload.markDistributed && payload.markSocialized
            ? 'Dokumen Resmi Berlaku (Aktif)'
            : 'Tahap Rilis Diperbarui',
        description:
          payload.markDistributed && payload.markSocialized
            ? 'Dokumen telah terdistribusi dengan stempel Control Copy dan terhubung bukti UMAND.'
            : 'Pastikan distribusi & sosialisasi UMAND keduanya selesai untuk mengaktifkan dokumen.',
      });
    },
    [currentUser, addToast]
  );

  const recordDocumentAccess = useCallback(
    (docId: string, action: 'view' | 'preview' | 'download') => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        if (!target) return prev;

        const controlCopyAction: 'view' | 'download' = action === 'download' ? 'download' : 'view';
        const auditDetails =
          action === 'download'
            ? `Mengunduh salinan terkendali ${target.docNumber} (${target.version}).`
            : action === 'preview'
            ? `Membuka pratinjau PDF in-browser untuk ${target.docNumber} (${target.fileName}).`
            : `Membuka detail dokumen ${target.docNumber} pada direktori Unit ${target.unit}.`;

        const auditEntry = makeAuditEntry({
          doc: target,
          actor: currentUser,
          action,
          timestamp: nowLabel,
          details: auditDetails,
        });

        return {
          ...prev,
          documents: prev.documents.map((doc) => {
            if (doc.id !== docId) return doc;
            return {
              ...doc,
              visitorsCount: action === 'download' ? doc.visitorsCount : doc.visitorsCount + 1,
              accessLogs: [
                {
                  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  userId: currentUser.id,
                  userName: currentUser.name,
                  userUnit: currentUser.unit,
                  action: controlCopyAction,
                  timestamp: nowLabel,
                },
                ...doc.accessLogs,
              ].slice(0, 40),
            };
          }),
          auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 250),
        };
      });
    },
    [currentUser]
  );

  const runPeriodicEvaluation = useCallback(
    (docId: string, decision: 'revision' | 'obsolete', reason: string) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const nowLabel = nowIso.slice(0, 16).replace('T', ' ');
      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        let auditEntry: DocumentAuditEntry | null = null;

        const nextDocuments = prev.documents.map((doc) => {
          if (doc.id !== docId) return doc;
          const prevLabel = analyzeDocumentHealth(doc).statusLabel;
          const updated = applyEvaluationDecision(doc, decision, currentUser, reason, nowIso);
          auditEntry = makeAuditEntry({
            doc: updated,
            actor: currentUser,
            action: 'status_change',
            timestamp: nowLabel,
            previousStatus: prevLabel,
            newStatus:
              decision === 'revision'
                ? `Revisi ${updated.version} · Tinjauan QR`
                : 'Obsolete / Arsip',
            details:
              decision === 'revision'
                ? `Revisi / Renewal ke ${updated.version}: ${reason.trim() || 'Pembaruan berkala sesuai regulasi.'}`
                : `Dokumen diarsipkan (Obsolete): ${reason.trim() || 'Tidak lagi berlaku.'}`,
          });
          return updated;
        });

        return {
          ...prev,
          documents: nextDocuments,
          auditLogs: target && auditEntry ? [auditEntry, ...prev.auditLogs].slice(0, 250) : prev.auditLogs,
        };
      });

      addToast({
        type: decision === 'revision' ? 'success' : 'warning',
        title:
          decision === 'revision'
            ? 'Revisi / Renewal Dimulai'
            : 'Dokumen Dipindahkan ke Obsolete / Arsip',
        description:
          decision === 'revision'
            ? 'Versi dokumen dinaikkan dan masuk kembali ke antrean Review QR.'
            : 'Dokumen ditandai usang dan tidak berlaku lagi untuk layanan klinis.',
      });
    },
    [currentUser, addToast]
  );

  const markAnnualReviewVerified = useCallback(
    (docId: string, note: string) => {
      if (!currentUser) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const today = nowLabel.slice(0, 10);
      setState((prev) => {
        const target = prev.documents.find((d) => d.id === docId);
        const auditEntry = target
          ? makeAuditEntry({
              doc: target,
              actor: currentUser,
              action: 'status_change',
              timestamp: nowLabel,
              previousStatus: analyzeDocumentHealth(target).statusLabel,
              newStatus: 'Berlaku (Aktif)',
              details: `Verifikasi Review Tahunan selesai: ${note.trim() || 'Masih relevan dengan regulasi berjalan.'}`,
            })
          : null;

        return {
          ...prev,
          documents: prev.documents.map((doc) => {
            if (doc.id !== docId) return doc;
            return {
              ...doc,
              lastReviewedAt: today,
              history: [
                ...doc.history,
                {
                  stage: 'evaluation',
                  actorName: currentUser.name,
                  actorRole: currentUser.title,
                  timestamp: today,
                  note: `Review Tahunan selesai (tanpa perubahan isi): ${note.trim() || 'Masih relevan dengan regulasi berjalan.'}`,
                },
              ],
            };
          }),
          auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs].slice(0, 250) : prev.auditLogs,
        };
      });
      addToast({
        type: 'success',
        title: 'Review Tahunan Tercatat',
        description: 'Jadwal evaluasi berkala berikutnya diperbarui untuk 1 tahun ke depan.',
      });
    },
    [currentUser, addToast]
  );

  const createUmand: AppStoreValue['createUmand'] = useCallback(
    (input) => {
      const today = new Date().toISOString().slice(0, 10);
      const record: UmandRecord = {
        ...input,
        id: `umd-${Date.now()}`,
        submittedBy: currentUser?.name ?? 'User Unit',
        createdAt: today,
      };
      setState((prev) => ({
        ...prev,
        umands: [record, ...prev.umands],
      }));
      addToast({
        type: 'success',
        title: 'UMAND Berhasil Disimpan',
        description: `${record.eventTitle} (${record.unit}) tercatat di portal kegiatan.`,
      });
      return record;
    },
    [currentUser, addToast]
  );

  const linkAccreditationDocument = useCallback(
    (accId: string, docId: string | undefined, notes?: string) => {
      setState((prev) => ({
        ...prev,
        accreditation: prev.accreditation.map((item) =>
          item.id === accId ? { ...item, linkedDocId: docId || undefined, notes: notes ?? item.notes } : item
        ),
      }));
      addToast({
        type: 'success',
        title: 'Checklist Akreditasi Diperbarui',
        description: docId
          ? 'Dokumen resmi telah ditautkan ke standar akreditasi.'
          : 'Tautan dokumen dilepas dari standar akreditasi.',
      });
    },
    [addToast]
  );

  const createTraining = useCallback(
    (input: Omit<QrTraining, 'id'>) => {
      const training: QrTraining = {
        ...input,
        id: `trn-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        trainings: [training, ...prev.trainings],
      }));
      addToast({
        type: 'success',
        title: 'Jadwal Training QR Ditambahkan',
        description: `${training.title} (${training.date})`,
      });
    },
    [addToast]
  );

  const createUserAccount: AppStoreValue['createUserAccount'] = useCallback(
    (input) => {
      const normalized = input.email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'Email karyawan sudah terdaftar pada sistem.' };
      }
      const newAccount: UserAccount = {
        ...input,
        email: normalized,
        id: `usr-${Date.now()}`,
        active: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        users: [newAccount, ...prev.users],
      }));
      addToast({
        type: 'success',
        title: 'Akun Karyawan Dibuat',
        description: `${newAccount.name} (${newAccount.title}) siap langsung login.`,
      });
      return { ok: true };
    },
    [state.users, addToast]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      if (currentUser?.id === userId) {
        addToast({
          type: 'warning',
          title: 'Tidak Dapat Menonaktifkan Akun Sendiri',
          description: 'Anda sedang login menggunakan akun ini.',
        });
        return;
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
      }));
      addToast({
        type: 'info',
        title: 'Status Akun Diperbarui',
        description: 'Perubahan hak akses login langsung berlaku.',
      });
    },
    [currentUser, addToast]
  );

  const sendReminderEmail: AppStoreValue['sendReminderEmail'] = useCallback(
    (input) => {
      const doc = state.documents.find((d) => d.id === input.docId);
      if (!doc) return;
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const log: EmailReminderLog = {
        id: `rem-${Date.now()}`,
        docId: doc.id,
        docNumber: doc.docNumber,
        docTitle: doc.title,
        unit: doc.unit,
        recipientEmail: input.recipientEmail,
        alertType: input.alertType,
        sentBy: currentUser?.name ?? 'Admin QR',
        sentAt: nowLabel,
        subject: input.subject,
      };
      setState((prev) => ({
        ...prev,
        reminders: [log, ...prev.reminders],
      }));
      addToast({
        type: 'success',
        title: 'Reminder Email Terkirim',
        description: `Notifikasi dikirim ke ${input.recipientEmail} dan tercatat di log.`,
      });
    },
    [state.documents, currentUser, addToast]
  );

  const openDocumentById = useCallback(
    (docId: string) => {
      const target = state.documents.find((d) => d.id === docId);
      if (!target) return;
      recordDocumentAccess(docId, 'view');
      setActiveModuleState('documents');
      setDocSubTab('files');
      setFilesPreset({
        unit: target.unit,
        category: 'ALL',
        statusFilter: 'ALL',
      });
      setFocusedDocId(docId);
    },
    [state.documents, recordDocumentAccess]
  );

  const resetDemoData = useCallback(() => {
    const fresh: PersistedState = {
      users: createSeedUsers(),
      documents: createSeedDocuments(),
      umands: createSeedUmands(),
      accreditation: createSeedAccreditation(),
      trainings: createSeedTrainings(),
      reminders: createSeedReminders(),
      auditLogs: createSeedAuditLogs(),
      dismissedNotificationIds: [],
      readNotificationIds: [],
      activeUserId: currentUser?.id ?? null,
    };
    setState(fresh);
    addToast({
      type: 'info',
      title: 'Data Simulasi Direset',
      description:
        'Seluruh dokumen dan log dikembalikan ke data awal Mayapada Hospital Kuningan (MHKN).',
    });
  }, [currentUser, addToast]);

  const value: AppStoreValue = {
    users: state.users,
    documents: state.documents,
    umands: state.umands,
    accreditation: state.accreditation,
    trainings: state.trainings,
    reminders: state.reminders,
    auditLogs: state.auditLogs,
    dismissedNotificationIds: state.dismissedNotificationIds,
    readNotificationIds: state.readNotificationIds,
    currentUser,
    activeModule,
    docSubTab,
    projectSubTab,
    filesPreset,
    focusedDocId,
    toasts,
    addToast,
    dismissToast,
    setActiveModule,
    setDocSubTab,
    setProjectSubTab,
    setFilesPreset,
    jumpToDocuments,
    jumpToProject,
    openDocumentById,
    clearFocusedDoc,
    dismissNotification,
    clearNotifications,
    restoreNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    loginWithCredentials,
    quickLoginRole,
    switchUserById,
    logout,
    createDocument,
    updateDocument,
    submitQrReview,
    submitApprovalAction,
    submitReleaseAction,
    recordDocumentAccess,
    runPeriodicEvaluation,
    markAnnualReviewVerified,
    createUmand,
    linkAccreditationDocument,
    createTraining,
    createUserAccount,
    toggleUserActive,
    sendReminderEmail,
    resetDemoData,
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}

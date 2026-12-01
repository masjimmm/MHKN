import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDocumentHealth,
  applyEvaluationDecision,
  buildControlledDocumentUrl,
  buildDepartmentActivity12m,
  buildMonthlyUsageTrends,
  buildPortalNotifications,
  canAccessModule,
  canEditUnit,
  canViewControlCopyAnalytics,
  filterAuditLogs,
  generateQrMatrix,
  getNextDocumentNumber,
  incrementVersion,
  searchGlobalEntities,
  semanticIncidentSearch,
} from './documentLogic';
import { buildMonthlyReportJson } from './pdfService';
import {
  buildAuditLogsExcelWorkbook,
  buildDocumentsExcelWorkbook,
} from './excelService';
import type {
  AccreditationItem,
  DocumentAuditEntry,
  HospitalDocument,
  QrTraining,
  UmandRecord,
  UserAccount,
} from '../types/qr';

const refDate = new Date('2026-11-26T00:00:00.000Z');

const sampleDoc = (overrides: Partial<HospitalDocument> = {}): HospitalDocument => ({
  id: 'doc-1',
  docNumber: '005/SPO/IGD/MHKN/2025',
  sequenceNumber: 5,
  title: 'SPO Penanganan Pasien Risiko Jatuh di IGD',
  category: 'SPO',
  unit: 'IGD',
  version: 'v1.0',
  inputType: 'baru',
  description: 'Prosedur asesmen dan tindakan segera jika terjadi insiden pasien jatuh.',
  tags: ['pasien jatuh', 'risiko jatuh', 'skp 6', 'igd'],
  fileName: 'SPO_Pasien_Jatuh_IGD.pdf',
  fileType: 'PDF',
  createdAt: '2025-01-10',
  effectiveDate: '2025-01-15',
  expiryDate: '2028-01-15',
  lastReviewedAt: '2026-06-01',
  createdBy: 'Ns. Ratna Dewi, S.Kep',
  stage: 'evaluation',
  requiresDirectorQr: true,
  assignedReviewer: 'dr. Hendra Wijaya, MARS',
  assignedApproverUnit: 'Kanit IGD',
  kanitSigned: true,
  directorQrSigned: true,
  distributed: true,
  ccUnits: ['IGD', 'Keperawatan'],
  socialized: true,
  visitorsCount: 12,
  accessLogs: [],
  history: [],
  ...overrides,
});

const adminUser: UserAccount = {
  id: 'u-admin',
  name: 'dr. Hendra Wijaya',
  email: 'qr.admin@mayapadahospital.com',
  password: 'demo',
  role: 'admin_qr',
  title: 'Admin QR',
  unit: 'QR',
  active: true,
  createdAt: '2025-01-01',
};

const unitUser: UserAccount = {
  id: 'u-igd',
  name: 'Ns. Ratna Dewi',
  email: 'kanit.igd@mayapadahospital.com',
  password: 'demo',
  role: 'user_unit',
  title: 'Kanit IGD',
  unit: 'IGD',
  active: true,
  createdAt: '2025-01-01',
};

test('analyzeDocumentHealth classifies active, H-6, H-3, H-1, annual review, expired, and obsolete correctly', () => {
  const active = analyzeDocumentHealth(sampleDoc({ expiryDate: '2028-06-01', lastReviewedAt: '2026-08-01' }), refDate);
  assert.equal(active.status, 'berlaku');
  assert.equal(active.colorTone, 'green');
  assert.equal(active.expiryWindow, null);
  assert.equal(active.annualReviewDue, false);

  const h6 = analyzeDocumentHealth(sampleDoc({ expiryDate: '2027-04-20', lastReviewedAt: '2026-08-01' }), refDate);
  assert.equal(h6.status, 'mendekati_expired');
  assert.equal(h6.expiryWindow, 'H-6 Bulan');
  assert.equal(h6.colorTone, 'amber');

  const h3 = analyzeDocumentHealth(sampleDoc({ expiryDate: '2027-01-30', lastReviewedAt: '2026-08-01' }), refDate);
  assert.equal(h3.status, 'mendekati_expired');
  assert.equal(h3.expiryWindow, 'H-3 Bulan');

  const h1 = analyzeDocumentHealth(sampleDoc({ expiryDate: '2026-12-15', lastReviewedAt: '2026-08-01' }), refDate);
  assert.equal(h1.status, 'mendekati_expired');
  assert.equal(h1.expiryWindow, 'H-1 Bulan');

  const annual = analyzeDocumentHealth(sampleDoc({ expiryDate: '2028-09-01', lastReviewedAt: '2025-10-01' }), refDate);
  assert.equal(annual.status, 'perlu_review');
  assert.equal(annual.annualReviewDue, true);
  assert.equal(annual.colorTone, 'amber');

  const expired = analyzeDocumentHealth(sampleDoc({ expiryDate: '2026-10-01' }), refDate);
  assert.equal(expired.status, 'expired');
  assert.equal(expired.colorTone, 'red');

  const obsolete = analyzeDocumentHealth(sampleDoc({ stage: 'archived' }), refDate);
  assert.equal(obsolete.status, 'obsolete');
  assert.equal(obsolete.colorTone, 'red');
});

test('getNextDocumentNumber continues sequence automatically even after manual migrated document numbers', () => {
  const existing = [
    sampleDoc({ id: '1', category: 'SPO', unit: 'IGD', docNumber: '005/SPO/IGD/MHKN/2025', sequenceNumber: 5 }),
    sampleDoc({ id: '2', category: 'SPO', unit: 'IGD', docNumber: '042/SPO/IGD/MHKN/2024', sequenceNumber: 42 }),
  ];

  const nextAuto = getNextDocumentNumber(existing, 'SPO', 'IGD', 2026);
  assert.equal(nextAuto.sequenceNumber, 43);
  assert.equal(nextAuto.docNumber, '043/SPO/IGD/MHKN/2026');

  const manual = getNextDocumentNumber(existing, 'SPO', 'IGD', 2026, '108/SPO/IGD/MHKN/2023');
  assert.equal(manual.sequenceNumber, 108);
  assert.equal(manual.docNumber, '108/SPO/IGD/MHKN/2023');

  const afterManual = getNextDocumentNumber(
    [...existing, sampleDoc({ id: '3', docNumber: manual.docNumber, sequenceNumber: manual.sequenceNumber })],
    'SPO',
    'IGD',
    2026
  );
  assert.equal(afterManual.sequenceNumber, 109);
  assert.equal(afterManual.docNumber, '109/SPO/IGD/MHKN/2026');
});

test('RBAC enforces own-unit edit vs other-unit view-only and Admin QR exclusive modules', () => {
  assert.equal(canAccessModule(adminUser, 'accounts'), true);
  assert.equal(canAccessModule(adminUser, 'timesheets'), true);
  assert.equal(canAccessModule(adminUser, 'audit_log'), true);
  assert.equal(canViewControlCopyAnalytics(adminUser), true);

  assert.equal(canAccessModule(unitUser, 'dashboard'), true);
  assert.equal(canAccessModule(unitUser, 'documents'), true);
  assert.equal(canAccessModule(unitUser, 'project'), true);
  assert.equal(canAccessModule(unitUser, 'accounts'), false);
  assert.equal(canAccessModule(unitUser, 'timesheets'), false);
  assert.equal(canAccessModule(unitUser, 'audit_log'), false);
  assert.equal(canViewControlCopyAnalytics(unitUser), false);

  assert.equal(canEditUnit(unitUser, 'IGD'), true);
  assert.equal(canEditUnit(unitUser, 'ICU'), false);
  assert.equal(canEditUnit(adminUser, 'ICU'), true);
});

test('applyEvaluationDecision handles Revision/Renewal version bump and Obsolete archival', () => {
  assert.equal(incrementVersion('v1.0'), 'v2.0');
  assert.equal(incrementVersion('v2.3'), 'v3.0');

  const base = sampleDoc({ version: 'v1.0', stage: 'evaluation' });
  const revised = applyEvaluationDecision(base, 'revision', adminUser, 'Update regulasi Kemenkes', '2026-11-26T08:00:00.000Z');
  assert.equal(revised.version, 'v2.0');
  assert.equal(revised.stage, 'review');
  assert.equal(revised.kanitSigned, false);
  assert.equal(revised.directorQrSigned, false);
  assert.equal(revised.history.length, 1);

  const archived = applyEvaluationDecision(base, 'obsolete', adminUser, 'Digabung ke SPO baru', '2026-11-26T08:00:00.000Z');
  assert.equal(archived.stage, 'archived');
  assert.ok(archived.obsoleteReason?.includes('Digabung'));
});

test('semanticIncidentSearch finds relevant documents and quick actions for clinical incidents', () => {
  const docs = [
    sampleDoc({ id: 'd-fall', title: 'SPO Pencegahan dan Penanganan Pasien Jatuh', tags: ['pasien jatuh', 'risiko jatuh'] }),
    sampleDoc({ id: 'd-power', unit: 'FMS/GA', title: 'SPO Kedaruratan Listrik Padam dan Aktivasi Genset', tags: ['listrik padam', 'genset', 'ups'] }),
  ];

  const fallRes = semanticIncidentSearch('pasien jatuh', docs);
  assert.equal(fallRes.matches[0]?.documentId, 'd-fall');
  assert.ok(fallRes.quickActions.length >= 3);

  const powerRes = semanticIncidentSearch('listrik padam', docs);
  assert.equal(powerRes.matches[0]?.documentId, 'd-power');
});

test('generateQrMatrix produces deterministic 21x21 boolean matrix', () => {
  const m1 = generateQrMatrix('DIR-SIGN|001/SPO/IGD');
  const m2 = generateQrMatrix('DIR-SIGN|001/SPO/IGD');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  assert.deepEqual(m1, m2);
});

test('buildMonthlyUsageTrends returns 12 months and reflects live audit entries', () => {
  const docs = [sampleDoc({ id: 'd1', unit: 'IGD' })];
  const base = buildMonthlyUsageTrends(docs, [], 'ALL', refDate);
  assert.equal(base.length, 12);
  assert.equal(base[11].monthKey, '2026-11');

  const liveLogs: DocumentAuditEntry[] = [
    {
      id: 'a1',
      docId: 'd1',
      docNumber: '005/SPO/IGD/MHKN/2025',
      docTitle: 'SPO Test',
      docUnit: 'IGD',
      action: 'download',
      actionLabel: 'Unduh Salinan',
      actorId: 'u-igd',
      actorName: 'Ns. Ratna',
      actorRole: 'Kanit IGD',
      actorUnit: 'IGD',
      timestamp: '2026-11-25 10:00',
      details: 'Download test',
    },
  ];
  const withLog = buildMonthlyUsageTrends(docs, liveLogs, 'ALL', refDate);
  assert.equal(withLog[11].downloads, base[11].downloads + 1);
});

test('buildDepartmentActivity12m aggregates across all 8 hospital units and filterAuditLogs filters accurately', () => {
  const docs = [sampleDoc({ id: 'd1', unit: 'IGD', visitorsCount: 25 })];
  const logs: DocumentAuditEntry[] = [
    {
      id: 'a1',
      docId: 'd1',
      docNumber: '005/SPO/IGD/MHKN/2025',
      docTitle: 'SPO Pasien Jatuh',
      docUnit: 'IGD',
      action: 'approval',
      actionLabel: 'Persetujuan & TTD',
      actorId: 'u-admin',
      actorName: 'dr. Hendra',
      actorRole: 'Admin QR',
      actorUnit: 'QR',
      timestamp: '2026-11-26 08:00',
      details: 'Disetujui Direktur',
    },
    {
      id: 'a2',
      docId: 'd2',
      docNumber: '002/KEB/FMS/MHKN/2025',
      docTitle: 'Kebijakan B3',
      docUnit: 'FMS/GA',
      action: 'view',
      actionLabel: 'Melihat Dokumen',
      actorId: 'u-igd',
      actorName: 'Ns. Ratna',
      actorRole: 'Kanit IGD',
      actorUnit: 'IGD',
      timestamp: '2026-11-26 09:00',
      details: 'Melihat dokumen',
    },
  ];

  const dept = buildDepartmentActivity12m(docs, logs);
  assert.equal(dept.length, 8);
  const igd = dept.find((d) => d.unit === 'IGD');
  assert.ok(igd && igd.views >= 25 && igd.approvals >= 1);

  assert.equal(filterAuditLogs(logs, { action: 'approval' }).length, 1);
  assert.equal(filterAuditLogs(logs, { unit: 'FMS/GA' }).length, 1);
  assert.equal(filterAuditLogs(logs, { query: 'Hendra' }).length, 1);
});

test('buildPortalNotifications captures expiration and approval deadline alerts sorted by urgency', () => {
  const docs = [
    sampleDoc({
      id: 'doc-safe',
      stage: 'evaluation',
      expiryDate: '2029-01-01',
      lastReviewedAt: '2026-09-01',
    }),
    sampleDoc({
      id: 'doc-h1',
      stage: 'evaluation',
      expiryDate: '2026-12-10',
      lastReviewedAt: '2026-09-01',
    }),
    sampleDoc({
      id: 'doc-approval',
      stage: 'approval',
      kanitSigned: false,
      directorQrSigned: false,
      requiresDirectorQr: true,
      createdAt: '2026-11-22',
      history: [
        {
          stage: 'review',
          actorName: 'dr. Hendra',
          actorRole: 'Admin QR',
          timestamp: '2026-11-22 10:00',
          note: 'Lolos review QR',
        },
      ],
    }),
    sampleDoc({
      id: 'doc-archived',
      stage: 'archived',
      expiryDate: '2025-01-01',
    }),
  ];

  const notifications = buildPortalNotifications(docs, refDate);
  assert.equal(notifications.length, 2);
  assert.ok(notifications.some((n) => n.category === 'expiry' && n.docId === 'doc-h1' && n.severity === 'critical'));
  assert.ok(notifications.some((n) => n.category === 'approval' && n.docId === 'doc-approval'));
  assert.equal(notifications[0].severity, 'critical');
});

test('searchGlobalEntities searches across documents, projects (accreditation/umand/training), and users', () => {
  const docs = [sampleDoc({ id: 'd-igd', title: 'SPO Triase IGD', unit: 'IGD' })];
  const accreditation: AccreditationItem[] = [
    {
      id: 'acc-1',
      standardCode: 'SKP 6',
      pokja: 'SKP',
      requirementTitle: 'Pengurangan Risiko Pasien Jatuh',
      requiredCategory: 'SPO',
      ownerUnit: 'IGD',
    },
  ];
  const umands: UmandRecord[] = [
    {
      id: 'umd-1',
      eventTitle: 'Sosialisasi SPO Triase IGD',
      unit: 'IGD',
      eventDate: '2026-11-10',
      location: 'Aula Lantai 3',
      undanganFile: 'u.pdf',
      materiFile: 'm.pdf',
      absensiFile: 'a.pdf',
      notulenSummary: 'Ringkasan rapat',
      dokumentasiFile: 'd.jpg',
      participantCount: 24,
      submittedBy: 'Ns. Ratna',
      createdAt: '2026-11-10',
    },
  ];
  const trainings: QrTraining[] = [
    {
      id: 'trn-1',
      title: 'Pelatihan Audit Internal IGD',
      date: '2026-12-02',
      trainer: 'dr. Hendra Wijaya',
      targetUnits: ['IGD'],
      materialFile: 'mat.pdf',
      status: 'Terjadwal',
      participants: 30,
      notes: 'Wajib',
    },
  ];
  const users: UserAccount[] = [adminUser, unitUser];

  const res = searchGlobalEntities({
    query: 'IGD',
    documents: docs,
    accreditation,
    umands,
    trainings,
    users,
  });

  assert.equal(res.documents.length, 1);
  assert.equal(res.projects.length, 3);
  assert.equal(res.users.length, 1);
  assert.equal(res.users[0].id, 'u-igd');
});

test('buildControlledDocumentUrl encodes unique official controlled document deep-link parameters', () => {
  const doc = sampleDoc({
    id: 'doc-42',
    docNumber: '042/SPO/IGD/MHKN/2026',
    unit: 'IGD',
    version: 'v2.0',
  });
  const url = buildControlledDocumentUrl(doc, 'https://qr-portal.mayapadahospital.com');
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://qr-portal.mayapadahospital.com');
  assert.equal(parsed.searchParams.get('doc'), 'doc-42');
  assert.equal(parsed.searchParams.get('ref'), '042/SPO/IGD/MHKN/2026');
  assert.equal(parsed.searchParams.get('unit'), 'IGD');
  assert.equal(parsed.searchParams.get('v'), 'v2.0');
});

test('buildMonthlyReportJson compiles current KPI metrics, charts datasets, and complete document statuses', () => {
  const docs = [
    sampleDoc({ id: 'd-ok', unit: 'IGD', expiryDate: '2028-06-01', lastReviewedAt: '2026-08-01', visitorsCount: 40 }),
    sampleDoc({ id: 'd-near', unit: 'ICU', category: 'Kebijakan', expiryDate: '2026-12-20', lastReviewedAt: '2026-08-01', visitorsCount: 15 }),
    sampleDoc({ id: 'd-appr', unit: 'Farmasi', stage: 'approval', visitorsCount: 5 }),
  ];

  const payload = buildMonthlyReportJson({
    documents: docs,
    umands: [],
    auditLogs: [],
    generatedBy: 'dr. Hendra Wijaya, MARS',
    generatedRole: 'Admin QR',
    referenceDate: refDate,
  });

  assert.equal(payload.metrics.totalDocuments, 3);
  assert.equal(payload.metrics.activeDocuments, 1);
  assert.equal(payload.metrics.nearExpiryDocuments, 1);
  assert.equal(payload.metrics.waitingApproval, 1);
  assert.equal(payload.metrics.totalVisitors, 60);
  assert.equal(payload.charts.unitBreakdown.length, 8);
  assert.equal(payload.charts.usageTrends12m.length, 12);
  assert.equal(payload.charts.departmentActivity12m.length, 8);
  assert.equal(payload.documentStatuses.length, 3);
});

test('excelService builds multi-sheet XLSX workbooks for Document Management and Audit Logs', () => {
  const docs = [sampleDoc({ id: 'd-xlsx', docNumber: '012/SPO/KEP/MHKN/2025' })];
  const docWb = buildDocumentsExcelWorkbook(docs, 'Semua Unit', refDate);
  assert.deepEqual(docWb.SheetNames, ['Daftar Dokumen', 'Ringkasan Unit']);
  assert.ok(docWb.Sheets['Daftar Dokumen']['!ref']);

  const logs: DocumentAuditEntry[] = [
    {
      id: 'log-1',
      docId: 'd-xlsx',
      docNumber: '012/SPO/KEP/MHKN/2025',
      docTitle: 'SPO Pengkajian Keperawatan',
      docUnit: 'Keperawatan',
      action: 'approval',
      actionLabel: 'Persetujuan & TTD',
      actorId: 'u-admin',
      actorName: 'dr. Hendra Wijaya, MARS',
      actorRole: 'Admin QR',
      actorUnit: 'QR',
      timestamp: '2026-11-26 11:00',
      details: 'Disahkan dengan QR Direktur MHKN',
    },
  ];
  const auditWb = buildAuditLogsExcelWorkbook(logs, refDate);
  assert.deepEqual(auditWb.SheetNames, ['Document Audit Log', 'Ringkasan Aksi']);
  assert.ok(auditWb.Sheets['Document Audit Log']['!ref']);
});

import type {
  AccreditationItem,
  AuditActionType,
  DocumentAuditEntry,
  DocumentCategory,
  DocumentHealthStatus,
  ExpiryAlertWindow,
  HospitalDocument,
  HospitalUnit,
  MainModule,
  PortalNotification,
  QrTraining,
  SmartSearchResponse,
  UmandRecord,
  UserAccount,
} from '../types/qr';
import { HOSPITAL_UNITS } from '../types/qr';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export const CATEGORY_CODES: Record<DocumentCategory, string> = {
  Kebijakan: 'KEB',
  Pedoman: 'PED',
  Panduan: 'PAN',
  SPO: 'SPO',
  SK: 'SK',
};

export const UNIT_CODES: Record<HospitalUnit, string> = {
  IGD: 'IGD',
  ICU: 'ICU',
  Farmasi: 'FAR',
  Keperawatan: 'KEP',
  'FMS/GA': 'FMS',
  'Rekam Medis': 'RM',
  Laboratorium: 'LAB',
  QR: 'QR',
};

export function diffInDays(targetIso: string, referenceDate: Date = new Date()): number {
  const target = new Date(targetIso);
  const ref = new Date(referenceDate);
  target.setHours(0, 0, 0, 0);
  ref.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - ref.getTime()) / MS_PER_DAY);
}

export interface DocumentHealthAnalysis {
  status: DocumentHealthStatus;
  colorTone: 'green' | 'amber' | 'red' | 'blue';
  statusLabel: string;
  daysUntilExpiry: number;
  daysSinceLastReview: number;
  expiryWindow: ExpiryAlertWindow;
  annualReviewDue: boolean;
}

export function analyzeDocumentHealth(
  doc: HospitalDocument,
  referenceDate: Date = new Date()
): DocumentHealthAnalysis {
  const daysUntilExpiry = diffInDays(doc.expiryDate, referenceDate);
  const daysSinceLastReview = Math.max(0, -diffInDays(doc.lastReviewedAt, referenceDate));

  if (doc.stage === 'archived') {
    return {
      status: 'obsolete',
      colorTone: 'red',
      statusLabel: 'Obsolete / Arsip',
      daysUntilExpiry,
      daysSinceLastReview,
      expiryWindow: null,
      annualReviewDue: false,
    };
  }

  if (doc.stage === 'draft' || doc.stage === 'review' || doc.stage === 'approval' || doc.stage === 'release') {
    const stageLabels: Record<string, string> = {
      draft: 'Draft',
      review: 'Tinjauan QR',
      approval: 'Menunggu Approval',
      release: 'Distribusi & Sosialisasi',
    };
    return {
      status: 'dalam_proses',
      colorTone: 'blue',
      statusLabel: stageLabels[doc.stage] ?? 'Dalam Proses',
      daysUntilExpiry,
      daysSinceLastReview,
      expiryWindow: null,
      annualReviewDue: false,
    };
  }

  // Stage 5: evaluation (live / released documents)
  if (daysUntilExpiry < 0) {
    return {
      status: 'expired',
      colorTone: 'red',
      statusLabel: 'Expired',
      daysUntilExpiry,
      daysSinceLastReview,
      expiryWindow: 'Expired',
      annualReviewDue: true,
    };
  }

  let expiryWindow: ExpiryAlertWindow = null;
  if (daysUntilExpiry <= 30) {
    expiryWindow = 'H-1 Bulan';
  } else if (daysUntilExpiry <= 90) {
    expiryWindow = 'H-3 Bulan';
  } else if (daysUntilExpiry <= 180) {
    expiryWindow = 'H-6 Bulan';
  }

  const annualReviewDue = daysSinceLastReview >= 365;

  if (expiryWindow !== null) {
    return {
      status: 'mendekati_expired',
      colorTone: 'amber',
      statusLabel: `Mendekati Expired (${expiryWindow})`,
      daysUntilExpiry,
      daysSinceLastReview,
      expiryWindow,
      annualReviewDue,
    };
  }

  if (annualReviewDue) {
    return {
      status: 'perlu_review',
      colorTone: 'amber',
      statusLabel: 'Wajib Review Tahunan',
      daysUntilExpiry,
      daysSinceLastReview,
      expiryWindow: null,
      annualReviewDue: true,
    };
  }

  return {
    status: 'berlaku',
    colorTone: 'green',
    statusLabel: 'Berlaku (Aktif)',
    daysUntilExpiry,
    daysSinceLastReview,
    expiryWindow: null,
    annualReviewDue: false,
  };
}

/**
 * Extracts trailing/first numeric sequence from a document number like "014/SPO/IGD/MHKN/2026"
 */
export function extractSequenceFromDocNumber(docNumber: string): number | null {
  const match = docNumber.trim().match(/^(\d{1,5})\b/) ?? docNumber.match(/(\d{1,5})/);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Generates the next sequential document number for a category + unit.
 * If a previous document was manually numbered (e.g., 045/SPO/IGD/MHKN/2025),
 * the sequence continues automatically from 046.
 */
export function getNextDocumentNumber(
  documents: HospitalDocument[],
  category: DocumentCategory,
  unit: HospitalUnit,
  year: number = new Date().getFullYear(),
  manualOverride?: string
): { docNumber: string; sequenceNumber: number } {
  const catCode = CATEGORY_CODES[category];
  const unitCode = UNIT_CODES[unit];

  if (manualOverride && manualOverride.trim().length > 0) {
    const clean = manualOverride.trim();
    const extracted = extractSequenceFromDocNumber(clean) ?? 1;
    return {
      docNumber: clean,
      sequenceNumber: extracted,
    };
  }

  const matching = documents.filter((d) => d.category === category && d.unit === unit);
  let maxSeq = 0;
  for (const doc of matching) {
    const fromField = Number.isFinite(doc.sequenceNumber) ? doc.sequenceNumber : 0;
    const fromNumber = extractSequenceFromDocNumber(doc.docNumber) ?? 0;
    maxSeq = Math.max(maxSeq, fromField, fromNumber);
  }

  const nextSeq = maxSeq + 1;
  const padded = String(nextSeq).padStart(3, '0');
  return {
    docNumber: `${padded}/${catCode}/${unitCode}/MHKN/${year}`,
    sequenceNumber: nextSeq,
  };
}

export function incrementVersion(version: string): string {
  const match = version.match(/v?(\d+)(?:\.(\d+))?/i);
  if (!match) return 'v2.0';
  const major = Number.parseInt(match[1], 10);
  return `v${major + 1}.0`;
}

export function canAccessModule(user: UserAccount, module: MainModule): boolean {
  if (user.role === 'admin_qr') return true;
  if (module === 'accounts' || module === 'timesheets' || module === 'audit_log') {
    return false;
  }
  return true;
}

export function canEditUnit(user: UserAccount, unit: HospitalUnit): boolean {
  if (user.role === 'admin_qr') return true;
  if (user.role === 'user_unit') return user.unit === unit;
  if (user.role === 'approver') return user.unit === unit;
  return false;
}

export function canViewControlCopyAnalytics(user: UserAccount): boolean {
  return user.role === 'admin_qr';
}

export function canReviewQr(user: UserAccount): boolean {
  return user.role === 'admin_qr';
}

export function canApproveDocument(user: UserAccount): boolean {
  return user.role === 'approver' || user.role === 'admin_qr';
}

export function applyEvaluationDecision(
  doc: HospitalDocument,
  decision: 'revision' | 'obsolete',
  actor: UserAccount,
  reason: string,
  nowIso: string = new Date().toISOString()
): HospitalDocument {
  if (decision === 'obsolete') {
    return {
      ...doc,
      stage: 'archived',
      obsoleteReason: reason.trim() || 'Digantikan atau tidak lagi sesuai standar operasional rumah sakit.',
      history: [
        ...doc.history,
        {
          stage: 'archived',
          actorName: actor.name,
          actorRole: actor.title,
          timestamp: nowIso,
          note: `Dokumen ditetapkan Obsolete / Arsip Usang. Alasan: ${reason.trim() || 'Evaluasi berkala.'}`,
        },
      ],
    };
  }

  const nextVersion = incrementVersion(doc.version);
  const newEffective = nowIso.slice(0, 10);
  const expiryDateObj = new Date(nowIso);
  expiryDateObj.setFullYear(expiryDateObj.getFullYear() + 3);
  const newExpiry = expiryDateObj.toISOString().slice(0, 10);

  return {
    ...doc,
    version: nextVersion,
    stage: 'review',
    effectiveDate: newEffective,
    expiryDate: newExpiry,
    lastReviewedAt: newEffective,
    kanitSigned: false,
    kanitSignedAt: undefined,
    kanitSignedBy: undefined,
    kanitSignatureFile: undefined,
    directorQrSigned: false,
    directorSignedAt: undefined,
    directorSignedBy: undefined,
    directorQrPayload: undefined,
    distributed: false,
    socialized: false,
    history: [
      ...doc.history,
      {
        stage: 'review',
        actorName: actor.name,
        actorRole: actor.title,
        timestamp: nowIso,
        note: `Evaluasi Berkala: Revisi / Renewal naik ke ${nextVersion}. Catatan: ${reason.trim() || 'Pembaruan berkala sesuai regulasi.'}`,
      },
    ],
  };
}

interface IncidentPlaybook {
  keywords: string[];
  summary: string;
  quickActions: string[];
}

const INCIDENT_PLAYBOOKS: IncidentPlaybook[] = [
  {
    keywords: ['jatuh', 'pasien jatuh', 'terpeleset', 'morse', 'fall', 'terjatuh'],
    summary:
      'Insiden Keselamatan Pasien (Risiko Jatuh) — Prioritaskan asesmen klinis segera, stabilisasi cedera, dan pelaporan IKP maksimal 2x24 jam ke Tim QR.',
    quickActions: [
      'Segera datangi pasien, jangan langsung memindahkan sebelum memastikan tidak ada cedera servikal/fraktur.',
      'Lakukan pemeriksaan tanda vital, GCS, dan evaluasi luka/nyeri bersama dokter jaga ruangan.',
      'Amankan lingkungan sekitar (pasang pagar tempat tidur, gelang kuning risiko jatuh, edukasi keluarga).',
      'Dokumentasikan kronologi pada rekam medis dan kirim laporan Insiden Keselamatan Pasien (IKP) ke Departemen QR <= 2x24 jam.',
    ],
  },
  {
    keywords: ['listrik', 'padam', 'mati lampu', 'genset', 'ups', 'blackout', 'daya'],
    summary:
      'Kedaruratan Utilitas (Listrik Padam) — Pastikan alat penunjang hidup (ventilator/ICU) beralih ke UPS/Genset dalam <= 10 detik dan koordinasi dengan FMS/GA.',
    quickActions: [
      'Periksa segera status baterai UPS pada ventilator, syringe pump, dan monitor pasien kritis (ICU/IGD/OK).',
      'Siapkan bag-valve-mask (Ambu Bag) dan oksigen cadangan di samping tempat tidur pasien ventilator.',
      'Hubungi posko FMS/GA untuk konfirmasi aktivasi Automatic Transfer Switch (ATS) Genset (target nyala <= 10 detik).',
      'Catat dampak utilitas dan laporkan pemulihan sistem melalui formulir insiden fasilitas FMS/GA.',
    ],
  },
  {
    keywords: ['jarum', 'tertusuk', 'needle', 'benda tajam', 'darah', 'pajanan', 'ppi'],
    summary:
      'Pajanan Okupasional (Tertusuk Jarum / Benda Tajam) — Lakukan pertolongan pertama tanpa memencet luka dan segera evaluasi Profilaksis Pasca Pajanan (PPP) di IGD dalam < 4 jam.',
    quickActions: [
      'Segera cuci area tusukan dengan air mengalir dan sabun antiseptik selama minimal 5 menit (JANGAN dipencet atau diisap).',
      'Identifikasi status sumber pajanan (pasien sumber) dan laporkan segera kepada Kepala Unit serta Tim PPI/K3RS.',
      'Rujuk petugas terpajan ke IGD untuk pemeriksaan laboratorium awal (HIV, HBsAg, Anti-HCV) dan evaluasi PPP < 4 jam.',
      'Lengkapi Formulir Laporan Pajanan Benda Tajam dan kirim ke Komite PPI & Departemen QR.',
    ],
  },
  {
    keywords: ['kebakaran', 'api', 'asap', 'code red', 'apar', 'evakuasi', 'hydrant'],
    summary:
      'Kedaruratan Bencana Internal (Code Red / Kebakaran) — Aktifkan protokol RACE (Rescue, Alarm, Confine, Extinguish) dan siapkan evakuasi horizontal pasien.',
    quickActions: [
      'Aktifkan Code Red melalui operator darurat/call point dan sebutkan lokasi lantai serta ruang sumber api.',
      'Selamatkan pasien terdekat (Rescue), tutup pintu/katup oksigen zona terdampak (Confine) untuk mencegah penjalaran asap.',
      'Padamkan api awal menggunakan APAR dengan teknik PASS (Pull, Aim, Squeeze, Sweep) jika aman dan terlatih.',
      'Koordinasikan evakuasi pasien ke titik kumpul aman dipimpin Koordinator Helm Merah/Kuning sesuai Panduan Penanggulangan Kebakaran.',
    ],
  },
  {
    keywords: ['obat', 'salah obat', 'high alert', 'lasa', 'reaksi obat', 'alergi', 'farmasi', 'dosis'],
    summary:
      'Insiden Keamanan Obat (Medication Error / High Alert) — Hentikan paparan obat segera, evaluasi kondisi klinis pasien, dan laporkan ke Farmasi serta Tim Keselamatan Pasien.',
    quickActions: [
      'Hentikan pemberian atau infus obat yang dicurigai segera dan pertahankan akses vena dengan cairan aman bila diperlukan.',
      'Lapor dokter penanggung jawab (DPJP) / dokter jaga untuk pemantauan tanda vital dan pemberian antidotum bila terindikasi.',
      'Amankan kemasan/label obat sebagai barang bukti investigasi dan lakukan verifikasi ulang 7 Benar bersama Apoteker.',
      'Buat laporan IKP / MESO (Monitoring Efek Samping Obat) ke Farmasi Klinis dan Departemen QR.',
    ],
  },
  {
    keywords: ['henti jantung', 'code blue', 'pingsan', 'tidak sadar', 'resusitasi', 'rjp', 'cpr'],
    summary:
      'Kegawatdaruratan Medis (Code Blue / Henti Jantung) — Aktifkan Tim Code Blue dan mulai Resusitasi Jantung Paru (RJP) berkualitas tinggi segera.',
    quickActions: [
      'Cek respons dan nadi karotis (< 10 detik); aktifkan sistem Code Blue dan minta troli emergensi + AED/defibrilator.',
      'Mulai kompresi dada berkualitas tinggi (100-120x/menit, kedalaman 5-6 cm, minimal interupsi).',
      'Buka jalan napas dan berikan ventilasi sesuai rasio 30:2 hingga Tim Code Blue tiba.',
      'Dokumentasikan waktu aktivasi, intervensi, obat emergensi, dan luaran pada Lembar Resusitasi Rekam Medis.',
    ],
  },
];

export function semanticIncidentSearch(
  query: string,
  documents: HospitalDocument[]
): SmartSearchResponse {
  const normalized = query.toLowerCase().trim();
  const tokens = normalized
    .split(/[\s,.;:/()-]+/)
    .filter((t) => t.length >= 2);

  const matchedPlaybook = INCIDENT_PLAYBOOKS.find((pb) =>
    pb.keywords.some((kw) => normalized.includes(kw) || tokens.some((t) => kw.includes(t) && t.length >= 3))
  );

  const activeDocs = documents.filter((d) => d.stage !== 'archived');

  const scored = activeDocs
    .map((doc) => {
      const haystack = `${doc.title} ${doc.description} ${doc.category} ${doc.unit} ${doc.tags.join(' ')}`.toLowerCase();
      let score = 0;
      const matchedTerms: string[] = [];

      if (haystack.includes(normalized) && normalized.length >= 3) {
        score += 45;
        matchedTerms.push(normalized);
      }

      for (const token of tokens) {
        if (doc.tags.some((tag) => tag.toLowerCase().includes(token))) {
          score += 22;
          matchedTerms.push(token);
        } else if (doc.title.toLowerCase().includes(token)) {
          score += 18;
          matchedTerms.push(token);
        } else if (doc.description.toLowerCase().includes(token)) {
          score += 10;
          matchedTerms.push(token);
        }
      }

      // Playbook keyword boost
      if (matchedPlaybook) {
        for (const kw of matchedPlaybook.keywords) {
          if (haystack.includes(kw)) {
            score += 16;
          }
        }
      }

      const uniqueTerms = Array.from(new Set(matchedTerms)).slice(0, 3);
      return {
        doc,
        score: Math.min(99, score),
        reason:
          uniqueTerms.length > 0
            ? `Relevan langsung dengan kata kunci "${uniqueTerms.join(', ')}" pada ${doc.category} unit ${doc.unit}.`
            : `Terkait standar keselamatan & prosedur operasional unit ${doc.unit}.`,
      };
    })
    .filter((item) => item.score >= 15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (matchedPlaybook) {
    return {
      mode: 'fallback',
      incidentSummary: matchedPlaybook.summary,
      quickActions: matchedPlaybook.quickActions,
      matches: scored.map((s) => ({
        documentId: s.doc.id,
        relevanceScore: s.score,
        reason: s.reason,
      })),
    };
  }

  return {
    mode: 'fallback',
    incidentSummary:
      scored.length > 0
        ? `Ditemukan ${scored.length} dokumen resmi rumah sakit yang relevan dengan skenario "${query}". Ikuti prosedur pada SPO/Kebijakan prioritas di bawah.`
        : `Belum ditemukan dokumen dengan kata kunci persis "${query}". Coba kata kunci insiden seperti "pasien jatuh", "listrik padam", "tertusuk jarum", atau "kebakaran".`,
    quickActions:
      scored.length > 0
        ? [
            'Pastikan keselamatan pasien, petugas, dan pengunjung di area kejadian terlebih dahulu.',
            `Buka dokumen rujukan utama (${scored[0].doc.docNumber}) untuk langkah operasional tervalidasi.`,
            'Koordinasikan eskalasi dengan Kepala Unit (Kanit/Kadept) dan laporkan kejadian ke Departemen QR bila termasuk insiden.',
          ]
        : [
            'Gunakan istilah klinis atau keselamatan umum (contoh: pasien jatuh, kebakaran, listrik padam, tertusuk jarum, salah obat).',
            'Hubungi Tim Quality & Risk (QR) jika membutuhkan rujukan regulasi khusus.',
          ],
    matches: scored.map((s) => ({
      documentId: s.doc.id,
      relevanceScore: s.score,
      reason: s.reason,
    })),
  };
}

/**
 * Generates a deterministic 21x21 QR-style boolean matrix for vector Director QR signature rendering.
 */
export function generateQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded by payload
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  const isReserved = (r: number, c: number) => {
    const topLeft = r < 8 && c < 8;
    const topRight = r < 8 && c >= size - 8;
    const bottomLeft = r >= size - 8 && c < 8;
    const timing = r === 6 || c === 6;
    return topLeft || topRight || bottomLeft || timing;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isReserved(r, c)) continue;
      seed = Math.imul(seed ^ (r * 31 + c * 17), 1664525) + 1013904223;
      grid[r][c] = ((seed >>> 24) & 1) === 1;
    }
  }

  return grid;
}

export function generateTemplateDocumentHtml(
  category: DocumentCategory,
  docNumber: string,
  title: string,
  unit: HospitalUnit
): string {
  const safeTitle = title.trim() || `[JUDUL ${category.toUpperCase()} UNIT ${unit}]`;
  const today = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const sectionsByCategory: Record<DocumentCategory, string[]> = {
    SPO: ['1. Pengertian', '2. Tujuan', '3. Kebijakan Terkait', '4. Prosedur Pelaksanaan', '5. Unit Terkait'],
    Kebijakan: ['1. Latar Belakang', '2. Dasar Hukum & Regulasi', '3. Pernyataan Kebijakan', '4. Ruang Lingkup', '5. Pengawasan & Evaluasi'],
    Pedoman: ['1. Pendahuluan', '2. Standar Ketenagaan & Fasilitas', '3. Tata Laksana Pelayanan', '4. Keselamatan Pasien & Pengendalian Mutu', '5. Penutup'],
    Panduan: ['1. Definisi', '2. Ruang Lingkup', '3. Tata Laksana & Alur Praktis', '4. Dokumentasi & Pelaporan'],
    SK: ['Menimbang', 'Mengingat', 'MEMUTUSKAN / Menetapkan', 'Lampiran & Tanggal Berlaku'],
  };

  const sectionHtml = sectionsByCategory[category]
    .map(
      (sec) =>
        `<h3>${sec}</h3><p style="color:#475569;">[Lengkapi uraian ${sec} sesuai standar Departemen Quality &amp; Risk Mayapada Hospital Kuningan (MHKN)...]</p>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8"><title>Template ${category} - ${docNumber}</title></head>
<body style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5;">
  <table border="1" cellspacing="0" cellpadding="8" width="100%" style="border-collapse: collapse; border-color: #cbd5e1;">
    <tr>
      <td width="25%" align="center"><strong style="color:#0065A4;">MAYAPADA HOSPITAL KUNINGAN</strong><br/><span style="color:#00A63E;font-size:11px;">Experience Better Care</span><br/>Departemen Quality &amp; Risk</td>
      <td width="50%" align="center"><strong>${category.toUpperCase()}</strong><br/>${safeTitle}</td>
      <td width="25%"><strong>No. Dokumen:</strong><br/>${docNumber}<br/><strong>Unit:</strong> ${unit}<br/><strong>Tgl:</strong> ${today}</td>
    </tr>
  </table>
  <br/>
  ${sectionHtml}
  <br/>
  <table border="1" cellspacing="0" cellpadding="10" width="100%" style="border-collapse: collapse; border-color: #cbd5e1;">
    <tr>
      <td width="33%" align="center">Disusun Oleh,<br/><br/><br/>(Kepala Unit ${unit})</td>
      <td width="33%" align="center">Ditinjau Oleh,<br/><br/><br/>(Tim Quality &amp; Risk)</td>
      <td width="34%" align="center">Disetujui Oleh,<br/><br/><br/>(Direktur Mayapada Hospital Kuningan)</td>
    </tr>
  </table>
</body>
</html>`;
}

export interface MonthlyUsagePoint {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Des 25"
  views: number;
  downloads: number;
  updates: number;
  total: number;
}

export interface DepartmentActivityPoint {
  unit: HospitalUnit;
  shortUnit: string;
  views: number;
  downloads: number;
  approvals: number;
  edits: number;
  totalActivity: number;
  activeDocs: number;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const SHORT_UNIT_MAP: Record<HospitalUnit, string> = {
  IGD: 'IGD',
  ICU: 'ICU',
  Farmasi: 'Farmasi',
  Keperawatan: 'Keperawatan',
  'FMS/GA': 'FMS/GA',
  'Rekam Medis': 'Rek. Medis',
  Laboratorium: 'Lab',
  QR: 'QR',
};

/**
 * Computes a 12-month document usage trend ending in referenceDate's month,
 * blending historical baseline traffic with real-time audit logs and document access counters.
 */
export function buildMonthlyUsageTrends(
  documents: HospitalDocument[],
  auditLogs: DocumentAuditEntry[],
  unitFilter: HospitalUnit | 'ALL' = 'ALL',
  referenceDate: Date = new Date()
): MonthlyUsagePoint[] {
  const filteredDocs =
    unitFilter === 'ALL' ? documents : documents.filter((d) => d.unit === unitFilter);
  const filteredLogs =
    unitFilter === 'ALL' ? auditLogs : auditLogs.filter((l) => l.docUnit === unitFilter);

  const unitScale = unitFilter === 'ALL' ? 1 : Math.max(0.14, filteredDocs.length / Math.max(1, documents.length));
  const points: MonthlyUsagePoint[] = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${yyyy}-${mm}`;
    const monthLabel = `${MONTH_SHORT_ID[d.getMonth()]} ${String(yyyy).slice(-2)}`;

    // Deterministic clinical seasonal curve (accreditation prep peaks mid-year & Q4)
    const wave = Math.sin((11 - i) * 0.55) * 14 + (11 - i) * 2.4;
    const baseViews = Math.round((72 + wave) * unitScale);
    const baseDownloads = Math.round((24 + wave * 0.45) * unitScale);
    const baseUpdates = Math.max(1, Math.round((8 + (i % 3) * 2) * unitScale));

    let liveViews = 0;
    let liveDownloads = 0;
    let liveUpdates = 0;

    for (const log of filteredLogs) {
      if (!log.timestamp.startsWith(monthKey)) continue;
      if (log.action === 'view' || log.action === 'preview') liveViews++;
      else if (log.action === 'download') liveDownloads++;
      else liveUpdates++;
    }

    const views = baseViews + liveViews;
    const downloads = baseDownloads + liveDownloads;
    const updates = baseUpdates + liveUpdates;

    points.push({
      monthKey,
      monthLabel,
      views,
      downloads,
      updates,
      total: views + downloads + updates,
    });
  }

  return points;
}

/**
 * Aggregates department-specific document activity over the last 12 months across all 8 hospital units.
 */
export function buildDepartmentActivity12m(
  documents: HospitalDocument[],
  auditLogs: DocumentAuditEntry[]
): DepartmentActivityPoint[] {
  return HOSPITAL_UNITS.map((unit) => {
    const unitDocs = documents.filter((d) => d.unit === unit);
    const activeDocs = unitDocs.filter((d) => d.stage !== 'archived').length;
    const visitorSum = unitDocs.reduce((acc, d) => acc + d.visitorsCount, 0);
    const docDownloadSum = unitDocs.reduce(
      (acc, d) => acc + d.accessLogs.filter((l) => l.action === 'download').length,
      0
    );

    const unitLogs = auditLogs.filter((l) => l.docUnit === unit);
    const logViews = unitLogs.filter((l) => l.action === 'view' || l.action === 'preview').length;
    const logDownloads = unitLogs.filter((l) => l.action === 'download').length;
    const logApprovals = unitLogs.filter(
      (l) => l.action === 'approval' || l.action === 'review' || l.action === 'release'
    ).length;
    const logEdits = unitLogs.filter(
      (l) => l.action === 'create' || l.action === 'edit' || l.action === 'status_change'
    ).length;

    const views = visitorSum + logViews;
    const downloads = Math.max(docDownloadSum, Math.round(visitorSum * 0.28)) + logDownloads;
    const approvals = unitDocs.filter((d) => d.kanitSigned || d.directorQrSigned).length * 2 + logApprovals;
    const edits = unitDocs.length * 2 + logEdits;

    return {
      unit,
      shortUnit: SHORT_UNIT_MAP[unit],
      views,
      downloads,
      approvals,
      edits,
      totalActivity: views + downloads + approvals + edits,
      activeDocs,
    };
  });
}

export function filterAuditLogs(
  logs: DocumentAuditEntry[],
  filters: {
    action?: AuditActionType | 'ALL';
    unit?: HospitalUnit | 'ALL';
    query?: string;
  }
): DocumentAuditEntry[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return logs.filter((entry) => {
    if (filters.action && filters.action !== 'ALL' && entry.action !== filters.action) {
      return false;
    }
    if (filters.unit && filters.unit !== 'ALL' && entry.docUnit !== filters.unit) {
      return false;
    }
    if (q) {
      const hay =
        `${entry.docNumber} ${entry.docTitle} ${entry.actorName} ${entry.actorRole} ${entry.details} ${entry.actionLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function addDaysIso(baseIso: string, days: number): string {
  const cleanDate = baseIso.slice(0, 10);
  const parsed = new Date(`${cleanDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  parsed.setDate(parsed.getDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/**
 * Generates actionable expiration, annual review, and approval/workflow deadline notifications
 * directly from live document state.
 */
export function buildPortalNotifications(
  documents: HospitalDocument[],
  referenceDate: Date = new Date()
): PortalNotification[] {
  const alerts: PortalNotification[] = [];

  for (const doc of documents) {
    if (doc.stage === 'archived') continue;

    // 1. Approval, Review, and Release Deadline Alerts
    if (doc.stage === 'approval') {
      const lastTs = doc.history[doc.history.length - 1]?.timestamp ?? doc.createdAt;
      const deadlineDate = addDaysIso(lastTs, 7);
      const daysRemaining = diffInDays(deadlineDate, referenceDate);

      const pendingParts: string[] = [];
      if (!doc.kanitSigned) pendingParts.push('TTD Manual Kanit/Kadept');
      if (doc.requiresDirectorQr && !doc.directorQrSigned) {
        pendingParts.push('TTD Barcode QR Direktur');
      }
      const pendingText =
        pendingParts.length > 0 ? pendingParts.join(' & ') : 'Finalisasi Persetujuan';

      alerts.push({
        id: `notif-approval-${doc.id}`,
        docId: doc.id,
        docNumber: doc.docNumber,
        docTitle: doc.title,
        unit: doc.unit,
        category: 'approval',
        severity: daysRemaining <= 2 ? 'critical' : 'warning',
        badgeLabel:
          daysRemaining < 0
            ? `Terlambat Approval (${Math.abs(daysRemaining)} hari)`
            : daysRemaining === 0
            ? 'Batas Approval Hari Ini'
            : `Batas Approval H-${daysRemaining}`,
        title: `Waiting for Approval: ${doc.title}`,
        description: `Menunggu ${pendingText} (${doc.assignedApproverUnit}).`,
        deadlineDate,
        daysRemaining,
        targetAction: 'approval_queue',
      });
      continue;
    }

    if (doc.stage === 'review') {
      const lastTs = doc.history[doc.history.length - 1]?.timestamp ?? doc.createdAt;
      const deadlineDate = addDaysIso(lastTs, 5);
      const daysRemaining = diffInDays(deadlineDate, referenceDate);
      alerts.push({
        id: `notif-review-${doc.id}`,
        docId: doc.id,
        docNumber: doc.docNumber,
        docTitle: doc.title,
        unit: doc.unit,
        category: 'approval',
        severity: daysRemaining <= 1 ? 'critical' : 'warning',
        badgeLabel:
          daysRemaining < 0
            ? `SLA Tinjauan Terlewati (${Math.abs(daysRemaining)} hari)`
            : `Tinjauan QR · H-${Math.max(0, daysRemaining)}`,
        title: `Menunggu Tinjauan QR: ${doc.title}`,
        description: `Dokumen ${doc.category} Unit ${doc.unit} menunggu verifikasi Tim QR sebelum naik ke Approver.`,
        deadlineDate,
        daysRemaining,
        targetAction: 'approval_queue',
      });
      continue;
    }

    if (doc.stage === 'release') {
      const lastTs = doc.history[doc.history.length - 1]?.timestamp ?? doc.createdAt;
      const deadlineDate = addDaysIso(lastTs, 7);
      const daysRemaining = diffInDays(deadlineDate, referenceDate);
      const missingRelease: string[] = [];
      if (!doc.distributed) missingRelease.push('Stempel Control Copy & Distribusi');
      if (!doc.socialized) missingRelease.push('Sosialisasi UMAND');
      alerts.push({
        id: `notif-release-${doc.id}`,
        docId: doc.id,
        docNumber: doc.docNumber,
        docTitle: doc.title,
        unit: doc.unit,
        category: 'approval',
        severity: daysRemaining <= 1 ? 'warning' : 'info',
        badgeLabel: 'Rilis & Sosialisasi',
        title: `Siap Rilis & Distribusi: ${doc.title}`,
        description: `Lengkapi ${missingRelease.join(' & ') || 'aktivasi dokumen'} agar dokumen resmi berlaku.`,
        deadlineDate,
        daysRemaining,
        targetAction: 'approval_queue',
      });
      continue;
    }

    // 2. Document Expiration & Periodic Annual Review Alerts
    if (doc.stage === 'evaluation') {
      const health = analyzeDocumentHealth(doc, referenceDate);
      if (health.expiryWindow !== null) {
        const isCritical = health.expiryWindow === 'Expired' || health.expiryWindow === 'H-1 Bulan';
        alerts.push({
          id: `notif-expiry-${doc.id}`,
          docId: doc.id,
          docNumber: doc.docNumber,
          docTitle: doc.title,
          unit: doc.unit,
          category: 'expiry',
          severity: isCritical ? 'critical' : 'warning',
          badgeLabel:
            health.expiryWindow === 'Expired'
              ? `Expired (${Math.abs(health.daysUntilExpiry)} hari lalu)`
              : `Mendekati Expired · ${health.expiryWindow}`,
          title: doc.title,
          description:
            health.expiryWindow === 'Expired'
              ? `Masa berlaku berakhir pada ${doc.expiryDate}. Segera lakukan Revisi / Renewal atau arsipkan sebagai Obsolete.`
              : `Masa berlaku berakhir dalam ${health.daysUntilExpiry} hari (${doc.expiryDate}). Jadwalkan evaluasi bersama Unit ${doc.unit}.`,
          deadlineDate: doc.expiryDate,
          daysRemaining: health.daysUntilExpiry,
          targetAction: 'document_detail',
        });
      } else if (health.annualReviewDue) {
        alerts.push({
          id: `notif-annual-${doc.id}`,
          docId: doc.id,
          docNumber: doc.docNumber,
          docTitle: doc.title,
          unit: doc.unit,
          category: 'expiry',
          severity: 'warning',
          badgeLabel: 'Wajib Review Tahunan',
          title: doc.title,
          description: `Terakhir ditinjau ${doc.lastReviewedAt} (${health.daysSinceLastReview} hari lalu). Wajib evaluasi berkala minimal 1 tahun sekali.`,
          deadlineDate: doc.expiryDate,
          daysRemaining: Math.min(health.daysUntilExpiry, 14),
          targetAction: 'document_detail',
        });
      }
    }
  }

  const severityRank: Record<PortalNotification['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  return alerts.sort((a, b) => {
    const rankDiff = severityRank[a.severity] - severityRank[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return a.daysRemaining - b.daysRemaining;
  });
}

export interface GlobalProjectSearchHit {
  id: string;
  subType: 'akreditasi' | 'umand' | 'training';
  subTypeLabel: string;
  title: string;
  subtitle: string;
  meta: string;
}

export interface GlobalSearchResults {
  documents: HospitalDocument[];
  projects: GlobalProjectSearchHit[];
  users: UserAccount[];
}

export function searchGlobalEntities(params: {
  query: string;
  documents: HospitalDocument[];
  accreditation: AccreditationItem[];
  umands: UmandRecord[];
  trainings: QrTraining[];
  users: UserAccount[];
}): GlobalSearchResults {
  const q = params.query.trim().toLowerCase();

  const documents = (
    q
      ? params.documents.filter((doc) => {
          const hay =
            `${doc.title} ${doc.docNumber} ${doc.category} ${doc.unit} ${doc.description} ${doc.tags.join(' ')} ${doc.version}`.toLowerCase();
          return hay.includes(q);
        })
      : params.documents
  ).slice(0, q ? 8 : 4);

  const projectHits: GlobalProjectSearchHit[] = [];

  for (const acc of params.accreditation) {
    const hay =
      `${acc.standardCode} ${acc.pokja} ${acc.requirementTitle} ${acc.ownerUnit} ${acc.requiredCategory} ${acc.notes ?? ''}`.toLowerCase();
    if (!q || hay.includes(q)) {
      projectHits.push({
        id: acc.id,
        subType: 'akreditasi',
        subTypeLabel: 'Akreditasi',
        title: `${acc.standardCode} — ${acc.requirementTitle}`,
        subtitle: `${acc.pokja} · Unit ${acc.ownerUnit}`,
        meta: acc.linkedDocId ? 'Terpenuhi' : 'Belum Tertaut',
      });
    }
  }

  for (const umand of params.umands) {
    const hay =
      `${umand.eventTitle} ${umand.unit} ${umand.location} ${umand.notulenSummary} ${umand.submittedBy}`.toLowerCase();
    if (!q || hay.includes(q)) {
      projectHits.push({
        id: umand.id,
        subType: 'umand',
        subTypeLabel: 'UMAND',
        title: umand.eventTitle,
        subtitle: `Unit ${umand.unit} · ${umand.location}`,
        meta: `${umand.eventDate} · ${umand.participantCount} peserta`,
      });
    }
  }

  for (const trn of params.trainings) {
    const hay =
      `${trn.title} ${trn.trainer} ${trn.targetUnits.join(' ')} ${trn.notes} ${trn.status}`.toLowerCase();
    if (!q || hay.includes(q)) {
      projectHits.push({
        id: trn.id,
        subType: 'training',
        subTypeLabel: 'Training QR',
        title: trn.title,
        subtitle: `${trn.trainer} · ${trn.targetUnits.join(', ')}`,
        meta: `${trn.date} · ${trn.status}`,
      });
    }
  }

  const users = (
    q
      ? params.users.filter((u) => {
          const hay = `${u.name} ${u.email} ${u.title} ${u.unit} ${u.role}`.toLowerCase();
          return hay.includes(q);
        })
      : params.users.filter((u) => u.active)
  ).slice(0, q ? 8 : 3);

  return {
    documents,
    projects: projectHits.slice(0, q ? 8 : 3),
    users,
  };
}

/**
 * Generates the official unique controlled-document deep-link URL embedded inside document QR codes.
 */
export function buildControlledDocumentUrl(
  doc: Pick<HospitalDocument, 'id' | 'docNumber' | 'unit' | 'version'>,
  baseOrigin?: string
): string {
  const origin =
    baseOrigin ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://qr-portal.mayapadahospital.com');
  const params = new URLSearchParams({
    doc: doc.id,
    ref: doc.docNumber,
    unit: doc.unit,
    v: doc.version,
  });
  return `${origin.replace(/\/$/, '')}/?${params.toString()}`;
}

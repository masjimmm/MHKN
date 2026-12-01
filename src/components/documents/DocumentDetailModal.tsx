import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileSearch,
  FileText,
  History,
  Pencil,
  Save,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import type { HospitalDocument, LifecycleStage } from '../../types/qr';
import {
  analyzeDocumentHealth,
  canEditUnit,
  canViewControlCopyAnalytics,
  generateTemplateDocumentHtml,
} from '../../utils/documentLogic';
import { QrCodeSvg } from '../QrCodeSvg';
import { ControlledDocumentQrCard } from '../ControlledDocumentQrCard';
import { EmbeddedPdfViewer } from './EmbeddedPdfViewer';

interface DocumentDetailModalProps {
  document: HospitalDocument | null;
  initialTab?: 'detail' | 'preview' | 'control-copy' | 'history';
  onClose: () => void;
}

const LIFECYCLE_STEPS: Array<{ key: LifecycleStage; label: string }> = [
  { key: 'draft', label: '1. Creation' },
  { key: 'review', label: '2. Review QR' },
  { key: 'approval', label: '3. Approval' },
  { key: 'release', label: '4. Release' },
  { key: 'evaluation', label: '5. Evaluasi' },
  { key: 'archived', label: '6. Gateway' },
];

function getStageIndex(stage: LifecycleStage): number {
  return LIFECYCLE_STEPS.findIndex((s) => s.key === stage);
}

export const DocumentDetailModal: React.FC<DocumentDetailModalProps> = ({
  document: doc,
  initialTab = 'detail',
  onClose,
}) => {
  const { currentUser, umands, recordDocumentAccess, updateDocument, addToast } = useAppStore();
  const [activeTab, setActiveTab] = useState<'detail' | 'preview' | 'control-copy' | 'history'>(
    initialTab
  );

  // Inline Metadata Edit State
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editExpiry, setEditExpiry] = useState('');

  useEffect(() => {
    if (doc) {
      setActiveTab(initialTab);
      setEditing(false);
      setEditTitle(doc.title);
      setEditDesc(doc.description);
      setEditExpiry(doc.expiryDate);
    }
  }, [doc?.id, initialTab]);

  const canSeeControlCopy = currentUser ? canViewControlCopyAnalytics(currentUser) : false;
  const canEditThisDoc = currentUser && doc ? canEditUnit(currentUser, doc.unit) : false;

  const analytics = useMemo(() => {
    if (!doc) return { uniqueViewers: 0, downloads: 0, viewersList: [] as string[] };
    const viewersSet = new Set<string>();
    let downloads = 0;
    for (const log of doc.accessLogs) {
      viewersSet.add(`${log.userName} (${log.userUnit})`);
      if (log.action === 'download') downloads++;
    }
    return {
      uniqueViewers: viewersSet.size,
      downloads,
      viewersList: Array.from(viewersSet),
    };
  }, [doc]);

  if (!doc) return null;

  const health = analyzeDocumentHealth(doc);
  const currentIdx = getStageIndex(doc.stage);
  const linkedUmand = doc.linkedUmandId
    ? umands.find((u) => u.id === doc.linkedUmandId)
    : undefined;

  const handleOpenPreviewTab = () => {
    if (activeTab !== 'preview') {
      recordDocumentAccess(doc.id, 'preview');
      setActiveTab('preview');
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim() || !editDesc.trim()) return;
    updateDocument(doc.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      expiryDate: editExpiry || doc.expiryDate,
    });
    setEditing(false);
  };

  const handleDownloadDocument = () => {
    recordDocumentAccess(doc.id, 'download');
    const html = generateTemplateDocumentHtml(doc.category, doc.docNumber, doc.title, doc.unit);
    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = `${doc.docNumber.replace(/\//g, '_')}_${doc.version}.doc`;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'Dokumen Diunduh',
      description: `Salinan terkendali ${doc.docNumber} dicatat pada Audit Log & Control Copy.`,
    });
  };

  const statusToneClasses = {
    green: 'text-[#008532] bg-[#00A63E]/12 border-[#00A63E]/25',
    amber: 'text-amber-700 bg-amber-500/12 border-amber-500/25',
    red: 'text-rose-700 bg-rose-500/12 border-rose-500/25',
    blue: 'text-[#004E82] bg-[#0065A4]/12 border-[#0065A4]/25',
  }[health.colorTone];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-detail-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#003254]/25 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="ios-sheet rounded-[32px] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/80 flex items-start justify-between gap-4 bg-white/55">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-bold text-[#0065A4]">{doc.docNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{doc.category}</span>
              <span aria-hidden="true">·</span>
              <span>Unit {doc.unit}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{doc.version}</span>
            </div>
            <h2 id="doc-detail-title" className="mt-1 text-lg font-extrabold text-slate-900 leading-snug">
              {doc.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail dokumen"
            className="rounded-full p-2 text-slate-500 bg-white/75 border border-white/90 hover:bg-white hover:text-[#0065A4] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 6-Stage Lifecycle Bar */}
        <div className="px-6 py-3 bg-white/45 border-b border-white/80 overflow-x-auto no-scrollbar shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-[540px]">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const isCompleted = idx < currentIdx || (doc.stage === 'evaluation' && idx === 4);
              const isCurrent = idx === currentIdx;
              return (
                <div key={step.key} className="flex-1 flex flex-col gap-1">
                  <div
                    className={`h-1.5 rounded-full ${
                      doc.stage === 'archived' && idx === 5
                        ? 'bg-rose-500'
                        : isCurrent
                        ? 'bg-[#0065A4]'
                        : isCompleted
                        ? 'bg-[#00A63E]'
                        : 'bg-slate-200/90'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap ${
                      isCurrent ? 'text-[#0065A4] font-bold' : 'text-slate-500'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* iOS Segmented Sub-Navigation Tabs */}
        <div className="px-6 py-2.5 border-b border-white/80 bg-white/35 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('detail')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'detail'
                ? 'bg-white text-[#0065A4] shadow-sm'
                : 'text-slate-600 hover:bg-white/60 hover:text-[#0065A4]'
            }`}
          >
            Informasi &amp; Pengesahan
          </button>

          <button
            type="button"
            onClick={handleOpenPreviewTab}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === 'preview'
                ? 'bg-white text-[#0065A4] shadow-sm'
                : 'text-slate-600 hover:bg-white/60 hover:text-[#0065A4]'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>Pratinjau PDF</span>
          </button>

          {canSeeControlCopy && (
            <button
              type="button"
              onClick={() => setActiveTab('control-copy')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                activeTab === 'control-copy'
                  ? 'bg-white text-[#0065A4] shadow-sm'
                  : 'text-slate-600 hover:bg-white/60 hover:text-[#0065A4]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Control Copy Analytics</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-white text-[#0065A4] shadow-sm'
                : 'text-slate-600 hover:bg-white/60 hover:text-[#0065A4]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Riwayat Siklus ({doc.history.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'detail' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusToneClasses}`}
                >
                  {health.statusLabel}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {canEditThisDoc && !editing && (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0065A4]/40 hover:text-[#0065A4] transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Info</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenPreviewTab}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#0065A4]/25 bg-[#0065A4]/10 px-3.5 py-1.5 text-xs font-semibold text-[#004E82] hover:bg-[#0065A4]/20 transition-colors whitespace-nowrap"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>Pratinjau PDF</span>
                  </button>
                  {doc.externalLink && (
                    <a
                      href={doc.externalLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-white whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Tautan Eksternal</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadDocument}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0065A4] to-[#0284C7] px-4 py-1.5 text-xs font-semibold text-white hover:from-[#004E82] hover:to-[#0065A4] shadow-sm transition-all whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Salinan ({doc.fileType})</span>
                  </button>
                </div>
              </div>

              {editing ? (
                <form
                  onSubmit={handleSaveEdit}
                  className="rounded-2xl border border-[#0065A4]/25 bg-[#0065A4]/5 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[#004E82]">
                    Edit Metadata Dokumen (Unit {doc.unit})
                  </p>
                  <div>
                    <label htmlFor="edit-doc-title" className="block text-xs font-semibold text-slate-700">
                      Judul Dokumen
                    </label>
                    <input
                      id="edit-doc-title"
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0065A4] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-doc-desc" className="block text-xs font-semibold text-slate-700">
                      Deskripsi / Ruang Lingkup
                    </label>
                    <textarea
                      id="edit-doc-desc"
                      rows={3}
                      required
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0065A4] focus:outline-none"
                    />
                  </div>
                  <div className="max-w-xs">
                    <label htmlFor="edit-doc-exp" className="block text-xs font-semibold text-slate-700">
                      Tanggal Masa Berlaku
                    </label>
                    <input
                      id="edit-doc-exp"
                      type="date"
                      required
                      value={editExpiry}
                      onChange={(e) => setEditExpiry(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-[#0065A4] focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0065A4] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#004E82]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-slate-700 leading-relaxed">{doc.description}</p>
              )}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Nama Berkas</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{doc.fileName}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Penyusun / Pemilik Unit</dt>
                  <dd className="mt-0.5 text-slate-900 font-medium">
                    {doc.createdBy} · {doc.unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tanggal Berlaku &amp; Kedaluwarsa</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums">
                    {doc.effectiveDate} s/d {doc.expiryDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Review Tahunan Terakhir</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums">
                    {doc.lastReviewedAt} ({health.daysSinceLastReview} hari lalu)
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Stempel Control Copy &amp; CC Unit</dt>
                  <dd className="mt-0.5 text-xs text-slate-900">
                    <span className="font-mono font-semibold text-[#0065A4]">
                      {doc.controlCopyStampCode ?? 'Belum Distempel'}
                    </span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span>CC: {doc.ccUnits.join(', ')}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Sosialisasi UMAND</dt>
                  <dd className="mt-0.5 text-xs text-slate-900">
                    {linkedUmand
                      ? `${linkedUmand.eventTitle} (${linkedUmand.eventDate})`
                      : doc.socialized
                      ? `Tersosialisasi (${doc.socializedAt ?? '-'})`
                      : 'Belum dilampirkan UMAND'}
                  </dd>
                </div>
              </dl>

              {doc.obsoleteReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <strong className="font-semibold">Alasan Obsolete / Arsip Usang:</strong>{' '}
                  {doc.obsoleteReason}
                </div>
              )}

              {/* Approval Verification Block */}
              <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                  <p className="text-xs font-semibold text-slate-900">
                    Persetujuan Kanit / Kadept (Scan TTD Manual)
                  </p>
                  {doc.kanitSigned ? (
                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <p className="text-emerald-700 font-medium inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terverifikasi oleh {doc.kanitSignedBy ?? doc.assignedApproverUnit}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        Berkas: {doc.kanitSignatureFile ?? 'Scan_TTD_Terverifikasi.pdf'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      Menunggu unggah scan tanda tangan manual Kanit/Kadept.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Pengesahan Direktur (TTD Barcode QR)
                    </p>
                    {!doc.requiresDirectorQr ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Dokumen internal unit — TTD Direktur opsional/tidak dipersyaratkan.
                      </p>
                    ) : doc.directorQrSigned && doc.directorQrPayload ? (
                      <div className="mt-2 space-y-1 text-xs text-slate-600">
                        <p className="text-emerald-700 font-medium inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sah Secara Digital
                        </p>
                        <p>{doc.directorSignedBy}</p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">
                        Menunggu persetujuan &amp; generate Barcode QR Direktur.
                      </p>
                    )}
                  </div>
                  {doc.directorQrSigned && doc.directorQrPayload && (
                    <QrCodeSvg payload={doc.directorQrPayload} size={74} />
                  )}
                </div>
              </div>
              {/* Official Controlled Document URL QR Code Generator */}
              <ControlledDocumentQrCard document={doc} />
            </>
          )}

          {activeTab === 'preview' && (
            <EmbeddedPdfViewer document={doc} heightClassName="h-[58vh]" />
          )}

          {activeTab === 'control-copy' && canSeeControlCopy && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Total Visitors</span>
                  </div>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {doc.visitorsCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Users className="w-3.5 h-3.5" />
                    <span>Unique Viewers</span>
                  </div>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics.uniqueViewers}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Download className="w-3.5 h-3.5" />
                    <span>Total Downloads</span>
                  </div>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics.downloads}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Log Akses &amp; Download History (Khusus Admin QR)
                </h3>
                <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Pengguna (Viewer)</th>
                        <th className="py-2.5 px-3 font-semibold">Unit</th>
                        <th className="py-2.5 px-3 font-semibold">Aktivitas</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Waktu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {doc.accessLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-500">
                            Belum ada log kunjungan terbaru untuk dokumen ini.
                          </td>
                        </tr>
                      ) : (
                        doc.accessLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {log.userName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{log.userUnit}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`font-medium ${
                                  log.action === 'download' ? 'text-[#0065A4]' : 'text-slate-700'
                                }`}
                              >
                                {log.action === 'download' ? 'Download Control Copy' : 'Melihat Dokumen'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500 text-right tabular-nums">
                              {log.timestamp}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <ol className="space-y-3">
              {doc.history.length === 0 ? (
                <li className="text-sm text-slate-500 py-6 text-center">
                  Belum ada catatan riwayat siklus hidup.
                </li>
              ) : (
                doc.history.map((entry, idx) => (
                  <li
                    key={`${entry.timestamp}-${idx}`}
                    className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {entry.actorName} ·{' '}
                        <span className="font-normal text-slate-600">{entry.actorRole}</span>
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed">{entry.note}</p>
                  </li>
                ))
              )}
            </ol>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

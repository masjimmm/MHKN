import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  QrCode,
  Send,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITAL_UNITS, type HospitalDocument, type HospitalUnit } from '../../types/qr';
import { canApproveDocument, canReviewQr } from '../../utils/documentLogic';
import { QrCodeSvg } from '../QrCodeSvg';

export const ApprovalQueueTab: React.FC = () => {
  const {
    currentUser,
    documents,
    umands,
    submitQrReview,
    submitApprovalAction,
    submitReleaseAction,
    setActiveModule,
    setProjectSubTab,
  } = useAppStore();

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [selectedUmandByDoc, setSelectedUmandByDoc] = useState<Record<string, string>>({});
  const [selectedCcByDoc, setSelectedCcByDoc] = useState<Record<string, HospitalUnit[]>>({});
  const [stampCodeByDoc, setStampCodeByDoc] = useState<Record<string, string>>({});

  const allowQrReview = currentUser ? canReviewQr(currentUser) : false;
  const allowApprove = currentUser ? canApproveDocument(currentUser) : false;

  const queues = useMemo(() => {
    return {
      review: documents.filter((d) => d.stage === 'review'),
      approval: documents.filter((d) => d.stage === 'approval'),
      release: documents.filter((d) => d.stage === 'release'),
      draft: documents.filter((d) => d.stage === 'draft'),
    };
  }, [documents]);

  const toggleCcUnit = (doc: HospitalDocument, unit: HospitalUnit) => {
    const current = selectedCcByDoc[doc.id] ?? doc.ccUnits;
    const next = current.includes(unit)
      ? current.filter((u) => u !== unit)
      : [...current, unit];
    setSelectedCcByDoc((prev) => ({ ...prev, [doc.id]: next }));
  };

  return (
    <div className="space-y-6">
      {/* Stage 2: QR Review Queue */}
      <section className="glass-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2 bg-white/60">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tahap 2 · Menunggu Tinjauan Departemen QR (Review Process)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verifikasi kesesuaian format, nomor dokumen, dan referensi standar sebelum naik ke
              Approver.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0065A4] tabular-nums">
            {queues.review.length} dokumen
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {queues.review.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Tidak ada dokumen dalam antrean tinjauan QR saat ini.
            </p>
          ) : (
            queues.review.map((doc) => (
              <div key={doc.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">{doc.docNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Unit {doc.unit}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{doc.version}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{doc.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{doc.description}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Pengaju: <span className="font-medium text-slate-700">{doc.createdBy}</span> ·
                      Berkas: <span className="font-mono">{doc.fileName}</span>
                    </p>
                  </div>
                </div>

                {allowQrReview ? (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={reviewNotes[doc.id] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [doc.id]: e.target.value }))
                      }
                      placeholder="Catatan tinjauan QR (opsional)..."
                      aria-label={`Catatan tinjauan untuk ${doc.title}`}
                      className="flex-1 rounded-full border border-slate-200/90 bg-white/85 px-4 py-2 text-xs text-slate-900 focus:border-[#0065A4] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => submitQrReview(doc.id, false, reviewNotes[doc.id] ?? '')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white/85 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Kembalikan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => submitQrReview(doc.id, true, reviewNotes[doc.id] ?? '')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0065A4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004E82] shadow-sm whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lolos Review QR → Approval</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    Menunggu tindakan review oleh Admin Departemen QR.
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Stage 3: Waiting for Approval (Kanit/Kadept Manual Scan + Director Barcode QR) */}
      <section className="glass-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2 bg-white/60">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tahap 3 · Waiting for Approval (TTD Kanit/Kadept &amp; Barcode QR Direktur)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah scan tanda tangan manual Kanit/Kadept dan terbitkan TTD Barcode QR Direktur
              bila dipersyaratkan.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-sky-800 tabular-nums">
            {queues.approval.length} dokumen
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {queues.approval.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Tidak ada dokumen yang menunggu persetujuan saat ini.
            </p>
          ) : (
            queues.approval.map((doc) => {
              const readyToFinalize =
                doc.kanitSigned && (!doc.requiresDirectorQr || doc.directorQrSigned);

              return (
                <div key={doc.id} className="p-5 space-y-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">{doc.docNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Unit {doc.unit}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{doc.version}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{doc.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{doc.description}</p>
                  </div>

                  {/* Two Signature Verification Panels */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Kanit / Kadept Manual Scan */}
                    <div className="rounded-lg border border-slate-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          1. Scan TTD Manual Kanit / Kadept
                        </span>
                        {doc.kanitSigned ? (
                          <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terunggah
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-amber-700">Belum diunggah</span>
                        )}
                      </div>

                      {doc.kanitSigned ? (
                        <p className="text-xs text-slate-600 font-mono">
                          {doc.kanitSignatureFile} · {doc.kanitSignedBy}
                        </p>
                      ) : allowApprove ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Unggah Scan TTD</span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  submitApprovalAction(doc.id, { kanitSignatureFile: f.name });
                                }
                              }}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              submitApprovalAction(doc.id, {
                                kanitSignatureFile: `Scan_TTD_Kanit_${doc.unit.replace('/', '_')}.pdf`,
                              })
                            }
                            className="rounded-full border border-[#0065A4]/25 bg-[#0065A4]/10 px-3.5 py-1.5 text-xs font-semibold text-[#004E82] hover:bg-[#0065A4]/15"
                          >
                            Simulasi Scan TTD Kanit
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Login sebagai Approver atau Admin QR untuk mengunggah scan TTD.
                        </p>
                      )}
                    </div>

                    {/* Director QR Barcode */}
                    <div className="rounded-lg border border-slate-200 p-4 flex items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            2. TTD Barcode QR Direktur {doc.requiresDirectorQr ? '(Wajib)' : '(Opsional)'}
                          </span>
                          {doc.directorQrSigned && (
                            <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aktif
                            </span>
                          )}
                        </div>

                        {doc.directorQrSigned ? (
                          <p className="text-xs text-slate-600">
                            Diterbitkan oleh {doc.directorSignedBy} ({doc.directorSignedAt})
                          </p>
                        ) : allowApprove ? (
                          <button
                            type="button"
                            onClick={() =>
                              submitApprovalAction(doc.id, { generateDirectorQr: true })
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Generate TTD Barcode QR Direktur</span>
                          </button>
                        ) : (
                          <p className="text-xs text-slate-500">
                            Menunggu penerbitan TTD Barcode QR oleh Approver Direktur.
                          </p>
                        )}
                      </div>

                      {doc.directorQrSigned && doc.directorQrPayload && (
                        <QrCodeSvg payload={doc.directorQrPayload} size={68} />
                      )}
                    </div>
                  </div>

                  {allowApprove && (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        disabled={!readyToFinalize}
                        onClick={() =>
                          submitApprovalAction(doc.id, {
                            finalizeApproval: true,
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed shadow-sm transition-all whitespace-nowrap"
                      >
                        <FileCheck2 className="w-4 h-4" />
                        <span>Setujui &amp; Lanjut ke Distribusi Control Copy</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Stage 4: Document Release (Distribution + Control Copy + CC + UMAND Socialization) */}
      <section className="glass-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2 bg-white/60">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tahap 4 · Document Release (Distribusi Control Copy &amp; Sosialisasi UMAND)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berikan stempel Control Copy, tentukan CC unit terkait, dan tautkan bukti UMAND agar
              dokumen resmi berstatus Berlaku (Aktif).
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums">
            {queues.release.length} dokumen
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {queues.release.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Tidak ada dokumen yang menunggu distribusi &amp; sosialisasi saat ini.
            </p>
          ) : (
            queues.release.map((doc) => {
              const ccList = selectedCcByDoc[doc.id] ?? doc.ccUnits;
              const stampCode =
                stampCodeByDoc[doc.id] ??
                doc.controlCopyStampCode ??
                `CC-QR-${new Date().getFullYear()}-${String(doc.sequenceNumber).padStart(3, '0')}`;
              const umandChoice = selectedUmandByDoc[doc.id] ?? doc.linkedUmandId ?? umands[0]?.id ?? '';

              return (
                <div key={doc.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">
                          {doc.docNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Unit {doc.unit}</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-slate-900">{doc.title}</h3>
                    </div>
                    {doc.directorQrSigned && doc.directorQrPayload && (
                      <QrCodeSvg payload={doc.directorQrPayload} size={62} />
                    )}
                  </div>

                  {allowQrReview ? (
                    <div className="space-y-4 pt-2 border-t border-slate-100">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor={`stamp-${doc.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Kode Stempel Control Copy
                          </label>
                          <input
                            id={`stamp-${doc.id}`}
                            type="text"
                            value={stampCode}
                            onChange={(e) =>
                              setStampCodeByDoc((prev) => ({ ...prev, [doc.id]: e.target.value }))
                            }
                            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor={`umand-${doc.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Tautkan Bukti Sosialisasi UMAND (Wajib)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveModule('project');
                                setProjectSubTab('umand');
                              }}
                              className="text-[11px] font-semibold text-[#0065A4] hover:underline"
                            >
                              + Input UMAND Baru
                            </button>
                          </div>
                          <select
                            id={`umand-${doc.id}`}
                            value={umandChoice}
                            onChange={(e) =>
                              setSelectedUmandByDoc((prev) => ({
                                ...prev,
                                [doc.id]: e.target.value,
                              }))
                            }
                            className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 py-2 text-xs text-slate-900 focus:border-[#0065A4] focus:outline-none"
                          >
                            {umands.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.eventTitle} ({u.unit} · {u.eventDate})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* CC Units Multi-toggle */}
                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-2">
                          Unit Penerima Distribusi (CC Unit Terkait)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {HOSPITAL_UNITS.map((u) => {
                            const active = ccList.includes(u);
                            return (
                              <button
                                key={u}
                                type="button"
                                onClick={() => toggleCcUnit(doc, u)}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                  active
                                    ? 'border-[#0065A4] bg-[#0065A4]/10 text-[#004E82] font-semibold'
                                    : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-white'
                                }`}
                              >
                                {u}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            submitReleaseAction(doc.id, {
                              ccUnits: ccList,
                              controlCopyStampCode: stampCode,
                              linkedUmandId: umandChoice || undefined,
                              markDistributed: true,
                              markSocialized: true,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-full bg-[#00A63E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008C34] shadow-sm transition-colors whitespace-nowrap"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>Selesaikan Distribusi &amp; Sosialisasi → Aktifkan Dokumen</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      Menunggu Admin QR menerbitkan stempel Control Copy, distribusi CC, dan
                      verifikasi UMAND.
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {queues.draft.length > 0 && (
        <section className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-amber-900">
              Dokumen Dikembalikan ke Draft ({queues.draft.length})
            </h3>
          </div>
          <div className="mt-2 space-y-2">
            {queues.draft.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-white px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{doc.title}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-mono text-slate-600">{doc.docNumber}</span>
                </div>
                <button
                  type="button"
                  onClick={() => submitQrReview(doc.id, true, 'Pengajuan ulang setelah revisi unit.')}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0065A4] px-3.5 py-1.5 font-semibold text-white hover:bg-[#004E82]"
                >
                  <Send className="w-3 h-3" />
                  <span>Ajukan Ulang</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

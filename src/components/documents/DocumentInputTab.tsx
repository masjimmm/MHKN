import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  Send,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  DOCUMENT_CATEGORIES,
  HOSPITAL_UNITS,
  type DocumentCategory,
  type HospitalUnit,
} from '../../types/qr';
import {
  generateTemplateDocumentHtml,
  getNextDocumentNumber,
} from '../../utils/documentLogic';

export const DocumentInputTab: React.FC = () => {
  const { currentUser, documents, createDocument, jumpToDocuments, addToast } = useAppStore();

  const isAdmin = currentUser?.role === 'admin_qr';
  const defaultUnit: HospitalUnit = currentUser?.unit ?? 'IGD';

  const [inputType, setInputType] = useState<'baru' | 'migrasi'>('baru');
  const [category, setCategory] = useState<DocumentCategory>('SPO');
  const [unit, setUnit] = useState<HospitalUnit>(defaultUnit);
  const [numberingMode, setNumberingMode] = useState<'auto' | 'manual'>('auto');
  const [manualDocNumber, setManualDocNumber] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [externalLink, setExternalLink] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const threeYearsLater = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365 * 3)
    .toISOString()
    .slice(0, 10);

  const [effectiveDate, setEffectiveDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(threeYearsLater);
  const [assignedApproverUnit, setAssignedApproverUnit] = useState(
    `Kepala Unit ${defaultUnit}`
  );
  const [requiresDirectorQr, setRequiresDirectorQr] = useState(true);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<'PDF' | 'DOCX'>('PDF');
  const [uploadedPdfBase64, setUploadedPdfBase64] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  const effectiveUnit: HospitalUnit = isAdmin ? unit : defaultUnit;

  const autoPreview = useMemo(() => {
    const year = effectiveDate ? new Date(effectiveDate).getFullYear() : new Date().getFullYear();
    return getNextDocumentNumber(documents, category, effectiveUnit, year);
  }, [documents, category, effectiveUnit, effectiveDate]);

  const activeDocNumber =
    numberingMode === 'manual' && manualDocNumber.trim()
      ? manualDocNumber.trim()
      : autoPreview.docNumber;

  const handleDownloadTemplate = () => {
    const html = generateTemplateDocumentHtml(category, activeDocNumber, title, effectiveUnit);
    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = `Template_${category}_${effectiveUnit.replace('/', '_')}.doc`;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast({
      type: 'info',
      title: `Template ${category} Diunduh`,
      description: `Format resmi Mayapada Hospital Kuningan (${activeDocNumber}) siap diisi.`,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const lower = file.name.toLowerCase();
    const isWord = lower.endsWith('.doc') || lower.endsWith('.docx');
    setFileType(isWord ? 'DOCX' : 'PDF');
    setUploadedPdfBase64(undefined);

    if (!isWord && file.size <= 1_500_000) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const base64 = reader.result.split(',')[1];
          if (base64) setUploadedPdfBase64(base64);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSimulateUpload = (ext: 'PDF' | 'DOCX') => {
    const slug = (title.trim() || `${category}_${effectiveUnit}`)
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .slice(0, 36);
    setFileName(`${slug}.${ext.toLowerCase()}`);
    setFileType(ext);
    setUploadedPdfBase64(undefined);
    addToast({
      type: 'info',
      title: `Berkas ${ext} Siap Diunggah`,
      description: `${slug}.${ext.toLowerCase()} terlampir pada formulir.`,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Nama dokumen wajib diisi.');
      return;
    }
    if (!description.trim()) {
      setFormError('Deskripsi singkat isi dokumen wajib diisi.');
      return;
    }
    if (numberingMode === 'manual' && !manualDocNumber.trim()) {
      setFormError('Masukkan nomor dokumen lama saat menggunakan mode penomoran manual.');
      return;
    }
    if (!fileName.trim()) {
      setFormError('Silakan unggah berkas PDF/Word (.doc/.docx) atau gunakan simulasi berkas.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    createDocument({
      inputType,
      category,
      unit: effectiveUnit,
      title,
      description,
      tags: tags.length > 0 ? tags : [category.toLowerCase(), effectiveUnit.toLowerCase()],
      manualDocNumber: numberingMode === 'manual' ? manualDocNumber.trim() : undefined,
      externalLink: externalLink.trim() || undefined,
      effectiveDate,
      expiryDate,
      fileName,
      fileType,
      uploadedPdfBase64,
      requiresDirectorQr,
      assignedApproverUnit: assignedApproverUnit.trim() || `Kepala Unit ${effectiveUnit}`,
    });

    // Reset key inputs and jump to Approval Queue so user sees real lifecycle entry
    setTitle('');
    setDescription('');
    setTagsText('');
    setExternalLink('');
    setManualDocNumber('');
    setFileName('');
    setUploadedPdfBase64(undefined);
    jumpToDocuments('approvals');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {/* Step 1: Tipe Input, Kategori, Penomoran & Template */}
      <section className="glass-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Klasifikasi, Penomoran &amp; Template Dokumen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih dokumen baru atau migrasi dokumen lama. Nomor otomatis melanjutkan urutan
              terakhir termasuk setelah input manual.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-full border border-[#0065A4]/30 bg-[#0065A4]/10 px-4 py-2 text-xs font-semibold text-[#004E82] hover:bg-[#0065A4]/15 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Template {category}</span>
          </button>
        </div>

        {/* Tipe Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setInputType('baru');
              setNumberingMode('auto');
            }}
            className={`text-left rounded-2xl border p-4 transition-all ${
              inputType === 'baru'
                ? 'border-[#0065A4] bg-[#0065A4]/8 shadow-[0_6px_18px_rgba(0,101,164,0.10)]'
                : 'border-white/80 bg-white/60 hover:bg-white/90'
            }`}
          >
            <p className="text-sm font-semibold text-slate-900">Dokumen Baru</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Penyusunan regulasi baru yang otomatis melanjutkan nomor urut terakhir unit.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setInputType('migrasi');
              setNumberingMode('manual');
            }}
            className={`text-left rounded-2xl border p-4 transition-all ${
              inputType === 'migrasi'
                ? 'border-[#0065A4] bg-[#0065A4]/8 shadow-[0_6px_18px_rgba(0,101,164,0.10)]'
                : 'border-white/80 bg-white/60 hover:bg-white/90'
            }`}
          >
            <p className="text-sm font-semibold text-slate-900">
              Migrasi Dokumen Lama (Masih Berlaku)
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Digitalisasi dokumen eksisting dengan nomor lama; nomor berikutnya otomatis
              melanjutkan urutan tersebut.
            </p>
          </button>
        </div>

        {/* Category & Unit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-category" className="block text-xs font-semibold text-slate-700">
              Kategori Dokumen
            </label>
            <select
              id="doc-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="doc-unit" className="block text-xs font-semibold text-slate-700">
              Unit Pemilik {!isAdmin && '(Terkunci sesuai hak akses unit Anda)'}
            </label>
            <select
              id="doc-unit"
              value={effectiveUnit}
              disabled={!isAdmin}
              onChange={(e) => {
                const nextUnit = e.target.value as HospitalUnit;
                setUnit(nextUnit);
                setAssignedApproverUnit(`Kepala Unit ${nextUnit}`);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-teal-600 focus:outline-none"
            >
              {HOSPITAL_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Penomoran Dokumen */}
        <div className="space-y-2.5 pt-2">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="radio"
                name="numberingMode"
                checked={numberingMode === 'auto'}
                onChange={() => setNumberingMode('auto')}
                className="accent-[#0065A4]"
              />
              <span>Otomatis lanjutkan nomor terakhir</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="radio"
                name="numberingMode"
                checked={numberingMode === 'manual'}
                onChange={() => setNumberingMode('manual')}
                className="accent-[#0065A4]"
              />
              <span>Input nomor dokumen lama secara manual</span>
            </label>
          </div>

          {numberingMode === 'auto' ? (
            <div className="rounded-2xl border border-[#0065A4]/15 bg-[#F0F6FC]/75 px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600">Nomor dokumen otomatis berikutnya:</span>
              <span className="font-mono text-sm font-bold text-[#0065A4]">
                {autoPreview.docNumber}
              </span>
            </div>
          ) : (
            <div>
              <label htmlFor="manual-doc-num" className="block text-xs font-medium text-slate-600">
                Masukkan Nomor Dokumen Lama (contoh: 045/SPO/IGD/MHKN/2024)
              </label>
              <input
                id="manual-doc-num"
                type="text"
                value={manualDocNumber}
                onChange={(e) => setManualDocNumber(e.target.value)}
                placeholder="045/SPO/IGD/MHKN/2024"
                className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white/85 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#0065A4] focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* Step 2: Informasi Umum */}
      <section className="glass-panel p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
          2. Informasi Umum Dokumen
        </h2>

        <div>
          <label htmlFor="doc-title" className="block text-xs font-semibold text-slate-700">
            Nama / Judul Dokumen <span className="text-red-600">*</span>
          </label>
          <input
            id="doc-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: SPO Penerimaan Pasien Gawat Darurat Kasus Trauma"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="doc-desc" className="block text-xs font-semibold text-slate-700">
            Ringkasan / Ruang Lingkup Prosedur <span className="text-red-600">*</span>
          </label>
          <textarea
            id="doc-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan tujuan, sasaran unit, dan langkah inti dokumen agar mudah ditemukan pada Smart Document Search..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-tags" className="block text-xs font-semibold text-slate-700">
              Kata Kunci Insiden (pisahkan dengan koma)
            </label>
            <input
              id="doc-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="trauma, triase, pasien jatuh, gawat darurat"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="doc-link" className="block text-xs font-semibold text-slate-700">
              Link File Eksternal (Opsional)
            </label>
            <input
              id="doc-link"
              type="url"
              value={externalLink}
              onChange={(e) => setExternalLink(e.target.value)}
              placeholder="https://drive.mayapadahospital.com/dokumen/..."
              className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white/85 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0065A4] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-effective" className="block text-xs font-semibold text-slate-700">
              Tanggal Mulai Berlaku
            </label>
            <input
              id="doc-effective"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="doc-expiry" className="block text-xs font-semibold text-slate-700">
              Tanggal Kedaluwarsa (Masa Berlaku)
            </label>
            <input
              id="doc-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Step 3: Persyaratan Alur & Upload Berkas */}
      <section className="glass-panel p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
          3. Persyaratan Alur Persetujuan &amp; Unggah Berkas
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Peninjau Tahap 2 (Review Process)
            </label>
            <input
              type="text"
              readOnly
              value="Tim Departemen QR (dr. Hendra Wijaya, MARS)"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-700"
            />
          </div>

          <div>
            <label htmlFor="doc-approver" className="block text-xs font-semibold text-slate-700">
              Persetujuan Kanit / Kadept (Scan TTD Manual)
            </label>
            <input
              id="doc-approver"
              type="text"
              value={assignedApproverUnit}
              onChange={(e) => setAssignedApproverUnit(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={requiresDirectorQr}
            onChange={(e) => setRequiresDirectorQr(e.target.checked)}
            className="mt-1 accent-[#0065A4]"
          />
          <span>
            <strong className="font-semibold">Membutuhkan TTD Barcode QR Direktur</strong>
            <span className="block text-xs text-slate-500">
              Opsional — aktifkan untuk Kebijakan, Pedoman, SK, atau SPO lintas unit yang perlu
              pengesahan Direktur RS.
            </span>
          </span>
        </label>

        {/* File Upload Zone */}
        <div className="rounded-2xl border border-dashed border-[#0065A4]/30 bg-[#F0F6FC]/65 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FileUp className="w-5 h-5 text-[#0065A4] shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Unggah Berkas Dokumen (.pdf, .doc, .docx)
                </p>
                <p className="text-xs text-slate-500">
                  Dokumen yang diunggah otomatis masuk ke antrean Review Process Departemen QR.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white cursor-pointer whitespace-nowrap shadow-xs">
                <span>Pilih File</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => handleSimulateUpload('PDF')}
                className="rounded-full border border-[#0065A4]/25 bg-[#0065A4]/10 px-3.5 py-1.5 text-xs font-semibold text-[#004E82] hover:bg-[#0065A4]/15 whitespace-nowrap"
              >
                Simulasi PDF
              </button>
              <button
                type="button"
                onClick={() => handleSimulateUpload('DOCX')}
                className="rounded-full border border-[#00A63E]/25 bg-[#00A63E]/10 px-3.5 py-1.5 text-xs font-semibold text-[#007E2E] hover:bg-[#00A63E]/15 whitespace-nowrap"
              >
                Simulasi Word (.docx)
              </button>
            </div>
          </div>

          {fileName && (
            <div className="flex items-center gap-2 text-xs text-[#007E2E] font-medium pt-2 border-t border-slate-200/70">
              <CheckCircle2 className="w-4 h-4 text-[#00A63E] shrink-0" />
              <span className="font-mono">{fileName}</span>
              <span className="text-slate-400">·</span>
              <span>Format {fileType} siap dikirim</span>
            </div>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            {formError}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95 shadow-[0_10px_24px_rgba(0,101,164,0.28)] transition-all whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Kirim ke Antrean Review QR</span>
          </button>
        </div>
      </section>
    </form>
  );
};

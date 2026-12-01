import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Plus,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppStore } from '../context/AppStore';
import { HOSPITAL_UNITS, type HospitalUnit, type ProjectSubTab } from '../types/qr';
import { analyzeDocumentHealth } from '../utils/documentLogic';
import { PageHeroBanner } from './PageHeroBanner';

export const ProjectView: React.FC = () => {
  const {
    projectSubTab,
    setProjectSubTab,
    accreditation,
    documents,
    umands,
    trainings,
    currentUser,
    linkAccreditationDocument,
    createUmand,
    createTraining,
    addToast,
  } = useAppStore();

  // UMAND Form State
  const [showUmandForm, setShowUmandForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventUnit, setEventUnit] = useState<HospitalUnit>(currentUser?.unit ?? 'IGD');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('Aula Lantai 4 Mayapada Hospital Kuningan');
  const [relatedDocId, setRelatedDocId] = useState('');
  const [undanganFile, setUndanganFile] = useState('');
  const [materiFile, setMateriFile] = useState('');
  const [absensiFile, setAbsensiFile] = useState('');
  const [notulenSummary, setNotulenSummary] = useState('');
  const [dokumentasiFile, setDokumentasiFile] = useState('');
  const [participantCount, setParticipantCount] = useState('25');
  const [umandError, setUmandError] = useState('');

  // Training Form State (Admin QR)
  const [showTrainingForm, setShowTrainingForm] = useState(false);
  const [trnTitle, setTrnTitle] = useState('');
  const [trnDate, setTrnDate] = useState(new Date().toISOString().slice(0, 10));
  const [trnTrainer, setTrnTrainer] = useState('dr. Hendra Wijaya, MARS (Dept. QR)');
  const [trnMaterial, setTrnMaterial] = useState('');
  const [trnNotes, setTrnNotes] = useState('');
  const [trnParticipants, setTrnParticipants] = useState('30');
  const [trnUnits, setTrnUnits] = useState<HospitalUnit[]>(['IGD', 'Keperawatan']);
  const [trnError, setTrnError] = useState('');

  const isAdmin = currentUser?.role === 'admin_qr';

  const accreditationStats = useMemo(() => {
    let lengkapAktif = 0;
    let perluPerhatian = 0;
    let belumTersedia = 0;

    const rows = accreditation.map((item) => {
      const doc = item.linkedDocId
        ? documents.find((d) => d.id === item.linkedDocId)
        : undefined;
      const health = doc ? analyzeDocumentHealth(doc) : null;
      if (!doc) {
        belumTersedia++;
      } else if (health?.status === 'berlaku') {
        lengkapAktif++;
      } else {
        perluPerhatian++;
      }
      return { item, doc, health };
    });

    const readinessPct =
      accreditation.length > 0
        ? Math.round(((lengkapAktif + perluPerhatian * 0.5) / accreditation.length) * 100)
        : 0;

    return { rows, lengkapAktif, perluPerhatian, belumTersedia, readinessPct };
  }, [accreditation, documents]);

  const handleUmandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUmandError('');
    if (!eventTitle.trim() || !notulenSummary.trim()) {
      setUmandError('Judul kegiatan dan ringkasan notulen wajib diisi.');
      return;
    }
    if (!undanganFile.trim() || !materiFile.trim() || !absensiFile.trim() || !dokumentasiFile.trim()) {
      setUmandError(
        'Seluruh 5 elemen UMAND (Undangan, Materi, Absensi, Notulen, Dokumentasi) wajib dilengkapi.'
      );
      return;
    }

    createUmand({
      eventTitle: eventTitle.trim(),
      unit: isAdmin ? eventUnit : currentUser?.unit ?? eventUnit,
      eventDate,
      location: location.trim() || 'Mayapada Hospital Kuningan',
      relatedDocId: relatedDocId || undefined,
      undanganFile: undanganFile.trim(),
      materiFile: materiFile.trim(),
      absensiFile: absensiFile.trim(),
      notulenSummary: notulenSummary.trim(),
      dokumentasiFile: dokumentasiFile.trim(),
      participantCount: Math.max(1, Number.parseInt(participantCount, 10) || 1),
    });

    setEventTitle('');
    setUndanganFile('');
    setMateriFile('');
    setAbsensiFile('');
    setNotulenSummary('');
    setDokumentasiFile('');
    setRelatedDocId('');
    setShowUmandForm(false);
  };

  const handleAutoFillUmandFiles = () => {
    const slug = (eventTitle.trim() || 'Sosialisasi_Unit').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 24);
    setUndanganFile(`Undangan_${slug}.pdf`);
    setMateriFile(`Materi_${slug}.pdf`);
    setAbsensiFile(`Absensi_${slug}.pdf`);
    setDokumentasiFile(`Dokumentasi_${slug}.jpg`);
    addToast({
      type: 'info',
      title: 'Simulasi Berkas UMAND Terpasang',
      description: 'Undangan, Materi, Absensi, dan Dokumentasi siap disimpan.',
    });
  };

  const handleTrainingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTrnError('');
    if (!trnTitle.trim() || !trnMaterial.trim()) {
      setTrnError('Judul pelatihan dan nama berkas materi wajib diisi.');
      return;
    }
    createTraining({
      title: trnTitle.trim(),
      date: trnDate,
      trainer: trnTrainer.trim() || 'Tim Departemen QR',
      targetUnits: trnUnits.length > 0 ? trnUnits : ['QR'],
      materialFile: trnMaterial.trim(),
      status: 'Terjadwal',
      participants: Math.max(1, Number.parseInt(trnParticipants, 10) || 20),
      notes: trnNotes.trim() || 'Pelatihan berkala peningkatan mutu & manajemen risiko.',
    });
    setTrnTitle('');
    setTrnMaterial('');
    setTrnNotes('');
    setShowTrainingForm(false);
  };

  const tabs: Array<{
    id: ProjectSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'akreditasi', label: 'Akreditasi', icon: Award },
    { id: 'umand', label: 'Acara / Kegiatan & Input UMAND', icon: ClipboardCheck },
    { id: 'training', label: 'Training dari QR', icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Akreditasi STARKES &amp; Portal Kegiatan QR"
        title="Project, Akreditasi &amp; Portal UMAND"
        subtitle="Pemantauan kelengkapan dokumen wajib akreditasi, pelaporan kegiatan UMAND, serta jadwal pelatihan dari Departemen QR."
        pills={[
          { label: 'Kesiapan STARKES', value: `${accreditationStats.readinessPct}%` },
          { label: 'Arsip UMAND', value: `${umands.length} kegiatan` },
          { label: 'Training QR', value: `${trainings.length} sesi` },
        ]}
      />

      {/* Apple iOS Segmented Control Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Sub-menu Project"
        className="no-scrollbar ios-segmented flex items-center gap-1 overflow-x-auto p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = projectSubTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setProjectSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-[#0065A4] shadow-[0_4px_14px_rgba(0,101,164,0.16)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/55'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0065A4]' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: AKREDITASI */}
      {projectSubTab === 'akreditasi' && (
        <motion.div
          key="proj-akreditasi"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="space-y-5"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="glass-panel p-4">
              <span className="text-xs font-semibold text-slate-500">Kesiapan Dokumen STARKES</span>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0065A4] tabular-nums">
                {accreditationStats.readinessPct}%
              </p>
            </div>
            <div className="glass-panel p-4">
              <span className="text-xs font-semibold text-slate-500">Lengkap &amp; Berlaku (Hijau)</span>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {accreditationStats.lengkapAktif}
              </p>
            </div>
            <div className="glass-panel p-4">
              <span className="text-xs font-semibold text-slate-500">Perlu Revisi / Review</span>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {accreditationStats.perluPerhatian}
              </p>
            </div>
            <div className="glass-panel p-4">
              <span className="text-xs font-semibold text-slate-500">Belum Tersedia</span>
              <p className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums">
                {accreditationStats.belumTersedia}
              </p>
            </div>
          </div>

          <div className="glass-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-white/60 border-b border-slate-200/70 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Standar &amp; Pokja</th>
                    <th className="py-3 px-3 font-semibold">Persyaratan Dokumen Wajib</th>
                    <th className="py-3 px-3 font-semibold">Dokumen Terkait</th>
                    <th className="py-3 px-4 font-semibold">Kelengkapan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {accreditationStats.rows.map(({ item, doc, health }) => {
                    const badgeStyle = !doc
                      ? 'bg-red-50 text-red-800 border-red-200'
                      : health?.colorTone === 'green'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : health?.colorTone === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-red-50 text-red-800 border-red-200';

                    const badgeText = !doc ? 'Belum Terpenuhi' : health?.statusLabel ?? 'Terhubung';

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-[#0065A4]">
                            {item.standardCode}
                          </span>
                          <p className="text-xs text-slate-500 mt-0.5">{item.pokja}</p>
                        </td>
                        <td className="py-3.5 px-3 align-top max-w-sm">
                          <p className="font-semibold text-slate-900 leading-snug">
                            {item.requirementTitle}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Wajib: {item.requiredCategory} · Unit {item.ownerUnit}
                          </p>
                          {item.notes && (
                            <p className="mt-1 text-xs text-slate-600">{item.notes}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 align-top min-w-[230px]">
                          <select
                            aria-label={`Tautkan dokumen untuk ${item.standardCode}`}
                            value={item.linkedDocId ?? ''}
                            onChange={(e) =>
                              linkAccreditationDocument(
                                item.id,
                                e.target.value || undefined
                              )
                            }
                            className="w-full rounded-xl border border-slate-200/90 bg-white/85 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0065A4] focus:outline-none"
                          >
                            <option value="">-- Belum ditautkan --</option>
                            {documents
                              .filter((d) => d.stage !== 'archived')
                              .map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.docNumber} — {d.title.slice(0, 42)}
                                </option>
                              ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${badgeStyle}`}
                          >
                            {badgeText}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB 2: ACARA / KEGIATAN & INPUT UMAND */}
      {projectSubTab === 'umand' && (
        <motion.div
          key="proj-umand"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="space-y-5"
        >
          <div className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Kegiatan &amp; Arsip UMAND ({umands.length})
              </h2>
              <p className="text-xs text-slate-500">
                Setiap kegiatan/sosialisasi wajib melampirkan Undangan, Materi, Absensi, Notulen,
                dan Dokumentasi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUmandForm((v) => !v)}
              className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95 shadow-[0_6px_18px_rgba(0,101,164,0.28)] transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showUmandForm ? 'Tutup Form UMAND' : 'Input UMAND Baru'}</span>
            </button>
          </div>

          {showUmandForm && (
            <form
              onSubmit={handleUmandSubmit}
              className="glass-panel p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  Formulir Input UMAND (Undangan, Materi, Absensi, Notulen, Dokumentasi)
                </h3>
                <button
                  type="button"
                  onClick={handleAutoFillUmandFiles}
                  className="rounded-full border border-[#0065A4]/25 bg-[#0065A4]/10 px-3.5 py-1.5 text-xs font-semibold text-[#004E82] hover:bg-[#0065A4]/15 transition-colors"
                >
                  Simulasi Lampiran 4 Berkas UMAND
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="umand-title" className="block text-xs font-semibold text-slate-700">
                    Nama Acara / Kegiatan Sosialisasi *
                  </label>
                  <input
                    id="umand-title"
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="Contoh: Sosialisasi SPO Triase ESI IGD 2026"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="umand-unit" className="block text-xs font-semibold text-slate-700">
                    Unit Penyelenggara
                  </label>
                  <select
                    id="umand-unit"
                    value={isAdmin ? eventUnit : currentUser?.unit ?? eventUnit}
                    disabled={!isAdmin}
                    onChange={(e) => setEventUnit(e.target.value as HospitalUnit)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:border-teal-600 focus:outline-none"
                  >
                    {HOSPITAL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="umand-date" className="block text-xs font-semibold text-slate-700">
                    Tanggal Pelaksanaan
                  </label>
                  <input
                    id="umand-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="umand-loc" className="block text-xs font-semibold text-slate-700">
                    Lokasi &amp; Jumlah Peserta
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="umand-loc"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      aria-label="Jumlah peserta"
                      value={participantCount}
                      onChange={(e) => setParticipantCount(e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-center"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="umand-doc" className="block text-xs font-semibold text-slate-700">
                  Tautkan dengan Dokumen (Opsional)
                </label>
                <select
                  id="umand-doc"
                  value={relatedDocId}
                  onChange={(e) => setRelatedDocId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="">-- Tidak ditautkan ke dokumen spesifik --</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.docNumber} — {d.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5 UMAND Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="u-undangan" className="block text-xs font-semibold text-slate-700">
                    1. Undangan (Nama Berkas) *
                  </label>
                  <input
                    id="u-undangan"
                    type="text"
                    value={undanganFile}
                    onChange={(e) => setUndanganFile(e.target.value)}
                    placeholder="Undangan_Kegiatan.pdf"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="u-materi" className="block text-xs font-semibold text-slate-700">
                    2. Materi (Nama Berkas) *
                  </label>
                  <input
                    id="u-materi"
                    type="text"
                    value={materiFile}
                    onChange={(e) => setMateriFile(e.target.value)}
                    placeholder="Materi_Paparan.pdf"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="u-absensi" className="block text-xs font-semibold text-slate-700">
                    3. Absensi (Nama Berkas) *
                  </label>
                  <input
                    id="u-absensi"
                    type="text"
                    value={absensiFile}
                    onChange={(e) => setAbsensiFile(e.target.value)}
                    placeholder="Daftar_Hadir_Peserta.pdf"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="u-dok" className="block text-xs font-semibold text-slate-700">
                    5. Dokumentasi Foto (Nama Berkas) *
                  </label>
                  <input
                    id="u-dok"
                    type="text"
                    value={dokumentasiFile}
                    onChange={(e) => setDokumentasiFile(e.target.value)}
                    placeholder="Foto_Dokumentasi.jpg"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="u-notulen" className="block text-xs font-semibold text-slate-700">
                  4. Notulen (Ringkasan Hasil &amp; Tindak Lanjut) *
                </label>
                <textarea
                  id="u-notulen"
                  rows={3}
                  value={notulenSummary}
                  onChange={(e) => setNotulenSummary(e.target.value)}
                  placeholder="Catat poin utama sosialisasi, pertanyaan peserta, dan kesepakatan implementasi..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              {umandError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                  {umandError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUmandForm(false)}
                  className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0065A4] px-5 py-2 text-xs font-semibold text-white hover:bg-[#004E82] shadow-sm transition-colors"
                >
                  Simpan Dokumen UMAND
                </button>
              </div>
            </form>
          )}

          {/* UMAND Records List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {umands.map((rec) => {
              const linkedDoc = rec.relatedDocId
                ? documents.find((d) => d.id === rec.relatedDocId)
                : undefined;
              return (
                <article
                  key={rec.id}
                  className="glass-panel p-5 space-y-3 hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#0065A4]">Unit {rec.unit}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{rec.eventDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{rec.participantCount} peserta</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-slate-900 leading-snug">
                        {rec.eventTitle}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">{rec.location}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      5/5 UMAND
                    </span>
                  </div>

                  {linkedDoc && (
                    <p className="text-xs text-slate-600">
                      Dokumen terkait:{' '}
                      <span className="font-mono font-medium text-slate-900">
                        {linkedDoc.docNumber}
                      </span>
                    </p>
                  )}

                  <p className="text-xs text-slate-700 leading-relaxed">{rec.notulenSummary}</p>

                  <dl className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
                    <div className="truncate">
                      <dt className="text-slate-400">Undangan</dt>
                      <dd className="font-mono text-slate-800 truncate">{rec.undanganFile}</dd>
                    </div>
                    <div className="truncate">
                      <dt className="text-slate-400">Materi</dt>
                      <dd className="font-mono text-slate-800 truncate">{rec.materiFile}</dd>
                    </div>
                    <div className="truncate">
                      <dt className="text-slate-400">Absensi</dt>
                      <dd className="font-mono text-slate-800 truncate">{rec.absensiFile}</dd>
                    </div>
                    <div className="truncate">
                      <dt className="text-slate-400">Dokumentasi</dt>
                      <dd className="font-mono text-slate-800 truncate">{rec.dokumentasiFile}</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* TAB 3: TRAINING DARI QR */}
      {projectSubTab === 'training' && (
        <motion.div
          key="proj-training"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="space-y-5"
        >
          <div className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Jadwal &amp; Materi Training Departemen QR ({trainings.length})
              </h2>
              <p className="text-xs text-slate-500">
                Pelatihan pengendalian dokumen, manajemen risiko klinis, RCA/FMEA, dan kesiapan
                akreditasi.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowTrainingForm((v) => !v)}
                className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95 shadow-[0_6px_18px_rgba(0,101,164,0.28)] transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{showTrainingForm ? 'Tutup Form' : 'Tambah Jadwal Training'}</span>
              </button>
            )}
          </div>

          {isAdmin && showTrainingForm && (
            <form
              onSubmit={handleTrainingSubmit}
              className="glass-panel p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900">Tambah Jadwal Pelatihan QR Baru</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="trn-title" className="block text-xs font-semibold text-slate-700">
                    Judul Pelatihan *
                  </label>
                  <input
                    id="trn-title"
                    type="text"
                    value={trnTitle}
                    onChange={(e) => setTrnTitle(e.target.value)}
                    placeholder="Contoh: Pelatihan Audit Internal Mutu Unit"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="trn-date" className="block text-xs font-semibold text-slate-700">
                    Tanggal Pelaksanaan
                  </label>
                  <input
                    id="trn-date"
                    type="date"
                    value={trnDate}
                    onChange={(e) => setTrnDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="trn-trainer" className="block text-xs font-semibold text-slate-700">
                    Narasumber / Trainer
                  </label>
                  <input
                    id="trn-trainer"
                    type="text"
                    value={trnTrainer}
                    onChange={(e) => setTrnTrainer(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="trn-mat" className="block text-xs font-semibold text-slate-700">
                    Berkas Materi Pelatihan *
                  </label>
                  <input
                    id="trn-mat"
                    type="text"
                    value={trnMaterial}
                    onChange={(e) => setTrnMaterial(e.target.value)}
                    placeholder="Modul_Pelatihan_QR.pdf"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Unit Sasaran</p>
                <div className="flex flex-wrap gap-1.5">
                  {HOSPITAL_UNITS.map((u) => {
                    const active = trnUnits.includes(u);
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() =>
                          setTrnUnits((prev) =>
                            prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]
                          )
                        }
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="trn-notes" className="block text-xs font-semibold text-slate-700">
                    Catatan / Ringkasan Pelatihan
                  </label>
                  <input
                    id="trn-notes"
                    type="text"
                    value={trnNotes}
                    onChange={(e) => setTrnNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="trn-part" className="block text-xs font-semibold text-slate-700">
                    Target Peserta
                  </label>
                  <input
                    id="trn-part"
                    type="number"
                    min={1}
                    value={trnParticipants}
                    onChange={(e) => setTrnParticipants(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              {trnError && (
                <p role="alert" className="text-xs text-red-700 font-medium">
                  {trnError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTrainingForm(false)}
                  className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0065A4] px-5 py-2 text-xs font-semibold text-white hover:bg-[#004E82] shadow-sm transition-colors"
                >
                  Simpan Jadwal Training
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {trainings.map((trn) => (
              <article
                key={trn.id}
                className="glass-panel p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:-translate-y-0.5 transition-all"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`font-semibold ${
                        trn.status === 'Selesai' ? 'text-emerald-700' : 'text-sky-700'
                      }`}
                    >
                      {trn.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      {trn.date}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {trn.participants} peserta
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{trn.title}</h3>
                  <p className="text-xs text-slate-600">
                    Narasumber: <strong className="text-slate-800">{trn.trainer}</strong> · Unit:{' '}
                    {trn.targetUnits.join(', ')}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed pt-1">{trn.notes}</p>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      addToast({
                        type: 'info',
                        title: 'Materi Training Diunduh',
                        description: `${trn.materialFile} telah dibuka untuk referensi unit.`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#0065A4]/25 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#004E82] hover:bg-gradient-to-r hover:from-[#0065A4] hover:to-[#00A63E] hover:text-white hover:border-transparent transition-all whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{trn.materialFile}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

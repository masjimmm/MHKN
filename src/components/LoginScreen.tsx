import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Fingerprint,
  Lock,
  Mail,
  ScanFace,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import type { UserRole } from '../types/qr';
import { MayapadaLogo } from './MayapadaLogo';

type AuthMode = 'credentials' | 'biometric';
type BiometricMethod = 'faceid' | 'fingerprint';
type BiometricPhase = 'idle' | 'scanning' | 'matching' | 'verified';

export const LoginScreen: React.FC = () => {
  const { users, loginWithCredentials, quickLoginRole, switchUserById } = useAppStore();
  const [authMode, setAuthMode] = useState<AuthMode>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Biometric Authentication Simulation state
  const activeUsers = users.filter((u) => u.active);
  const [biometricMethod, setBiometricMethod] = useState<BiometricMethod>('faceid');
  const [selectedBioUserId, setSelectedBioUserId] = useState<string>(
    activeUsers[0]?.id ?? 'usr-qr-1'
  );
  const [bioPhase, setBioPhase] = useState<BiometricPhase>('idle');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const clearBioTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Mohon masukkan email karyawan dan kata sandi.');
      return;
    }
    const res = loginWithCredentials(email, password);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const startBiometricScan = () => {
    if (bioPhase !== 'idle') return;
    const targetUser = activeUsers.find((u) => u.id === selectedBioUserId) ?? activeUsers[0];
    if (!targetUser) return;

    clearBioTimers();
    setBioPhase('scanning');

    const t1 = window.setTimeout(() => {
      setBioPhase('matching');
    }, 900);

    const t2 = window.setTimeout(() => {
      setBioPhase('verified');
    }, 1750);

    const t3 = window.setTimeout(() => {
      switchUserById(targetUser.id);
    }, 2450);

    timersRef.current = [t1, t2, t3];
  };

  const cancelBiometricScan = () => {
    clearBioTimers();
    setBioPhase('idle');
  };

  const selectedBioUser =
    activeUsers.find((u) => u.id === selectedBioUserId) ?? activeUsers[0] ?? null;

  const quickRoles: Array<{
    role: UserRole;
    label: string;
    subtitle: string;
    credentialHint: string;
    scope: string;
    icon: React.ReactNode;
    iconBg: string;
  }> = [
    {
      role: 'admin_qr',
      label: 'Admin QR (All Access)',
      subtitle: 'dr. Hendra Wijaya, MARS · Dept. QR',
      credentialHint: 'admin.qr@mayapadahospital.com',
      scope: 'Review, Distribusi, Control Copy, Audit Log, Daftar Akun & Timesheets',
      icon: <ShieldCheck className="w-5 h-5 text-[#0065A4]" />,
      iconBg: 'bg-[#0065A4]/10 border-[#0065A4]/20',
    },
    {
      role: 'approver',
      label: 'Approver (Direktur / Kanit)',
      subtitle: 'dr. Sari Kusumawardani, Sp.PD, MARS',
      credentialHint: 'direktur@mayapadahospital.com',
      scope: 'Persetujuan Waiting Approval, TTD Barcode QR Direktur & Scan TTD',
      icon: <FileCheck2 className="w-5 h-5 text-[#00A63E]" />,
      iconBg: 'bg-[#00A63E]/10 border-[#00A63E]/20',
    },
    {
      role: 'user_unit',
      label: 'User Unit (Kanit IGD)',
      subtitle: 'Ns. Ratna Dewi, S.Kep · Unit IGD',
      credentialHint: 'kanit.igd@mayapadahospital.com',
      scope: 'Edit & Input dokumen Unit IGD · View Only untuk unit lain',
      icon: <Users className="w-5 h-5 text-sky-600" />,
      iconBg: 'bg-sky-500/10 border-sky-500/20',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F0F6FC] relative overflow-hidden flex items-center justify-center px-4 py-8 sm:px-8 lg:px-12">
      {/* iOS Luminous Mesh Wallpaper */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="animate-aurora-a absolute -top-28 -left-24 h-[36rem] w-[36rem] rounded-full blur-[105px]"
          style={{ backgroundColor: 'rgba(0, 101, 164, 0.24)' }}
        />
        <div
          className="animate-aurora-b absolute top-1/4 -right-24 h-[34rem] w-[34rem] rounded-full blur-[105px]"
          style={{ backgroundColor: 'rgba(0, 166, 62, 0.18)' }}
        />
        <div
          className="animate-aurora-c absolute -bottom-32 left-1/3 h-[34rem] w-[34rem] rounded-full blur-[105px]"
          style={{ backgroundColor: 'rgba(56, 189, 248, 0.20)' }}
        />
      </div>

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Institutional Liquid Glass Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 ios-glass rounded-[32px] p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden"
        >
          {/* Subtle luminous brand wash inside glass panel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#0065A4]/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-[#00A63E]/12 blur-3xl"
          />

          <div className="relative">
            <MayapadaLogo variant="full" />

            <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0065A4]/10 border border-[#0065A4]/20 px-3.5 py-1 text-xs font-semibold text-[#0065A4]">
              <Sparkles className="w-3.5 h-3.5 text-[#00A63E]" />
              <span>QR Portal — Mayapada Hospital Kuningan (MHKN)</span>
            </div>

            <h1 className="mt-4 text-3xl sm:text-[36px] font-extrabold tracking-tight text-slate-900 leading-[1.15] text-balance">
              Manajemen Dokumen Terkendali &amp;{' '}
              <span className="bg-gradient-to-r from-[#0065A4] to-[#00A63E] bg-clip-text text-transparent">
                Keselamatan Pasien
              </span>
            </h1>

            <p className="mt-4 text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-xl">
              Pusat kendali regulasi resmi Mayapada Hospital Kuningan untuk siklus hidup Kebijakan,
              Pedoman, Panduan, SPO, SK, bukti sosialisasi UMAND, pratinjau PDF terkendali, ekspor
              laporan Excel/PDF, serta kesiapan akreditasi STARKES.
            </p>

            <dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-[22px] bg-white/65 border border-white/90 p-4 shadow-2xs">
                <dt className="text-xs font-bold text-[#0065A4] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0065A4]" />
                  Siklus Hidup 6 Tahap
                </dt>
                <dd className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Draft, Tinjauan QR, TTD Approver &amp; Barcode QR Direktur, Distribusi Control
                  Copy, Evaluasi H-6/H-3/H-1, hingga Revisi atau Obsolete.
                </dd>
              </div>
              <div className="rounded-[22px] bg-white/65 border border-white/90 p-4 shadow-2xs">
                <dt className="text-xs font-bold text-[#008532] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00A63E]" />
                  Keamanan &amp; Audit Trail
                </dt>
                <dd className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Akses akun pre-created Admin QR, simulasi biometrik Face ID / Sidik Jari,
                  pratinjau PDF in-browser, serta Document Audit Log real-time.
                </dd>
              </div>
            </dl>
          </div>

          <div className="relative mt-8 pt-5 border-t border-slate-200/70 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-slate-600">
              Mayapada Hospital Kuningan ·{' '}
              <span className="italic font-semibold text-[#00A63E]">Experience Better Care</span>
            </span>
            <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0065A4]/10 text-[#0065A4]">
              SNARS / STARKES Ready
            </span>
          </div>
        </motion.div>

        {/* Right Authentication, Biometric Simulation & Quick Demo Column */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 ios-sheet rounded-[32px] p-6 sm:p-8 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  Masuk ke QR Portal
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-500">
                  Pilih login kredensial resmi, verifikasi biometrik, atau simulasi peran.
                </p>
              </div>
            </div>

            {/* iOS Segmented Control: Credentials vs Biometric */}
            <div
              role="tablist"
              aria-label="Metode autentikasi"
              className="mt-5 ios-segmented p-1 grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'credentials'}
                onClick={() => {
                  cancelBiometricScan();
                  setAuthMode('credentials');
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-full py-2 px-3 text-xs font-semibold transition-all ${
                  authMode === 'credentials'
                    ? 'bg-white text-[#0065A4] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Akun &amp; Kata Sandi</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'biometric'}
                onClick={() => setAuthMode('biometric')}
                className={`inline-flex items-center justify-center gap-2 rounded-full py-2 px-3 text-xs font-semibold transition-all ${
                  authMode === 'biometric'
                    ? 'bg-white text-[#0065A4] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ScanFace className="w-3.5 h-3.5 text-[#00A63E]" />
                <span>Biometrik (Face ID)</span>
              </button>
            </div>

            <AnimatePresence mode="wait">
              {authMode === 'credentials' ? (
                <motion.form
                  key="credentials-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleSubmit}
                  className="mt-5 space-y-3.5"
                >
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Karyawan MHKN
                    </label>
                    <div className="mt-1.5 relative">
                      <Mail className="w-4 h-4 text-[#0065A4]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama.unit@mayapadahospital.com"
                        className="w-full rounded-2xl border border-white/90 bg-white/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-[#0065A4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0065A4]/20 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Kata Sandi
                    </label>
                    <div className="mt-1.5 relative">
                      <Lock className="w-4 h-4 text-[#0065A4]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi akun"
                        className="w-full rounded-2xl border border-white/90 bg-white/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-[#0065A4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0065A4]/20 transition-all"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="submit"
                      className="btn-shimmer flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#0284C7] hover:from-[#004E82] hover:to-[#0065A4] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(0,101,164,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0065A4] focus-visible:ring-offset-2 transition-all whitespace-nowrap"
                    >
                      <span>Masuk dengan Akun Resmi</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('biometric')}
                      aria-label="Masuk menggunakan Biometrik Face ID atau Sidik Jari"
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-white/90 bg-white/75 hover:bg-white px-4 py-2.5 text-xs font-semibold text-[#0065A4] shadow-2xs transition-all whitespace-nowrap"
                    >
                      <ScanFace className="w-4 h-4 text-[#00A63E]" />
                      <span>Face ID / Touch ID</span>
                    </button>
                  </div>
                </motion.form>
              ) : (
                <motion.div
                  key="biometric-panel"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="mt-5 rounded-[24px] bg-white/65 border border-white/90 p-5 space-y-4 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95)]"
                >
                  {/* Biometric Sensor Modality Selector */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={bioPhase !== 'idle'}
                      onClick={() => setBiometricMethod('faceid')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                        biometricMethod === 'faceid'
                          ? 'bg-[#0065A4]/10 border-[#0065A4]/35 text-[#004E82] shadow-2xs'
                          : 'bg-white/70 border-white/80 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <ScanFace className="w-4 h-4 text-[#0065A4]" />
                      <span>Face ID</span>
                    </button>
                    <button
                      type="button"
                      disabled={bioPhase !== 'idle'}
                      onClick={() => setBiometricMethod('fingerprint')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                        biometricMethod === 'fingerprint'
                          ? 'bg-[#00A63E]/10 border-[#00A63E]/35 text-[#008532] shadow-2xs'
                          : 'bg-white/70 border-white/80 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <Fingerprint className="w-4 h-4 text-[#00A63E]" />
                      <span>Touch ID / Sidik Jari</span>
                    </button>
                  </div>

                  {/* Enrolled Staff Biometric Profile */}
                  <div>
                    <label
                      htmlFor="biometric-account-select"
                      className="block text-[11px] font-semibold text-slate-600 mb-1.5"
                    >
                      Profil Biometrik Terdaftar (MHKN Enclave)
                    </label>
                    <select
                      id="biometric-account-select"
                      disabled={bioPhase !== 'idle'}
                      value={selectedBioUserId}
                      onChange={(e) => setSelectedBioUserId(e.target.value)}
                      className="w-full rounded-2xl border border-white/95 bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-slate-800 shadow-2xs focus:border-[#0065A4] focus:outline-none focus:ring-2 focus:ring-[#0065A4]/20"
                    >
                      {activeUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} — {u.title} ({u.unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Interactive Biometric Scanner Display */}
                  <div className="flex flex-col items-center justify-center py-3 text-center">
                    <div className="relative w-24 h-24 flex items-center justify-center">
                      {/* Pulsing halo while scanning */}
                      {(bioPhase === 'scanning' || bioPhase === 'matching') && (
                        <>
                          <span className="absolute inset-0 rounded-[26px] bg-[#0065A4]/20 animate-ping" />
                          <span className="absolute -inset-2 rounded-[30px] border-2 border-[#0EA5E9]/45 animate-pulse" />
                        </>
                      )}

                      <div
                        className={`relative w-20 h-20 rounded-[24px] flex items-center justify-center overflow-hidden border transition-all duration-300 shadow-lg ${
                          bioPhase === 'verified'
                            ? 'bg-gradient-to-br from-[#00A63E] to-[#16A34A] border-emerald-200 text-white shadow-[0_10px_28px_rgba(0,166,62,0.38)]'
                            : bioPhase === 'scanning' || bioPhase === 'matching'
                            ? 'bg-gradient-to-br from-[#0065A4] to-[#0EA5E9] border-sky-200 text-white shadow-[0_10px_28px_rgba(0,101,164,0.35)]'
                            : 'bg-white border-white text-[#0065A4]'
                        }`}
                      >
                        {(bioPhase === 'scanning' || bioPhase === 'matching') && (
                          <div
                            aria-hidden="true"
                            className="animate-bio-sweep absolute inset-x-2 h-0.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.95)]"
                          />
                        )}

                        {bioPhase === 'verified' ? (
                          <CheckCircle2 className="w-10 h-10 text-white" />
                        ) : biometricMethod === 'faceid' ? (
                          <ScanFace className="w-10 h-10" />
                        ) : (
                          <Fingerprint className="w-10 h-10" />
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm font-bold text-slate-900">
                      {bioPhase === 'idle' &&
                        (biometricMethod === 'faceid'
                          ? 'Siap Memindai Face ID'
                          : 'Tempelkan Jari pada Sensor Touch ID')}
                      {bioPhase === 'scanning' &&
                        (biometricMethod === 'faceid'
                          ? 'Memindai kontur wajah 3D...'
                          : 'Membaca pola sidik jari...')}
                      {bioPhase === 'matching' && 'Mencocokkan kunci enkripsi MHKN...'}
                      {bioPhase === 'verified' && 'Identitas Biometrik Terverifikasi!'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {selectedBioUser
                        ? `${selectedBioUser.name} · ${selectedBioUser.email}`
                        : 'Pilih akun staf aktif'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {bioPhase === 'idle' ? (
                      <button
                        type="button"
                        onClick={startBiometricScan}
                        className="btn-shimmer w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(0,101,164,0.28)] hover:brightness-105 transition-all"
                      >
                        {biometricMethod === 'faceid' ? (
                          <ScanFace className="w-4 h-4" />
                        ) : (
                          <Fingerprint className="w-4 h-4" />
                        )}
                        <span>
                          {biometricMethod === 'faceid'
                            ? 'Mulai Verifikasi Face ID'
                            : 'Mulai Verifikasi Sidik Jari'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={bioPhase === 'verified'}
                        onClick={cancelBiometricScan}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-60 transition-all"
                      >
                        {bioPhase === 'verified' ? 'Membuka QR Portal MHKN...' : 'Batalkan Pemindaian'}
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick Demo Login */}
          <div className="mt-6 pt-5 border-t border-slate-200/75">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wide text-slate-700">
                Quick Demo Login (Simulasi Peran)
              </h3>
              <span className="text-[11px] font-medium text-[#0065A4]">1-klik beralih peran</span>
            </div>

            <div className="mt-3 space-y-2">
              {quickRoles.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => quickLoginRole(item.role)}
                  className="w-full text-left rounded-[20px] border border-white/85 bg-white/55 px-3.5 py-2.5 hover:bg-white/90 hover:border-[#0065A4]/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0065A4] transition-all flex items-start gap-3 group"
                >
                  <div
                    className={`mt-0.5 rounded-[14px] border p-2 transition-transform group-hover:scale-105 shrink-0 ${item.iconBg}`}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-slate-900">{item.label}</span>
                      <span className="text-[11px] font-semibold text-[#0065A4] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                        <UserCheck className="w-3.5 h-3.5" />
                        Masuk
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{item.subtitle}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">{item.scope}</p>
                  </div>
                </button>
              ))}
            </div>

            <p className="mt-3.5 text-[11px] text-slate-500 leading-relaxed">
              Tidak tersedia registrasi publik. Akun karyawan dikelola melalui menu{' '}
              <span className="font-semibold text-slate-700">Daftar Akun</span> oleh Admin QR
              Mayapada Hospital Kuningan.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

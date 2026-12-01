import React, { useState } from 'react';
import { ShieldAlert, UserPlus } from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import { HOSPITAL_UNITS, type HospitalUnit, type UserRole } from '../types/qr';
import { PageHeroBanner } from './PageHeroBanner';

const ROLE_LABELS: Record<UserRole, string> = {
  admin_qr: 'Admin QR (All Access)',
  approver: 'Approver (Direktur / Kanit / Kadept)',
  user_unit: 'User Unit (Edit Unit Sendiri)',
};

export const AccountsView: React.FC = () => {
  const { users, currentUser, createUserAccount, toggleUserActive, switchUserById } = useAppStore();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('mhkn2026');
  const [title, setTitle] = useState('Kanit');
  const [role, setRole] = useState<UserRole>('user_unit');
  const [unit, setUnit] = useState<HospitalUnit>('IGD');
  const [errorMsg, setErrorMsg] = useState('');

  if (currentUser?.role !== 'admin_qr') {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-red-900">Akses Khusus Admin QR</h2>
          <p className="mt-1 text-xs text-red-700">
            Menu Daftar Akun hanya dapat diakses oleh Admin Departemen Quality &amp; Risk.
          </p>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !password.trim() || !title.trim()) {
      setErrorMsg('Semua kolom wajib diisi untuk membuat akun karyawan.');
      return;
    }
    const res = createUserAccount({
      name: name.trim(),
      email: email.trim(),
      password: password.trim(),
      title: title.trim(),
      role,
      unit,
    });
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      return;
    }
    setName('');
    setEmail('');
    setPassword('mhkn2026');
    setTitle('Kanit');
    setRole('user_unit');
    setShowCreate(false);
  };

  const activeCount = users.filter((u) => u.active).length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Manajemen Akses &amp; RBAC"
        title="Daftar Akun Karyawan &amp; Hak Akses (RBAC)"
        subtitle="Kelola akun pre-created untuk Direktur, Kanit, Kadiv, Kadept, dan Tim QR. Pengguna langsung login menggunakan email &amp; kata sandi default yang dibuatkan Admin QR."
        pills={[
          { label: 'Total Akun', value: `${users.length} pengguna` },
          { label: 'Aktif', value: `${activeCount} akun` },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#004E82] shadow-[0_8px_24px_rgba(0,40,80,0.18)] hover:bg-white transition-all whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 text-[#00A63E]" />
            <span>{showCreate ? 'Tutup Form Akun' : 'Tambah Akun Baru'}</span>
          </button>
        }
      />

      {/* Create New Account Form */}
      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="glass-panel p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
            Buat Akun Karyawan Baru (Pre-Created Account)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-semibold text-slate-700">
                Nama Lengkap &amp; Gelar *
              </label>
              <input
                id="acc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: dr. Dimas Pratama, Sp.EM"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-email" className="block text-xs font-semibold text-slate-700">
                Email Karyawan *
              </label>
              <input
                id="acc-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dimas.igd@mayapadahospital.com"
                className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 py-2 text-sm focus:border-[#0065A4] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-pass" className="block text-xs font-semibold text-slate-700">
                Password Default *
              </label>
              <input
                id="acc-pass"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-title" className="block text-xs font-semibold text-slate-700">
                Jabatan (Kanit / Kadiv / Kadept / Direktur) *
              </label>
              <input
                id="acc-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Kanit IGD / Kadiv Farmasi / Kadept Keperawatan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-role" className="block text-xs font-semibold text-slate-700">
                Tingkat Hak Akses (Role)
              </label>
              <select
                id="acc-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="user_unit">User Unit (Edit Unit Sendiri, View Unit Lain)</option>
                <option value="approver">Approver (Direktur / Kanit / Kadept)</option>
                <option value="admin_qr">Admin QR (All Access)</option>
              </select>
            </div>

            <div>
              <label htmlFor="acc-unit" className="block text-xs font-semibold text-slate-700">
                Unit Kerja
              </label>
              <select
                id="acc-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as HospitalUnit)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {HOSPITAL_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-full bg-gradient-to-r from-[#0065A4] to-[#00A63E] px-5 py-2 text-xs font-semibold text-white hover:opacity-95 shadow-sm transition-all"
            >
              Simpan &amp; Aktifkan Akun
            </button>
          </div>
        </form>
      )}

      {/* Accounts Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/60 border-b border-slate-200/70 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Nama &amp; Email Karyawan</th>
                <th className="py-3 px-3 font-semibold">Jabatan &amp; Hak Akses</th>
                <th className="py-3 px-3 font-semibold">Unit</th>
                <th className="py-3 px-3 font-semibold">Password Default</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-xs font-mono text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="text-xs font-semibold text-slate-800">{u.title}</p>
                    <p className="text-xs text-slate-500">{ROLE_LABELS[u.role]}</p>
                  </td>
                  <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                    {u.unit}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {u.password}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {u.active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {u.active && u.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => switchUserById(u.id)}
                        className="rounded-full border border-[#0065A4]/25 bg-white/85 px-3 py-1 text-xs font-semibold text-[#0065A4] hover:bg-[#0065A4] hover:text-white transition-colors"
                      >
                        Uji Login
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleUserActive(u.id)}
                      className="rounded-full border border-slate-200 bg-white/85 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

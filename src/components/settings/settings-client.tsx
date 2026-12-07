"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Store, UserCheck, ShieldCheck, Check, Loader2 } from "lucide-react";
import {
  SettingsPageData,
  updateBusinessProfileAction,
  updateAdminAccountAction,
  changePasswordAction,
} from "@/actions/settings";

interface SettingsClientProps {
  initialData: SettingsPageData;
}

export function SettingsClient({ initialData }: SettingsClientProps) {
  const router = useRouter();
  const { success, error } = useToast();

  // Business Profile State
  const [businessName, setBusinessName] = useState(initialData.businessName);
  const [businessPhone, setBusinessPhone] = useState(initialData.businessPhone);
  const [businessAddress, setBusinessAddress] = useState(initialData.businessAddress);
  const [currency, setCurrency] = useState(initialData.currency);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Admin Account State
  const [adminName, setAdminName] = useState(initialData.adminName);
  const [adminEmail, setAdminEmail] = useState(initialData.adminEmail);
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  // Change Password State
  const [currPass, setCurrPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      error("Gagal", "Nama usaha tidak boleh kosong");
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await updateBusinessProfileAction({
        businessName,
        businessPhone,
        businessAddress,
        currency,
      });
      if (!res.success) {
        error("Gagal", res.error || "Gagal menyimpan profil usaha");
        return;
      }
      success("Profil Disimpan", "Data identitas TOAST,inc berhasil disimpan ke database.");
      router.refresh();
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) {
      error("Gagal", "Nama admin tidak boleh kosong");
      return;
    }
    if (!adminEmail.includes("@")) {
      error("Gagal", "Format email tidak valid");
      return;
    }

    setIsSavingAccount(true);
    try {
      const res = await updateAdminAccountAction({
        name: adminName,
        email: adminEmail,
      });
      if (!res.success) {
        error("Gagal", res.error || "Gagal memperbarui akun");
        return;
      }
      success("Akun Diperbarui", "Data administrator & sesi login berhasil diperbarui.");
      router.refresh();
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currPass) {
      error("Gagal", "Password saat ini wajib diisi");
      return;
    }
    if (newPass.length < 6) {
      error("Gagal", "Password baru minimal 6 karakter");
      return;
    }
    if (newPass !== confirmPass) {
      error("Gagal", "Konfirmasi password baru tidak cocok");
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await changePasswordAction({
        currentPassword: currPass,
        newPassword: newPass,
      });
      if (!res.success) {
        error("Gagal", res.error || "Gagal mengganti password");
        return;
      }
      setCurrPass("");
      setNewPass("");
      setConfirmPass("");
      success("Password Diganti", "Password baru Anda telah aktif di database.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <>
      <Header
        title="Pengaturan Sistem"
        subtitle="Kelola profil usaha TOAST,inc, akun administrator, dan konfigurasi persediaan"
      />
      <div className="p-6 space-y-6 max-w-4xl">
        {/* Business Profile Setting */}
        <Card className="border shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-600" />
              <CardTitle className="text-base">Profil Usaha & Konfigurasi</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Informasi identitas UMKM TOAST,inc yang tersimpan di database
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="businessName">Nama Usaha</Label>
                  <Input
                    id="businessName"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Nomor Telepon / WhatsApp</Label>
                  <Input
                    id="phone"
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="currency">Mata Uang Sistem</Label>
                  <select
                    id="currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="IDR">IDR (Rupiah - Rp)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">Alamat Gerai / Dapur Utama</Label>
                <Input
                  id="address"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                />
              </div>
              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={isSavingProfile}
                  className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
                >
                  {isSavingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Simpan Profil
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Admin Account Settings */}
        <Card className="border shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-amber-600" />
              <CardTitle className="text-base">Akun Administrator</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Kelola nama tampilan dan email login yang aktif
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="adminName">Nama Lengkap</Label>
                  <Input
                    id="adminName"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adminEmail">Email Login</Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={isSavingAccount}
                  className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
                >
                  {isSavingAccount ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Perbarui Akun
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="border shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
              <CardTitle className="text-base">Keamanan & Ubah Password</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Password baru akan langsung dienkripsi menggunakan bcrypt di database
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="currPass">Password Saat Ini</Label>
                <Input
                  id="currPass"
                  type="password"
                  placeholder="••••••••"
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="newPass">Password Baru</Label>
                  <Input
                    id="newPass"
                    type="password"
                    placeholder="Minimal 6 karakter"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPass">Konfirmasi Password Baru</Label>
                  <Input
                    id="confirmPass"
                    type="password"
                    placeholder="Ulangi password baru"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={isSavingPassword}
                  className="gap-2 border-amber-600 text-amber-600 hover:bg-amber-50"
                >
                  {isSavingPassword ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  Ganti Password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

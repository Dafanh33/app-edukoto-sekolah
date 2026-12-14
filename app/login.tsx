import { useRouter } from "expo-router";
import {
  Building2,
  Camera,
  CheckCircle2,
  Crown,
  Edit3,
  GraduationCap,
  KeyRound,
  Lock,
  MessageCircle,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EduKotoLogo } from "@/components/EduKotoLogo";
import { LiveTopBar } from "@/components/LiveTopBar";
import { MediaBackground } from "@/components/MediaBackground";
import { MinangkabauBatikPattern } from "@/components/MinangkabauBatikPattern";
import { OtaUpdateBanner } from "@/components/OtaUpdateBanner";
import { SchoolLogo } from "@/components/SchoolLogo";
import { GENDER_LABELS } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Gender, School, SchoolLevel, UserRole } from "@/types";
import type { LucideIcon } from "lucide-react-native";

const DEMO_ROLES: {
  role: UserRole;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  bg: string;
  border: string;
  iconColor: string;
}[] = [
  {
    role: "SUPER_ADMIN",
    title: "Super Admin (ivkoto)",
    subtitle: "KKN UGM · Wali Nagari · Camat",
    icon: Crown,
    bg: "bg-amber-50",
    border: "border-amber-400",
    iconColor: "#B45309",
  },
  {
    role: "ADMIN",
    title: "Admin Sekolah",
    subtitle: "Kepsek / TU / Guru Admin",
    icon: Building2,
    bg: "bg-emerald-soft",
    border: "border-emerald-300",
    iconColor: "#065F46",
  },
  {
    role: "KIOSK",
    title: "Mode Kios Kamera",
    subtitle: "Scan Wajah 3-Arah Gerbang",
    icon: Camera,
    bg: "bg-amber-50",
    border: "border-amber-300",
    iconColor: "#D97706",
  },
  {
    role: "TEACHER",
    title: "Guru Mapel / Wali Kelas",
    subtitle: "E-Learning, Nilai & Jurnal",
    icon: GraduationCap,
    bg: "bg-blue-50",
    border: "border-blue-300",
    iconColor: "#1D4ED8",
  },
  {
    role: "COUNSELOR",
    title: "Guru BK (Safe-School)",
    subtitle: "Aduan Anti-Bullying",
    icon: ShieldAlert,
    bg: "bg-red-50",
    border: "border-red-300",
    iconColor: "#DC2626",
  },
  {
    role: "STUDENT",
    title: "Siswa / Murid",
    subtitle: "Tugas, Jurnal & Lapor Aman",
    icon: Users,
    bg: "bg-slate-50",
    border: "border-slate-300",
    iconColor: "#334155",
  },
];

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { schools, refreshSchools, loginWithCredentials, loginDemo } = useAuth();

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    schools[0]?.id || "sch-sdn01-gt"
  );
  const [nagariFilter, setNagariFilter] = useState<string>("ALL");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busyRole, setBusyRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shimmerTick, setShimmerTick] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Modal 1: Reset Username / Password Request (Approval Workflow)
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetSchoolId, setResetSchoolId] = useState(
    schools[0]?.id || "sch-sdn01-gt"
  );
  const [resetCurrentId, setResetCurrentId] = useState("");
  const [resetFullName, setResetFullName] = useState("");
  const [resetNewUser, setResetNewUser] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetReason, setResetReason] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  // Modal 1b: Student Self-Registration (Approval Workflow)
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regSchoolId, setRegSchoolId] = useState(
    schools[0]?.id || "sch-sdn01-gt"
  );
  const [regFullName, setRegFullName] = useState("");
  const [regNisn, setRegNisn] = useState("");
  const [regClass, setRegClass] = useState("");
  const [regGender, setRegGender] = useState<Gender>("LAKI_LAKI");
  const [regPassword, setRegPassword] = useState("");
  const [regBusy, setRegBusy] = useState(false);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  // Modal 2: CRUD Sekolah di Layar Awal (Create, Update, Delete)
  const [schoolCrudOpen, setSchoolCrudOpen] = useState(false);
  const [saUser, setSaUser] = useState("ivkoto");
  const [saPass, setSaPass] = useState("");
  const [crudEditId, setCrudEditId] = useState<string | null>(null);
  const [crudName, setCrudName] = useState("");
  const [crudLevel, setCrudLevel] = useState<SchoolLevel>("SD");
  const [crudNagari, setCrudNagari] = useState("Nagari Guguak Tabek Sarojo");
  const [crudAdminUser, setCrudAdminUser] = useState("");
  const [crudCutoff, setCrudCutoff] = useState("07:30:00");
  const [crudBusy, setCrudBusy] = useState(false);
  const [crudMessage, setCrudMessage] = useState<string | null>(null);
  const [crudError, setCrudError] = useState<string | null>(null);

  const isWide = width >= 920;
  const activeSchool =
    schools.find((s) => s.id === selectedSchoolId) || schools[0];

  // Keep selectedSchoolId, regSchoolId, and resetSchoolId synchronized with real Neon DB school IDs once loaded
  useEffect(() => {
    if (schools.length === 0) return;
    const firstId = schools[0].id;
    if (!schools.some((s) => s.id === selectedSchoolId)) {
      setSelectedSchoolId(firstId);
    }
    if (!schools.some((s) => s.id === regSchoolId)) {
      setRegSchoolId(firstId);
    }
    if (!schools.some((s) => s.id === resetSchoolId)) {
      setResetSchoolId(firstId);
    }
  }, [schools, selectedSchoolId, regSchoolId, resetSchoolId]);

  const filteredSchools = schools.filter((s) => {
    if (nagariFilter === "ALL") return true;
    if (nagariFilter === "KOTO_GADANG")
      return s.nagari.toLowerCase().includes("koto gadang");
    if (nagariFilter === "GUGUAK")
      return s.nagari.toLowerCase().includes("guguak");
    return (
      !s.nagari.toLowerCase().includes("koto gadang") &&
      !s.nagari.toLowerCase().includes("guguak")
    );
  });

  const handleCredentialLogin = async () => {
    if (!identifier.trim() || !password) {
      setError("Masukkan Username / NISN dan Kata Sandi Anda.");
      return;
    }
    setError(null);
    setBusyRole("FORM");
    setShimmerTick((t) => t + 1);
    try {
      await loginWithCredentials({
        schoolId: activeSchool?.id || selectedSchoolId,
        identifier: identifier.trim(),
        password,
      });
      router.replace("/(app)");
    } catch (e) {
      setError((e as Error).message || "Gagal masuk. Periksa data Anda.");
    } finally {
      setBusyRole(null);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setBusyRole(role);
    setShimmerTick((t) => t + 1);
    try {
      await loginDemo(activeSchool?.id || selectedSchoolId, role);
      if (role === "KIOSK") {
        router.replace("/(app)/attendance");
      } else {
        router.replace("/(app)");
      }
    } catch (e) {
      setError((e as Error).message || "Gagal masuk mode demo.");
    } finally {
      setBusyRole(null);
    }
  };

  const handleSubmitResetRequest = async () => {
    setResetError(null);
    setResetSuccess(null);
    if (!resetCurrentId.trim() || !resetFullName.trim()) {
      setResetError("Username/NISN saat ini dan Nama Lengkap wajib diisi.");
      return;
    }
    if (!resetNewUser.trim() && !resetNewPass.trim()) {
      setResetError(
        "Isi minimal Username Baru atau Kata Sandi Baru yang diinginkan."
      );
      return;
    }
    setResetBusy(true);
    try {
      const targetSchool =
        schools.find((s) => s.id === resetSchoolId) || activeSchool || schools[0];
      if (!targetSchool) {
        setResetError("Silakan pilih sekolah terlebih dahulu.");
        setResetBusy(false);
        return;
      }
      await api.submitResetRequest({
        schoolId: targetSchool.id,
        currentIdentifier: resetCurrentId.trim(),
        fullName: resetFullName.trim(),
        requestedUsername: resetNewUser.trim() || undefined,
        requestedPassword: resetNewPass.trim() || undefined,
        reason: resetReason.trim() || undefined,
      });
      setResetSuccess(
        "Pengajuan reset berhasil dikirim (Status: MENUNGGU PERSETUJUAN). Akun Anda baru berubah setelah disetujui oleh Admin Sekolah atau Super Admin (ivkoto)."
      );
      setResetCurrentId("");
      setResetFullName("");
      setResetNewUser("");
      setResetNewPass("");
      setResetReason("");
    } catch (e) {
      setResetError((e as Error).message || "Gagal mengirim pengajuan reset.");
    } finally {
      setResetBusy(false);
    }
  };

  const handleSubmitStudentReg = async () => {
    setRegError(null);
    setRegSuccess(null);
    if (
      !regFullName.trim() ||
      !regNisn.trim() ||
      !regClass.trim() ||
      !regPassword.trim()
    ) {
      setRegError(
        "Nama Lengkap, NISN, Kelas, dan Kata Sandi wajib diisi lengkap."
      );
      return;
    }
    setRegBusy(true);
    try {
      const targetSchool =
        schools.find((s) => s.id === regSchoolId) || activeSchool || schools[0];
      if (!targetSchool) {
        setRegError("Silakan pilih sekolah terlebih dahulu.");
        setRegBusy(false);
        return;
      }
      await api.submitStudentRegRequest({
        schoolId: targetSchool.id,
        fullName: regFullName.trim(),
        nisn: regNisn.trim(),
        className: regClass.trim(),
        gender: regGender,
        password: regPassword.trim(),
      });
      setRegSuccess(
        `Pendaftaran akun atas nama ${regFullName.trim()} (NISN ${regNisn.trim()}) berhasil dikirim! Menunggu persetujuan Admin Sekolah atau Super Admin (ivkoto) sebelum dapat digunakan untuk login.`
      );
      setRegFullName("");
      setRegNisn("");
      setRegClass("");
      setRegPassword("");
    } catch (e) {
      setRegError((e as Error).message || "Gagal mendaftar akun siswa.");
    } finally {
      setRegBusy(false);
    }
  };

  const handleSaveSchoolCrud = async () => {
    setCrudError(null);
    setCrudMessage(null);
    if (!saPass.trim()) {
      setCrudError(
        "Masukkan password Super Admin (ivkoto) untuk melakukan CRUD sekolah."
      );
      return;
    }
    if (!crudName.trim() || !crudNagari.trim()) {
      setCrudError("Nama sekolah dan nama nagari wajib diisi.");
      return;
    }
    setCrudBusy(true);
    try {
      if (crudEditId) {
        await api.updateSchool(crudEditId, {
          name: crudName.trim(),
          shortName: crudName.trim(),
          level: crudLevel,
          nagari: crudNagari.trim(),
          cutoffTime: crudCutoff.trim() || "07:30:00",
          superAdminUser: saUser.trim(),
          superAdminPass: saPass,
        });
        setCrudMessage(`Data sekolah "${crudName.trim()}" berhasil diperbarui.`);
      } else {
        const res = await api.createSchool({
          name: crudName.trim(),
          shortName: crudName.trim(),
          level: crudLevel,
          nagari: crudNagari.trim(),
          cutoffTime: crudCutoff.trim() || "07:30:00",
          adminUsername: crudAdminUser.trim() || undefined,
          superAdminUser: saUser.trim(),
          superAdminPass: saPass,
        });
        setSelectedSchoolId(res.school.id);
        setCrudMessage(
          `Sekolah baru ditambahkan! Username Admin: "${res.adminUsername}" · Password: kknugm2027*`
        );
      }
      setCrudEditId(null);
      setCrudName("");
      setCrudAdminUser("");
      await refreshSchools();
    } catch (e) {
      setCrudError((e as Error).message || "Gagal menyimpan data sekolah.");
    } finally {
      setCrudBusy(false);
    }
  };

  const handleDeleteSchoolCrud = async (target: School) => {
    setCrudError(null);
    setCrudMessage(null);
    if (!saPass.trim()) {
      setCrudError(
        "Masukkan password Super Admin (ivkoto) terlebih dahulu untuk menghapus sekolah."
      );
      return;
    }
    setCrudBusy(true);
    try {
      await api.deleteSchool(target.id, {
        superAdminUser: saUser.trim(),
        superAdminPass: saPass,
      });
      await refreshSchools();
      setCrudMessage(`Sekolah "${target.shortName}" berhasil dihapus.`);
    } catch (e) {
      setCrudError((e as Error).message || "Gagal menghapus sekolah.");
    } finally {
      setCrudBusy(false);
    }
  };

  const openBugReportWhatsApp = () => {
    const url =
      "https://wa.me/6282283125230?text=Halo%20Tim%20KKN%20UGM%20EduKoto%20IV%20Koto%2C%20saya%20ingin%20melaporkan%20masalah%2Fbug%20sistem%3A%20";
    Linking.openURL(url).catch(() => {});
  };

  const HeroSection = (
    <Pressable
      onPress={() => setShimmerTick((t) => t + 1)}
      style={{ paddingTop: isWide ? 28 : 18 }}
      className={`bg-emerald-edukoto px-6 pb-8 relative overflow-hidden ${
        isWide ? "w-[44%] justify-between min-h-screen" : ""
      }`}
    >
      {/* Customizable Photo/Video Login Background */}
      <MediaBackground
        mediaUrl={activeSchool?.loginBgUrl}
        mediaType={activeSchool?.loginBgType}
        scrimColor="rgba(6, 78, 59, 0.78)"
      />

      {/* Interactive Minangkabau Batik Tanah Liek & Songket Pattern */}
      <MinangkabauBatikPattern
        variant="dark"
        opacity={0.13}
        shimmerTrigger={shimmerTick}
        parallaxY={scrollY}
      />

      <View className="z-10">
        <View className="flex-row items-center gap-3.5 mb-4">
          {activeSchool?.logoUrl ? (
            <SchoolLogo
              logoUrl={activeSchool.logoUrl}
              size={isWide ? 66 : 54}
              roundedClassName="rounded-2xl"
            />
          ) : (
            <EduKotoLogo
              size={isWide ? 66 : 54}
              roundedClassName="rounded-2xl"
            />
          )}
          <View className="flex-1">
            <View className="flex-row items-center gap-2 flex-wrap">
              <Text className="text-white font-extrabold text-2xl tracking-tight">
                EduKoto
              </Text>
              <View className="px-2.5 py-0.5 rounded-full bg-songket-gold">
                <Text className="text-white text-[10px] font-bold">
                  IV KOTO · AGAM
                </Text>
              </View>
            </View>
            <Text className="text-emerald-100 text-xs mt-0.5">
              Portal Sekolah Terpadu Nagari Koto Gadang & Guguak Tabek Sarojo
            </Text>
          </View>
        </View>

        {/* Marawa Cultural Strip */}
        <View className="flex-row h-1.5 rounded-full overflow-hidden mb-4">
          <View className="flex-1 bg-slate-900" />
          <View className="flex-1 bg-marawa-red" />
          <View className="flex-1 bg-amber-400" />
        </View>

        <Text className="text-white font-bold text-xl leading-snug mb-2">
          Absensi Wajah AI 3-Sudut, E-Learning, Jurnal Harian & Perlindungan Siswa
        </Text>
        <Text className="text-emerald-100/95 text-xs leading-relaxed">
          Berbalut motif budaya Batik Tanah Liek & Ukiran Songket Minangkabau.
          Dilengkapi verifikasi wajah 1 akun 1 wajah, suara gender, keamanan
          siber terenkripsi, dan update otomatis OTA.
        </Text>
      </View>

      {isWide && (
        <View className="mt-6 bg-black/25 border border-amber-400/30 rounded-2xl p-4 z-10">
          <Text className="text-amber-300 font-bold text-xs uppercase tracking-wider mb-2">
            Sekolah Prioritas ({schools.length} Portal)
          </Text>
          {schools.map((sch) => (
            <View
              key={sch.id}
              className="flex-row items-center gap-2.5 py-1.5 border-b border-white/10 last:border-b-0"
            >
              <SchoolLogo
                logoUrl={sch.logoUrl}
                size={26}
                roundedClassName="rounded-lg"
              />
              <Text
                className="text-white text-xs font-medium flex-1"
                numberOfLines={1}
              >
                {sch.name}
              </Text>
              <Text className="text-amber-300 text-[10px] font-bold">
                {sch.adminUsername || sch.level}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );

  const FormSection = (
    <ScrollView
      className="flex-1 bg-paper-white"
      contentContainerStyle={{
        padding: isWide ? 28 : 16,
        paddingBottom: insets.bottom + 36,
      }}
      showsVerticalScrollIndicator={false}
      onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={32}
    >
      <View className="max-w-2xl w-full self-center">
        {/* Step 1: Multi-Tenant Priority School Selector + CRUD Button */}
        <View className="bg-white rounded-3xl p-5 border border-slate-200 mb-4 shadow-sm relative overflow-hidden">
          <MinangkabauBatikPattern
            variant="light"
            opacity={0.09}
            shimmerTrigger={shimmerTick}
          />
          <View className="z-10">
            <View className="flex-row items-center justify-between gap-2 mb-2.5">
              <View className="flex-1">
                <Text className="text-slate-900 font-bold text-base">
                  1. Pilih Sekolah / Madrasah
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Prioritas Nagari Koto Gadang & Guguak Tabek Sarojo
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setCrudError(null);
                  setCrudMessage(null);
                  setSchoolCrudOpen(true);
                }}
                className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300 flex-row items-center gap-1"
              >
                <Plus size={13} color="#B45309" />
                <Text className="text-amber-900 text-[11px] font-bold">
                  + Tambahkan Sekolah
                </Text>
              </Pressable>
            </View>

            {/* Nagari Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3"
            >
              <View className="flex-row gap-1.5">
                {[
                  { id: "ALL", label: `Semua (${schools.length})` },
                  { id: "GUGUAK", label: "Nagari Guguak Tabek Sarojo" },
                  { id: "KOTO_GADANG", label: "Nagari Koto Gadang" },
                  { id: "OTHER", label: "Nagari Lainnya" },
                ].map((f) => (
                  <Pressable
                    key={f.id}
                    onPress={() => setNagariFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full border ${
                      nagariFilter === f.id
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        nagariFilter === f.id ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View className="gap-2">
              {filteredSchools.map((sch) => {
                const selected = sch.id === activeSchool?.id;
                return (
                  <Pressable
                    key={sch.id}
                    onPress={() => {
                      setSelectedSchoolId(sch.id);
                      setShimmerTick((t) => t + 1);
                    }}
                    className={`flex-row items-center gap-3 p-3 rounded-2xl border ${
                      selected
                        ? "bg-emerald-soft border-emerald-edukoto"
                        : "bg-slate-50/90 border-slate-200"
                    }`}
                  >
                    <SchoolLogo logoUrl={sch.logoUrl} size={40} />
                    <View className="flex-1">
                      <Text
                        className={`text-sm font-bold ${
                          selected ? "text-emerald-edukoto" : "text-slate-900"
                        }`}
                      >
                        {sch.name}
                      </Text>
                      <Text
                        className="text-slate-500 text-[11px]"
                        numberOfLines={1}
                      >
                        {sch.nagari} · Admin:{" "}
                        <Text className="font-bold text-slate-700">
                          {sch.adminUsername || sch.code.toLowerCase()}
                        </Text>{" "}
                        · Masuk ≤ {sch.cutoffTime}
                      </Text>
                    </View>
                    <View
                      className={`px-2.5 py-1 rounded-full ${
                        selected ? "bg-emerald-edukoto" : "bg-slate-200"
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-bold ${
                          selected ? "text-white" : "text-slate-700"
                        }`}
                      >
                        {sch.level}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}

              {filteredSchools.length === 0 && (
                <Text className="text-slate-500 text-xs text-center py-4">
                  Belum ada sekolah di kategori ini. Tambah lewat tombol "CRUD
                  Sekolah".
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Step 2: Official Credential Login Form + Reset Approval Workflow */}
        <View className="bg-white rounded-3xl p-5 border border-slate-200 mb-4 shadow-sm relative overflow-hidden">
          <MinangkabauBatikPattern
            variant="light"
            opacity={0.08}
            shimmerTrigger={shimmerTick}
          />
          <View className="z-10">
            <View className="flex-row items-center justify-between flex-wrap gap-2 mb-1.5">
              <Text className="text-slate-900 font-bold text-base">
                2. Masuk Akun Resmi EduKoto
              </Text>
              <View className="flex-row items-center gap-1.5 flex-wrap">
                <Pressable
                  onPress={() => {
                    setRegSchoolId(activeSchool?.id || schools[0]?.id || "");
                    setRegError(null);
                    setRegSuccess(null);
                    setRegModalOpen(true);
                  }}
                  className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-soft border border-emerald-300"
                >
                  <UserPlus size={12} color="#065F46" />
                  <Text className="text-emerald-edukoto text-[11px] font-bold">
                    Daftar Akun Siswa Baru
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setResetSchoolId(activeSchool?.id || schools[0]?.id || "");
                    setResetError(null);
                    setResetSuccess(null);
                    setResetModalOpen(true);
                  }}
                  className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200"
                >
                  <RotateCcw size={12} color="#065F46" />
                  <Text className="text-emerald-edukoto text-[11px] font-bold">
                    Reset Username / Password
                  </Text>
                </Pressable>
              </View>
            </View>

            <Text className="text-slate-500 text-[11px] mb-3 leading-relaxed">
              Super Admin: <Text className="font-bold text-slate-700">ivkoto</Text>{" "}
              · Admin Sekolah:{" "}
              <Text className="font-bold text-slate-700">
                {activeSchool?.adminUsername || "sdn01gt"}
              </Text>{" "}
              · Siswa: NISN / Username masing-masing.
            </Text>

            {error && (
              <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-3">
                <Text className="text-danger-red text-xs font-semibold">
                  {error}
                </Text>
              </View>
            )}

            <Text className="text-slate-700 text-xs font-semibold mb-1.5">
              Username / NISN
            </Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-xl px-3 mb-3">
              <UserCheck size={16} color="#64748B" />
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                placeholder={`cth: ivkoto, ${
                  activeSchool?.adminUsername || "sdn01gt"
                }, atau NISN siswa`}
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                className="flex-1 py-3 px-2.5 text-slate-900 text-sm"
              />
            </View>

            <Text className="text-slate-700 text-xs font-semibold mb-1.5">
              Kata Sandi
            </Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-xl px-3 mb-4">
              <Lock size={16} color="#64748B" />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Masukkan kata sandi"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                className="flex-1 py-3 px-2.5 text-slate-900 text-sm"
              />
            </View>

            <Pressable
              onPress={handleCredentialLogin}
              disabled={busyRole !== null}
              className="bg-emerald-edukoto py-3.5 rounded-2xl flex-row items-center justify-center gap-2"
            >
              {busyRole === "FORM" ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <KeyRound size={18} color="#FFFFFF" />
              )}
              <Text className="text-white font-bold text-sm">
                Masuk ke {activeSchool?.shortName}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Step 3: 1-Tap Quick Demo Access */}
        <View className="bg-white rounded-3xl p-5 border border-amber-300/80 mb-4 shadow-sm">
          <View className="flex-row items-center gap-2 mb-1">
            <Zap size={18} color="#D97706" />
            <Text className="text-slate-900 font-bold text-base">
              Masuk Cepat (Demo 1-Ketuk)
            </Text>
          </View>
          <Text className="text-slate-500 text-xs mb-3">
            Uji coba langsung di{" "}
            <Text className="font-bold text-emerald-edukoto">
              {activeSchool?.shortName}
            </Text>
            :
          </Text>

          <View className="flex-row flex-wrap gap-2.5">
            {DEMO_ROLES.map((item) => {
              const Icon = item.icon;
              const isLoading = busyRole === item.role;
              return (
                <Pressable
                  key={item.role}
                  onPress={() => handleDemoLogin(item.role)}
                  disabled={busyRole !== null}
                  className={`flex-row items-center gap-2.5 p-3 rounded-2xl border ${item.bg} ${item.border} ${
                    isWide ? "w-[48.5%]" : "w-full"
                  }`}
                >
                  <View className="w-9 h-9 rounded-xl bg-white items-center justify-center border border-slate-200">
                    {isLoading ? (
                      <ActivityIndicator size="small" color={item.iconColor} />
                    ) : (
                      <Icon size={18} color={item.iconColor} />
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="text-slate-900 font-bold text-xs">
                      {item.title}
                    </Text>
                    <Text className="text-slate-600 text-[11px]">
                      {item.subtitle}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Official Copyright & Clickable Bug Report WhatsApp Card */}
        <View className="bg-emerald-edukoto rounded-3xl p-4 border border-amber-400/40 relative overflow-hidden">
          <MinangkabauBatikPattern variant="dark" opacity={0.11} />
          <View className="z-10 items-center">
            <View className="flex-row items-center gap-1.5 mb-1">
              <ShieldCheck size={15} color="#FDE68A" />
              <Text className="text-amber-300 font-bold text-xs text-center">
                © Hak Cipta oleh Dafa Novran Hasjrullah
              </Text>
            </View>
            <Text className="text-emerald-100 text-[11px] text-center mb-3">
              KKN-PPM UGM Periode II 2027 Kecamatan IV Koto · Kabupaten Agam,
              Sumatera Barat
            </Text>

            <Pressable
              onPress={openBugReportWhatsApp}
              className="w-full py-2.5 px-4 rounded-xl bg-white/15 border border-amber-300/60 flex-row items-center justify-center gap-2"
            >
              <MessageCircle size={16} color="#FDE68A" />
              <Text className="text-white font-bold text-xs">
                Pelaporan Bug / Masalah Sistem: 082283125230 (WhatsApp)
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-paper-white"
    >
      <LiveTopBar includeSafeAreaTop />
      <OtaUpdateBanner />
      {isWide ? (
        <View className="flex-1 flex-row">
          {HeroSection}
          {FormSection}
        </View>
      ) : (
        <ScrollView
          className="flex-1 bg-paper-white"
          bounces={false}
          onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
        >
          {HeroSection}
          {FormSection}
        </ScrollView>
      )}

      {/* MODAL 1: Pengajuan Reset Username / Password (Approval Workflow) */}
      <Modal
        visible={resetModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setResetModalOpen(false)}
      >
        <View className="flex-1 bg-black/55 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-lg w-full self-center max-h-[90%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <View>
                <Text className="text-slate-900 font-bold text-base">
                  Ajukan Reset Username / Password
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Memerlukan persetujuan Admin Sekolah atau Super Admin (ivkoto)
                </Text>
              </View>
              <Pressable
                onPress={() => setResetModalOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={16} color="#334155" />
              </Pressable>
            </View>

            <ScrollView className="mt-3" showsVerticalScrollIndicator={false}>
              {resetSuccess && (
                <View className="p-3.5 rounded-2xl bg-emerald-soft border border-emerald-300 mb-3 flex-row gap-2">
                  <CheckCircle2 size={18} color="#065F46" />
                  <Text className="text-emerald-edukoto text-xs font-semibold flex-1">
                    {resetSuccess}
                  </Text>
                </View>
              )}
              {resetError && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-3">
                  <Text className="text-danger-red text-xs font-bold">
                    {resetError}
                  </Text>
                </View>
              )}

              <Text className="text-slate-700 text-xs font-bold mb-1.5">
                Pilih Sekolah
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-3"
              >
                <View className="flex-row gap-1.5">
                  {schools.map((s) => (
                    <Pressable
                      key={s.id}
                      onPress={() => setResetSchoolId(s.id)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        resetSchoolId === s.id
                          ? "bg-emerald-edukoto border-emerald-edukoto"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          resetSchoolId === s.id
                            ? "text-white"
                            : "text-slate-700"
                        }`}
                      >
                        {s.shortName}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <TextInput
                value={resetCurrentId}
                onChangeText={setResetCurrentId}
                placeholder="Username / NISN Saat Ini"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
              />
              <TextInput
                value={resetFullName}
                onChangeText={setResetFullName}
                placeholder="Nama Lengkap Sesuai Data Sekolah"
                placeholderTextColor="#94A3B8"
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
              />
              <TextInput
                value={resetNewUser}
                onChangeText={setResetNewUser}
                placeholder="Username Baru yang Diinginkan (Opsional)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
              />
              <TextInput
                value={resetNewPass}
                onChangeText={setResetNewPass}
                placeholder="Kata Sandi Baru yang Diinginkan (Opsional)"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
              />
              <TextInput
                value={resetReason}
                onChangeText={setResetReason}
                placeholder="Alasan reset (cth: Lupa password / ganti HP)"
                placeholderTextColor="#94A3B8"
                multiline
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4 h-20"
              />

              <Pressable
                onPress={handleSubmitResetRequest}
                disabled={resetBusy}
                className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
              >
                <Text className="text-white font-bold text-sm">
                  {resetBusy
                    ? "Mengirim Pengajuan..."
                    : "Kirim Pengajuan ke Admin (Status PENDING)"}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL 1b: Daftar Akun Siswa Baru (Menunggu Persetujuan Admin) */}
      <Modal
        visible={regModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRegModalOpen(false)}
      >
        <View className="flex-1 bg-black/55 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-lg w-full self-center max-h-[92%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <View>
                <Text className="text-slate-900 font-bold text-base">
                  Daftar Akun Siswa Baru
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Akun aktif setelah disetujui Admin Sekolah / Super Admin
                </Text>
              </View>
              <Pressable
                onPress={() => setRegModalOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={16} color="#334155" />
              </Pressable>
            </View>

            <ScrollView className="mt-3" showsVerticalScrollIndicator={false}>
              {regSuccess && (
                <View className="p-3.5 rounded-2xl bg-emerald-soft border border-emerald-300 mb-3 flex-row gap-2">
                  <CheckCircle2 size={18} color="#065F46" />
                  <Text className="text-emerald-edukoto text-xs font-semibold flex-1">
                    {regSuccess}
                  </Text>
                </View>
              )}
              {regError && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-3">
                  <Text className="text-danger-red text-xs font-bold">
                    {regError}
                  </Text>
                </View>
              )}

              <Text className="text-slate-700 text-xs font-bold mb-1.5">
                Pilih Sekolah
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-3"
              >
                <View className="flex-row gap-1.5">
                  {schools.map((s) => (
                    <Pressable
                      key={s.id}
                      onPress={() => setRegSchoolId(s.id)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        regSchoolId === s.id
                          ? "bg-emerald-edukoto border-emerald-edukoto"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          regSchoolId === s.id ? "text-white" : "text-slate-700"
                        }`}
                      >
                        {s.shortName}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <TextInput
                value={regFullName}
                onChangeText={setRegFullName}
                placeholder="Nama Lengkap Siswa"
                placeholderTextColor="#94A3B8"
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
              />
              <View className="flex-row gap-2 mb-2.5">
                <TextInput
                  value={regNisn}
                  onChangeText={setRegNisn}
                  placeholder="NISN (Username Login)"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm"
                />
                <TextInput
                  value={regClass}
                  onChangeText={setRegClass}
                  placeholder="Kelas (cth: 6A / X IPA 1)"
                  placeholderTextColor="#94A3B8"
                  className="w-40 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm"
                />
              </View>

              <Text className="text-slate-700 text-xs font-bold mb-1.5">
                Jenis Kelamin
              </Text>
              <View className="flex-row gap-2 mb-3">
                {(["LAKI_LAKI", "PEREMPUAN"] as Gender[]).map((g) => (
                  <Pressable
                    key={g}
                    onPress={() => setRegGender(g)}
                    className={`flex-1 py-2.5 rounded-xl border items-center ${
                      regGender === g
                        ? "bg-songket-gold border-songket-gold"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        regGender === g ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {GENDER_LABELS[g]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                value={regPassword}
                onChangeText={setRegPassword}
                placeholder="Buat Kata Sandi Login"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4"
              />

              <Pressable
                onPress={handleSubmitStudentReg}
                disabled={regBusy}
                className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
              >
                <Text className="text-white font-bold text-sm">
                  {regBusy
                    ? "Mengirim Pendaftaran..."
                    : "Kirim Pendaftaran Akun Siswa"}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: CRUD Sekolah di Layar Awal (Tambah / Ubah / Hapus Sekolah) */}
      <Modal
        visible={schoolCrudOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSchoolCrudOpen(false)}
      >
        <View className="flex-1 bg-black/55 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-xl w-full self-center max-h-[92%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <View>
                <Text className="text-slate-900 font-bold text-base">
                  CRUD Sekolah Multi-Nagari (Super Admin)
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Tambah sekolah baru di luar 2 nagari prioritas, ubah, atau
                  hapus
                </Text>
              </View>
              <Pressable
                onPress={() => setSchoolCrudOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={16} color="#334155" />
              </Pressable>
            </View>

            <ScrollView className="mt-3" showsVerticalScrollIndicator={false}>
              {/* Super Admin Verification Box */}
              <View className="p-3 rounded-2xl bg-amber-50 border border-amber-300 mb-3">
                <Text className="text-amber-900 font-bold text-xs mb-2">
                  Otorisasi Super Admin (Wajib untuk CRUD di Layar Awal)
                </Text>
                <View className="flex-row gap-2">
                  <TextInput
                    value={saUser}
                    onChangeText={setSaUser}
                    placeholder="Username (ivkoto)"
                    autoCapitalize="none"
                    className="flex-1 bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <TextInput
                    value={saPass}
                    onChangeText={setSaPass}
                    placeholder="Password Super Admin"
                    secureTextEntry
                    className="flex-1 bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs"
                  />
                </View>
              </View>

              {crudMessage && (
                <View className="p-3 rounded-xl bg-emerald-soft border border-emerald-300 mb-3">
                  <Text className="text-emerald-edukoto text-xs font-bold">
                    {crudMessage}
                  </Text>
                </View>
              )}
              {crudError && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-3">
                  <Text className="text-danger-red text-xs font-bold">
                    {crudError}
                  </Text>
                </View>
              )}

              {/* Form Create / Edit School */}
              <Text className="text-slate-800 font-bold text-xs mb-2">
                {crudEditId ? "Ubah Data Sekolah" : "Tambah Sekolah Baru"}
              </Text>
              <TextInput
                value={crudName}
                onChangeText={setCrudName}
                placeholder="Nama Sekolah (cth: SMPN 1 IV Koto / SDN 04 Balingka)"
                placeholderTextColor="#94A3B8"
                className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs mb-2"
              />
              <View className="flex-row gap-2 mb-2">
                {(["SD", "SMP", "MA", "SMA"] as SchoolLevel[]).map((lvl) => (
                  <Pressable
                    key={lvl}
                    onPress={() => setCrudLevel(lvl)}
                    className={`flex-1 py-2 rounded-xl border items-center ${
                      crudLevel === lvl
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        crudLevel === lvl ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {lvl}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={crudNagari}
                onChangeText={setCrudNagari}
                placeholder="Nama Nagari (cth: Nagari Balingka / Koto Tuo)"
                placeholderTextColor="#94A3B8"
                className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs mb-2"
              />
              <View className="flex-row gap-2 mb-3">
                <TextInput
                  value={crudAdminUser}
                  onChangeText={setCrudAdminUser}
                  placeholder="Username Admin (cth: smpn1ivk)"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
                />
                <TextInput
                  value={crudCutoff}
                  onChangeText={setCrudCutoff}
                  placeholder="Masuk HH:MM:SS"
                  placeholderTextColor="#94A3B8"
                  className="w-32 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
                />
              </View>

              <View className="flex-row gap-2 mb-4">
                <Pressable
                  onPress={handleSaveSchoolCrud}
                  disabled={crudBusy}
                  className="flex-1 py-3 rounded-xl bg-emerald-edukoto items-center"
                >
                  <Text className="text-white text-xs font-bold">
                    {crudBusy
                      ? "Menyimpan..."
                      : crudEditId
                      ? "Simpan Perubahan"
                      : "+ Tambahkan Sekolah"}
                  </Text>
                </Pressable>
                {crudEditId && (
                  <Pressable
                    onPress={() => {
                      setCrudEditId(null);
                      setCrudName("");
                    }}
                    className="px-4 py-3 rounded-xl bg-slate-100 items-center"
                  >
                    <Text className="text-slate-700 text-xs font-bold">
                      Batal
                    </Text>
                  </Pressable>
                )}
              </View>

              {/* Existing Schools List with Edit & Delete */}
              <Text className="text-slate-800 font-bold text-xs mb-2">
                Daftar Sekolah Aktif ({schools.length})
              </Text>
              <View className="gap-2 pb-4">
                {schools.map((sch) => (
                  <View
                    key={sch.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between gap-2"
                  >
                    <View className="flex-1">
                      <Text className="text-slate-900 font-bold text-xs">
                        {sch.name}
                      </Text>
                      <Text className="text-slate-500 text-[11px]">
                        {sch.nagari} · {sch.level}
                      </Text>
                    </View>
                    <View className="flex-row gap-1.5">
                      <Pressable
                        onPress={() => {
                          setCrudEditId(sch.id);
                          setCrudName(sch.name);
                          setCrudLevel(sch.level);
                          setCrudNagari(sch.nagari);
                          setCrudCutoff(sch.cutoffTime);
                        }}
                        className="p-2 rounded-lg bg-amber-50 border border-amber-200"
                      >
                        <Edit3 size={13} color="#B45309" />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteSchoolCrud(sch)}
                        className="p-2 rounded-lg bg-red-50 border border-red-200"
                      >
                        <Trash2 size={13} color="#DC2626" />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

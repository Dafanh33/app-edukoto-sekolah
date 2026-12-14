import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  Award,
  Building2,
  Check,
  CheckCircle2,
  CloudUpload,
  Download,
  Edit3,
  Film,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { MediaBackground } from "@/components/MediaBackground";
import { SchoolLogo } from "@/components/SchoolLogo";
import {
  ACTIVITY_CATEGORY_LABELS,
  GENDER_LABELS,
  RESET_STATUS_LABELS,
  ROLE_META,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ensureDataUriImage } from "@/lib/face-engine";
import { useRealtimeSync } from "@/lib/use-realtime";
import type {
  ActivityCategory,
  DailyLogEntry,
  Gender,
  MediaType,
  ResetRequest,
  SchoolActivity,
  SchoolLevel,
  StudentRegistrationRequest,
  SystemRelease,
  User,
  UserRole,
} from "@/types";

type AdminTab =
  | "TAMPILAN"
  | "KEGIATAN"
  | "RESET_APPROVAL"
  | "PENGGUNA"
  | "SUPER_ADMIN";

export default function AdminPanelScreen() {
  const { width } = useWindowDimensions();
  const {
    user,
    school,
    schools,
    refreshSchools,
    switchSchoolContext,
    updateActiveSchoolLocal,
  } = useAuth();
  const isWide = width >= 920;
  const router = useRouter();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAuthorizedAdmin =
    user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<AdminTab>("TAMPILAN");
  const [notice, setNotice] = useState<string | null>(null);

  // Tab 1: Identity, Logo, & Photo/Video Backgrounds
  const [schoolName, setSchoolName] = useState(school?.name || "");
  const [shortName, setShortName] = useState(school?.shortName || "");
  const [nagari, setNagari] = useState(school?.nagari || "");
  const [address, setAddress] = useState(school?.address || "");
  const [motto, setMotto] = useState(school?.motto || "");
  const [profileSummary, setProfileSummary] = useState(
    school?.profileSummary || ""
  );
  const [locationCoords, setLocationCoords] = useState(
    school?.locationCoords || ""
  );
  const [cutoffTime, setCutoffTime] = useState(
    school?.cutoffTime || "07:30:00"
  );
  const [dismissalTime, setDismissalTime] = useState(
    school?.dismissalTime || "12:30:00"
  );
  const [logoPreview, setLogoPreview] = useState<string | null>(
    school?.logoUrl || null
  );
  const [loginBgUrl, setLoginBgUrl] = useState<string>(
    school?.loginBgUrl || ""
  );
  const [loginBgType, setLoginBgType] = useState<MediaType>(
    school?.loginBgType || "DEFAULT"
  );
  const [dashboardBgUrl, setDashboardBgUrl] = useState<string>(
    school?.dashboardBgUrl || ""
  );
  const [dashboardBgType, setDashboardBgType] = useState<MediaType>(
    school?.dashboardBgType || "DEFAULT"
  );
  const [savingSchool, setSavingSchool] = useState(false);

  // Tab 2: School Activities CRUD
  const [actModal, setActModal] = useState(false);
  const [actEditId, setActEditId] = useState<string | null>(null);
  const [actCategory, setActCategory] = useState<ActivityCategory>("AKADEMIK");
  const [actTitle, setActTitle] = useState("");
  const [actDesc, setActDesc] = useState("");
  const [actDate, setActDate] = useState(new Date().toISOString().slice(0, 10));
  const [actLocation, setActLocation] = useState("");
  const [actPhoto, setActPhoto] = useState<string | null>(null);

  // Tab 4: Users CRUD
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [addUserModal, setAddUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserIdentifier, setNewUserIdentifier] = useState("");
  const [newUserClass, setNewUserClass] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("STUDENT");
  const [newUserGender, setNewUserGender] = useState<Gender>("LAKI_LAKI");

  // Tab 5 (Super Admin): Schools CRUD & OTA System Release
  const [newSchName, setNewSchName] = useState("");
  const [newSchLevel, setNewSchLevel] = useState<SchoolLevel>("SD");
  const [newSchNagari, setNewSchNagari] = useState("Nagari Koto Tuo");
  const [newSchAdmin, setNewSchAdmin] = useState("");
  const [otaVersion, setOtaVersion] = useState("2.1.0");
  const [otaNotes, setOtaNotes] = useState("");
  const [otaForce, setOtaForce] = useState(false);
  const [publishingOta, setPublishingOta] = useState(false);

  useEffect(() => {
    if (school) {
      setSchoolName(school.name);
      setShortName(school.shortName);
      setNagari(school.nagari);
      setAddress(school.address);
      setMotto(school.motto);
      setProfileSummary(school.profileSummary || "");
      setLocationCoords(school.locationCoords || "");
      setCutoffTime(school.cutoffTime);
      setDismissalTime(school.dismissalTime);
      setLogoPreview(school.logoUrl || null);
      setLoginBgUrl(school.loginBgUrl || "");
      setLoginBgType(school.loginBgType || "DEFAULT");
      setDashboardBgUrl(school.dashboardBgUrl || "");
      setDashboardBgType(school.dashboardBgType || "DEFAULT");
    }
  }, [school]);

  const fetchAdminData = useCallback(async () => {
    if (!school || !isAuthorizedAdmin) return null;
    const [
      users,
      logs,
      activities,
      resetRequests,
      studentRegRequests,
      latestRelease,
    ] = await Promise.all([
      api.listUsers(school.id),
      api.listDailyLogs(school.id),
      api.listSchoolActivities(school.id),
      api.listResetRequests(isSuperAdmin ? undefined : school.id),
      api.listStudentRegRequests(isSuperAdmin ? undefined : school.id),
      api.getSystemVersion(),
    ]);
    return {
      users,
      logs,
      activities,
      resetRequests,
      studentRegRequests,
      latestRelease,
    };
  }, [school, isSuperAdmin, isAuthorizedAdmin]);

  const { data, refresh } = useRealtimeSync(
    fetchAdminData,
    [school?.id, isSuperAdmin, isAuthorizedAdmin],
    7000
  );

  const users: User[] = data?.users || [];
  const logs: DailyLogEntry[] = data?.logs || [];
  const activities: SchoolActivity[] = data?.activities || [];
  const resetRequests: ResetRequest[] = data?.resetRequests || [];
  const studentRegRequests: StudentRegistrationRequest[] =
    data?.studentRegRequests || [];
  const latestRelease: SystemRelease | null = data?.latestRelease || null;
  const pendingResetCount =
    resetRequests.filter((r) => r.status === "PENDING").length +
    studentRegRequests.filter((r) => r.status === "PENDING").length;

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.identifier.toLowerCase().includes(q) ||
      (u.className || "").toLowerCase().includes(q)
    );
  });

  const handlePickImage = async (onPicked: (uri: string) => void) => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.45,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const dataUri = await ensureDataUriImage(
          asset.uri,
          asset.base64,
          asset.mimeType,
          512,
          0.65
        );
        if (dataUri) {
          onPicked(dataUri);
        } else {
          setNotice(
            "Gagal mengonversi gambar ke Base64 cloud. Coba pilih gambar berformat JPG/PNG."
          );
        }
      }
    } catch {
      // ignore
    }
  };

  const handlePickBackgroundMedia = async (
    target: "LOGIN" | "DASHBOARD",
    mediaKind: "images" | "videos"
  ) => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [mediaKind],
        quality: 0.45,
        base64: mediaKind === "images",
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const isVideo = asset.type === "video" || mediaKind === "videos";
        let uri: string | null = null;
        if (isVideo) {
          if (
            asset.uri.startsWith("https://") ||
            asset.uri.startsWith("http://") ||
            asset.uri.startsWith("data:video/")
          ) {
            uri = asset.uri;
          } else {
            setNotice(
              "Untuk latar Video agar tampil di semua perangkat (HP & Laptop), tempelkan URL video HTTPS pada kolom URL di bawah."
            );
            return;
          }
        } else {
          uri = await ensureDataUriImage(
            asset.uri,
            asset.base64,
            asset.mimeType,
            960,
            0.6
          );
          if (!uri) {
            setNotice(
              "Gagal mengonversi foto latar ke format cloud Base64. Silakan pilih ulang."
            );
            return;
          }
        }
        if (target === "LOGIN") {
          setLoginBgUrl(uri);
          setLoginBgType(isVideo ? "VIDEO" : "IMAGE");
        } else {
          setDashboardBgUrl(uri);
          setDashboardBgType(isVideo ? "VIDEO" : "IMAGE");
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSaveSchoolIdentity = async (overrideLogo?: string | null) => {
    if (!school) return;
    setSavingSchool(true);
    try {
      const updated = await api.updateSchool(school.id, {
        name: schoolName.trim(),
        shortName: shortName.trim(),
        nagari: nagari.trim(),
        address: address.trim(),
        motto: motto.trim(),
        profileSummary: profileSummary.trim(),
        locationCoords: locationCoords.trim() || null,
        cutoffTime: cutoffTime.trim(),
        dismissalTime: dismissalTime.trim(),
        logoUrl: overrideLogo !== undefined ? overrideLogo : logoPreview,
        loginBgUrl: loginBgType === "DEFAULT" ? null : loginBgUrl.trim() || null,
        loginBgType,
        dashboardBgUrl:
          dashboardBgType === "DEFAULT" ? null : dashboardBgUrl.trim() || null,
        dashboardBgType,
      });
      updateActiveSchoolLocal(updated);
      setLogoPreview(updated.logoUrl || null);
      setNotice(
        "Pengaturan tampilan (background foto/video), logo, jam presisi detik, dan profil sekolah berhasil disimpan!"
      );
    } catch (e) {
      setNotice((e as Error).message || "Gagal menyimpan identitas sekolah.");
    } finally {
      setSavingSchool(false);
    }
  };

  const handleSaveActivity = async () => {
    if (!school || !actTitle.trim() || !actDesc.trim()) return;
    if (actEditId) {
      await api.updateSchoolActivity(actEditId, {
        category: actCategory,
        title: actTitle.trim(),
        description: actDesc.trim(),
        eventDate: actDate.trim(),
        location: actLocation.trim() || null,
        photoUrl: actPhoto,
      });
      setNotice("Kegiatan/prestasi sekolah berhasil diperbarui.");
    } else {
      await api.createSchoolActivity({
        schoolId: school.id,
        category: actCategory,
        title: actTitle.trim(),
        description: actDesc.trim(),
        eventDate: actDate.trim(),
        location: actLocation.trim() || undefined,
        photoUrl: actPhoto,
      });
      setNotice("Kegiatan/prestasi sekolah baru berhasil ditambahkan.");
    }
    setActModal(false);
    setActEditId(null);
    setActTitle("");
    setActDesc("");
    setActLocation("");
    setActPhoto(null);
    await refresh();
  };

  const handleDeleteActivity = async (id: string) => {
    await api.deleteSchoolActivity(id);
    setNotice("Dokumentasi kegiatan berhasil dihapus.");
    await refresh();
  };

  const handleReviewReset = async (
    reqItem: ResetRequest,
    decision: "APPROVED" | "REJECTED"
  ) => {
    await api.reviewResetRequest(reqItem.id, decision, user?.name);
    setNotice(
      decision === "APPROVED"
        ? `Reset akun untuk ${reqItem.fullName} telah DISETUJUI. Kredensial baru sekarang aktif!`
        : `Pengajuan reset akun untuk ${reqItem.fullName} ditolak.`
    );
    await refresh();
  };

  const handleReviewStudentReg = async (
    reqItem: StudentRegistrationRequest,
    decision: "APPROVED" | "REJECTED"
  ) => {
    await api.reviewStudentRegRequest(reqItem.id, decision, user?.name);
    setNotice(
      decision === "APPROVED"
        ? `Akun siswa ${reqItem.fullName} (NISN: ${reqItem.nisn}) telah DISETUJUI dan langsung aktif untuk login!`
        : `Pendaftaran akun siswa ${reqItem.fullName} ditolak.`
    );
    await refresh();
  };

  const handleCreateUser = async () => {
    if (!school || !newUserName.trim() || !newUserIdentifier.trim()) return;
    await api.createUser({
      schoolId: school.id,
      role: newUserRole,
      name: newUserName.trim(),
      identifier: newUserIdentifier.trim(),
      gender: newUserGender,
      className: newUserClass.trim() || "Umum",
      faceRegistered: false,
    });
    setAddUserModal(false);
    setNewUserName("");
    setNewUserIdentifier("");
    setNewUserClass("");
    setNotice("Data pengguna baru berhasil ditambahkan.");
    await refresh();
  };

  const handleDeleteUser = async (target: User) => {
    if (target.role === "ADMIN" || target.role === "SUPER_ADMIN") {
      setNotice("Akun Admin/Super Admin utama tidak dapat dihapus.");
      return;
    }
    await api.deleteUser(target.id);
    setNotice(`Pengguna ${target.name} berhasil dihapus.`);
    await refresh();
  };

  const handleCreateSchoolSuperAdmin = async () => {
    if (!newSchName.trim() || !newSchNagari.trim()) return;
    const res = await api.createSchool({
      name: newSchName.trim(),
      shortName: newSchName.trim(),
      level: newSchLevel,
      nagari: newSchNagari.trim(),
      adminUsername: newSchAdmin.trim() || undefined,
    });
    setNewSchName("");
    setNewSchAdmin("");
    await refreshSchools();
    setNotice(
      `Sekolah "${res.school.shortName}" ditambahkan! Admin: ${res.adminUsername} / kknugm2027*`
    );
  };

  const handleDeleteSchoolSuperAdmin = async (id: string, name: string) => {
    await api.deleteSchool(id);
    await refreshSchools();
    setNotice(`Sekolah "${name}" berhasil dihapus.`);
  };

  const handlePublishOtaRelease = async () => {
    if (!otaVersion.trim() || !otaNotes.trim()) return;
    setPublishingOta(true);
    try {
      const rel = await api.publishSystemVersion({
        version: otaVersion.trim(),
        releaseNotes: otaNotes.trim(),
        forceUpdate: otaForce,
      });
      setOtaNotes("");
      setNotice(
        `Pembaruan OTA v${rel.version} dirilis! Semua perangkat akan menerima banner Update Otomatis.`
      );
      await refresh();
    } finally {
      setPublishingOta(false);
    }
  };

  const handleExportCsv = async () => {
    if (!school) return;
    const csvUrl = api.getCsvExportUrl(school.id);
    if (Platform.OS === "web") {
      Linking.openURL(csvUrl);
      return;
    }
    const header = "Nama Siswa,Kelas,Jam Masuk,Status Masuk,Jam Pulang,Sikap";
    const rows = logs.map(
      (l) =>
        `"${l.studentName}","${l.className || "-"}","${
          l.attendance?.checkInTime || "-"
        }","${l.attendance?.checkInStatus || "-"}","${
          l.attendance?.checkOutTime || "-"
        }","${l.attitude}"`
    );
    await Share.share({
      title: `Rekap EduKoto - ${school.shortName}`,
      message: [header, ...rows].join("\n"),
    });
  };

  if (!isAuthorizedAdmin) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <View className="bg-white rounded-3xl p-6 border border-red-200 max-w-md w-full items-center">
          <View className="w-14 h-14 rounded-2xl bg-red-50 items-center justify-center mb-3">
            <Lock size={26} color="#DC2626" />
          </View>
          <Text className="text-slate-900 font-extrabold text-lg text-center">
            Akses Dibatasi (RBAC)
          </Text>
          <Text className="text-slate-600 text-xs text-center mt-1.5 mb-4 leading-relaxed">
            Halaman Panel Admin & Pengaturan Sekolah hanya dapat diakses oleh
            Admin Sekolah atau Super Admin (ivkoto). Akun Anda ({user?.name})
            tidak memiliki hak akses administratif.
          </Text>
          <Pressable
            onPress={() => router.replace("/(app)")}
            className="px-5 py-3 rounded-2xl bg-emerald-edukoto"
          >
            <Text className="text-white text-xs font-bold">
              Kembali ke Beranda
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-transparent"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 36 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-3">
        <Text className="text-slate-900 font-extrabold text-xl">
          Panel Pengaturan Sekolah, Profil & Persetujuan Admin
        </Text>
        <Text className="text-slate-500 text-xs mt-0.5">
          {school?.name} · Hak akses:{" "}
          <Text className="font-bold text-emerald-edukoto">
            {ROLE_META[user?.role || "ADMIN"].shortLabel}
          </Text>
        </Text>
      </View>

      {/* Horizontal Admin Section Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-4"
      >
        <View className="flex-row gap-2">
          {(
            [
              { id: "TAMPILAN", label: "Latar, Logo & Profil", icon: Settings },
              {
                id: "KEGIATAN",
                label: `Kegiatan & Prestasi (${activities.length})`,
                icon: Award,
              },
              {
                id: "RESET_APPROVAL",
                label: `Persetujuan Akun${
                  pendingResetCount > 0 ? ` (${pendingResetCount})` : ""
                }`,
                icon: KeyRound,
              },
              {
                id: "PENGGUNA",
                label: `Siswa/Guru (${users.length})`,
                icon: Users,
              },
              ...(isSuperAdmin
                ? [
                    {
                      id: "SUPER_ADMIN" as const,
                      label: "Super Admin: Sekolah & OTA",
                      icon: CloudUpload,
                    },
                  ]
                : []),
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            const Icon = t.icon;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                className={`px-3.5 py-2.5 rounded-2xl border flex-row items-center gap-1.5 ${
                  active
                    ? "bg-emerald-edukoto border-emerald-edukoto"
                    : "bg-white border-slate-200"
                }`}
              >
                <Icon size={14} color={active ? "#FFFFFF" : "#065F46"} />
                <Text
                  className={`text-xs font-bold ${
                    active ? "text-white" : "text-slate-700"
                  }`}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {notice && (
        <View className="mb-4 p-3 rounded-xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2 flex-1">
            <CheckCircle2 size={16} color="#065F46" />
            <Text className="text-emerald-edukoto text-xs font-bold flex-1">
              {notice}
            </Text>
          </View>
          <Pressable onPress={() => setNotice(null)}>
            <X size={14} color="#065F46" />
          </Pressable>
        </View>
      )}

      {/* TAB 1: TAMPILAN (PHOTO/VIDEO BACKGROUND), LOGO & IDENTITAS */}
      {activeTab === "TAMPILAN" && (
        <View className={isWide ? "flex-row gap-5 items-start" : "gap-4"}>
          <View
            className={`bg-white/95 rounded-3xl p-5 border border-slate-200 ${
              isWide ? "flex-1" : ""
            }`}
          >
            <Text className="text-slate-900 font-bold text-base mb-3">
              Identitas, Logo & Jadwal Presisi Detik
            </Text>

            <View className="p-4 rounded-2xl bg-emerald-soft border border-emerald-200 flex-row items-center gap-4 mb-4">
              <SchoolLogo logoUrl={logoPreview} size={68} />
              <View className="flex-1">
                <Text className="text-slate-900 font-bold text-sm">
                  Logo Sekolah / Nagari
                </Text>
                <View className="flex-row flex-wrap gap-2 mt-2">
                  <Pressable
                    onPress={() => handlePickImage(setLogoPreview)}
                    className="px-3 py-2 rounded-xl bg-emerald-edukoto flex-row items-center gap-1.5"
                  >
                    <ImageIcon size={14} color="#FFFFFF" />
                    <Text className="text-white text-xs font-bold">
                      Unggah Logo
                    </Text>
                  </Pressable>
                  {logoPreview && (
                    <Pressable
                      onPress={() => {
                        setLogoPreview(null);
                        handleSaveSchoolIdentity(null);
                      }}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-300 flex-row items-center gap-1"
                    >
                      <RotateCcw size={13} color="#334155" />
                      <Text className="text-slate-700 text-xs font-bold">
                        Reset
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Nama Resmi Sekolah
            </Text>
            <TextInput
              value={schoolName}
              onChangeText={setSchoolName}
              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm mb-2.5"
            />
            <View className="flex-row gap-2 mb-2.5">
              <View className="flex-1">
                <Text className="text-slate-700 text-xs font-bold mb-1">
                  Nama Singkat
                </Text>
                <TextInput
                  value={shortName}
                  onChangeText={setShortName}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="text-slate-700 text-xs font-bold mb-1">
                  Nagari
                </Text>
                <TextInput
                  value={nagari}
                  onChangeText={setNagari}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm"
                />
              </View>
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Alamat & Koordinat Lokasi
            </Text>
            <View className="flex-row gap-2 mb-2.5">
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Alamat lengkap sekolah"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
              <TextInput
                value={locationCoords}
                onChangeText={setLocationCoords}
                placeholder="-0.3248, 100.3514"
                className="w-36 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Motto & Profil Singkat Sekolah
            </Text>
            <TextInput
              value={motto}
              onChangeText={setMotto}
              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs mb-2"
            />
            <TextInput
              value={profileSummary}
              onChangeText={setProfileSummary}
              multiline
              placeholder="Deskripsi profil sekolah yang tampil di Dashboard..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs mb-2.5 h-16"
            />

            <View className="flex-row gap-2 mb-4">
              <View className="flex-1">
                <Text className="text-slate-700 text-xs font-bold mb-1">
                  Batas Masuk Presisi Detik (HH:MM:SS)
                </Text>
                <TextInput
                  value={cutoffTime}
                  onChangeText={setCutoffTime}
                  placeholder="07:30:00"
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm font-mono"
                />
              </View>
              <View className="flex-1">
                <Text className="text-slate-700 text-xs font-bold mb-1">
                  Jam Pulang (HH:MM:SS)
                </Text>
                <TextInput
                  value={dismissalTime}
                  onChangeText={setDismissalTime}
                  placeholder="12:30:00"
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm font-mono"
                />
              </View>
            </View>

            <Pressable
              onPress={() => handleSaveSchoolIdentity()}
              disabled={savingSchool}
              className="py-3.5 rounded-2xl bg-emerald-edukoto flex-row items-center justify-center gap-2"
            >
              <Save size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-sm">
                {savingSchool
                  ? "Menyimpan..."
                  : "Simpan Semua Pengaturan Tampilan & Profil"}
              </Text>
            </Pressable>
          </View>

          {/* Right Column: Custom Photo / Video Backgrounds (Login & Dashboard) */}
          <View
            className={`bg-white/95 rounded-3xl p-5 border border-slate-200 ${
              isWide ? "w-[46%]" : ""
            }`}
          >
            <Text className="text-slate-900 font-bold text-base mb-1">
              Kustomisasi Latar Belakang (Foto / Video)
            </Text>
            <Text className="text-slate-500 text-xs mb-4">
              Video otomatis berputar halus tanpa suara (muted loop) di halaman
              Login maupun Dashboard.
            </Text>

            {/* Login Background Control */}
            <View className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 mb-4">
              <Text className="text-slate-900 font-bold text-xs mb-2">
                1. Latar Belakang Halaman Login
              </Text>
              <View className="h-28 rounded-xl bg-emerald-edukoto overflow-hidden mb-2.5 relative items-center justify-center">
                <MediaBackground
                  mediaUrl={loginBgUrl}
                  mediaType={loginBgType}
                  scrimColor="rgba(6,78,59,0.55)"
                />
                <Text className="text-white text-xs font-bold z-10">
                  Preview Latar Login ({loginBgType})
                </Text>
              </View>
              <View className="flex-row gap-1.5 mb-2">
                <Pressable
                  onPress={() => handlePickBackgroundMedia("LOGIN", "images")}
                  className="flex-1 py-2 rounded-xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-center gap-1"
                >
                  <ImageIcon size={13} color="#065F46" />
                  <Text className="text-emerald-edukoto text-[11px] font-bold">
                    Pilih Foto
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handlePickBackgroundMedia("LOGIN", "videos")}
                  className="flex-1 py-2 rounded-xl bg-amber-50 border border-amber-300 flex-row items-center justify-center gap-1"
                >
                  <Film size={13} color="#B45309" />
                  <Text className="text-amber-900 text-[11px] font-bold">
                    Pilih Video
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setLoginBgUrl("");
                    setLoginBgType("DEFAULT");
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-300"
                >
                  <Text className="text-slate-600 text-[11px] font-bold">
                    Default
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={loginBgUrl}
                onChangeText={(txt) => {
                  setLoginBgUrl(txt);
                  if (txt.trim()) {
                    setLoginBgType(
                      txt.toLowerCase().includes(".mp4") ||
                        txt.toLowerCase().includes("video")
                        ? "VIDEO"
                        : "IMAGE"
                    );
                  } else {
                    setLoginBgType("DEFAULT");
                  }
                }}
                placeholder="Atau tempel URL Foto / Video (.mp4)..."
                placeholderTextColor="#94A3B8"
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs"
              />
            </View>

            {/* Dashboard Background Control */}
            <View className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <Text className="text-slate-900 font-bold text-xs mb-2">
                2. Latar Belakang Dashboard Setelah Login
              </Text>
              <View className="h-28 rounded-xl bg-slate-800 overflow-hidden mb-2.5 relative items-center justify-center">
                <MediaBackground
                  mediaUrl={dashboardBgUrl}
                  mediaType={dashboardBgType}
                  scrimColor="rgba(15,23,42,0.50)"
                />
                <Text className="text-white text-xs font-bold z-10">
                  Preview Latar Dashboard ({dashboardBgType})
                </Text>
              </View>
              <View className="flex-row gap-1.5 mb-2">
                <Pressable
                  onPress={() =>
                    handlePickBackgroundMedia("DASHBOARD", "images")
                  }
                  className="flex-1 py-2 rounded-xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-center gap-1"
                >
                  <ImageIcon size={13} color="#065F46" />
                  <Text className="text-emerald-edukoto text-[11px] font-bold">
                    Pilih Foto
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    handlePickBackgroundMedia("DASHBOARD", "videos")
                  }
                  className="flex-1 py-2 rounded-xl bg-amber-50 border border-amber-300 flex-row items-center justify-center gap-1"
                >
                  <Film size={13} color="#B45309" />
                  <Text className="text-amber-900 text-[11px] font-bold">
                    Pilih Video
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDashboardBgUrl("");
                    setDashboardBgType("DEFAULT");
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-300"
                >
                  <Text className="text-slate-600 text-[11px] font-bold">
                    Default
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={dashboardBgUrl}
                onChangeText={(txt) => {
                  setDashboardBgUrl(txt);
                  if (txt.trim()) {
                    setDashboardBgType(
                      txt.toLowerCase().includes(".mp4") ||
                        txt.toLowerCase().includes("video")
                        ? "VIDEO"
                        : "IMAGE"
                    );
                  } else {
                    setDashboardBgType("DEFAULT");
                  }
                }}
                placeholder="Atau tempel URL Foto / Video (.mp4)..."
                placeholderTextColor="#94A3B8"
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs"
              />
            </View>
          </View>
        </View>
      )}

      {/* TAB 2: CRUD KEGIATAN AKADEMIK, NON-AKADEMIK & PRESTASI */}
      {activeTab === "KEGIATAN" && (
        <View className="bg-white/95 rounded-3xl p-5 border border-slate-200">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1 mr-2">
              <Text className="text-slate-900 font-bold text-base">
                CRUD Kegiatan & Prestasi Sekolah
              </Text>
              <Text className="text-slate-500 text-xs">
                Tampil langsung di Etalase Dashboard siswa, guru, dan tamu
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setActEditId(null);
                setActCategory("AKADEMIK");
                setActTitle("");
                setActDesc("");
                setActLocation(school?.shortName || "");
                setActPhoto(null);
                setActModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-edukoto flex-row items-center gap-1.5"
            >
              <Plus size={14} color="#FFFFFF" />
              <Text className="text-white text-xs font-bold">
                Tambah Kegiatan
              </Text>
            </Pressable>
          </View>

          <View className="gap-3">
            {activities.map((act) => {
              const badge = ACTIVITY_CATEGORY_LABELS[act.category];
              return (
                <View
                  key={act.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex-row gap-3 items-start"
                >
                  {act.photoUrl && (
                    <Image
                      source={{ uri: act.photoUrl }}
                      className="w-20 h-20 rounded-xl"
                      resizeMode="cover"
                    />
                  )}
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2 mb-1">
                      <View
                        style={{ backgroundColor: badge.bg }}
                        className="px-2 py-0.5 rounded-full"
                      >
                        <Text
                          style={{ color: badge.text }}
                          className="text-[10px] font-bold"
                        >
                          {badge.label}
                        </Text>
                      </View>
                      <Text className="text-slate-400 text-[11px]">
                        {act.eventDate}
                      </Text>
                    </View>
                    <Text className="text-slate-900 font-bold text-sm">
                      {act.title}
                    </Text>
                    <Text className="text-slate-600 text-xs mt-0.5">
                      {act.description}
                    </Text>
                  </View>
                  <View className="flex-row gap-1.5">
                    <Pressable
                      onPress={() => {
                        setActEditId(act.id);
                        setActCategory(act.category);
                        setActTitle(act.title);
                        setActDesc(act.description);
                        setActDate(act.eventDate);
                        setActLocation(act.location || "");
                        setActPhoto(act.photoUrl || null);
                        setActModal(true);
                      }}
                      className="p-2 rounded-xl bg-amber-50 border border-amber-200"
                    >
                      <Edit3 size={14} color="#B45309" />
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteActivity(act.id)}
                      className="p-2 rounded-xl bg-red-50 border border-red-200"
                    >
                      <Trash2 size={14} color="#DC2626" />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* TAB 3: PERSETUJUAN AKUN SISWA BARU & RESET AKUN */}
      {activeTab === "RESET_APPROVAL" && (
        <View className="gap-4">
          {/* Section A: Pendaftaran Akun Siswa Baru */}
          <View className="bg-white/95 rounded-3xl p-5 border border-emerald-200">
            <Text className="text-slate-900 font-bold text-base mb-1">
              Persetujuan Pendaftaran Akun Siswa Baru (
              {studentRegRequests.length})
            </Text>
            <Text className="text-slate-500 text-xs mb-4">
              Siswa baru yang mendaftar lewat layar login otomatis dibuatkan
              akun login aktif di tabel User setelah disetujui.
            </Text>

            {studentRegRequests.length === 0 ? (
              <Text className="text-slate-500 text-xs text-center py-6">
                Belum ada pengajuan pendaftaran akun siswa baru.
              </Text>
            ) : (
              <View className="gap-3">
                {studentRegRequests.map((item) => {
                  const st = RESET_STATUS_LABELS[item.status];
                  return (
                    <View
                      key={item.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      <View className="flex-row items-center justify-between flex-wrap gap-2 mb-1">
                        <Text className="text-slate-900 font-bold text-sm">
                          {item.fullName} · NISN {item.nisn}
                        </Text>
                        <View
                          style={{ backgroundColor: st.bg }}
                          className="px-2.5 py-0.5 rounded-full"
                        >
                          <Text
                            style={{ color: st.text }}
                            className="text-[11px] font-bold"
                          >
                            {st.label}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-slate-600 text-xs">
                        {item.schoolName || item.schoolId} · Kelas{" "}
                        {item.className} · {GENDER_LABELS[item.gender]}
                      </Text>

                      {item.status === "PENDING" ? (
                        <View className="flex-row gap-2 mt-3">
                          <Pressable
                            onPress={() =>
                              handleReviewStudentReg(item, "APPROVED")
                            }
                            className="flex-1 py-2.5 rounded-xl bg-emerald-edukoto flex-row items-center justify-center gap-1.5"
                          >
                            <Check size={15} color="#FFFFFF" />
                            <Text className="text-white text-xs font-bold">
                              Setujui & Aktifkan Akun
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              handleReviewStudentReg(item, "REJECTED")
                            }
                            className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 items-center"
                          >
                            <Text className="text-danger-red text-xs font-bold">
                              Tolak
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Text className="text-slate-400 text-[11px] mt-2">
                          Diproses oleh {item.reviewedBy || "Admin"}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Section B: Reset Username & Password */}
          <View className="bg-white/95 rounded-3xl p-5 border border-slate-200">
            <Text className="text-slate-900 font-bold text-base mb-1">
              Persetujuan Reset Username & Password ({resetRequests.length})
            </Text>
            <Text className="text-slate-500 text-xs mb-4">
              Kredensial baru pengguna baru akan aktif setelah Admin Sekolah atau
              Super Admin (ivkoto) menekan "Setujui (Approve)".
            </Text>

            {resetRequests.length === 0 ? (
              <Text className="text-slate-500 text-xs text-center py-8">
                Belum ada pengajuan reset akun.
              </Text>
            ) : (
              <View className="gap-3">
                {resetRequests.map((reqItem) => {
                  const st = RESET_STATUS_LABELS[reqItem.status];
                  return (
                    <View
                      key={reqItem.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      <View className="flex-row items-center justify-between flex-wrap gap-2 mb-1.5">
                        <Text className="text-slate-900 font-bold text-sm">
                          {reqItem.fullName} ({reqItem.currentIdentifier})
                        </Text>
                        <View
                          style={{ backgroundColor: st.bg }}
                          className="px-2.5 py-0.5 rounded-full"
                        >
                          <Text
                            style={{ color: st.text }}
                            className="text-[11px] font-bold"
                          >
                            {st.label}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-slate-600 text-xs">
                        Sekolah: {reqItem.schoolName || reqItem.schoolId}
                      </Text>
                      <Text className="text-slate-700 text-xs mt-1">
                        Permintaan:{" "}
                        {reqItem.requestedUsername
                          ? `Username baru → "${reqItem.requestedUsername}"`
                          : "Username tetap"}{" "}
                        ·{" "}
                        {reqItem.hasPasswordChange
                          ? "Reset Kata Sandi Baru"
                          : "Password tetap"}
                      </Text>
                      {reqItem.reason && (
                        <Text className="text-slate-500 text-xs mt-1 italic">
                          Alasan: "{reqItem.reason}"
                        </Text>
                      )}

                      {reqItem.status === "PENDING" ? (
                        <View className="flex-row gap-2 mt-3">
                          <Pressable
                            onPress={() => handleReviewReset(reqItem, "APPROVED")}
                            className="flex-1 py-2.5 rounded-xl bg-emerald-edukoto flex-row items-center justify-center gap-1.5"
                          >
                            <Check size={15} color="#FFFFFF" />
                            <Text className="text-white text-xs font-bold">
                              Setujui (Approve)
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleReviewReset(reqItem, "REJECTED")}
                            className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 items-center"
                          >
                            <Text className="text-danger-red text-xs font-bold">
                              Tolak
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Text className="text-slate-400 text-[11px] mt-2">
                          Diproses oleh {reqItem.reviewedBy || "Admin"}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      )}

      {/* TAB 4: DATA SISWA & GURU + EKSPOR CSV */}
      {activeTab === "PENGGUNA" && (
        <View className="gap-4">
          <View className="bg-white/95 rounded-3xl p-4 border border-slate-200 flex-row items-center justify-between">
            <View className="flex-1 mr-2">
              <Text className="text-slate-900 font-bold text-sm">
                Ekspor Rekap Kehadiran & Kegiatan Harian
              </Text>
              <Text className="text-slate-500 text-xs">
                Format CSV/Excel untuk arsip sekolah ({logs.length} siswa)
              </Text>
            </View>
            <Pressable
              onPress={handleExportCsv}
              className="px-3.5 py-2.5 rounded-xl bg-songket-gold flex-row items-center gap-1.5"
            >
              <Download size={15} color="#FFFFFF" />
              <Text className="text-white text-xs font-bold">Ekspor CSV</Text>
            </Pressable>
          </View>

          <View className="bg-white/95 rounded-3xl p-5 border border-slate-200">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-slate-900 font-bold text-base">
                Manajemen Data Siswa & Guru ({users.length})
              </Text>
              <Pressable
                onPress={() => setAddUserModal(true)}
                className="px-3 py-1.5 rounded-full bg-emerald-edukoto flex-row items-center gap-1"
              >
                <Plus size={14} color="#FFFFFF" />
                <Text className="text-white text-xs font-bold">Tambah</Text>
              </Pressable>
            </View>

            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-xl px-3 mb-2">
              <Search size={15} color="#64748B" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Cari nama, NISN/Username, atau kelas..."
                className="flex-1 py-2.5 px-2 text-xs text-slate-900"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3"
            >
              <View className="flex-row gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "STUDENT", label: "Siswa" },
                    { id: "TEACHER", label: "Guru" },
                    { id: "COUNSELOR", label: "Guru BK" },
                    { id: "ADMIN", label: "Admin" },
                  ] as { id: "ALL" | UserRole; label: string }[]
                ).map((f) => (
                  <Pressable
                    key={f.id}
                    onPress={() => setRoleFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full border ${
                      roleFilter === f.id
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        roleFilter === f.id ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View className="gap-2">
              {filteredUsers.map((u) => {
                const roleMeta = ROLE_META[u.role];
                return (
                  <View
                    key={u.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-center justify-between gap-2"
                  >
                    <View className="flex-1">
                      <Text className="text-slate-900 font-bold text-xs">
                        {u.name}
                      </Text>
                      <Text className="text-slate-500 text-[11px]">
                        {u.identifier} · {u.className || "-"} ·{" "}
                        {GENDER_LABELS[u.gender || "LAKI_LAKI"]}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <View className="items-end gap-1">
                        <View
                          style={{ backgroundColor: roleMeta.badgeBg }}
                          className="px-2 py-0.5 rounded-full"
                        >
                          <Text
                            style={{ color: roleMeta.badgeText }}
                            className="text-[10px] font-bold"
                          >
                            {roleMeta.shortLabel}
                          </Text>
                        </View>
                        {u.role === "STUDENT" && (
                          <Text
                            className={`text-[10px] font-bold ${
                              u.faceRegistered
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {u.faceRegistered
                              ? `Wajah 3-Arah Aktif`
                              : "Belum Scan Wajah"}
                          </Text>
                        )}
                      </View>
                      {u.role !== "ADMIN" && u.role !== "SUPER_ADMIN" && (
                        <Pressable
                          onPress={() => handleDeleteUser(u)}
                          className="p-2 rounded-xl bg-red-50 border border-red-200"
                        >
                          <Trash2 size={14} color="#DC2626" />
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* TAB 5: SUPER ADMIN ONLY — CRUD SEKOLAH & RILIS PEMBARUAN SISTEM OTA */}
      {activeTab === "SUPER_ADMIN" && isSuperAdmin && (
        <View className={isWide ? "flex-row gap-5 items-start" : "gap-4"}>
          {/* OTA System Release Publisher */}
          <View
            className={`bg-white/95 rounded-3xl p-5 border border-amber-300 ${
              isWide ? "w-[46%]" : ""
            }`}
          >
            <View className="flex-row items-center gap-2 mb-1">
              <CloudUpload size={18} color="#D97706" />
              <Text className="text-slate-900 font-bold text-base">
                Rilis Pembaruan Sistem (OTA Auto-Update)
              </Text>
            </View>
            <Text className="text-slate-500 text-xs mb-3">
              Versi aktif di server:{" "}
              <Text className="font-bold text-emerald-edukoto">
                v{latestRelease?.version || "2.0.0"}
              </Text>{" "}
              (oleh {latestRelease?.publishedBy || "Dafa Novran Hasjrullah"}).
              Saat Anda merilis versi baru, seluruh HP & Tablet akan menerima
              notifikasi update otomatis tanpa instal ulang APK.
            </Text>

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Nomor Versi Baru (SemVer)
            </Text>
            <TextInput
              value={otaVersion}
              onChangeText={setOtaVersion}
              placeholder="cth: 2.1.0"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Catatan Pembaruan Fitur / Perbaikan
            </Text>
            <TextInput
              value={otaNotes}
              onChangeText={setOtaNotes}
              multiline
              placeholder="cth: Penambahan modul rapor digital dan peningkatan kecepatan scan wajah..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-3 h-24"
            />

            <View className="flex-row items-center justify-between mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <Text className="text-slate-700 text-xs font-bold">
                Wajibkan Pembaruan Segera (Force Update)
              </Text>
              <Switch
                value={otaForce}
                onValueChange={setOtaForce}
                trackColor={{ false: "#CBD5E1", true: "#D97706" }}
              />
            </View>

            <Pressable
              onPress={handlePublishOtaRelease}
              disabled={publishingOta}
              className="py-3.5 rounded-2xl bg-songket-gold flex-row items-center justify-center gap-2"
            >
              <CloudUpload size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-sm">
                {publishingOta
                  ? "Merilis OTA..."
                  : "Rilis Pembaruan Sistem ke Semua Perangkat"}
              </Text>
            </Pressable>
          </View>

          {/* Schools Multi-Nagari CRUD */}
          <View
            className={`bg-white/95 rounded-3xl p-5 border border-slate-200 ${
              isWide ? "flex-1" : ""
            }`}
          >
            <View className="flex-row items-center gap-2 mb-3">
              <Building2 size={18} color="#065F46" />
              <Text className="text-slate-900 font-bold text-base">
                CRUD Sekolah Lintas Nagari ({schools.length})
              </Text>
            </View>

            <TextInput
              value={newSchName}
              onChangeText={setNewSchName}
              placeholder="Nama Sekolah Baru (boleh di luar 2 nagari prioritas)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs mb-2"
            />
            <View className="flex-row gap-2 mb-2">
              {(["SD", "SMP", "MA", "SMA"] as SchoolLevel[]).map((lvl) => (
                <Pressable
                  key={lvl}
                  onPress={() => setNewSchLevel(lvl)}
                  className={`flex-1 py-2 rounded-xl border items-center ${
                    newSchLevel === lvl
                      ? "bg-emerald-edukoto border-emerald-edukoto"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      newSchLevel === lvl ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {lvl}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View className="flex-row gap-2 mb-3">
              <TextInput
                value={newSchNagari}
                onChangeText={setNewSchNagari}
                placeholder="Nama Nagari"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
              <TextInput
                value={newSchAdmin}
                onChangeText={setNewSchAdmin}
                placeholder="Username Admin"
                autoCapitalize="none"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
            </View>

            <Pressable
              onPress={handleCreateSchoolSuperAdmin}
              className="py-3 rounded-xl bg-emerald-edukoto items-center mb-4"
            >
              <Text className="text-white text-xs font-bold">
                + Tambah Sekolah Baru (Password Admin: kknugm2027*)
              </Text>
            </Pressable>

            <View className="gap-2">
              {schools.map((s) => (
                <View
                  key={s.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between gap-2"
                >
                  <Pressable
                    onPress={() => switchSchoolContext(s.id)}
                    className="flex-1"
                  >
                    <Text className="text-slate-900 font-bold text-xs">
                      {s.name}{" "}
                      {s.id === school?.id ? (
                        <Text className="text-emerald-700">(Aktif)</Text>
                      ) : null}
                    </Text>
                    <Text className="text-slate-500 text-[11px]">
                      {s.nagari} · {s.level}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleDeleteSchoolSuperAdmin(s.id, s.shortName)}
                    className="p-2 rounded-xl bg-red-50 border border-red-200"
                  >
                    <Trash2 size={14} color="#DC2626" />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Modal: Add/Edit Activity */}
      <Modal visible={actModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                {actEditId ? "Ubah Kegiatan / Prestasi" : "Tambah Kegiatan Baru"}
              </Text>
              <Pressable onPress={() => setActModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>

            <View className="flex-row gap-1.5 mb-3">
              {(
                ["AKADEMIK", "NON_AKADEMIK", "PRESTASI"] as ActivityCategory[]
              ).map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setActCategory(cat)}
                  className={`flex-1 py-2 px-1 rounded-xl border items-center ${
                    actCategory === cat
                      ? "bg-emerald-edukoto border-emerald-edukoto"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[10px] font-bold text-center ${
                      actCategory === cat ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {ACTIVITY_CATEGORY_LABELS[cat].label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={actTitle}
              onChangeText={setActTitle}
              placeholder="Judul Kegiatan / Prestasi"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={actDesc}
              onChangeText={setActDesc}
              multiline
              placeholder="Deskripsi lengkap kegiatan atau prestasi..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-2.5 h-20"
            />
            <View className="flex-row gap-2 mb-3">
              <TextInput
                value={actDate}
                onChangeText={setActDate}
                placeholder="YYYY-MM-DD"
                className="w-32 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
              <TextInput
                value={actLocation}
                onChangeText={setActLocation}
                placeholder="Lokasi kegiatan"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"
              />
            </View>

            <Pressable
              onPress={() => handlePickImage(setActPhoto)}
              className="py-2.5 rounded-xl bg-slate-100 border border-slate-300 flex-row items-center justify-center gap-1.5 mb-3"
            >
              <ImageIcon size={15} color="#334155" />
              <Text className="text-slate-700 text-xs font-bold">
                Unggah Foto Dokumentasi
              </Text>
            </Pressable>
            {actPhoto && (
              <Image
                source={{ uri: actPhoto }}
                className="w-full h-32 rounded-xl mb-3"
                resizeMode="cover"
              />
            )}

            <Pressable
              onPress={handleSaveActivity}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Simpan Dokumentasi
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Add User (with Gender Laki-laki / Perempuan) */}
      <Modal visible={addUserModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center gap-2">
                <UserPlus size={18} color="#065F46" />
                <Text className="font-bold text-base text-slate-900">
                  Tambah Siswa / Guru Baru
                </Text>
              </View>
              <Pressable onPress={() => setAddUserModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>

            <View className="flex-row gap-2 mb-2.5">
              {(["STUDENT", "TEACHER", "COUNSELOR"] as UserRole[]).map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setNewUserRole(r)}
                  className={`flex-1 py-2 rounded-xl border items-center ${
                    newUserRole === r
                      ? "bg-emerald-edukoto border-emerald-edukoto"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      newUserRole === r ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {ROLE_META[r].shortLabel}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View className="flex-row gap-2 mb-3">
              {(["LAKI_LAKI", "PEREMPUAN"] as Gender[]).map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setNewUserGender(g)}
                  className={`flex-1 py-2 rounded-xl border items-center ${
                    newUserGender === g
                      ? "bg-songket-gold border-songket-gold"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      newUserGender === g ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {GENDER_LABELS[g]}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={newUserName}
              onChangeText={setNewUserName}
              placeholder="Nama Lengkap"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={newUserIdentifier}
              onChangeText={setNewUserIdentifier}
              placeholder="NISN / Username / NIP"
              autoCapitalize="none"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={newUserClass}
              onChangeText={setNewUserClass}
              placeholder="Kelas / Jabatan (cth: Kelas 5A)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4"
            />

            <Pressable
              onPress={handleCreateUser}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Simpan Pengguna
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

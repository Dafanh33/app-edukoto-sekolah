import { useRouter } from "expo-router";
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  PlayCircle,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { MinangkabauBatikPattern } from "@/components/MinangkabauBatikPattern";
import { SchoolLogo } from "@/components/SchoolLogo";
import {
  ACTIVITY_CATEGORY_LABELS,
  CHECK_IN_LABELS,
  CHECK_OUT_LABELS,
  GENDER_LABELS,
  ROLE_META,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime";
import type { ActivityCategory } from "@/types";

export default function HomeDashboardScreen() {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { user, school } = useAuth();
  const isWide = width >= 920;

  const [activityTab, setActivityTab] = useState<ActivityCategory>("AKADEMIK");
  const [shimmerTick, setShimmerTick] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  const fetchOverview = useCallback(async () => {
    if (!school) return null;
    const [attendances, courses, students, reports, activities] =
      await Promise.all([
        api.listAttendance(school.id),
        api.listCourses(school.id),
        api.listUsers(school.id, "STUDENT"),
        api.listBullyingReports(school.id),
        api.listSchoolActivities(school.id),
      ]);
    return { attendances, courses, students, reports, activities };
  }, [school]);

  const { data, lastSyncedAt, syncSource, refresh, syncing } = useRealtimeSync(
    fetchOverview,
    [school?.id],
    5000
  );

  const attendances = data?.attendances || [];
  const courses = data?.courses || [];
  const students = data?.students || [];
  const reports = data?.reports || [];
  const activities = data?.activities || [];

  const filteredActivities = activities.filter(
    (a) => a.category === activityTab
  );

  const onTimeCount = attendances.filter(
    (a) => a.checkInStatus === "TEPAT_WAKTU"
  ).length;
  const lateCount = attendances.filter(
    (a) => a.checkInStatus === "TERLAMBAT"
  ).length;
  const checkedOutCount = attendances.filter(
    (a) => a.checkOutStatus !== "BELUM_PULANG"
  ).length;

  const isAdminLike = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isStudent = user?.role === "STUDENT";

  const myAttendance = isStudent
    ? attendances.find((a) => a.studentId === user?.id) ?? null
    : null;

  const myPendingTasksCount = isStudent
    ? courses.reduce((total, course) => {
        const pendingInCourse = course.assignments.filter(
          (asg) => !asg.submissions.some((s) => s.studentId === user?.id)
        ).length;
        return total + pendingInCourse;
      }, 0)
    : 0;

  const quickModules = [
    {
      title: "Absensi Wajah AI",
      subtitle: "Scan 3-Sudut & Suara Gender",
      href: "/(app)/attendance",
      icon: Camera,
      bg: "bg-emerald-soft",
      iconBg: "bg-emerald-edukoto",
      iconColor: "#FFFFFF",
    },
    {
      title: "Ruang Kelas Digital",
      subtitle: `${courses.length} Mapel · Modul & Tugas`,
      href: "/(app)/elearning",
      icon: BookOpen,
      bg: "bg-amber-50",
      iconBg: "bg-songket-gold",
      iconColor: "#FFFFFF",
    },
    {
      title: "Jurnal Harian Siswa",
      subtitle: "Absen, Belajar & Bagikan WA",
      href: "/(app)/daily-log",
      icon: CalendarClock,
      bg: "bg-blue-50",
      iconBg: "bg-blue-600",
      iconColor: "#FFFFFF",
    },
    {
      title: "Safe-School Anti-Bullying",
      subtitle: "Lapor Rahasia & Anonim",
      href: "/(app)/bullying",
      icon: ShieldAlert,
      bg: "bg-red-50",
      iconBg: "bg-danger-red",
      iconColor: "#FFFFFF",
    },
    {
      title: "Panduan & Video Demo",
      subtitle: "4 Video Tutorial Interaktif",
      href: "/(app)/panduan-video",
      icon: PlayCircle,
      bg: "bg-emerald-50",
      iconBg: "bg-teal-700",
      iconColor: "#FFFFFF",
    },
    {
      title: isAdminLike ? "Panel Admin & Profil" : "EduBot IV Koto (AI)",
      subtitle: isAdminLike
        ? "Latar, Logo, Reset & OTA"
        : "Tutor Belajar & Konseling",
      href: isAdminLike ? "/(app)/admin" : "/(app)/edubot",
      icon: isAdminLike ? Settings : Bot,
      bg: "bg-slate-100",
      iconBg: "bg-slate-800",
      iconColor: "#FFFFFF",
    },
  ];

  return (
    <ScrollView
      className="flex-1 bg-transparent"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 36 }}
      showsVerticalScrollIndicator={false}
      onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={32}
    >
      {/* Cultural School Welcome Hero with Interactive Minangkabau Batik Pattern */}
      <Pressable
        onPress={() => setShimmerTick((t) => t + 1)}
        className="bg-emerald-edukoto rounded-3xl p-5 mb-4 border border-amber-400/35 relative overflow-hidden"
      >
        <MinangkabauBatikPattern
          variant="dark"
          opacity={0.14}
          shimmerTrigger={shimmerTick}
          parallaxY={scrollY}
        />
        <View className="flex-row items-center justify-between gap-3 z-10">
          <View className="flex-row items-center gap-3.5 flex-1">
            <SchoolLogo logoUrl={school?.logoUrl} size={58} />
            <View className="flex-1">
              <View className="flex-row items-center gap-2 flex-wrap">
                <Text className="text-amber-300 text-xs font-bold uppercase tracking-wider">
                  {ROLE_META[user?.role || "STUDENT"].shortLabel}
                </Text>
                <View className="px-2 py-0.5 rounded-full bg-white/15">
                  <Text className="text-white text-[10px] font-semibold">
                    {syncSource === "cloud" ? "Live Cloud Sync" : "Mode Lokal"} ·{" "}
                    {lastSyncedAt}
                  </Text>
                </View>
              </View>
              <Text className="text-white font-extrabold text-xl mt-0.5">
                Assalamu'alaikum, {user?.name}
              </Text>
              <Text
                className="text-emerald-100 text-xs mt-0.5"
                numberOfLines={2}
              >
                {school?.name} — "{school?.motto}"
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              setShimmerTick((t) => t + 1);
              refresh();
            }}
            className="p-2.5 rounded-xl bg-white/15"
            accessibilityLabel="Segarkan Data"
          >
            <RefreshCw size={18} color="#FDE68A" />
          </Pressable>
        </View>
      </Pressable>

      {/* Urgent Anti-Bullying Quick Bar */}
      <Pressable
        onPress={() => router.push("/(app)/bullying")}
        className="bg-danger-red rounded-2xl p-4 mb-4 flex-row items-center justify-between"
      >
        <View className="flex-row items-center gap-3 flex-1 mr-2">
          <View className="w-10 h-10 rounded-xl bg-white/20 items-center justify-center">
            <ShieldAlert size={22} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-bold text-sm">
              Lapor Perundungan (Rahasia & Aman)
            </Text>
            <Text className="text-red-100 text-xs">
              Dukung Mode Anonim Penuh · Langsung ke Tim Guru BK{" "}
              {school?.shortName}
            </Text>
          </View>
        </View>
        <ArrowRight size={20} color="#FFFFFF" />
      </Pressable>

      {/* Active Student Profile & Live Status Card */}
      {isStudent && user && (
        <View className="bg-white/95 rounded-3xl p-4 border-2 border-emerald-300 mb-4">
          <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
            <View className="flex-1">
              <Text className="text-emerald-edukoto text-[11px] font-bold uppercase tracking-wider">
                Kartu Profil Siswa Aktif
              </Text>
              <Text className="text-slate-900 font-extrabold text-base mt-0.5">
                {user.name} · {user.className || "Siswa"}
              </Text>
              <Text className="text-slate-500 text-xs">
                NISN: {user.identifier} · {GENDER_LABELS[user.gender]} ·{" "}
                {user.faceRegistered
                  ? "Biometrik Wajah 3-Arah Aktif"
                  : "Wajah Belum Didaftarkan"}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/(app)/attendance")}
              className="px-3 py-2 rounded-xl bg-emerald-edukoto"
            >
              <Text className="text-white text-xs font-bold">
                {user.faceRegistered ? "Absen Wajah" : "Daftar Wajah 3-Arah"}
              </Text>
            </Pressable>
          </View>

          <View className="flex-row flex-wrap gap-2 pt-2.5 border-t border-slate-200">
            <View className="flex-1 min-w-[140px] p-2.5 rounded-xl bg-emerald-soft border border-emerald-200">
              <Text className="text-slate-600 text-[10px] font-semibold">
                Status Kehadiran Hari Ini
              </Text>
              <Text className="text-emerald-edukoto font-bold text-xs mt-0.5">
                {myAttendance?.checkInTime
                  ? `Masuk ${myAttendance.checkInTime} WIB (${
                      myAttendance.checkInStatus
                        ? CHECK_IN_LABELS[myAttendance.checkInStatus].label
                        : "-"
                    })`
                  : "Belum Scan Masuk Hari Ini"}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push("/(app)/elearning")}
              className="flex-1 min-w-[140px] p-2.5 rounded-xl bg-amber-50 border border-amber-200"
            >
              <Text className="text-slate-600 text-[10px] font-semibold">
                Tugas E-Learning Belum Dikerjakan
              </Text>
              <Text className="text-amber-900 font-bold text-xs mt-0.5">
                {myPendingTasksCount} Tugas Menunggu Jawaban →
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Live KPI Summary Cards */}
      <View className="flex-row flex-wrap gap-3 mb-5">
        <View
          className={`bg-white/95 rounded-2xl p-4 border border-slate-200 ${
            isWide ? "flex-1" : "w-[48%]"
          }`}
        >
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-500 text-xs font-semibold">
              Hadir Hari Ini
            </Text>
            <CheckCircle2 size={16} color="#065F46" />
          </View>
          <Text className="text-slate-900 font-extrabold text-2xl">
            {attendances.length}/{students.length}
          </Text>
          <Text className="text-emerald-700 text-[11px] font-medium mt-0.5">
            {onTimeCount} Tepat · {lateCount} Terlambat
          </Text>
        </View>

        <View
          className={`bg-white/95 rounded-2xl p-4 border border-slate-200 ${
            isWide ? "flex-1" : "w-[48%]"
          }`}
        >
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-500 text-xs font-semibold">
              Scan Pulang
            </Text>
            <Clock size={16} color="#D97706" />
          </View>
          <Text className="text-slate-900 font-extrabold text-2xl">
            {checkedOutCount}
          </Text>
          <Text className="text-amber-700 text-[11px] font-medium mt-0.5">
            Batas masuk {school?.cutoffTime} WIB
          </Text>
        </View>

        <View
          className={`bg-white/95 rounded-2xl p-4 border border-slate-200 ${
            isWide ? "flex-1" : "w-[48%]"
          }`}
        >
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-500 text-xs font-semibold">
              Kelas Digital
            </Text>
            <BookOpen size={16} color="#1D4ED8" />
          </View>
          <Text className="text-slate-900 font-extrabold text-2xl">
            {courses.length}
          </Text>
          <Text className="text-blue-700 text-[11px] font-medium mt-0.5">
            Materi & Tugas Aktif
          </Text>
        </View>

        <View
          className={`bg-white/95 rounded-2xl p-4 border border-slate-200 ${
            isWide ? "flex-1" : "w-[48%]"
          }`}
        >
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-500 text-xs font-semibold">
              Etalase Kegiatan
            </Text>
            <Award size={16} color="#D97706" />
          </View>
          <Text className="text-slate-900 font-extrabold text-2xl">
            {activities.length}
          </Text>
          <Text className="text-amber-700 text-[11px] font-medium mt-0.5">
            Akademik, Non-Akademik & Prestasi
          </Text>
        </View>
      </View>

      {/* INTERACTIVE SCHOOL PROFILE, LOCATION & ACTIVITIES SHOWCASE */}
      <View className="bg-white/95 rounded-3xl p-5 border border-slate-200 mb-5 relative overflow-hidden">
        <MinangkabauBatikPattern
          variant="light"
          opacity={0.09}
          shimmerTrigger={shimmerTick}
        />
        <View className="z-10">
          <View className="flex-row items-center justify-between gap-2 mb-3">
            <View className="flex-row items-center gap-3 flex-1">
              <SchoolLogo
                logoUrl={school?.logoUrl}
                size={42}
                roundedClassName="rounded-xl"
              />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Sparkles size={15} color="#D97706" />
                  <Text className="text-slate-900 font-extrabold text-base">
                    Profil, Lokasi & Etalase Kegiatan Sekolah
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 mt-1">
                  <MapPin size={13} color="#065F46" />
                  <Text className="text-slate-600 text-xs flex-1">
                    {school?.address}
                    {school?.locationCoords ? ` (${school.locationCoords})` : ""}
                  </Text>
                </View>
              </View>
            </View>
            {isAdminLike && (
              <Pressable
                onPress={() => router.push("/(app)/admin")}
                className="px-3 py-1.5 rounded-full bg-emerald-soft border border-emerald-200"
              >
                <Text className="text-emerald-edukoto text-[11px] font-bold">
                  Kelola Profil
                </Text>
              </Pressable>
            )}
          </View>

          {school?.profileSummary ? (
            <Text className="text-slate-700 text-xs leading-relaxed mb-3 bg-slate-50/90 p-3 rounded-2xl border border-slate-200">
              {school.profileSummary}
            </Text>
          ) : null}

          {/* 3 Category Tabs: Kegiatan Akademik, Non-Akademik, Prestasi */}
          <View className="flex-row bg-slate-100 p-1 rounded-2xl mb-3">
            {(["AKADEMIK", "NON_AKADEMIK", "PRESTASI"] as ActivityCategory[]).map(
              (cat) => {
                const count = activities.filter((a) => a.category === cat).length;
                const active = activityTab === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => {
                      setActivityTab(cat);
                      setShimmerTick((t) => t + 1);
                    }}
                    className={`flex-1 py-2 px-2 rounded-xl items-center ${
                      active ? "bg-emerald-edukoto" : ""
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold text-center ${
                        active ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {ACTIVITY_CATEGORY_LABELS[cat].label} ({count})
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>

          {filteredActivities.length === 0 ? (
            <Text className="text-slate-500 text-xs text-center py-4">
              Belum ada dokumentasi pada kategori ini.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {filteredActivities.map((act) => {
                const badge = ACTIVITY_CATEGORY_LABELS[act.category];
                return (
                  <View
                    key={act.id}
                    className={`bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden ${
                      isWide ? "w-[48.5%]" : "w-full"
                    }`}
                  >
                    {act.photoUrl && (
                      <Image
                        source={{ uri: act.photoUrl }}
                        className="w-full h-36"
                        resizeMode="cover"
                      />
                    )}
                    <View className="p-3.5">
                      <View className="flex-row items-center justify-between gap-2 mb-1">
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
                        <Text className="text-slate-400 text-[10px]">
                          {act.eventDate}
                        </Text>
                      </View>
                      <Text className="text-slate-900 font-bold text-sm">
                        {act.title}
                      </Text>
                      <Text className="text-slate-600 text-xs mt-1 leading-relaxed">
                        {act.description}
                      </Text>
                      {act.location && (
                        <View className="flex-row items-center gap-1 mt-2">
                          <MapPin size={11} color="#64748B" />
                          <Text className="text-slate-500 text-[11px]">
                            {act.location}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Split Layout: Left 6 Modules, Right Live Gate Attendance Feed */}
      <View className={isWide ? "flex-row gap-5" : "gap-5"}>
        <View className={isWide ? "flex-1" : ""}>
          <Text className="text-slate-900 font-bold text-base mb-3">
            Akses Cepat Modul Utama
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {quickModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Pressable
                  key={mod.title}
                  onPress={() => router.push(mod.href as never)}
                  className={`${mod.bg} border border-slate-200 rounded-2xl p-4 w-[48%]`}
                >
                  <View
                    className={`w-10 h-10 rounded-xl ${mod.iconBg} items-center justify-center mb-2.5`}
                  >
                    <Icon size={20} color={mod.iconColor} />
                  </View>
                  <Text className="text-slate-900 font-bold text-sm">
                    {mod.title}
                  </Text>
                  <Text className="text-slate-600 text-xs mt-0.5">
                    {mod.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className={isWide ? "w-[42%]" : ""}>
          <View className="bg-white/95 rounded-3xl p-4 border border-slate-200">
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text className="text-slate-900 font-bold text-base">
                  Pantauan Real-Time Gerbang
                </Text>
                <Text className="text-slate-500 text-xs">
                  Otomatis diperbarui tiap 5 detik{" "}
                  {syncing ? "(Menyinkron...)" : ""}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/(app)/attendance")}
                className="px-3 py-1.5 rounded-full bg-emerald-soft"
              >
                <Text className="text-emerald-edukoto text-xs font-bold">
                  Buka Kamera
                </Text>
              </Pressable>
            </View>

            {attendances.length === 0 ? (
              <View className="py-8 items-center">
                <Users size={28} color="#94A3B8" />
                <Text className="text-slate-500 text-xs mt-2">
                  Belum ada pemindaian wajah hari ini.
                </Text>
              </View>
            ) : (
              <View className="gap-2.5">
                {attendances.slice(0, 6).map((att) => {
                  const inBadge = att.checkInStatus
                    ? CHECK_IN_LABELS[att.checkInStatus]
                    : null;
                  const outBadge = CHECK_OUT_LABELS[att.checkOutStatus];
                  return (
                    <View
                      key={att.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-center justify-between gap-2"
                    >
                      <View className="flex-1">
                        <Text
                          className="text-slate-900 font-bold text-sm"
                          numberOfLines={1}
                        >
                          {att.studentName}
                        </Text>
                        <Text className="text-slate-500 text-xs">
                          {att.className} · {att.gateLabel}
                        </Text>
                      </View>
                      <View className="items-end gap-1">
                        {inBadge && (
                          <View
                            style={{ backgroundColor: inBadge.bg }}
                            className="px-2 py-0.5 rounded-full"
                          >
                            <Text
                              style={{ color: inBadge.text }}
                              className="text-[10px] font-bold"
                            >
                              {att.checkInTime} ({inBadge.label})
                            </Text>
                          </View>
                        )}
                        <View
                          style={{ backgroundColor: outBadge.bg }}
                          className="px-2 py-0.5 rounded-full"
                        >
                          <Text
                            style={{ color: outBadge.text }}
                            className="text-[10px] font-bold"
                          >
                            {att.checkOutTime
                              ? `Pulang ${att.checkOutTime}`
                              : outBadge.label}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

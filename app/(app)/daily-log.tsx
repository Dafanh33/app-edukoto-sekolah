import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  MessageSquare,
  Share2,
  UserCheck,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  ATTITUDE_LABELS,
  CHECK_IN_LABELS,
  CHECK_OUT_LABELS,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime";
import type { AttitudeLevel, DailyLogEntry } from "@/types";

export default function DailyLogScreen() {
  const { width } = useWindowDimensions();
  const { user, school } = useAuth();
  const isWide = width >= 920;

  const canEdit =
    user?.role === "TEACHER" ||
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN";

  const fetchLogs = useCallback(async () => {
    if (!school) return [];
    return api.listDailyLogs(
      school.id,
      undefined,
      user?.role === "STUDENT" ? user.id : undefined
    );
  }, [school, user]);

  const { data: logsData, refresh, lastSyncedAt } = useRealtimeSync(
    fetchLogs,
    [school?.id, user?.id],
    6000
  );
  const logs: DailyLogEntry[] = logsData || [];

  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [editModal, setEditModal] = useState(false);
  const [editAttitude, setEditAttitude] = useState<AttitudeLevel>("BAIK");
  const [editNote, setEditNote] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (logs.length > 0 && !logs.some((l) => l.studentId === selectedStudentId)) {
      setSelectedStudentId(logs[0].studentId);
    }
  }, [logs, selectedStudentId]);

  const activeLog =
    logs.find((l) => l.studentId === selectedStudentId) || logs[0] || null;

  const openEditor = () => {
    if (!activeLog) return;
    setEditAttitude(activeLog.attitude);
    setEditNote(activeLog.teacherNote);
    setEditModal(true);
  };

  const handleSaveLog = async () => {
    if (!school || !activeLog || !editNote.trim()) return;
    await api.upsertDailyLog({
      schoolId: school.id,
      studentId: activeLog.studentId,
      attitude: editAttitude,
      teacherNote: editNote.trim(),
      authorName: user?.name || "Wali Kelas",
    });
    setEditModal(false);
    setSavedNotice("Catatan sikap & jurnal harian siswa berhasil diperbarui.");
    await refresh();
  };

  const handleShareToParent = async () => {
    if (!activeLog || !school) return;
    const summary = [
      `LAPORAN HARIAN SISWA — ${school.name}`,
      `Tanggal: ${activeLog.date}`,
      `Nama: ${activeLog.studentName} (${activeLog.className || "-"})`,
      `Absen Masuk: ${activeLog.attendance?.checkInTime || "Belum Scan"} (${
        activeLog.attendance?.checkInStatus
          ? CHECK_IN_LABELS[activeLog.attendance.checkInStatus].label
          : "-"
      })`,
      `Absen Pulang: ${activeLog.attendance?.checkOutTime || "Belum Pulang"}`,
      `Sikap Harian: ${ATTITUDE_LABELS[activeLog.attitude].label}`,
      `Catatan Wali Kelas (${activeLog.authorName}): "${activeLog.teacherNote}"`,
      `— Dikirim melalui EduKoto Kecamatan IV Koto`,
    ].join("\n");
    try {
      await Share.share({
        title: `Laporan Harian ${activeLog.studentName}`,
        message: summary,
      });
    } catch {
      // ignore cancelled share
    }
  };

  const StudentList = (
    <View className="bg-white rounded-3xl p-4 border border-slate-200">
      <Text className="text-slate-900 font-bold text-base mb-1">
        Daftar Siswa Hari Ini
      </Text>
      <Text className="text-slate-500 text-xs mb-3">
        Sinkronisasi otomatis: {lastSyncedAt}
      </Text>
      <View className="gap-2">
        {logs.map((item) => {
          const active = item.studentId === activeLog?.studentId;
          const attBadge = ATTITUDE_LABELS[item.attitude];
          return (
            <Pressable
              key={item.id}
              onPress={() => setSelectedStudentId(item.studentId)}
              className={`p-3 rounded-2xl border ${
                active
                  ? "bg-emerald-soft border-emerald-edukoto"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-slate-900 font-bold text-sm flex-1">
                  {item.studentName}
                </Text>
                <View
                  style={{ backgroundColor: attBadge.bg }}
                  className="px-2 py-0.5 rounded-full"
                >
                  <Text
                    style={{ color: attBadge.text }}
                    className="text-[10px] font-bold"
                  >
                    {attBadge.label}
                  </Text>
                </View>
              </View>
              <Text className="text-slate-500 text-xs mt-0.5">
                {item.className} • Masuk:{" "}
                {item.attendance?.checkInTime || "Belum Scan"}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const TimelineDetail = activeLog ? (
    <View className="bg-white rounded-3xl p-5 border border-slate-200">
      <View className="flex-row items-center justify-between pb-4 border-b border-slate-200">
        <View className="flex-1 mr-2">
          <Text className="text-slate-900 font-extrabold text-lg">
            Linimasa Harian: {activeLog.studentName}
          </Text>
          <Text className="text-slate-500 text-xs mt-0.5">
            {activeLog.className} • Tanggal {activeLog.date}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={handleShareToParent}
            className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300"
          >
            <Share2 size={14} color="#B45309" />
            <Text className="text-amber-900 text-xs font-bold">
              Bagikan ke Orang Tua
            </Text>
          </Pressable>
          {canEdit && (
            <Pressable
              onPress={openEditor}
              className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-edukoto"
            >
              <Edit3 size={14} color="#FFFFFF" />
              <Text className="text-white text-xs font-bold">
                Isi Catatan Wali Kelas
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Unified Chronological Timeline */}
      <View className="mt-4 gap-4">
        {/* 1. Morning Gate AI Scan */}
        <View className="flex-row gap-3">
          <View className="items-center">
            <View className="w-9 h-9 rounded-full bg-emerald-soft border border-emerald-300 items-center justify-center">
              <UserCheck size={16} color="#065F46" />
            </View>
            <View className="w-0.5 flex-1 bg-slate-200 my-1" />
          </View>
          <View className="flex-1 pb-2">
            <Text className="text-slate-900 font-bold text-sm">
              1. Kedatangan Gerbang Pagi (Kamera AI)
            </Text>
            {activeLog.attendance?.checkInTime ? (
              <View className="mt-1 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <Text className="text-slate-800 text-xs font-semibold">
                  Tiba pukul {activeLog.attendance.checkInTime} WIB di{" "}
                  {activeLog.attendance.gateLabel}
                </Text>
                {activeLog.attendance.checkInStatus && (
                  <Text className="text-emerald-700 text-xs font-bold mt-0.5">
                    Status:{" "}
                    {
                      CHECK_IN_LABELS[activeLog.attendance.checkInStatus]
                        .label
                    }
                  </Text>
                )}
              </View>
            ) : (
              <Text className="text-slate-500 text-xs mt-1">
                Belum tercatat pemindaian kedatangan hari ini.
              </Text>
            )}
          </View>
        </View>

        {/* 2. E-Learning Activity Summary */}
        <View className="flex-row gap-3">
          <View className="items-center">
            <View className="w-9 h-9 rounded-full bg-amber-50 border border-amber-300 items-center justify-center">
              <BookOpen size={16} color="#B45309" />
            </View>
            <View className="w-0.5 flex-1 bg-slate-200 my-1" />
          </View>
          <View className="flex-1 pb-2">
            <Text className="text-slate-900 font-bold text-sm">
              2. Ringkasan Pembelajaran & Tugas E-Learning
            </Text>
            {activeLog.learningActivities &&
            activeLog.learningActivities.length > 0 ? (
              <View className="gap-2 mt-1.5">
                {activeLog.learningActivities.map((act) => (
                  <View
                    key={act.id}
                    className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200"
                  >
                    <Text className="text-slate-900 font-bold text-xs">
                      {act.title}
                    </Text>
                    <Text className="text-slate-600 text-xs mt-0.5">
                      {act.detail}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View className="mt-1 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <Text className="text-slate-600 text-xs">
                  Mengikuti kegiatan belajar tatap muka dan akses modul kelas
                  digital.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* 3. Homeroom Teacher Attitude & Observation */}
        <View className="flex-row gap-3">
          <View className="items-center">
            <View className="w-9 h-9 rounded-full bg-blue-50 border border-blue-300 items-center justify-center">
              <MessageSquare size={16} color="#1D4ED8" />
            </View>
            <View className="w-0.5 flex-1 bg-slate-200 my-1" />
          </View>
          <View className="flex-1 pb-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-slate-900 font-bold text-sm">
                3. Catatan Sikap & Keaktifan Wali Kelas
              </Text>
              <View
                style={{
                  backgroundColor: ATTITUDE_LABELS[activeLog.attitude].bg,
                }}
                className="px-2.5 py-0.5 rounded-full"
              >
                <Text
                  style={{
                    color: ATTITUDE_LABELS[activeLog.attitude].text,
                  }}
                  className="text-[11px] font-bold"
                >
                  {ATTITUDE_LABELS[activeLog.attitude].label}
                </Text>
              </View>
            </View>
            <View className="mt-1.5 p-3.5 rounded-2xl bg-blue-50/50 border border-blue-200">
              <Text className="text-slate-800 text-xs leading-relaxed">
                "{activeLog.teacherNote}"
              </Text>
              <Text className="text-slate-500 text-[11px] mt-1.5 font-medium">
                Oleh: {activeLog.authorName}
              </Text>
            </View>
          </View>
        </View>

        {/* 4. Dismissal Scan */}
        <View className="flex-row gap-3">
          <View className="items-center">
            <View className="w-9 h-9 rounded-full bg-emerald-soft border border-emerald-300 items-center justify-center">
              <Clock size={16} color="#065F46" />
            </View>
          </View>
          <View className="flex-1">
            <Text className="text-slate-900 font-bold text-sm">
              4. Kepulangan (Kamera Pintu Kelas / Gerbang)
            </Text>
            <View className="mt-1 p-3 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-center gap-2">
              <CheckCircle2
                size={16}
                color={
                  activeLog.attendance?.checkOutTime ? "#065F46" : "#94A3B8"
                }
              />
              <Text className="text-slate-700 text-xs font-medium">
                {activeLog.attendance?.checkOutTime
                  ? `Pulang pukul ${activeLog.attendance.checkOutTime} WIB (${
                      CHECK_OUT_LABELS[activeLog.attendance.checkOutStatus]
                        .label
                    })`
                  : "Siswa masih berada di lingkungan sekolah / belum scan pulang."}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  ) : null;

  return (
    <ScrollView
      className="flex-1 bg-paper-white"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-4">
        <Text className="text-slate-900 font-extrabold text-xl">
          Jurnal Kegiatan & Laporan Harian Siswa
        </Text>
        <Text className="text-slate-500 text-xs mt-0.5">
          Gabungan otomatis absen gerbang AI, ringkasan kelas digital, dan
          catatan sikap wali kelas untuk orang tua & sekolah
        </Text>
      </View>

      {savedNotice && (
        <View className="mb-3 p-3 rounded-xl bg-emerald-soft border border-emerald-200 flex-row items-center justify-between">
          <Text className="text-emerald-edukoto text-xs font-semibold">
            {savedNotice}
          </Text>
          <Pressable onPress={() => setSavedNotice(null)}>
            <X size={14} color="#065F46" />
          </Pressable>
        </View>
      )}

      {isWide ? (
        <View className="flex-row gap-5 items-start">
          <View className="w-[34%]">{StudentList}</View>
          <View className="flex-1">{TimelineDetail}</View>
        </View>
      ) : (
        <View className="gap-4">
          {StudentList}
          {TimelineDetail}
        </View>
      )}

      {/* Modal: Edit Homeroom Teacher Note */}
      <Modal visible={editModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Catatan Harian: {activeLog?.studentName}
              </Text>
              <Pressable onPress={() => setEditModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-2">
              Predikat Sikap & Keaktifan
            </Text>
            <View className="flex-row gap-2 mb-3">
              {(["SANGAT_BAIK", "BAIK", "PERLU_BIMBINGAN"] as AttitudeLevel[]).map(
                (lvl) => (
                  <Pressable
                    key={lvl}
                    onPress={() => setEditAttitude(lvl)}
                    className={`flex-1 py-2 px-2 rounded-xl border items-center ${
                      editAttitude === lvl
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold text-center ${
                        editAttitude === lvl ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {ATTITUDE_LABELS[lvl].label}
                    </Text>
                  </Pressable>
                )
              )}
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-1.5">
              Catatan Wali Kelas untuk Orang Tua
            </Text>
            <TextInput
              value={editNote}
              onChangeText={setEditNote}
              multiline
              placeholder="Tuliskan perkembangan belajar & sikap siswa hari ini..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4 h-28"
            />

            <Pressable
              onPress={handleSaveLog}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Simpan Jurnal Harian
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

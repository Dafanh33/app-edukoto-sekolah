import * as ImagePicker from "expo-image-picker";
import {
  CheckCircle2,
  EyeOff,
  FileSearch,
  Image as ImageIcon,
  Lock,
  PhoneCall,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
  URGENCY_LABELS,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime";
import type {
  BullyingCategory,
  BullyingReport,
  ReportStatus,
  UrgencyLevel,
} from "@/types";

export default function BullyingSafeSchoolScreen() {
  const { width } = useWindowDimensions();
  const { user, school } = useAuth();
  const isWide = width >= 920;

  const isCounselorOrAdmin =
    user?.role === "COUNSELOR" ||
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN";

  const [tab, setTab] = useState<"LAPOR" | "LACAK" | "BK_DASHBOARD">(
    isCounselorOrAdmin ? "BK_DASHBOARD" : "LAPOR"
  );

  // Report Form State
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [category, setCategory] = useState<BullyingCategory>("VERBAL");
  const [urgency, setUrgency] = useState<UrgencyLevel>("TINGGI");
  const [location, setLocation] = useState("");
  const [chronology, setChronology] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdReport, setCreatedReport] = useState<BullyingReport | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Tracking State
  const [trackCode, setTrackCode] = useState("SAFE-IVK-2027");
  const [trackedResult, setTrackedResult] = useState<{
    trackingCode: string;
    category: BullyingCategory;
    urgency: UrgencyLevel;
    status: ReportStatus;
    publicReply?: string | null;
    updatedAt: string;
  } | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  // BK Dashboard State
  const fetchReports = useCallback(async () => {
    if (!school || !isCounselorOrAdmin) return [];
    return api.listBullyingReports(school.id);
  }, [school, isCounselorOrAdmin]);

  const { data: reportsData, refresh } = useRealtimeSync(
    fetchReports,
    [school?.id, isCounselorOrAdmin],
    6000
  );
  const reports: BullyingReport[] = reportsData || [];

  const [selectedBkReport, setSelectedBkReport] =
    useState<BullyingReport | null>(null);
  const [bkFilter, setBkFilter] = useState<"ALL" | ReportStatus>("ALL");
  const [bkStatus, setBkStatus] = useState<ReportStatus>("INVESTIGASI");
  const [bkNotes, setBkNotes] = useState("");
  const [publicReply, setPublicReply] = useState("");

  const handlePickEvidence = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.5,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const uri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
        setEvidenceUrl(uri);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async () => {
    if (!school) return;
    if (!location.trim() || !chronology.trim()) {
      setFormError("Mohon isi lokasi kejadian dan kronologi singkat.");
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const created = await api.createBullyingReport({
        schoolId: school.id,
        reporterId: user?.id,
        reporterName: user?.name,
        isAnonymous,
        category,
        location: location.trim(),
        urgency,
        chronology: chronology.trim(),
        evidenceUrl,
      });
      setCreatedReport(created);
      setTrackCode(created.trackingCode);
      setLocation("");
      setChronology("");
      setEvidenceUrl(null);
      if (isCounselorOrAdmin) await refresh();
    } catch (e) {
      setFormError((e as Error).message || "Gagal mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackCode = async () => {
    setTrackError(null);
    setTrackedResult(null);
    try {
      const res = await api.trackBullyingReport(trackCode);
      setTrackedResult(res);
    } catch (e) {
      setTrackError(
        (e as Error).message || "Kode pelacakan rahasia tidak ditemukan."
      );
    }
  };

  const handleSaveBkUpdate = async () => {
    if (!selectedBkReport) return;
    await api.updateBullyingReport(selectedBkReport.id, {
      status: bkStatus,
      bkNotes: bkNotes.trim(),
      publicReply: publicReply.trim(),
    });
    setSelectedBkReport(null);
    await refresh();
  };

  return (
    <ScrollView
      className="flex-1 bg-paper-white"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Safe-School Urgent Header Banner */}
      <View className="bg-danger-red rounded-3xl p-5 mb-4">
        <View className="flex-row items-center gap-3">
          <View className="w-12 h-12 rounded-2xl bg-white/20 items-center justify-center">
            <ShieldAlert size={26} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-extrabold text-lg">
              Kanal Perlindungan Siswa & Anti-Bullying
            </Text>
            <Text className="text-red-100 text-xs mt-0.5">
              Safe-School {school?.shortName} • Privasi terjaga, mendukung Mode
              Anonim Penuh & kode pelacakan rahasia
            </Text>
          </View>
          <Pressable
            onPress={() => Linking.openURL("tel:129")}
            className="px-3 py-2 rounded-xl bg-white/20 flex-row items-center gap-1.5"
          >
            <PhoneCall size={14} color="#FFFFFF" />
            <Text className="text-white text-xs font-bold">SAPA 129</Text>
          </Pressable>
        </View>
      </View>

      {/* Navigation Pills */}
      <View className="flex-row bg-white p-1.5 rounded-2xl border border-slate-200 mb-4 gap-1">
        <Pressable
          onPress={() => setTab("LAPOR")}
          className={`flex-1 py-2.5 px-2 rounded-xl items-center ${
            tab === "LAPOR" ? "bg-danger-red" : ""
          }`}
        >
          <Text
            className={`text-xs font-bold text-center ${
              tab === "LAPOR" ? "text-white" : "text-slate-600"
            }`}
          >
            Lapor Perundungan
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("LACAK")}
          className={`flex-1 py-2.5 px-2 rounded-xl items-center ${
            tab === "LACAK" ? "bg-emerald-edukoto" : ""
          }`}
        >
          <Text
            className={`text-xs font-bold text-center ${
              tab === "LACAK" ? "text-white" : "text-slate-600"
            }`}
          >
            Lacak Kode Rahasia
          </Text>
        </Pressable>
        {isCounselorOrAdmin && (
          <Pressable
            onPress={() => setTab("BK_DASHBOARD")}
            className={`flex-1 py-2.5 px-2 rounded-xl items-center ${
              tab === "BK_DASHBOARD" ? "bg-marawa-red" : ""
            }`}
          >
            <Text
              className={`text-xs font-bold text-center ${
                tab === "BK_DASHBOARD" ? "text-white" : "text-slate-600"
              }`}
            >
              Dashboard Guru BK ({reports.length})
            </Text>
          </Pressable>
        )}
      </View>

      {tab === "LAPOR" && (
        <View className="bg-white rounded-3xl p-5 border border-slate-200 max-w-3xl w-full self-center">
          {/* Anonymity Switch */}
          <View
            className={`p-4 rounded-2xl border mb-4 flex-row items-center justify-between gap-3 ${
              isAnonymous
                ? "bg-emerald-soft border-emerald-300"
                : "bg-slate-50 border-slate-200"
            }`}
          >
            <View className="flex-row items-center gap-3 flex-1">
              <View className="w-10 h-10 rounded-xl bg-white items-center justify-center border border-slate-200">
                {isAnonymous ? (
                  <EyeOff size={18} color="#065F46" />
                ) : (
                  <UserCheck size={18} color="#334155" />
                )}
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 font-bold text-sm">
                  Mode Anonim Penuh (Sembunyikan Nama)
                </Text>
                <Text className="text-slate-600 text-xs">
                  {isAnonymous
                    ? "Aktif: Identitas pelapor tidak disimpan atau ditampilkan ke siapa pun."
                    : `Nonaktif: Nama Anda (${user?.name}) akan dilampirkan untuk konseling langsung.`}
                </Text>
              </View>
            </View>
            <Switch
              value={isAnonymous}
              onValueChange={setIsAnonymous}
              trackColor={{ false: "#CBD5E1", true: "#065F46" }}
              thumbColor="#FFFFFF"
            />
          </View>

          {createdReport && (
            <View className="p-4 rounded-2xl bg-emerald-soft border-2 border-emerald-400 mb-4">
              <View className="flex-row items-center gap-2 mb-1">
                <CheckCircle2 size={20} color="#065F46" />
                <Text className="text-emerald-edukoto font-extrabold text-sm">
                  Laporan Terkirim Secara Rahasia!
                </Text>
              </View>
              <Text className="text-slate-700 text-xs">
                Simpan Kode Pelacakan Rahasia Anda untuk memantau respon Guru BK
                tanpa membuka identitas:
              </Text>
              <View className="my-2 p-3 rounded-xl bg-white border border-emerald-300 items-center">
                <Text className="text-emerald-edukoto font-extrabold text-xl tracking-widest">
                  {createdReport.trackingCode}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setTab("LACAK");
                  handleTrackCode();
                }}
                className="py-2 rounded-xl bg-emerald-edukoto items-center"
              >
                <Text className="text-white text-xs font-bold">
                  Cek Status Laporan Sekarang
                </Text>
              </Pressable>
            </View>
          )}

          {formError && (
            <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-3">
              <Text className="text-danger-red text-xs font-bold">
                {formError}
              </Text>
            </View>
          )}

          <Text className="text-slate-800 text-xs font-bold mb-2">
            Jenis Perundungan
          </Text>
          <View className="flex-row flex-wrap gap-2 mb-4">
            {(Object.keys(CATEGORY_LABELS) as BullyingCategory[]).map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                className={`px-3.5 py-2 rounded-xl border ${
                  category === cat
                    ? "bg-danger-red border-danger-red"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    category === cat ? "text-white" : "text-slate-700"
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="text-slate-800 text-xs font-bold mb-2">
            Tingkat Urgensi
          </Text>
          <View className="flex-row gap-2 mb-4">
            {(["RENDAH", "SEDANG", "TINGGI", "DARURAT"] as UrgencyLevel[]).map(
              (urg) => (
                <Pressable
                  key={urg}
                  onPress={() => setUrgency(urg)}
                  className={`flex-1 py-2 rounded-xl border items-center ${
                    urgency === urg
                      ? "bg-marawa-red border-marawa-red"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      urgency === urg ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {URGENCY_LABELS[urg].label}
                  </Text>
                </Pressable>
              )
            )}
          </View>

          <Text className="text-slate-800 text-xs font-bold mb-1.5">
            Lokasi Kejadian
          </Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Contoh: Kantin belakang, Lorong kelas VII, Grup WhatsApp"
            className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-3"
          />

          <Text className="text-slate-800 text-xs font-bold mb-1.5">
            Kronologi Kejadian
          </Text>
          <TextInput
            value={chronology}
            onChangeText={setChronology}
            multiline
            placeholder="Ceritakan apa yang terjadi, kapan waktunya, dan siapa yang perlu dilindungi..."
            className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-3 h-28"
          />

          <Pressable
            onPress={handlePickEvidence}
            className="py-2.5 px-4 rounded-xl bg-slate-100 border border-slate-300 flex-row items-center justify-center gap-2 mb-3"
          >
            <ImageIcon size={16} color="#334155" />
            <Text className="text-slate-700 text-xs font-bold">
              Lampirkan Bukti Foto / Tangkapan Layar (Opsional)
            </Text>
          </Pressable>

          {evidenceUrl && (
            <Image
              source={{ uri: evidenceUrl }}
              className="w-full h-36 rounded-2xl mb-3"
              resizeMode="cover"
            />
          )}

          <Pressable
            onPress={handleSubmitReport}
            disabled={submitting}
            className="py-4 rounded-2xl bg-danger-red flex-row items-center justify-center gap-2"
          >
            <Send size={18} color="#FFFFFF" />
            <Text className="text-white font-bold text-sm">
              {submitting
                ? "Mengenkripsi & Mengirim..."
                : "Kirim Laporan Rahasia Sekarang"}
            </Text>
          </Pressable>
        </View>
      )}

      {tab === "LACAK" && (
        <View className="bg-white rounded-3xl p-5 border border-slate-200 max-w-xl w-full self-center">
          <View className="flex-row items-center gap-2 mb-2">
            <Lock size={18} color="#065F46" />
            <Text className="text-slate-900 font-bold text-base">
              Lacak Progres Penanganan Rahasia
            </Text>
          </View>
          <Text className="text-slate-500 text-xs mb-4">
            Masukkan Kode Pelacakan (contoh bawaan untuk uji coba:{" "}
            <Text className="font-bold text-emerald-edukoto">SAFE-IVK-2027</Text>
            )
          </Text>

          <View className="flex-row gap-2 mb-4">
            <TextInput
              value={trackCode}
              onChangeText={setTrackCode}
              autoCapitalize="characters"
              placeholder="SAFE-IVK-XXXX"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-bold tracking-wider"
            />
            <Pressable
              onPress={handleTrackCode}
              className="px-4 rounded-xl bg-emerald-edukoto flex-row items-center gap-1.5"
            >
              <FileSearch size={16} color="#FFFFFF" />
              <Text className="text-white text-xs font-bold">Lacak</Text>
            </Pressable>
          </View>

          {trackError && (
            <View className="p-3 rounded-xl bg-red-50 border border-red-200">
              <Text className="text-danger-red text-xs font-bold">
                {trackError}
              </Text>
            </View>
          )}

          {trackedResult && (
            <View className="p-4 rounded-2xl bg-emerald-soft border border-emerald-300">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-emerald-edukoto font-extrabold text-base">
                  {trackedResult.trackingCode}
                </Text>
                <View
                  style={{
                    backgroundColor:
                      REPORT_STATUS_LABELS[trackedResult.status].bg,
                  }}
                  className="px-2.5 py-1 rounded-full"
                >
                  <Text
                    style={{
                      color: REPORT_STATUS_LABELS[trackedResult.status].text,
                    }}
                    className="text-[11px] font-bold"
                  >
                    {REPORT_STATUS_LABELS[trackedResult.status].label}
                  </Text>
                </View>
              </View>
              <Text className="text-slate-700 text-xs">
                Kategori: {CATEGORY_LABELS[trackedResult.category]} • Urgensi:{" "}
                {URGENCY_LABELS[trackedResult.urgency].label}
              </Text>
              <View className="mt-3 p-3 rounded-xl bg-white border border-emerald-200">
                <Text className="text-slate-500 text-[11px] font-bold mb-1">
                  Tanggapan Resmi Tim Guru BK:
                </Text>
                <Text className="text-slate-800 text-xs leading-relaxed">
                  {trackedResult.publicReply ||
                    "Laporan sedang ditangani oleh tim perlindungan siswa."}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {tab === "BK_DASHBOARD" && isCounselorOrAdmin && (
        <View className="gap-3">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2 pb-1">
              {(
                [
                  { id: "ALL", label: `Semua (${reports.length})` },
                  { id: "DITERIMA", label: "Diterima" },
                  { id: "INVESTIGASI", label: "Ditelaah" },
                  { id: "PENDAMPINGAN_BK", label: "Pendampingan BK" },
                  { id: "SELESAI", label: "Selesai" },
                ] as { id: "ALL" | ReportStatus; label: string }[]
              ).map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => setBkFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full border ${
                    bkFilter === f.id
                      ? "bg-marawa-red border-marawa-red"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      bkFilter === f.id ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {reports
            .filter((r) => bkFilter === "ALL" || r.status === bkFilter)
            .map((rep) => {
            const st = REPORT_STATUS_LABELS[rep.status];
            const urg = URGENCY_LABELS[rep.urgency];
            return (
              <View
                key={rep.id}
                className="bg-white rounded-3xl p-4 border border-slate-200"
              >
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2">
                  <View className="flex-row items-center gap-2">
                    <ShieldCheck size={18} color="#7F1D1D" />
                    <Text className="text-slate-900 font-extrabold text-sm">
                      {rep.trackingCode}
                    </Text>
                    <View
                      style={{ backgroundColor: urg.bg }}
                      className="px-2 py-0.5 rounded-full"
                    >
                      <Text
                        style={{ color: urg.text }}
                        className="text-[10px] font-bold"
                      >
                        Urgensi: {urg.label}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{ backgroundColor: st.bg }}
                    className="px-2.5 py-1 rounded-full"
                  >
                    <Text
                      style={{ color: st.text }}
                      className="text-[11px] font-bold"
                    >
                      {st.label}
                    </Text>
                  </View>
                </View>

                <Text className="text-slate-700 text-xs font-semibold">
                  Pelapor:{" "}
                  {rep.isAnonymous
                    ? "Anonim (Identitas Terkunci)"
                    : rep.reporterName}{" "}
                  • Kategori: {CATEGORY_LABELS[rep.category]}
                </Text>
                <Text className="text-slate-500 text-xs mt-0.5">
                  Lokasi: {rep.location}
                </Text>
                <Text className="text-slate-800 text-xs mt-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {rep.chronology}
                </Text>

                {rep.evidenceUrl && (
                  <Image
                    source={{ uri: rep.evidenceUrl }}
                    className="w-full h-36 rounded-xl mt-2"
                    resizeMode="cover"
                  />
                )}

                {rep.bkNotes && (
                  <Text className="text-marawa-red text-xs mt-2 font-medium">
                    Catatan Tertutup BK: {rep.bkNotes}
                  </Text>
                )}

                <Pressable
                  onPress={() => {
                    setSelectedBkReport(rep);
                    setBkStatus(rep.status);
                    setBkNotes(rep.bkNotes || "");
                    setPublicReply(rep.publicReply || "");
                  }}
                  className="mt-3 py-2.5 rounded-xl bg-marawa-red items-center"
                >
                  <Text className="text-white text-xs font-bold">
                    Perbarui Tindak Lanjut & Status Penanganan
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      {/* Modal: BK Follow-up */}
      <Modal visible={Boolean(selectedBkReport)} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Tindak Lanjut: {selectedBkReport?.trackingCode}
              </Text>
              <Pressable onPress={() => setSelectedBkReport(null)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-2">
              Status Penanganan
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {(Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]).map(
                (st) => (
                  <Pressable
                    key={st}
                    onPress={() => setBkStatus(st)}
                    className={`px-3 py-2 rounded-xl border ${
                      bkStatus === st
                        ? "bg-marawa-red border-marawa-red"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        bkStatus === st ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {REPORT_STATUS_LABELS[st].label}
                    </Text>
                  </Pressable>
                )
              )}
            </View>

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Catatan Tertutup Tim BK / Kepala Sekolah
            </Text>
            <TextInput
              value={bkNotes}
              onChangeText={setBkNotes}
              multiline
              placeholder="Catatan internal hasil mediasi atau observasi..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-3 h-20"
            />

            <Text className="text-slate-700 text-xs font-bold mb-1">
              Pesan Publik untuk Pelacak Kode Rahasia
            </Text>
            <TextInput
              value={publicReply}
              onChangeText={setPublicReply}
              multiline
              placeholder="Informasi progres yang aman dibaca pelapor..."
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-4 h-20"
            />

            <Pressable
              onPress={handleSaveBkUpdate}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Simpan Pembaruan Kasus
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

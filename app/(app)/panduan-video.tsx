import { useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  type LucideIcon,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Pause,
  Play,
  PlayCircle,
  Settings,
  ShieldAlert,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

interface TutorialChapter {
  id: string;
  number: string;
  title: string;
  duration: string;
  audience: string;
  targetHref: string;
  targetLabel: string;
  videoUrl: string;
  icon: LucideIcon;
  steps: { title: string; desc: string }[];
}

const CHAPTERS: TutorialChapter[] = [
  {
    id: "chap-1",
    number: "Bab 1",
    title: "Cara Absen Wajah di Gerbang & Kelas",
    duration: "01:45",
    audience: "Siswa & Petugas Piket Gerbang",
    targetHref: "/(app)/attendance",
    targetLabel: "Coba Absensi Wajah",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    icon: Camera,
    steps: [
      {
        title: "1. Posisikan Wajah di Bingkai Hijau",
        desc: "Berdiri di depan Tablet Gerbang Sekolah atau kamera HP, pastikan wajah berada di dalam kotak pemindai dan pencahayaan cukup.",
      },
      {
        title: "2. Kedipkan Mata (Deteksi Liveness)",
        desc: "Sistem AI memverifikasi kedipan mata untuk memastikan kehadiran asli (bukan foto) sebelum mencatat jam masuk.",
      },
      {
        title: "3. Mode Pagi, Mode Pulang & Input Manual",
        desc: "Pagi hari (≤ 07:30 WIB) otomatis tercatat Tepat Waktu. Tersedia pula tombol Tambah Siswa Baru & Input Manual Izin/Sakit untuk petugas piket.",
      },
    ],
  },
  {
    id: "chap-2",
    number: "Bab 2",
    title: "Cara Mengakses Modul & Kirim Tugas E-Learning",
    duration: "02:10",
    audience: "Siswa & Guru Mapel",
    targetHref: "/(app)/elearning",
    targetLabel: "Buka Ruang Kelas Digital",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    icon: BookOpen,
    steps: [
      {
        title: "1. Pilih Mata Pelajaran",
        desc: "Buka menu Ruang Kelas Digital, lalu pilih mata pelajaran sesuai jenjang SD, SMP, MA, atau SMA.",
      },
      {
        title: "2. Pelajari Modul & Video",
        desc: "Baca ringkasan materi dari guru dan buka tautan video pembelajaran atau dokumen PDF pendukung.",
      },
      {
        title: "3. Foto Buku Tugas Langsung",
        desc: "Pada tab Tugas, ketuk 'Kerjakan / Foto Buku Tugas dengan Kamera' untuk memotret lembar jawaban di buku tulis dan kirim ke guru.",
      },
    ],
  },
  {
    id: "chap-3",
    number: "Bab 3",
    title: "Cara Melapor Aduan Anti-Bullying secara Anonim",
    duration: "01:55",
    audience: "Seluruh Siswa & Orang Tua",
    targetHref: "/(app)/bullying",
    targetLabel: "Buka Safe-School",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    icon: ShieldAlert,
    steps: [
      {
        title: "1. Tekan Tombol Merah 'Lapor Perundungan'",
        desc: "Tersedia di Beranda dan menu bawah. Pastikan sakelar 'Mode Anonim Penuh' aktif agar nama Anda tidak tercatat sama sekali.",
      },
      {
        title: "2. Isi Kronologi & Lampirkan Bukti",
        desc: "Pilih jenis perundungan (Fisik, Verbal, Siber, Pengucilan), lokasi kejadian, tingkat urgensi, serta foto/tangkapan layar bila ada.",
      },
      {
        title: "3. Simpan Kode Pelacakan Rahasia",
        desc: "Anda akan menerima kode seperti SAFE-IVK-2027. Gunakan kode ini di tab 'Lacak Kode Rahasia' untuk membaca tanggapan Tim Guru BK.",
      },
    ],
  },
  {
    id: "chap-4",
    number: "Bab 4",
    title: "Panduan Admin & Guru Mengelola Portal Sekolah",
    duration: "02:30",
    audience: "Admin Sekolah, Kepala Sekolah & Perangkat Nagari",
    targetHref: "/(app)/admin",
    targetLabel: "Buka Panel Admin",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
    icon: Settings,
    steps: [
      {
        title: "1. Ganti Logo Sekolah / Nagari Kapan Saja",
        desc: "Masuk ke Panel Admin, pilih 'Pilih Gambar Logo'. Logo langsung berubah di seluruh perangkat sekolah tanpa ubah kode.",
      },
      {
        title: "2. Kelola Data Siswa & Pendaftaran Wajah",
        desc: "Tambahkan atau hapus data siswa/guru, lalu daftarkan foto wajah siswa baru langsung dari kamera tablet atau HP wali kelas.",
      },
      {
        title: "3. Ekspor Rekap Kehadiran & Jurnal Harian",
        desc: "Unduh laporan harian berformat CSV/Excel atau bagikan laporan harian siswa langsung ke orang tua lewat WhatsApp.",
      },
    ],
  },
];

const FAQS = [
  {
    q: "Apakah aplikasi ini bisa dipakai di HP biasa dan Tablet di gerbang sekolah?",
    a: "Ya! EduKoto otomatis menyesuaikan tampilan: menggunakan navigasi bawah yang nyaman di HP siswa/guru, serta tampilan sidebar dan dua kolom (Split-View) di Tablet gerbang sekolah dan Laptop admin.",
  },
  {
    q: "Apakah laporan Anti-Bullying benar-benar aman dan anonim?",
    a: "Benar. Jika Mode Anonim Penuh diaktifkan, sistem tidak menyimpan nama maupun ID siswa pelapor. Anda cukup memantau tindak lanjut Guru BK memakai Kode Pelacakan Rahasia (contoh: SAFE-IVK-2027).",
  },
  {
    q: "Bagaimana jika siswa lupa scan wajah atau sedang sakit/izin?",
    a: "Guru atau Petugas Piket dapat menekan tombol 'Input Absen Manual' di halaman Absensi untuk mencatat status Hadir, Terlambat, Izin, Sakit, atau Pulang secara langsung.",
  },
  {
    q: "Apakah siswa harus instal ulang aplikasi jika ada fitur baru?",
    a: "Tidak perlu. EduKoto sudah dikonfigurasi dengan Expo OTA Updates sehingga pembaruan fitur dapat dikirim langsung ke perangkat warga secara jarak jauh.",
  },
];

export default function PanduanVideoScreen() {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const isWide = width >= 920;

  const [selectedChapterId, setSelectedChapterId] = useState(CHAPTERS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWalkStep, setActiveWalkStep] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const chapter =
    CHAPTERS.find((c) => c.id === selectedChapterId) || CHAPTERS[0];

  const player = useVideoPlayer(chapter.videoUrl, (p) => {
    p.loop = false;
  });

  const handleTogglePlay = () => {
    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
      } else {
        player.play();
        setIsPlaying(true);
      }
    } catch {
      setIsPlaying((v) => !v);
    }
  };

  const selectChapter = (chap: TutorialChapter) => {
    setSelectedChapterId(chap.id);
    setActiveWalkStep(0);
    setIsPlaying(false);
    try {
      player.replace(chap.videoUrl);
      player.pause();
    } catch {
      // ignore on unsupported environments
    }
  };

  const VideoAndWalkthroughPanel = (
    <View className="bg-white rounded-3xl p-4 border border-slate-200">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-1 mr-2">
          <Text className="text-emerald-edukoto text-xs font-bold uppercase">
            {chapter.number} • {chapter.audience}
          </Text>
          <Text className="text-slate-900 font-extrabold text-lg">
            {chapter.title}
          </Text>
        </View>
        <View className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200">
          <Text className="text-amber-800 text-xs font-bold">
            {chapter.duration}
          </Text>
        </View>
      </View>

      {/* Integrated Expo SDK 58 Video Player (expo-video) */}
      <View className="rounded-2xl overflow-hidden bg-slate-900 h-56 relative border border-slate-800">
        <VideoView
          player={player}
          style={{ width: "100%", height: "100%" }}
          nativeControls
          contentFit="contain"
        />
        {!isPlaying && (
          <View
            pointerEvents="box-none"
            className="absolute inset-0 bg-emerald-950/55 items-center justify-center px-6"
          >
            <Pressable
              onPress={handleTogglePlay}
              className="w-16 h-16 rounded-full bg-songket-gold items-center justify-center shadow-lg"
            >
              <Play size={28} color="#FFFFFF" />
            </Pressable>
            <Text className="text-white font-bold text-sm mt-3 text-center">
              Putar Video Tutorial: {chapter.title}
            </Text>
            <Text className="text-emerald-200 text-[11px] mt-0.5 text-center">
              Pemutar Video Native SDK 58 • Ikuti langkah bergambar di bawah
            </Text>
          </View>
        )}
      </View>

      <View className="flex-row items-center justify-between mt-3">
        <Pressable
          onPress={handleTogglePlay}
          className="px-4 py-2 rounded-xl bg-emerald-edukoto flex-row items-center gap-1.5"
        >
          {isPlaying ? (
            <Pause size={15} color="#FFFFFF" />
          ) : (
            <Play size={15} color="#FFFFFF" />
          )}
          <Text className="text-white text-xs font-bold">
            {isPlaying ? "Jeda Video" : "Putar Tutorial"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push(chapter.targetHref as never)}
          className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 flex-row items-center gap-1.5"
        >
          <Text className="text-amber-900 text-xs font-bold">
            {chapter.targetLabel}
          </Text>
          <ArrowRight size={14} color="#B45309" />
        </Pressable>
      </View>

      <View className="mt-5 pt-4 border-t border-slate-200">
        <Text className="text-slate-900 font-bold text-sm mb-3">
          Panduan Langkah Bergambar (Interactive Walkthrough)
        </Text>
        <View className="gap-2.5">
          {chapter.steps.map((st, idx) => {
            const active = idx === activeWalkStep;
            return (
              <Pressable
                key={st.title}
                onPress={() => setActiveWalkStep(idx)}
                className={`p-3.5 rounded-2xl border ${
                  active
                    ? "bg-emerald-soft border-emerald-edukoto"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <Text
                  className={`font-bold text-xs ${
                    active ? "text-emerald-edukoto" : "text-slate-900"
                  }`}
                >
                  {st.title}
                </Text>
                <Text className="text-slate-700 text-xs mt-1 leading-relaxed">
                  {st.desc}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  const ChaptersAndFaqPanel = (
    <View className="gap-4">
      <View className="bg-white rounded-3xl p-4 border border-slate-200">
        <Text className="text-slate-900 font-bold text-base mb-3">
          4 Bab Video Panduan Praktis
        </Text>
        <View className="gap-2">
          {CHAPTERS.map((chap) => {
            const Icon = chap.icon;
            const active = chap.id === chapter.id;
            return (
              <Pressable
                key={chap.id}
                onPress={() => selectChapter(chap)}
                className={`p-3 rounded-2xl border flex-row items-center gap-3 ${
                  active
                    ? "bg-emerald-edukoto border-emerald-edukoto"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <View
                  className={`w-10 h-10 rounded-xl items-center justify-center ${
                    active ? "bg-white/20" : "bg-white border border-slate-200"
                  }`}
                >
                  <Icon size={18} color={active ? "#FFFFFF" : "#065F46"} />
                </View>
                <View className="flex-1">
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? "text-amber-300" : "text-emerald-edukoto"
                    }`}
                  >
                    {chap.number} • {chap.duration}
                  </Text>
                  <Text
                    className={`text-xs font-bold ${
                      active ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {chap.title}
                  </Text>
                </View>
                <PlayCircle
                  size={18}
                  color={active ? "#FDE68A" : "#64748B"}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="bg-white rounded-3xl p-4 border border-slate-200">
        <View className="flex-row items-center gap-2 mb-3">
          <HelpCircle size={18} color="#065F46" />
          <Text className="text-slate-900 font-bold text-base">
            Pertanyaan Umum (FAQ)
          </Text>
        </View>
        <View className="gap-2">
          {FAQS.map((faq, idx) => {
            const open = openFaqIndex === idx;
            return (
              <Pressable
                key={faq.q}
                onPress={() => setOpenFaqIndex(open ? null : idx)}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-slate-900 font-bold text-xs flex-1">
                    {faq.q}
                  </Text>
                  {open ? (
                    <ChevronUp size={16} color="#065F46" />
                  ) : (
                    <ChevronDown size={16} color="#64748B" />
                  )}
                </View>
                {open && (
                  <Text className="text-slate-600 text-xs mt-2 leading-relaxed">
                    {faq.a}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <ScrollView
      className="flex-1 bg-paper-white"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-4">
        <Text className="text-slate-900 font-extrabold text-xl">
          Pusat Panduan & Video Demo Penggunaan
        </Text>
        <Text className="text-slate-500 text-xs mt-0.5">
          Belajar langsung cara memakai EduKoto untuk siswa, guru, orang tua,
          dan warga Kecamatan IV Koto
        </Text>
      </View>

      {isWide ? (
        <View className="flex-row gap-5 items-start">
          <View className="flex-1">{VideoAndWalkthroughPanel}</View>
          <View className="w-[40%]">{ChaptersAndFaqPanel}</View>
        </View>
      ) : (
        <View className="gap-4">
          {VideoAndWalkthroughPanel}
          {ChaptersAndFaqPanel}
        </View>
      )}
    </ScrollView>
  );
}

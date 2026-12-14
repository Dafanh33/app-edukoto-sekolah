import type {
  AttendanceRecord,
  BullyingReport,
  Course,
  DailyLogEntry,
  Gender,
  ResetRequest,
  School,
  SchoolActivity,
  SystemRelease,
  User,
} from "@/types";

export const APP_LOCAL_VERSION = "2.0.0";

export const getTodayWibDate = (): string => {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
};

export const getCurrentWibTimeSeconds = (): string => {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(11, 19); // HH:MM:SS
};

export const getCurrentWibTime = (): string => getCurrentWibTimeSeconds();

// Default priority schools strictly in Nagari Koto Gadang & Nagari Guguak Tabek Sarojo (Kec. IV Koto)
export const SEED_SCHOOLS: School[] = [
  {
    id: "sch-sdn01-gt",
    code: "SDN01-GT",
    name: "SDN 01 Guguak Tabek Sarojo",
    shortName: "SDN 01 Guguak Tabek Sarojo",
    level: "SD",
    nagari: "Nagari Guguak Tabek Sarojo",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Guguak Tinggi, Nagari Guguak Tabek Sarojo, Kec. IV Koto",
    motto: "Cerdas, Disiplin, Berakhlak Mulia di Ranah Guguak Tabek Sarojo",
    profileSummary:
      "Sekolah dasar penggerak literasi digital dan pendidikan karakter berbasis budaya Minangkabau di Nagari Guguak Tabek Sarojo.",
    locationCoords: "-0.3248, 100.3514",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn01gt",
  },
  {
    id: "sch-sdn08-kg",
    code: "SDN08-KG",
    name: "SDN 08 Koto Gadang",
    shortName: "SDN 08 Koto Gadang",
    level: "SD",
    nagari: "Nagari Koto Gadang",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Koto Gadang, Nagari Koto Gadang, Kec. IV Koto, Kab. Agam",
    motto: "Adat Basandi Syarak, Cerdas Berkarakter di Nagari Koto Gadang",
    profileSummary:
      "Sekolah dasar bersejarah di Nagari Koto Gadang yang menumbuhkan semangat keilmuan, seni kerajinan, dan teknologi ramah anak.",
    locationCoords: "-0.3125, 100.3598",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn08kg",
  },
  {
    id: "sch-sdn15-sutijo",
    code: "SDN15-SUTIJO",
    name: "SDN 15 SuTiJo",
    shortName: "SDN 15 SuTiJo",
    level: "SD",
    nagari: "Nagari Guguak Tabek Sarojo",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Sungai Landia / Tabek Sarojo, Nagari Guguak Tabek Sarojo",
    motto: "Berprestasi, Ramah Anak, Berbudaya Minangkabau",
    profileSummary:
      "Sekolah dasar kolaboratif yang aktif dalam lomba numerasi, pramuka, dan pelestarian seni tradisi anak nagari.",
    locationCoords: "-0.3292, 100.3489",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn15sutijo",
  },
  {
    id: "sch-sdn22-kg",
    code: "SDN22-KG",
    name: "SDN 22 Koto Gadang",
    shortName: "SDN 22 Koto Gadang",
    level: "SD",
    nagari: "Nagari Koto Gadang",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Gantiang, Nagari Koto Gadang, Kec. IV Koto, Kab. Agam",
    motto: "Mandiri, Kreatif, Santun dan Berprestasi",
    profileSummary:
      "Sekolah dasar unggulan di Nagari Koto Gadang dengan program pembinaan tahfidz, sains dasar, dan literasi digital.",
    locationCoords: "-0.3144, 100.3621",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn22kg",
  },
  {
    id: "sch-sdn13-gr",
    code: "SDN13-GR",
    name: "SDN 13 Guguk Randah",
    shortName: "SDN 13 Guguk Randah",
    level: "SD",
    nagari: "Nagari Guguak Tabek Sarojo",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Guguk Randah, Nagari Guguak Tabek Sarojo, Kec. IV Koto",
    motto: "Alam Takambang Jadi Guru, Disiplin Sejak Dini",
    profileSummary:
      "Sekolah dasar lingkungan asri di Jorong Guguk Randah yang mengedepankan kedisiplinan, literasi, dan kebersamaan.",
    locationCoords: "-0.3211, 100.3547",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn13gr",
  },
  {
    id: "sch-sdn08-ps",
    code: "SDN08-PS",
    name: "SDN 08 Pakan Sinayan",
    shortName: "SDN 08 Pakan Sinayan",
    level: "SD",
    nagari: "Nagari Guguak Tabek Sarojo",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Pakan Sinayan, Wilayah Prioritas Kec. IV Koto, Kab. Agam",
    motto: "Tangguh dalam Ilmu, Mulia dalam Pekerti",
    profileSummary:
      "Sekolah dasar mitra digitalisasi KKN-PPM UGM 2027 di kawasan IV Koto yang berfokus pada ketertiban belajar dan prestasi siswa.",
    locationCoords: "-0.3318, 100.3652",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "12:30:00",
    adminUsername: "sdn08ps",
  },
  {
    id: "sch-mas-gr",
    code: "MAS-GR",
    name: "MAS Terpadu Guguak Randah",
    shortName: "MAS Terpadu Guguak Randah",
    level: "MA",
    nagari: "Nagari Guguak Tabek Sarojo",
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address: "Jorong Guguk Randah, Nagari Guguak Tabek Sarojo, Kec. IV Koto",
    motto: "Berilmu Amaliah, Beramal Ilmiah, Berakhlak Karimah",
    profileSummary:
      "Madrasah Aliyah Terpadu di Nagari Guguak Tabek Sarojo yang memadukan ilmu agama, sains modern, dan kepemimpinan remaja.",
    locationCoords: "-0.3204, 100.3556",
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime: "07:30:00",
    dismissalTime: "15:00:00",
    adminUsername: "masgr",
  },
];

const SCHOOL_PERSONNEL: Record<
  string,
  {
    adminName: string;
    adminUser: string;
    teacherName: string;
    counselorName: string;
    students: {
      name: string;
      gender: Gender;
      className: string;
      faceRegistered: boolean;
    }[];
  }
> = {
  "sch-sdn01-gt": {
    adminName: "Drs. Arman Efendi (Kepsek)",
    adminUser: "sdn01gt",
    teacherName: "Laila Rahmawati, S.Pd",
    counselorName: "Dra. Ernawati",
    students: [
      { name: "Ahmad Fadhil", gender: "LAKI_LAKI", className: "Kelas 6A", faceRegistered: true },
      { name: "Siti Aisyah Putri", gender: "PEREMPUAN", className: "Kelas 6A", faceRegistered: true },
      { name: "Raka Pratama", gender: "LAKI_LAKI", className: "Kelas 5A", faceRegistered: true },
      { name: "Zahra Khairunnisa", gender: "PEREMPUAN", className: "Kelas 5A", faceRegistered: true },
      { name: "Bima Saputra", gender: "LAKI_LAKI", className: "Kelas 4B", faceRegistered: false },
    ],
  },
  "sch-sdn08-kg": {
    adminName: "Yulia Rahman, S.Pd.SD",
    adminUser: "sdn08kg",
    teacherName: "Rina Febrianti, S.Pd",
    counselorName: "Dra. Gusnawati",
    students: [
      { name: "Farhan Alfarizi", gender: "LAKI_LAKI", className: "Kelas 5A", faceRegistered: true },
      { name: "Nayla Azzahra", gender: "PEREMPUAN", className: "Kelas 5A", faceRegistered: true },
      { name: "Rizky Pratama", gender: "LAKI_LAKI", className: "Kelas 6A", faceRegistered: true },
      { name: "Aisyah Humaira", gender: "PEREMPUAN", className: "Kelas 6A", faceRegistered: true },
      { name: "Zaki Mubarak", gender: "LAKI_LAKI", className: "Kelas 4B", faceRegistered: false },
    ],
  },
  "sch-sdn15-sutijo": {
    adminName: "Mulyadi, S.Pd",
    adminUser: "sdn15sutijo",
    teacherName: "Fitriani, S.Pd.SD",
    counselorName: "Nurlaila, S.Pd",
    students: [
      { name: "Ilham Maulana", gender: "LAKI_LAKI", className: "Kelas 5A", faceRegistered: true },
      { name: "Shifa Salsabila", gender: "PEREMPUAN", className: "Kelas 5A", faceRegistered: true },
      { name: "Daffa Kurnia", gender: "LAKI_LAKI", className: "Kelas 6A", faceRegistered: true },
      { name: "Kayla Rahmadani", gender: "PEREMPUAN", className: "Kelas 6A", faceRegistered: true },
      { name: "Hafiz Ramadhan", gender: "LAKI_LAKI", className: "Kelas 4A", faceRegistered: false },
    ],
  },
  "sch-sdn22-kg": {
    adminName: "Hj. Rosmawati, S.Pd",
    adminUser: "sdn22kg",
    teacherName: "Dedi Kurniawan, S.Pd",
    counselorName: "Yenni Marlina, S.Pd",
    students: [
      { name: "Naufal Hakim", gender: "LAKI_LAKI", className: "Kelas 6A", faceRegistered: true },
      { name: "Cinta Safira", gender: "PEREMPUAN", className: "Kelas 6A", faceRegistered: true },
      { name: "Reza Fahlevi", gender: "LAKI_LAKI", className: "Kelas 5B", faceRegistered: true },
      { name: "Mutiara Azizah", gender: "PEREMPUAN", className: "Kelas 5B", faceRegistered: true },
      { name: "Iqbal Hidayat", gender: "LAKI_LAKI", className: "Kelas 4A", faceRegistered: false },
    ],
  },
  "sch-sdn13-gr": {
    adminName: "Hendra Wijaya, S.Pd",
    adminUser: "sdn13gr",
    teacherName: "Siti Rahmadani, S.Pd",
    counselorName: "Mardiah, S.Pd",
    students: [
      { name: "Farel Ramadhan", gender: "LAKI_LAKI", className: "Kelas 5B", faceRegistered: true },
      { name: "Keysha Salsabila", gender: "PEREMPUAN", className: "Kelas 5B", faceRegistered: true },
      { name: "Muhammad Arif", gender: "LAKI_LAKI", className: "Kelas 6B", faceRegistered: true },
      { name: "Putri Melati", gender: "PEREMPUAN", className: "Kelas 6B", faceRegistered: true },
      { name: "Bintang Maulana", gender: "LAKI_LAKI", className: "Kelas 4A", faceRegistered: false },
    ],
  },
  "sch-sdn08-ps": {
    adminName: "Zulhendri, S.Pd",
    adminUser: "sdn08ps",
    teacherName: "Rahmiwati, S.Pd",
    counselorName: "Sri Wahyuni, S.Pd",
    students: [
      { name: "Teguh Wijaya", gender: "LAKI_LAKI", className: "Kelas 6A", faceRegistered: true },
      { name: "Alya Nabila", gender: "PEREMPUAN", className: "Kelas 6A", faceRegistered: true },
      { name: "Fikri Ananda", gender: "LAKI_LAKI", className: "Kelas 5A", faceRegistered: true },
      { name: "Salwa Humaira", gender: "PEREMPUAN", className: "Kelas 5A", faceRegistered: true },
      { name: "Adit Pratama", gender: "LAKI_LAKI", className: "Kelas 4A", faceRegistered: false },
    ],
  },
  "sch-mas-gr": {
    adminName: "Ustadz Syahrul Ramadhan, M.Pd",
    adminUser: "masgr",
    teacherName: "Ustadzah Fitria Ningsih, S.Pd.I",
    counselorName: "Hj. Rosmaida, S.Ag",
    students: [
      { name: "M. Ihsan Fauzi", gender: "LAKI_LAKI", className: "XI Agama", faceRegistered: true },
      { name: "Siti Khadijah", gender: "PEREMPUAN", className: "XI Agama", faceRegistered: true },
      { name: "Abdul Hakim", gender: "LAKI_LAKI", className: "XII IPA", faceRegistered: true },
      { name: "Nadia Safitri", gender: "PEREMPUAN", className: "X-A", faceRegistered: true },
      { name: "Rayhan Syaputra", gender: "LAKI_LAKI", className: "X-B", faceRegistered: false },
    ],
  },
};

export const buildSeedUsers = (): User[] => {
  const users: User[] = [
    // Global Super Admin (Tim KKN, Wali Nagari, Pak Camat)
    {
      id: "usr-superadmin-ivkoto",
      schoolId: SEED_SCHOOLS[0].id,
      role: "SUPER_ADMIN",
      name: "Dafa Novran Hasjrullah (Super Admin IV Koto)",
      identifier: "ivkoto",
      password: "dnhkknugm2027*",
      gender: "LAKI_LAKI",
      className: "Tim KKN-PPM UGM · Wali Nagari · Camat IV Koto",
      faceRegistered: true,
      faceEncoding: "BIO-IVK-SUPERADMIN-0001",
      faceAngles: 3,
    },
  ];

  SEED_SCHOOLS.forEach((school, sIdx) => {
    const p = SCHOOL_PERSONNEL[school.id];
    const prefix = school.code.toLowerCase();
    const num = (sIdx + 1) * 100;

    users.push(
      {
        id: `usr-${prefix}-admin`,
        schoolId: school.id,
        role: "ADMIN",
        name: p.adminName,
        identifier: p.adminUser,
        password: "kknugm2027*",
        gender: "LAKI_LAKI",
        className: "Kepala Sekolah & Tata Usaha",
        faceRegistered: true,
        faceEncoding: `BIO-IVK-ADM-${school.code}`,
        faceAngles: 3,
      },
      {
        id: `usr-${prefix}-kiosk`,
        schoolId: school.id,
        role: "KIOSK",
        name: `Terminal Gerbang ${school.shortName}`,
        identifier: `kiosk.${p.adminUser}`,
        password: "kknugm2027*",
        gender: "LAKI_LAKI",
        className: "Pos Gerbang & Kelas",
        faceRegistered: false,
        faceAngles: 0,
      },
      {
        id: `usr-${prefix}-teacher`,
        schoolId: school.id,
        role: "TEACHER",
        name: p.teacherName,
        identifier: `guru.${p.adminUser}`,
        password: "kknugm2027*",
        gender: "PEREMPUAN",
        className: p.students[0].className,
        faceRegistered: true,
        faceEncoding: `BIO-IVK-TCH-${school.code}`,
        faceAngles: 3,
      },
      {
        id: `usr-${prefix}-counselor`,
        schoolId: school.id,
        role: "COUNSELOR",
        name: p.counselorName,
        identifier: `bk.${p.adminUser}`,
        password: "kknugm2027*",
        gender: "PEREMPUAN",
        className: "Ruang BK & Safe-School",
        faceRegistered: true,
        faceEncoding: `BIO-IVK-BK-${school.code}`,
        faceAngles: 3,
      }
    );

    p.students.forEach((st, idx) => {
      users.push({
        id: `usr-${prefix}-stu-${idx + 1}`,
        schoolId: school.id,
        role: "STUDENT",
        name: st.name,
        identifier: `00${sIdx + 1}98${num + idx + 1}`,
        password: "edukoto123",
        gender: st.gender,
        className: st.className,
        faceRegistered: st.faceRegistered,
        faceEncoding: st.faceRegistered
          ? `BIO-IVK-${school.code}-STU0${idx + 1}`
          : null,
        faceAngles: st.faceRegistered ? 3 : 0,
      });
    });
  });

  return users;
};

export const buildSeedActivities = (): SchoolActivity[] => {
  const activities: SchoolActivity[] = [];
  SEED_SCHOOLS.forEach((school) => {
    activities.push(
      {
        id: `act-${school.code.toLowerCase()}-aka`,
        schoolId: school.id,
        category: "AKADEMIK",
        title: `Kelas Literasi Digital & Numerasi ${school.shortName}`,
        description:
          "Pembelajaran tematik interaktif memanfaatkan modul E-Learning EduKoto serta bimbingan literasi pagi bersama wali kelas.",
        eventDate: getTodayWibDate(),
        location: `Ruang Kelas Utama ${school.shortName}`,
        photoUrl: null,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      {
        id: `act-${school.code.toLowerCase()}-non`,
        schoolId: school.id,
        category: "NON_AKADEMIK",
        title: "Ekstrakurikuler Tari Piring, Randai & Pramuka Nagari",
        description:
          "Latihan rutin pelestarian seni tradisi Minangkabau dan kepramukaan setiap Jumat sore untuk membentuk karakter gotong royong.",
        eventDate: getTodayWibDate(),
        location: `Halaman Upacara ${school.shortName}`,
        photoUrl: null,
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
      },
      {
        id: `act-${school.code.toLowerCase()}-pre`,
        schoolId: school.id,
        category: "PRESTASI",
        title: `Juara 1 Lomba Cerdas Cermat & Tahfidz Kec. IV Koto`,
        description:
          `Perwakilan siswa ${school.shortName} berhasil meraih Juara 1 tingkat Kecamatan IV Koto Kabupaten Agam tahun 2027.`,
        eventDate: "2026-11-28",
        location: "Kantor Camat IV Koto, Kab. Agam",
        photoUrl: null,
        createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
      }
    );
  });
  return activities;
};

export const buildSeedAttendances = (users: User[]): AttendanceRecord[] => {
  const today = getTodayWibDate();
  const records: AttendanceRecord[] = [];
  const checkInSamples = [
    { time: "07:08:14", status: "TEPAT_WAKTU" as const, lateSeconds: 0, outTime: null, outStatus: "BELUM_PULANG" as const },
    { time: "07:19:42", status: "TEPAT_WAKTU" as const, lateSeconds: 0, outTime: null, outStatus: "BELUM_PULANG" as const },
    { time: "07:30:08", status: "TERLAMBAT" as const, lateSeconds: 8, outTime: null, outStatus: "BELUM_PULANG" as const },
    { time: "07:14:25", status: "TEPAT_WAKTU" as const, lateSeconds: 0, outTime: "12:35:10", outStatus: "PULANG_SESUAI_JADWAL" as const },
  ];

  SEED_SCHOOLS.forEach((school) => {
    const students = users.filter(
      (u) => u.schoolId === school.id && u.role === "STUDENT" && u.faceRegistered
    );
    students.slice(0, 4).forEach((stu, i) => {
      const sample = checkInSamples[i % checkInSamples.length];
      records.push({
        id: `att-${stu.id}-${today}`,
        schoolId: school.id,
        studentId: stu.id,
        studentName: stu.name,
        studentIdentifier: stu.identifier,
        studentGender: stu.gender,
        className: stu.className,
        date: today,
        checkInTime: sample.time,
        checkInStatus: sample.status,
        lateSeconds: sample.lateSeconds,
        checkOutTime: sample.outTime,
        checkOutStatus: sample.outStatus,
        gateLabel: "Gerbang Utama Sekolah",
        confidence: 98.6 + (i % 3) * 0.3,
        livenessPassed: true,
        updatedAt: new Date().toISOString(),
      });
    });
  });

  return records;
};

export const buildSeedCourses = (users: User[]): Course[] => {
  const courses: Course[] = [];
  const templates: Record<
    string,
    {
      title: string;
      subject: string;
      desc: string;
      matTitle: string;
      matBody: string;
      taskTitle: string;
      taskDesc: string;
    }[]
  > = {
    SD: [
      {
        title: "Matematika Pecahan & Pengukuran",
        subject: "Matematika",
        desc: "Memahami pecahan senilai, penjumlahan pecahan berpenyebut sama, dan pengukuran panjang.",
        matTitle: "Bab 1: Mengenal Pecahan Lewat Kue Talam Minang",
        matBody:
          "Bayangkan sebuah loyang kue talam dipotong menjadi 8 bagian sama besar. Jika 3 potong dibagikan kepada teman, bagian tersebut bernilai 3/8.",
        taskTitle: "Latihan Soal Pecahan Campuran",
        taskDesc:
          "Kerjakan 5 soal penjumlahan pecahan di buku tulis, lalu foto hasilnya dengan kamera HP dan unggah.",
      },
      {
        title: "Bahasa Indonesia & Budaya Alam Minangkabau",
        subject: "Bahasa Indonesia & BAM",
        desc: "Membaca cerita rakyat Sumatera Barat dan mengenal ukiran Pucuak Rabuang serta Kaluak Paku.",
        matTitle: "Makna Filosofis Batik Tanah Liek & Ukiran Rumah Gadang",
        matBody:
          "Motif Kaluak Paku mengajarkan tanggung jawab terhadap keluarga dan nagari, sedangkan Itiak Pulang Patang melambangkan keteraturan dan kebersamaan.",
        taskTitle: "Menulis Paragraf Lingkungan Nagari",
        taskDesc:
          "Tuliskan 1 paragraf (minimal 5 kalimat) tentang keindahan pagi di nagari tempat tinggalmu.",
      },
    ],
    MA: [
      {
        title: "Fiqih Muamalah & Adab Digital",
        subject: "Fiqih & Akhlak",
        desc: "Kajian prinsip jual beli halal, amanah digital, dan etika bermedia sosial sesuai syariat.",
        matTitle: "Prinsip Tabayyun dan Menjaga Lisan di Era Media Sosial",
        matBody:
          "Menjaga kehormatan sesama muslim berlaku di dunia nyata maupun ruang digital. Hindari ghibah serta perundungan siber.",
        taskTitle: "Resume Dalil & Studi Kasus Adab Digital",
        taskDesc:
          "Buat ringkasan dalil tentang larangan mengolok-olok (QS Al-Hujurat: 11) dan contoh penerapannya di madrasah.",
      },
      {
        title: "Biologi Sistem Ekosistem Lembah IV Koto",
        subject: "Biologi",
        desc: "Analisis keanekaragaman hayati dan rantai makanan di kawasan perbukitan Agam.",
        matTitle: "Interaksi Komponen Biotik & Abiotik di Nagari Guguak",
        matBody:
          "Ekosistem sawah dan perbukitan di IV Koto memiliki keseimbangan antara produsen, konsumen tingkat I-III, dan dekomposer.",
        taskTitle: "Observasi Ekosistem Halaman Madrasah",
        taskDesc:
          "Foto 2 komponen biotik di sekitar madrasah dan jelaskan peranannya dalam rantai makanan.",
      },
    ],
  };

  SEED_SCHOOLS.forEach((school) => {
    const teacher = users.find(
      (u) => u.schoolId === school.id && u.role === "TEACHER"
    );
    const firstStudent = users.find(
      (u) => u.schoolId === school.id && u.role === "STUDENT"
    );
    if (!teacher) return;

    const list = templates[school.level] || templates.SD;
    list.forEach((tpl, idx) => {
      const courseId = `crs-${school.code.toLowerCase()}-${idx + 1}`;
      const assignId = `asg-${school.code.toLowerCase()}-${idx + 1}`;
      const subId = `sub-${school.code.toLowerCase()}-${idx + 1}`;
      courses.push({
        id: courseId,
        schoolId: school.id,
        teacherId: teacher.id,
        teacherName: teacher.name,
        title: tpl.title,
        subject: tpl.subject,
        className: firstStudent?.className || "Kelas Utama",
        description: tpl.desc,
        createdAt: new Date(Date.now() - 86400000 * (3 - idx)).toISOString(),
        materials: [
          {
            id: `mat-${courseId}-1`,
            courseId,
            title: tpl.matTitle,
            content: tpl.matBody,
            videoUrl:
              "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            docUrl: "https://www.kemdikbud.go.id",
            createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          },
        ],
        assignments: [
          {
            id: assignId,
            courseId,
            title: tpl.taskTitle,
            description: tpl.taskDesc,
            dueDate: new Date(Date.now() + 86400000 * 4)
              .toISOString()
              .slice(0, 10),
            maxScore: 100,
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            submissions:
              idx === 0 && firstStudent
                ? [
                    {
                      id: subId,
                      assignmentId: assignId,
                      studentId: firstStudent.id,
                      studentName: firstStudent.name,
                      studentClassName: firstStudent.className,
                      answerText:
                        "Sudah dikerjakan di buku tugas halaman 14 dengan langkah lengkap.",
                      score: 94,
                      feedback:
                        "Langkah penyelesaian sangat rapi dan tepat. Pertahankan!",
                      submittedAt: new Date(
                        Date.now() - 3600000 * 5
                      ).toISOString(),
                      gradedAt: new Date(
                        Date.now() - 3600000 * 2
                      ).toISOString(),
                    },
                  ]
                : [],
          },
        ],
      });
    });
  });

  return courses;
};

export const buildSeedDailyLogs = (users: User[]): DailyLogEntry[] => {
  const today = getTodayWibDate();
  const logs: DailyLogEntry[] = [];

  SEED_SCHOOLS.forEach((school) => {
    const teacher = users.find(
      (u) => u.schoolId === school.id && u.role === "TEACHER"
    );
    const students = users.filter(
      (u) => u.schoolId === school.id && u.role === "STUDENT" && u.faceRegistered
    );
    students.slice(0, 3).forEach((stu, idx) => {
      logs.push({
        id: `log-${stu.id}-${today}`,
        schoolId: school.id,
        studentId: stu.id,
        studentName: stu.name,
        className: stu.className,
        date: today,
        attitude: idx === 0 ? "SANGAT_BAIK" : "BAIK",
        teacherNote:
          idx === 0
            ? "Aktif bertanya saat diskusi kelompok dan membantu teman memahami materi."
            : "Mengikuti pembelajaran dengan tertib dan menyelesaikan latihan tepat waktu.",
        authorName: teacher?.name || "Wali Kelas",
        updatedAt: new Date().toISOString(),
      });
    });
  });

  return logs;
};

export const buildSeedBullyingReports = (users: User[]): BullyingReport[] => {
  const reports: BullyingReport[] = [];

  SEED_SCHOOLS.forEach((school, idx) => {
    const stu = users.find(
      (u) => u.schoolId === school.id && u.role === "STUDENT"
    );
    const code = idx === 0 ? "SAFE-IVK-2027" : `SAFE-IVK-203${idx + 1}`;
    reports.push({
      id: `rep-${school.code.toLowerCase()}-1`,
      trackingCode: code,
      schoolId: school.id,
      reporterId: stu?.id || null,
      reporterName: null,
      isAnonymous: true,
      category: idx % 2 === 0 ? "VERBAL" : "PENGUCILAN",
      location: idx % 2 === 0 ? "Kantin & Koridor Kelas" : "Lapangan Upacara",
      urgency: idx === 0 ? "TINGGI" : "SEDANG",
      chronology:
        "Ada siswa yang sering mendapat ejekan berulang saat jam istirahat sehingga merasa takut untuk masuk kelas.",
      evidenceUrl: null,
      status: idx === 0 ? "PENDAMPINGAN_BK" : "INVESTIGASI",
      bkNotes:
        "Tim BK telah melakukan observasi area kantin dan menjadwalkan mediasi tertutup dengan wali kelas.",
      publicReply:
        "Laporan telah diterima secara rahasia oleh Guru BK. Pendampingan & pengawasan area terkait sedang berjalan.",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    });
  });

  return reports;
};

export const buildSeedResetRequests = (): ResetRequest[] => [
  {
    id: "rst-demo-1",
    schoolId: SEED_SCHOOLS[0].id,
    schoolName: SEED_SCHOOLS[0].shortName,
    userId: "usr-sdn01-gt-stu-1",
    currentIdentifier: "00198101",
    fullName: "Ahmad Fadhil",
    requestedUsername: "fadhil.sdn01gt",
    hasPasswordChange: true,
    reason: "Lupa kata sandi akun siswa saat mengganti HP baru.",
    status: "PENDING",
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

export const buildSeedSystemRelease = (): SystemRelease => ({
  id: "rel-2-0-0",
  version: APP_LOCAL_VERSION,
  channel: "production",
  releaseNotes:
    "Pembaruan EduKoto v2.0.0: Motif Batik Tanah Liek interaktif, Scan Wajah 3-Sudut + Suara Gender, CRUD Profil Sekolah, dan Keamanan Siber Scrypt + Approval Reset.",
  forceUpdate: false,
  publishedBy: "Dafa Novran Hasjrullah",
  publishedAt: new Date().toISOString(),
});

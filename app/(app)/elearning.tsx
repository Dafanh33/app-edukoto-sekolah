import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import {
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Plus,
  Send,
  Video,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime";
import type { Assignment, Course, Submission } from "@/types";

export default function ELearningScreen() {
  const { width } = useWindowDimensions();
  const { user, school } = useAuth();
  const isWide = width >= 920;

  const isTeacherOrAdmin =
    user?.role === "TEACHER" ||
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN";

  const fetchCourses = useCallback(async () => {
    if (!school) return [];
    return api.listCourses(school.id);
  }, [school]);

  const { data: coursesData, refresh } = useRealtimeSync(
    fetchCourses,
    [school?.id],
    7000
  );
  const rawCourses: Course[] = coursesData || [];
  const studentClassNorm = (user?.className || "").trim().toLowerCase();
  const isCourseForStudent = useCallback(
    (c: Course) => {
      if (!studentClassNorm) return false;
      const cc = c.className.trim().toLowerCase();
      return (
        cc === studentClassNorm ||
        cc.includes(studentClassNorm) ||
        studentClassNorm.includes(cc)
      );
    },
    [studentClassNorm]
  );

  const courses: Course[] =
    user?.role === "STUDENT"
      ? [...rawCourses].sort((a, b) => {
          const am = isCourseForStudent(a) ? 0 : 1;
          const bm = isCourseForStudent(b) ? 0 : 1;
          return am - bm;
        })
      : rawCourses;

  const studentStats = React.useMemo(() => {
    if (user?.role !== "STUDENT") return null;
    let total = 0;
    let submitted = 0;
    let gradedCount = 0;
    let sumScore = 0;
    for (const c of courses) {
      for (const a of c.assignments) {
        total++;
        const mySub = a.submissions.find((s) => s.studentId === user.id);
        if (mySub) {
          submitted++;
          if (mySub.score !== null && mySub.score !== undefined) {
            gradedCount++;
            sumScore += mySub.score;
          }
        }
      }
    }
    return {
      total,
      submitted,
      pending: Math.max(0, total - submitted),
      avgScore: gradedCount > 0 ? Math.round(sumScore / gradedCount) : null,
    };
  }, [courses, user]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"MATERI" | "TUGAS">("MATERI");

  // Teacher Modals
  const [courseModal, setCourseModal] = useState(false);
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseSubject, setNewCourseSubject] = useState("");
  const [newCourseClass, setNewCourseClass] = useState("");
  const [newCourseDesc, setNewCourseDesc] = useState("");

  const [materialModal, setMaterialModal] = useState(false);
  const [matTitle, setMatTitle] = useState("");
  const [matContent, setMatContent] = useState("");
  const [matVideoUrl, setMatVideoUrl] = useState("");
  const [matDocUrl, setMatDocUrl] = useState("");

  const [assignModal, setAssignModal] = useState(false);
  const [asgTitle, setAsgTitle] = useState("");
  const [asgDesc, setAsgDesc] = useState("");
  const [asgDueDate, setAsgDueDate] = useState(
    new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10)
  );

  // Student Submission Modal
  const [submitTarget, setSubmitTarget] = useState<Assignment | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [attachmentLabel, setAttachmentLabel] = useState<string | null>(null);

  // Teacher Grading Modal
  const [gradeTarget, setGradeTarget] = useState<Submission | null>(null);
  const [gradeScore, setGradeScore] = useState("90");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (courses.length > 0 && !courses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) || courses[0] || null;

  const handleCreateCourse = async () => {
    if (!school || !user || !newCourseTitle.trim() || !newCourseSubject.trim())
      return;
    const created = await api.createCourse({
      schoolId: school.id,
      teacherId: user.id,
      teacherName: user.name,
      title: newCourseTitle.trim(),
      subject: newCourseSubject.trim(),
      className: newCourseClass.trim() || "Kelas Umum",
      description: newCourseDesc.trim(),
    });
    setCourseModal(false);
    setNewCourseTitle("");
    setNewCourseSubject("");
    setNewCourseClass("");
    setNewCourseDesc("");
    setSelectedCourseId(created.id);
    setFeedbackMsg("Kelas digital baru berhasil dibuat.");
    await refresh();
  };

  const handleAddMaterial = async () => {
    if (!activeCourse || !matTitle.trim() || !matContent.trim()) return;
    await api.addMaterial({
      courseId: activeCourse.id,
      title: matTitle.trim(),
      content: matContent.trim(),
      videoUrl: matVideoUrl.trim() || undefined,
      docUrl: matDocUrl.trim() || undefined,
    });
    setMaterialModal(false);
    setMatTitle("");
    setMatContent("");
    setMatVideoUrl("");
    setMatDocUrl("");
    setFeedbackMsg("Modul belajar berhasil ditambahkan ke kelas.");
    await refresh();
  };

  const handleAddAssignment = async () => {
    if (!activeCourse || !asgTitle.trim()) return;
    await api.addAssignment({
      courseId: activeCourse.id,
      title: asgTitle.trim(),
      description: asgDesc.trim(),
      dueDate: asgDueDate.trim(),
      maxScore: 100,
    });
    setAssignModal(false);
    setAsgTitle("");
    setAsgDesc("");
    setFeedbackMsg("Tugas baru berhasil diterbitkan untuk siswa.");
    await refresh();
  };

  const handlePickHomeworkPhoto = async (useCamera: boolean) => {
    try {
      const res = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.5,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.5,
            base64: true,
          });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const uri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
        setPhotoPreview(uri);
      }
    } catch {
      // ignore
    }
  };

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: false,
      });
      if (!res.canceled && res.assets[0]) {
        setAttachmentLabel(res.assets[0].name);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitHomework = async () => {
    if (!submitTarget || !user || !answerText.trim()) return;
    await api.submitAssignment({
      assignmentId: submitTarget.id,
      studentId: user.id,
      studentName: user.name,
      studentClassName: user.className,
      answerText: answerText.trim(),
      attachmentUrl: attachmentLabel || undefined,
      photoUrl: photoPreview || undefined,
    });
    setSubmitTarget(null);
    setAnswerText("");
    setPhotoPreview(null);
    setAttachmentLabel(null);
    setFeedbackMsg("Jawaban tugas berhasil dikirim ke guru.");
    await refresh();
  };

  const handleSaveGrade = async () => {
    if (!gradeTarget) return;
    await api.gradeSubmission(
      gradeTarget.id,
      Number(gradeScore) || 0,
      gradeFeedback.trim()
    );
    setGradeTarget(null);
    setFeedbackMsg("Nilai dan komentar koreksi berhasil disimpan.");
    await refresh();
  };

  const CourseListPanel = (
    <View className="bg-white rounded-3xl p-4 border border-slate-200">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-slate-900 font-bold text-base">
          Mata Pelajaran ({school?.level})
        </Text>
        {isTeacherOrAdmin && (
          <Pressable
            onPress={() => setCourseModal(true)}
            className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-edukoto"
          >
            <Plus size={14} color="#FFFFFF" />
            <Text className="text-white text-xs font-bold">Kelas Baru</Text>
          </Pressable>
        )}
      </View>

      {user?.role === "STUDENT" && studentStats && (
        <View className="mb-3 p-3 rounded-2xl bg-emerald-soft border border-emerald-200">
          <Text className="text-emerald-edukoto font-bold text-xs">
            Sesi Siswa: {user.name} ({user.className})
          </Text>
          <Text className="text-slate-600 text-[11px] mt-0.5">
            {studentStats.submitted}/{studentStats.total} tugas dikumpulkan •{" "}
            {studentStats.pending} belum dikirim
            {studentStats.avgScore !== null
              ? ` • Rata-rata nilai: ${studentStats.avgScore}`
              : ""}
          </Text>
        </View>
      )}

      <View className="gap-2.5">
        {courses.map((course) => {
          const active = course.id === activeCourse?.id;
          const matchesStudentClass =
            user?.role === "STUDENT" && isCourseForStudent(course);
          return (
            <Pressable
              key={course.id}
              onPress={() => setSelectedCourseId(course.id)}
              className={`p-3.5 rounded-2xl border ${
                active
                  ? "bg-emerald-soft border-emerald-edukoto"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <View className="flex-row items-center justify-between gap-1">
                <View className="flex-row items-center gap-1.5 flex-wrap flex-1">
                  <Text className="text-emerald-edukoto text-[11px] font-bold uppercase">
                    {course.subject} • {course.className}
                  </Text>
                  {matchesStudentClass && (
                    <View className="px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-300">
                      <Text className="text-amber-800 text-[9px] font-extrabold">
                        Kelas Anda
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-slate-500 text-[11px]">
                  {course.materials.length} Materi • {course.assignments.length}{" "}
                  Tugas
                </Text>
              </View>
              <Text className="text-slate-900 font-bold text-sm mt-1">
                {course.title}
              </Text>
              <Text className="text-slate-500 text-xs mt-0.5" numberOfLines={1}>
                Pengampu: {course.teacherName}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const CourseDetailPanel = activeCourse ? (
    <View className="bg-white rounded-3xl p-5 border border-slate-200">
      <View className="pb-4 border-b border-slate-200">
        <View className="flex-row items-center justify-between gap-2">
          <View className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200">
            <Text className="text-amber-800 text-[11px] font-bold">
              {activeCourse.subject} • {activeCourse.className}
            </Text>
          </View>
          <Text className="text-slate-500 text-xs">
            {activeCourse.teacherName}
          </Text>
        </View>
        <Text className="text-slate-900 font-extrabold text-lg mt-2">
          {activeCourse.title}
        </Text>
        <Text className="text-slate-600 text-xs mt-1">
          {activeCourse.description}
        </Text>

        {/* Sub-tabs: Materi vs Tugas */}
        <View className="flex-row bg-slate-100 p-1 rounded-xl mt-4">
          <Pressable
            onPress={() => setActiveTab("MATERI")}
            className={`flex-1 py-2 rounded-lg items-center ${
              activeTab === "MATERI" ? "bg-emerald-edukoto" : ""
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === "MATERI" ? "text-white" : "text-slate-600"
              }`}
            >
              Modul Belajar ({activeCourse.materials.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab("TUGAS")}
            className={`flex-1 py-2 rounded-lg items-center ${
              activeTab === "TUGAS" ? "bg-emerald-edukoto" : ""
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === "TUGAS" ? "text-white" : "text-slate-600"
              }`}
            >
              Tugas & Penilaian ({activeCourse.assignments.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {activeTab === "MATERI" ? (
        <View className="mt-4">
          {isTeacherOrAdmin && (
            <Pressable
              onPress={() => setMaterialModal(true)}
              className="mb-3 py-2.5 px-4 rounded-xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-center gap-1.5"
            >
              <Plus size={15} color="#065F46" />
              <Text className="text-emerald-edukoto text-xs font-bold">
                Unggah Modul / Link Video Baru
              </Text>
            </Pressable>
          )}

          <View className="gap-3">
            {activeCourse.materials.map((mat) => (
              <View
                key={mat.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
              >
                <View className="flex-row items-center gap-2 mb-1.5">
                  <BookOpen size={16} color="#065F46" />
                  <Text className="text-slate-900 font-bold text-sm flex-1">
                    {mat.title}
                  </Text>
                </View>
                <Text className="text-slate-700 text-xs leading-relaxed">
                  {mat.content}
                </Text>
                <View className="flex-row flex-wrap gap-2 mt-3">
                  {mat.videoUrl && (
                    <Pressable
                      onPress={() => Linking.openURL(mat.videoUrl!)}
                      className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200"
                    >
                      <Video size={13} color="#B45309" />
                      <Text className="text-amber-800 text-[11px] font-bold">
                        Video Pembelajaran
                      </Text>
                      <ExternalLink size={11} color="#B45309" />
                    </Pressable>
                  )}
                  {mat.docUrl && (
                    <Pressable
                      onPress={() => Linking.openURL(mat.docUrl!)}
                      className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200"
                    >
                      <FileText size={13} color="#1D4ED8" />
                      <Text className="text-blue-800 text-[11px] font-bold">
                        Lampiran Dokumen
                      </Text>
                      <ExternalLink size={11} color="#1D4ED8" />
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View className="mt-4">
          {isTeacherOrAdmin && (
            <Pressable
              onPress={() => setAssignModal(true)}
              className="mb-3 py-2.5 px-4 rounded-xl bg-amber-50 border border-amber-300 flex-row items-center justify-center gap-1.5"
            >
              <Plus size={15} color="#B45309" />
              <Text className="text-amber-900 text-xs font-bold">
                Buat Tugas Baru dengan Tenggat
              </Text>
            </Pressable>
          )}

          <View className="gap-3">
            {activeCourse.assignments.map((asg) => {
              const mySub = asg.submissions.find(
                (s) => s.studentId === user?.id
              );
              return (
                <View
                  key={asg.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-slate-900 font-bold text-sm flex-1">
                      {asg.title}
                    </Text>
                    <View className="px-2 py-0.5 rounded-full bg-amber-100">
                      <Text className="text-amber-900 text-[10px] font-bold">
                        Tenggat: {asg.dueDate}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-slate-600 text-xs mt-1">
                    {asg.description}
                  </Text>

                  {/* Student Submission & Score View */}
                  {!isTeacherOrAdmin && (
                    <View className="mt-3 pt-3 border-t border-slate-200">
                      {mySub ? (
                        <View className="bg-emerald-soft border border-emerald-200 rounded-xl p-3">
                          <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-1.5">
                              <CheckCircle2 size={15} color="#065F46" />
                              <Text className="text-emerald-edukoto text-xs font-bold">
                                Tugas Sudah Dikumpulkan
                              </Text>
                            </View>
                            {mySub.score !== null && mySub.score !== undefined ? (
                              <View className="px-2.5 py-0.5 rounded-full bg-emerald-edukoto">
                                <Text className="text-white text-xs font-bold">
                                  Nilai: {mySub.score}/{asg.maxScore}
                                </Text>
                              </View>
                            ) : (
                              <Text className="text-amber-700 text-[11px] font-semibold">
                                Menunggu Nilai
                              </Text>
                            )}
                          </View>
                          <Text className="text-slate-700 text-xs mt-1">
                            Jawaban: {mySub.answerText}
                          </Text>
                          {mySub.feedback && (
                            <Text className="text-emerald-800 text-xs font-semibold mt-1">
                              Komentar Guru: "{mySub.feedback}"
                            </Text>
                          )}
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => setSubmitTarget(asg)}
                          className="py-2.5 px-4 rounded-xl bg-emerald-edukoto flex-row items-center justify-center gap-2"
                        >
                          <Camera size={16} color="#FFFFFF" />
                          <Text className="text-white text-xs font-bold">
                            Kerjakan / Foto Buku Tugas dengan Kamera
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}

                  {/* Teacher Submissions & Grading List */}
                  {isTeacherOrAdmin && (
                    <View className="mt-3 pt-3 border-t border-slate-200">
                      <Text className="text-slate-700 text-xs font-bold mb-2">
                        Kiriman Siswa ({asg.submissions.length})
                      </Text>
                      {asg.submissions.length === 0 ? (
                        <Text className="text-slate-500 text-xs">
                          Belum ada siswa yang mengumpulkan tugas ini.
                        </Text>
                      ) : (
                        <View className="gap-2">
                          {asg.submissions.map((sub) => (
                            <View
                              key={sub.id}
                              className="p-3 rounded-xl bg-white border border-slate-200"
                            >
                              <View className="flex-row items-center justify-between">
                                <Text className="text-slate-900 font-bold text-xs">
                                  {sub.studentName} ({sub.studentClassName})
                                </Text>
                                <Pressable
                                  onPress={() => {
                                    setGradeTarget(sub);
                                    setGradeScore(
                                      sub.score !== null &&
                                        sub.score !== undefined
                                        ? String(sub.score)
                                        : "90"
                                    );
                                    setGradeFeedback(sub.feedback || "");
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-soft flex-row items-center gap-1"
                                >
                                  <Award size={12} color="#065F46" />
                                  <Text className="text-emerald-edukoto text-[11px] font-bold">
                                    {sub.score !== null && sub.score !== undefined
                                      ? `Nilai: ${sub.score}`
                                      : "Beri Nilai"}
                                  </Text>
                                </Pressable>
                              </View>
                              <Text className="text-slate-600 text-xs mt-1">
                                {sub.answerText}
                              </Text>
                              {sub.photoUrl && (
                                <Image
                                  source={{ uri: sub.photoUrl }}
                                  className="w-full h-28 rounded-xl mt-2"
                                  resizeMode="cover"
                                />
                              )}
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      )}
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
          Ruang Kelas Digital (E-Learning)
        </Text>
        <Text className="text-slate-500 text-xs mt-0.5">
          Modul belajar, video pembelajaran, foto tugas langsung, dan penilaian
          terpadu
        </Text>
      </View>

      {feedbackMsg && (
        <View className="mb-3 p-3 rounded-xl bg-emerald-soft border border-emerald-200 flex-row items-center justify-between">
          <Text className="text-emerald-edukoto text-xs font-semibold">
            {feedbackMsg}
          </Text>
          <Pressable onPress={() => setFeedbackMsg(null)}>
            <X size={14} color="#065F46" />
          </Pressable>
        </View>
      )}

      {isWide ? (
        <View className="flex-row gap-5 items-start">
          <View className="w-[36%]">{CourseListPanel}</View>
          <View className="flex-1">{CourseDetailPanel}</View>
        </View>
      ) : (
        <View className="gap-4">
          {CourseListPanel}
          {CourseDetailPanel}
        </View>
      )}

      {/* Modal: Create Course */}
      <Modal visible={courseModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Buat Kelas Digital Baru
              </Text>
              <Pressable onPress={() => setCourseModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>
            <TextInput
              value={newCourseTitle}
              onChangeText={setNewCourseTitle}
              placeholder="Judul Kelas (cth: IPA Terpadu Bab 2)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={newCourseSubject}
              onChangeText={setNewCourseSubject}
              placeholder="Mata Pelajaran (cth: IPA / Matematika)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={newCourseClass}
              onChangeText={setNewCourseClass}
              placeholder="Kelas (cth: Kelas 5A / XI MIPA 1)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={newCourseDesc}
              onChangeText={setNewCourseDesc}
              placeholder="Deskripsi singkat tujuan belajar"
              multiline
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4 h-20"
            />
            <Pressable
              onPress={handleCreateCourse}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">Simpan Kelas</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Add Material */}
      <Modal visible={materialModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Tambah Modul Belajar
              </Text>
              <Pressable onPress={() => setMaterialModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>
            <TextInput
              value={matTitle}
              onChangeText={setMatTitle}
              placeholder="Judul Materi"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={matContent}
              onChangeText={setMatContent}
              placeholder="Ringkasan / Isi Materi Belajar"
              multiline
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5 h-24"
            />
            <TextInput
              value={matVideoUrl}
              onChangeText={setMatVideoUrl}
              placeholder="Link Video Pembelajaran (Opsional)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={matDocUrl}
              onChangeText={setMatDocUrl}
              placeholder="Link Lampiran Dokumen / PDF (Opsional)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4"
            />
            <Pressable
              onPress={handleAddMaterial}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Terbitkan Materi
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Add Assignment */}
      <Modal visible={assignModal} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Buat Tugas Baru
              </Text>
              <Pressable onPress={() => setAssignModal(false)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>
            <TextInput
              value={asgTitle}
              onChangeText={setAsgTitle}
              placeholder="Judul Tugas"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={asgDesc}
              onChangeText={setAsgDesc}
              placeholder="Instruksi Pengerjaan"
              multiline
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5 h-24"
            />
            <TextInput
              value={asgDueDate}
              onChangeText={setAsgDueDate}
              placeholder="Tenggat (YYYY-MM-DD)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4"
            />
            <Pressable
              onPress={handleAddAssignment}
              className="py-3.5 rounded-2xl bg-songket-gold items-center"
            >
              <Text className="text-white font-bold text-sm">
                Terbitkan Tugas
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Student Submit Homework (Text + File + Direct Camera Photo) */}
      <Modal visible={Boolean(submitTarget)} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="font-bold text-base text-slate-900">
                Kirim Jawaban Tugas
              </Text>
              <Pressable onPress={() => setSubmitTarget(null)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>
            <Text className="text-slate-600 text-xs mb-3">
              {submitTarget?.title}
            </Text>

            <TextInput
              value={answerText}
              onChangeText={setAnswerText}
              placeholder="Tulis jawaban atau catatan pengerjaanmu di sini..."
              multiline
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-3 h-24"
            />

            <View className="flex-row gap-2 mb-3">
              <Pressable
                onPress={() => handlePickHomeworkPhoto(true)}
                className="flex-1 py-2.5 px-2 rounded-xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-center gap-1"
              >
                <Camera size={14} color="#065F46" />
                <Text className="text-emerald-edukoto text-[11px] font-bold">
                  Foto Buku Tugas
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handlePickHomeworkPhoto(false)}
                className="flex-1 py-2.5 px-2 rounded-xl bg-slate-100 border border-slate-300 flex-row items-center justify-center gap-1"
              >
                <ImageIcon size={14} color="#334155" />
                <Text className="text-slate-700 text-[11px] font-bold">
                  Galeri
                </Text>
              </Pressable>
              <Pressable
                onPress={handlePickDocument}
                className="flex-1 py-2.5 px-2 rounded-xl bg-blue-50 border border-blue-200 flex-row items-center justify-center gap-1"
              >
                <FileText size={14} color="#1D4ED8" />
                <Text className="text-blue-800 text-[11px] font-bold">
                  File
                </Text>
              </Pressable>
            </View>

            {attachmentLabel && (
              <Text className="text-blue-700 text-xs font-semibold mb-2">
                Lampiran File: {attachmentLabel}
              </Text>
            )}

            {photoPreview && (
              <Image
                source={{ uri: photoPreview }}
                className="w-full h-32 rounded-xl mb-3"
                resizeMode="cover"
              />
            )}

            <Pressable
              onPress={handleSubmitHomework}
              className="py-3.5 rounded-2xl bg-emerald-edukoto flex-row items-center justify-center gap-2"
            >
              <Send size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-sm">
                Kirim Tugas Sekarang
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Teacher Grading */}
      <Modal visible={Boolean(gradeTarget)} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-base text-slate-900">
                Nilai & Koreksi Tugas
              </Text>
              <Pressable onPress={() => setGradeTarget(null)}>
                <X size={18} color="#334155" />
              </Pressable>
            </View>
            <Text className="text-slate-700 text-xs font-semibold mb-2">
              Siswa: {gradeTarget?.studentName}
            </Text>
            <TextInput
              value={gradeScore}
              onChangeText={setGradeScore}
              keyboardType="numeric"
              placeholder="Nilai (0 - 100)"
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-2.5"
            />
            <TextInput
              value={gradeFeedback}
              onChangeText={setGradeFeedback}
              placeholder="Komentar koreksi & motivasi untuk siswa"
              multiline
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm mb-4 h-24"
            />
            <Pressable
              onPress={handleSaveGrade}
              className="py-3.5 rounded-2xl bg-emerald-edukoto items-center"
            >
              <Text className="text-white font-bold text-sm">
                Simpan Penilaian
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

import { CameraView, useCameraPermissions } from "expo-camera";
import {
  Camera,
  CameraOff,
  Copy,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Send,
  Share2,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { ROLE_META } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime";
import type {
  MeetingRoom,
  MeetingStatus,
  MeetingTarget,
  RoomChatMessage,
} from "@/types";

const TARGET_LABELS: Record<MeetingTarget, string> = {
  SELURUH_SEKOLAH: "Seluruh Sekolah",
  KELAS_TERTENTU: "Kelas Tertentu",
  RAPAT_PIMPINAN: "Rapat Guru & Kepsek",
  LINTAS_NAGARI: "Lintas Nagari IV Koto",
};

/**
 * Renders live MediaStream video element cleanly on Web without touching Node SSR.
 */
function WebMediaStreamBox({
  stream,
  muted,
  mirror,
}: {
  stream: unknown;
  muted?: boolean;
  mirror?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web" || !videoRef.current) return;
    const el = videoRef.current as unknown as { srcObject: unknown };
    el.srcObject = stream || null;
  }, [stream]);

  if (Platform.OS !== "web" || !stream) return null;

  return React.createElement("video", {
    ref: videoRef,
    autoPlay: true,
    playsInline: true,
    muted: Boolean(muted),
    style: {
      width: "100%",
      height: "100%",
      objectFit: "cover",
      transform: mirror ? "scaleX(-1)" : undefined,
      backgroundColor: "#0F172A",
    },
  });
}

export default function EduMeetScreen() {
  const { width } = useWindowDimensions();
  const { user, school } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const isWide = width >= 920;

  const canCreateMeeting =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "ADMIN" ||
    user?.role === "TEACHER" ||
    user?.role === "COUNSELOR";

  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Create Meeting Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [targetAudience, setTargetAudience] =
    useState<MeetingTarget>("SELURUH_SEKOLAH");
  const [targetClassInput, setTargetClassInput] = useState("");
  const [startStatus, setStartStatus] = useState<MeetingStatus>("LIVE");
  const [scheduledTimeInput, setScheduledTimeInput] = useState("");
  const [creating, setCreating] = useState(false);

  // Active In-Meeting State
  const [activeRoom, setActiveRoom] = useState<MeetingRoom | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [sideTab, setSideTab] = useState<"PARTICIPANTS" | "CHAT" | null>(
    isWide ? "PARTICIPANTS" : null
  );
  const [meetingChatText, setMeetingChatText] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Browser WebRTC Local & Screen Streams
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Poll lobby meetings
  const fetchMeetings = useCallback(async () => {
    if (!school) return [];
    return api.listMeetingRooms(school.id);
  }, [school]);

  const { data: meetingsData, refresh: refreshMeetings } = useRealtimeSync(
    fetchMeetings,
    [school?.id],
    4000
  );
  const meetings: MeetingRoom[] = meetingsData || [];

  // Poll in-meeting chat messages every 3 seconds when inside a room
  const fetchMeetingChat = useCallback(async () => {
    if (!activeRoom || !user) return [];
    return api.listChatMessages(`mchat-${activeRoom.id}`, user.id);
  }, [activeRoom, user]);

  const { data: chatData, refresh: refreshChat } = useRealtimeSync(
    fetchMeetingChat,
    [activeRoom?.id, user?.id],
    3000
  );
  const meetingMessages: RoomChatMessage[] = chatData || [];

  const stopAllMediaStreams = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setLocalStream(null);
    setScreenStream(null);
    setIsScreenSharing(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllMediaStreams();
    };
  }, [stopAllMediaStreams]);

  // Start local Web camera/mic stream on join
  const startLocalMedia = useCallback(async () => {
    if (
      Platform.OS !== "web" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
    } catch {
      // Permission declined or no webcam — user stays in audio/chat card mode
      setIsCameraOff(true);
    }
  }, []);

  // Heartbeat + sync active room participants every 3 seconds while inside meeting
  useEffect(() => {
    if (!activeRoom || !user) return;
    let alive = true;
    const timer = setInterval(async () => {
      const updated = await api.meetingAction(activeRoom.id, {
        action: "HEARTBEAT",
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        isMuted,
        isCameraOff,
        isHandRaised,
        isScreenSharing,
      });
      if (!alive || !updated) return;
      if (updated.status === "ENDED") {
        stopAllMediaStreams();
        setActiveRoom(null);
        setNotice(`Rapat "${updated.title}" telah diakhiri oleh host.`);
        await refreshMeetings();
      } else {
        setActiveRoom(updated);
      }
    }, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [
    activeRoom,
    user,
    isMuted,
    isCameraOff,
    isHandRaised,
    isScreenSharing,
    stopAllMediaStreams,
    refreshMeetings,
  ]);

  const handleJoinRoom = async (room: MeetingRoom) => {
    if (!user) return;
    if (Platform.OS !== "web" && !permission?.granted) {
      await requestPermission().catch(() => {});
    }
    await startLocalMedia();
    setIsMuted(false);
    setIsCameraOff(false);
    setIsHandRaised(false);
    setIsScreenSharing(false);

    const joined = await api.meetingAction(room.id, {
      action: "JOIN",
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      isMuted: false,
      isCameraOff: false,
      isHandRaised: false,
      isScreenSharing: false,
    });
    setActiveRoom(joined || room);
    await refreshMeetings();
  };

  const handleJoinByCode = async () => {
    if (!school || !joinCodeInput.trim()) return;
    const code = joinCodeInput.trim().toUpperCase();
    const list = await api.listMeetingRooms(school.id, code);
    const found = list.find((m) => m.code.toUpperCase() === code) || list[0];
    if (!found) {
      setNotice(`Kode ruang "${code}" tidak ditemukan atau belum dibuat.`);
      return;
    }
    if (found.status === "ENDED") {
      setNotice(`Rapat "${found.title}" (${found.code}) sudah berakhir.`);
      return;
    }
    setJoinCodeInput("");
    await handleJoinRoom(found);
  };

  const handleCreateMeeting = async () => {
    if (!school || !user || !titleInput.trim()) return;
    setCreating(true);
    try {
      const created = await api.createMeetingRoom({
        schoolId: school.id,
        title: titleInput.trim(),
        description: descInput.trim() || undefined,
        targetAudience,
        targetClass: targetClassInput.trim() || undefined,
        hostId: user.id,
        hostName: user.name,
        hostRole: user.role,
        status: startStatus,
        scheduledAt: scheduledTimeInput.trim() || undefined,
      });
      setCreateOpen(false);
      setTitleInput("");
      setDescInput("");
      setTargetClassInput("");
      setScheduledTimeInput("");
      await refreshMeetings();
      if (startStatus === "LIVE") {
        await handleJoinRoom(created);
      } else {
        setNotice(
          `Jadwal EduMeet "${created.title}" (${created.code}) berhasil dibuat.`
        );
      }
    } catch (e) {
      setNotice((e as Error).message || "Gagal membuat ruang rapat.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleMic = async () => {
    const next = !isMuted;
    setIsMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    if (activeRoom && user) {
      const updated = await api.meetingAction(activeRoom.id, {
        action: "UPDATE_STATE",
        userId: user.id,
        userName: user.name,
        isMuted: next,
      });
      if (updated) setActiveRoom(updated);
    }
  };

  const handleToggleCamera = async () => {
    const next = !isCameraOff;
    setIsCameraOff(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    if (activeRoom && user) {
      const updated = await api.meetingAction(activeRoom.id, {
        action: "UPDATE_STATE",
        userId: user.id,
        userName: user.name,
        isCameraOff: next,
      });
      if (updated) setActiveRoom(updated);
    }
  };

  const handleToggleRaiseHand = async () => {
    const next = !isHandRaised;
    setIsHandRaised(next);
    if (activeRoom && user) {
      const updated = await api.meetingAction(activeRoom.id, {
        action: "UPDATE_STATE",
        userId: user.id,
        userName: user.name,
        isHandRaised: next,
      });
      if (updated) setActiveRoom(updated);
    }
  };

  const handleToggleScreenShare = async () => {
    if (
      Platform.OS !== "web" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getDisplayMedia
    ) {
      setNotice(
        "Berbagi layar (Screen Share) tersedia langsung saat membuka EduMeet di browser Laptop/Desktop."
      );
      return;
    }

    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      setScreenStream(null);
      setIsScreenSharing(false);
      if (activeRoom && user) {
        const updated = await api.meetingAction(activeRoom.id, {
          action: "UPDATE_STATE",
          userId: user.id,
          userName: user.name,
          isScreenSharing: false,
        });
        if (updated) setActiveRoom(updated);
      }
      return;
    }

    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      screenStreamRef.current = display;
      setScreenStream(display);
      setIsScreenSharing(true);

      const track = display.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          setScreenStream(null);
          setIsScreenSharing(false);
        };
      }

      if (activeRoom && user) {
        const updated = await api.meetingAction(activeRoom.id, {
          action: "UPDATE_STATE",
          userId: user.id,
          userName: user.name,
          isScreenSharing: true,
        });
        if (updated) setActiveRoom(updated);
      }
    } catch {
      // Cancelled by user
    }
  };

  const handleLeaveOrEndMeeting = async (endForAll: boolean) => {
    if (!activeRoom || !user) return;
    stopAllMediaStreams();
    await api.meetingAction(activeRoom.id, {
      action: endForAll ? "END_MEETING" : "LEAVE",
      userId: user.id,
      userName: user.name,
    });
    setActiveRoom(null);
    await refreshMeetings();
  };

  const handleCopyInvite = async (room: MeetingRoom) => {
    const origin =
      Platform.OS === "web" && typeof window !== "undefined"
        ? window.location.origin
        : "https://edukoto.vercel.app";
    const inviteText = `Undangan EduMeet (${school?.shortName || "EduKoto"})\nRapat: ${room.title}\nKode Ruang: ${room.code}\nGabung via menu EduMeet di: ${origin}/meeting`;
    if (
      Platform.OS === "web" &&
      typeof navigator !== "undefined" &&
      navigator.clipboard
    ) {
      await navigator.clipboard.writeText(inviteText).catch(() => {});
      setNotice(`Tautan & kode "${room.code}" disalin ke clipboard!`);
    } else {
      await Share.share({ message: inviteText }).catch(() => {});
    }
  };

  const handleSendMeetingChat = async () => {
    if (!activeRoom || !user || !meetingChatText.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      await api.sendChatMessage({
        roomId: `mchat-${activeRoom.id}`,
        schoolId: school?.id ?? null,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        content: meetingChatText.trim(),
      });
      setMeetingChatText("");
      await refreshChat();
    } finally {
      setSendingChat(false);
    }
  };

  // ==================== IN-MEETING THEATER VIEW (GOOGLE MEET / ZOOM STYLE) ====================
  if (activeRoom && user) {
    const isHost =
      activeRoom.hostId === user.id ||
      user.role === "ADMIN" ||
      user.role === "SUPER_ADMIN";
    const participants = activeRoom.participants || [];
    const raisedHandsCount = participants.filter((p) => p.isHandRaised).length;

    return (
      <View className="flex-1 bg-slate-950">
        {/* Top Meeting Bar */}
        <View className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex-row items-center justify-between gap-2">
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <View className="px-2 py-0.5 rounded-full bg-danger-red">
                <Text className="text-white text-[10px] font-extrabold">
                  LIVE
                </Text>
              </View>
              <Text className="text-amber-300 text-xs font-extrabold">
                {activeRoom.code}
              </Text>
              {raisedHandsCount > 0 && (
                <View className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400">
                  <Text className="text-amber-300 text-[10px] font-bold">
                    ✋ {raisedHandsCount} Angkat Tangan
                  </Text>
                </View>
              )}
            </View>
            <Text className="text-white font-bold text-sm mt-0.5" numberOfLines={1}>
              {activeRoom.title}
            </Text>
          </View>

          <Pressable
            onPress={() => handleCopyInvite(activeRoom)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 flex-row items-center gap-1.5"
          >
            <Copy size={13} color="#FDE68A" />
            <Text className="text-amber-200 text-xs font-bold">
              Salin Kode
            </Text>
          </Pressable>
        </View>

        {notice && (
          <View className="bg-emerald-900 px-4 py-2 flex-row items-center justify-between">
            <Text className="text-emerald-100 text-xs flex-1">{notice}</Text>
            <Pressable onPress={() => setNotice(null)}>
              <X size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        )}

        {/* Main Video Grid + Side Panel */}
        <View className={`flex-1 ${isWide ? "flex-row" : ""}`}>
          <ScrollView
            className="flex-1 p-3"
            contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Spotlight Screen Share Presentation (Web/Desktop) */}
            {screenStream && (
              <View className="rounded-2xl overflow-hidden bg-slate-900 border-2 border-amber-400 h-64 md:h-80 relative">
                <WebMediaStreamBox stream={screenStream} muted />
                <View className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/70">
                  <Text className="text-amber-300 text-[11px] font-bold">
                    Presentasi Layar Anda ({user.name})
                  </Text>
                </View>
              </View>
            )}

            {/* Participants Responsive Grid */}
            <View className="flex-row flex-wrap gap-3">
              {/* Self Video Tile */}
              <View
                className={`rounded-2xl overflow-hidden bg-slate-900 border-2 relative ${
                  isHandRaised ? "border-amber-400" : "border-emerald-600"
                } ${isWide ? "w-[48.5%] h-60" : "w-full h-56"}`}
              >
                {!isCameraOff && Platform.OS === "web" && localStream ? (
                  <WebMediaStreamBox stream={localStream} muted mirror />
                ) : !isCameraOff &&
                  Platform.OS !== "web" &&
                  permission?.granted ? (
                  <CameraView style={{ flex: 1 }} facing="front" />
                ) : (
                  <View className="flex-1 items-center justify-center bg-slate-800">
                    <View className="w-16 h-16 rounded-full bg-emerald-edukoto items-center justify-center mb-2">
                      <Text className="text-white font-extrabold text-xl">
                        {user.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <Text className="text-slate-300 text-xs">
                      Kamera Nonaktif
                    </Text>
                  </View>
                )}

                {isHandRaised && (
                  <View className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-amber-500 flex-row items-center gap-1">
                    <Hand size={12} color="#FFFFFF" />
                    <Text className="text-white text-[10px] font-extrabold">
                      Angkat Tangan
                    </Text>
                  </View>
                )}

                <View className="absolute bottom-2.5 left-2.5 right-2.5 flex-row items-center justify-between">
                  <View className="px-2.5 py-1 rounded-lg bg-black/70 flex-row items-center gap-1.5">
                    {isMuted ? (
                      <MicOff size={12} color="#FCA5A5" />
                    ) : (
                      <Mic size={12} color="#6EE7B7" />
                    )}
                    <Text className="text-white text-xs font-bold">
                      {user.name} (Anda)
                    </Text>
                  </View>
                </View>
              </View>

              {/* Remote Connected Participants from Neon DB */}
              {participants
                .filter((p) => p.userId !== user.id)
                .map((p) => {
                  const roleMeta = ROLE_META[p.userRole] || ROLE_META.STUDENT;
                  return (
                    <View
                      key={p.id}
                      className={`rounded-2xl overflow-hidden bg-slate-900 border-2 relative items-center justify-center ${
                        p.isHandRaised
                          ? "border-amber-400"
                          : "border-slate-700"
                      } ${isWide ? "w-[48.5%] h-60" : "w-full h-44"}`}
                    >
                      <View className="w-16 h-16 rounded-full bg-emerald-900 border border-emerald-500 items-center justify-center mb-2">
                        <Text className="text-amber-300 font-extrabold text-lg">
                          {p.userName.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <Text className="text-white font-bold text-sm">
                        {p.userName}
                      </Text>
                      <Text className="text-emerald-300 text-[11px] mt-0.5">
                        {roleMeta.shortLabel}
                        {p.isScreenSharing ? " · Berbagi Layar" : ""}
                      </Text>

                      {p.isHandRaised && (
                        <View className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-amber-500 flex-row items-center gap-1">
                          <Hand size={12} color="#FFFFFF" />
                          <Text className="text-white text-[10px] font-extrabold">
                            Angkat Tangan
                          </Text>
                        </View>
                      )}

                      <View className="absolute bottom-2.5 left-2.5 flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70">
                        {p.isMuted ? (
                          <MicOff size={12} color="#FCA5A5" />
                        ) : (
                          <Mic size={12} color="#6EE7B7" />
                        )}
                        {p.isCameraOff ? (
                          <CameraOff size={12} color="#FCA5A5" />
                        ) : (
                          <Camera size={12} color="#6EE7B7" />
                        )}
                        <Text className="text-slate-200 text-[10px]">
                          Terhubung
                        </Text>
                      </View>
                    </View>
                  );
                })}
            </View>
          </ScrollView>

          {/* Toggleable In-Meeting Sidebar: Peserta Aktif & Chat Rapat */}
          {sideTab && (
            <View
              className={`bg-slate-900 border-slate-800 ${
                isWide ? "w-80 border-l" : "h-72 border-t"
              }`}
            >
              <View className="flex-row border-b border-slate-800 p-2 gap-1.5">
                <Pressable
                  onPress={() => setSideTab("PARTICIPANTS")}
                  className={`flex-1 py-2 rounded-xl items-center ${
                    sideTab === "PARTICIPANTS"
                      ? "bg-emerald-edukoto"
                      : "bg-slate-800"
                  }`}
                >
                  <Text className="text-white text-xs font-bold">
                    Peserta ({participants.length})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSideTab("CHAT")}
                  className={`flex-1 py-2 rounded-xl items-center ${
                    sideTab === "CHAT" ? "bg-emerald-edukoto" : "bg-slate-800"
                  }`}
                >
                  <Text className="text-white text-xs font-bold">
                    Chat Rapat ({meetingMessages.length})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSideTab(null)}
                  className="p-2 rounded-xl bg-slate-800"
                >
                  <X size={14} color="#CBD5E1" />
                </Pressable>
              </View>

              {sideTab === "PARTICIPANTS" ? (
                <ScrollView className="flex-1 p-3">
                  <View className="gap-2">
                    {participants.map((p) => (
                      <View
                        key={p.id}
                        className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 flex-row items-center justify-between"
                      >
                        <View className="flex-1 mr-2">
                          <Text className="text-white text-xs font-bold">
                            {p.userName}{" "}
                            {p.userId === activeRoom.hostId ? "(Host)" : ""}
                          </Text>
                          <Text className="text-slate-400 text-[10px]">
                            {ROLE_META[p.userRole]?.shortLabel || p.userRole}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                          {p.isHandRaised && <Hand size={14} color="#FBBF24" />}
                          {p.isMuted ? (
                            <MicOff size={13} color="#FCA5A5" />
                          ) : (
                            <Mic size={13} color="#6EE7B7" />
                          )}
                          {p.isCameraOff ? (
                            <CameraOff size={13} color="#FCA5A5" />
                          ) : (
                            <Camera size={13} color="#6EE7B7" />
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              ) : (
                <View className="flex-1">
                  <ScrollView className="flex-1 p-3">
                    <View className="gap-2">
                      {meetingMessages.map((m) => (
                        <View
                          key={m.id}
                          className="p-2.5 rounded-xl bg-slate-800 border border-slate-700"
                        >
                          <Text className="text-amber-300 text-[10px] font-bold">
                            {m.senderName}
                          </Text>
                          <Text className="text-white text-xs mt-0.5">
                            {m.content}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                  <View className="p-2 border-t border-slate-800 flex-row gap-1.5">
                    <TextInput
                      value={meetingChatText}
                      onChangeText={setMeetingChatText}
                      placeholder="Pesan dalam rapat..."
                      placeholderTextColor="#94A3B8"
                      onSubmitEditing={handleSendMeetingChat}
                      className="flex-1 bg-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <Pressable
                      onPress={handleSendMeetingChat}
                      disabled={sendingChat}
                      className="p-2.5 rounded-xl bg-emerald-edukoto"
                    >
                      <Send size={14} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Bottom Zoom / Google Meet Control Bar */}
        <View className="px-3 py-3 bg-slate-900 border-t border-slate-800 flex-row items-center justify-center flex-wrap gap-2">
          <Pressable
            onPress={handleToggleMic}
            className={`px-3.5 py-2.5 rounded-2xl flex-row items-center gap-1.5 ${
              isMuted ? "bg-red-600" : "bg-slate-800 border border-slate-700"
            }`}
          >
            {isMuted ? (
              <MicOff size={16} color="#FFFFFF" />
            ) : (
              <Mic size={16} color="#6EE7B7" />
            )}
            <Text className="text-white text-xs font-bold">
              {isMuted ? "Buka Mic" : "Mute"}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleCamera}
            className={`px-3.5 py-2.5 rounded-2xl flex-row items-center gap-1.5 ${
              isCameraOff ? "bg-red-600" : "bg-slate-800 border border-slate-700"
            }`}
          >
            {isCameraOff ? (
              <CameraOff size={16} color="#FFFFFF" />
            ) : (
              <Camera size={16} color="#6EE7B7" />
            )}
            <Text className="text-white text-xs font-bold">
              {isCameraOff ? "Nyalakan Kam" : "Tutup Kam"}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleRaiseHand}
            className={`px-3.5 py-2.5 rounded-2xl flex-row items-center gap-1.5 ${
              isHandRaised
                ? "bg-amber-500"
                : "bg-slate-800 border border-slate-700"
            }`}
          >
            <Hand size={16} color="#FFFFFF" />
            <Text className="text-white text-xs font-bold">
              {isHandRaised ? "Turunkan Tangan" : "Angkat Tangan"}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleScreenShare}
            className={`px-3.5 py-2.5 rounded-2xl flex-row items-center gap-1.5 ${
              isScreenSharing
                ? "bg-blue-600"
                : "bg-slate-800 border border-slate-700"
            }`}
          >
            <MonitorUp size={16} color="#FFFFFF" />
            <Text className="text-white text-xs font-bold">
              {isScreenSharing ? "Stop Share" : "Share Layar"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setSideTab((s) => (s === "CHAT" ? "PARTICIPANTS" : "CHAT"))
            }
            className="px-3.5 py-2.5 rounded-2xl bg-slate-800 border border-slate-700 flex-row items-center gap-1.5"
          >
            <MessageSquare size={16} color="#FDE68A" />
            <Text className="text-white text-xs font-bold">
              Peserta & Chat
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleLeaveOrEndMeeting(false)}
            className="px-3.5 py-2.5 rounded-2xl bg-danger-red flex-row items-center gap-1.5"
          >
            <PhoneOff size={16} color="#FFFFFF" />
            <Text className="text-white text-xs font-extrabold">Keluar</Text>
          </Pressable>

          {isHost && (
            <Pressable
              onPress={() => handleLeaveOrEndMeeting(true)}
              className="px-3.5 py-2.5 rounded-2xl bg-marawa-red border border-red-400"
            >
              <Text className="text-white text-xs font-extrabold">
                Akhiri Semua
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  // ==================== EDUMET LOBBY VIEW ====================
  return (
    <ScrollView
      className="flex-1 bg-transparent"
      contentContainerStyle={{ padding: isWide ? 24 : 16, paddingBottom: 36 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="bg-emerald-edukoto rounded-3xl p-5 mb-4 border border-amber-400/40">
        <View className="flex-row items-center justify-between flex-wrap gap-3">
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <Video size={20} color="#FDE68A" />
              <Text className="text-white font-extrabold text-xl">
                EduMeet — Video Conference Mandiri
              </Text>
            </View>
            <Text className="text-emerald-100 text-xs mt-1">
              Kelas daring interaktif, rapat sekolah, & koordinasi Wali Nagari/Camat Kecamatan IV Koto lengkap dengan Screen Share dan Chat Rapat.
            </Text>
          </View>
          {canCreateMeeting && (
            <Pressable
              onPress={() => setCreateOpen(true)}
              className="px-4 py-2.5 rounded-2xl bg-songket-gold flex-row items-center gap-1.5"
            >
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-white text-xs font-extrabold">
                Buat Ruang Rapat Instan
              </Text>
            </Pressable>
          )}
        </View>

        {/* Join by Code Input */}
        <View className="flex-row gap-2 mt-4">
          <TextInput
            value={joinCodeInput}
            onChangeText={setJoinCodeInput}
            placeholder="Masukkan kode ruang (contoh: IVK-MEET-842)..."
            placeholderTextColor="#94A3B8"
            autoCapitalize="characters"
            className="flex-1 bg-white rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-semibold"
          />
          <Pressable
            onPress={handleJoinByCode}
            className="px-4 py-2.5 rounded-xl bg-slate-900 items-center justify-center"
          >
            <Text className="text-amber-300 text-xs font-extrabold">
              Gabung Kode
            </Text>
          </Pressable>
        </View>
      </View>

      {notice && (
        <View className="mb-4 p-3 rounded-2xl bg-emerald-soft border border-emerald-300 flex-row items-center justify-between">
          <Text className="text-emerald-edukoto text-xs font-bold flex-1">
            {notice}
          </Text>
          <Pressable onPress={() => setNotice(null)}>
            <X size={14} color="#065F46" />
          </Pressable>
        </View>
      )}

      <Text className="text-slate-900 font-bold text-base mb-3">
        Daftar Ruang Rapat & Kelas Daring ({meetings.length})
      </Text>

      {meetings.length === 0 ? (
        <View className="bg-white rounded-3xl p-8 border border-slate-200 items-center">
          <Video size={36} color="#94A3B8" />
          <Text className="text-slate-800 font-bold text-sm mt-2">
            Belum ada ruang EduMeet aktif
          </Text>
          <Text className="text-slate-500 text-xs text-center mt-1">
            {canCreateMeeting
              ? 'Tekan "Buat Ruang Rapat Instan" di atas untuk memulai kelas daring atau rapat sekolah.'
              : "Tunggu Guru atau Admin Sekolah membuka ruang rapat daring."}
          </Text>
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
          {meetings.map((room) => {
            const isLive = room.status === "LIVE";
            const isEnded = room.status === "ENDED";
            const canDelete =
              canCreateMeeting &&
              (room.hostId === user?.id ||
                user?.role === "ADMIN" ||
                user?.role === "SUPER_ADMIN");
            return (
              <View
                key={room.id}
                className={`bg-white rounded-3xl p-4 border border-slate-200 ${
                  isWide ? "w-[48.5%]" : "w-full"
                }`}
              >
                <View className="flex-row items-center justify-between gap-2 mb-2">
                  <View className="flex-row items-center gap-1.5">
                    <View
                      className={`px-2 py-0.5 rounded-full ${
                        isLive
                          ? "bg-danger-red"
                          : isEnded
                          ? "bg-slate-200"
                          : "bg-amber-100"
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-extrabold ${
                          isLive
                            ? "text-white"
                            : isEnded
                            ? "text-slate-600"
                            : "text-amber-800"
                        }`}
                      >
                        {isLive ? "● LIVE" : isEnded ? "SELESAI" : "TERJADWAL"}
                      </Text>
                    </View>
                    <View className="px-2 py-0.5 rounded-full bg-emerald-soft">
                      <Text className="text-emerald-edukoto text-[10px] font-bold">
                        {room.code}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center gap-1">
                    <Pressable
                      onPress={() => handleCopyInvite(room)}
                      className="p-1.5 rounded-lg bg-slate-100"
                      accessibilityLabel="Salin Undangan"
                    >
                      <Share2 size={13} color="#065F46" />
                    </Pressable>
                    {canDelete && (
                      <Pressable
                        onPress={async () => {
                          await api.deleteMeetingRoom(room.id);
                          await refreshMeetings();
                        }}
                        className="p-1.5 rounded-lg bg-red-50"
                        accessibilityLabel="Hapus Ruang"
                      >
                        <Trash2 size={13} color="#DC2626" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <Text className="text-slate-900 font-extrabold text-base">
                  {room.title}
                </Text>
                <Text className="text-slate-600 text-xs mt-1">
                  Host: {room.hostName} · Target:{" "}
                  {TARGET_LABELS[room.targetAudience]}
                  {room.targetClass ? ` (${room.targetClass})` : ""}
                </Text>
                {room.description && (
                  <Text className="text-slate-500 text-xs mt-1">
                    {room.description}
                  </Text>
                )}

                <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
                  <View className="flex-row items-center gap-1.5">
                    <Users size={14} color="#065F46" />
                    <Text className="text-slate-700 text-xs font-semibold">
                      {room.participants.length} peserta aktif
                    </Text>
                  </View>

                  {!isEnded && (
                    <Pressable
                      onPress={() => handleJoinRoom(room)}
                      className="px-4 py-2 rounded-xl bg-emerald-edukoto flex-row items-center gap-1.5"
                    >
                      <Video size={14} color="#FFFFFF" />
                      <Text className="text-white text-xs font-extrabold">
                        Gabung Rapat
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Modal Buat Ruang Rapat Instan */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <Text className="text-slate-900 font-extrabold text-base">
                Buat Ruang EduMeet Baru
              </Text>
              <Pressable
                onPress={() => setCreateOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={16} color="#334155" />
              </Pressable>
            </View>

            <View className="mt-3 gap-2.5">
              <TextInput
                value={titleInput}
                onChangeText={setTitleInput}
                placeholder="Judul Rapat / Kelas Daring..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
              />
              <TextInput
                value={descInput}
                onChangeText={setDescInput}
                placeholder="Agenda atau topik singkat (opsional)..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
              />

              <Text className="text-slate-700 text-xs font-bold mt-1">
                Target Peserta:
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {(
                  Object.keys(TARGET_LABELS) as MeetingTarget[]
                ).map((tgt) => (
                  <Pressable
                    key={tgt}
                    onPress={() => setTargetAudience(tgt)}
                    className={`px-3 py-1.5 rounded-xl border ${
                      targetAudience === tgt
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        targetAudience === tgt ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {TARGET_LABELS[tgt]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {targetAudience === "KELAS_TERTENTU" && (
                <TextInput
                  value={targetClassInput}
                  onChangeText={setTargetClassInput}
                  placeholder="Nama Kelas (contoh: 6A / X IPA 1)"
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
                />
              )}

              <View className="flex-row gap-2">
                {(
                  [
                    { id: "LIVE", label: "Mulai Langsung (LIVE)" },
                    { id: "SCHEDULED", label: "Jadwalkan Nanti" },
                  ] as { id: MeetingStatus; label: string }[]
                ).map((st) => (
                  <Pressable
                    key={st.id}
                    onPress={() => setStartStatus(st.id)}
                    className={`flex-1 py-2 rounded-xl border items-center ${
                      startStatus === st.id
                        ? "bg-songket-gold border-amber-700"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        startStatus === st.id ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {st.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {startStatus === "SCHEDULED" && (
                <TextInput
                  value={scheduledTimeInput}
                  onChangeText={setScheduledTimeInput}
                  placeholder="Waktu Jadwal (misal: Besok, 09:00 WIB)"
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
                />
              )}

              <Pressable
                onPress={handleCreateMeeting}
                disabled={creating}
                className="mt-1 py-3 rounded-xl bg-emerald-edukoto items-center"
              >
                <Text className="text-white text-xs font-extrabold">
                  {creating ? "Menyiapkan Ruang..." : "Buat & Buka EduMeet"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

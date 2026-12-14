import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import {
  CheckCheck,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { ROLE_META } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ensureDataUriImage } from "@/lib/face-engine";
import { useRealtimeSync } from "@/lib/use-realtime";
import type { ChatRoom, ChatRoomType, RoomChatMessage, User } from "@/types";

function formatWibClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "--:--";
  }
}

export default function ChatScreen() {
  const { width } = useWindowDimensions();
  const { user, school } = useAuth();
  const isWide = width >= 900;

  const [leftTab, setLeftTab] = useState<"GRUP" | "DM">("GRUP");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerText, setComposerText] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<RoomChatMessage | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [attachmentLabel, setAttachmentLabel] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Group Modal (Teachers / Admins)
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupClass, setGroupClass] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [groupType, setGroupType] = useState<ChatRoomType>("CLASS_GROUP");
  const [creatingGroup, setCreatingGroup] = useState(false);

  const messagesScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const isStaffOrAdmin = user?.role !== "STUDENT";

  // Poll rooms & directory every 3 seconds
  const fetchRoomsAndDir = useCallback(async () => {
    if (!school || !user) return null;
    const [rooms, directory] = await Promise.all([
      api.listChatRooms({
        schoolId: school.id,
        userId: user.id,
        role: user.role,
        className: user.className,
      }),
      api.listChatDirectory(school.id),
    ]);
    return { rooms, directory };
  }, [school, user]);

  const { data: roomBundle, refresh: refreshRooms } = useRealtimeSync(
    fetchRoomsAndDir,
    [school?.id, user?.id],
    3000
  );

  const allRooms: ChatRoom[] = roomBundle?.rooms || [];
  const directory: User[] = (roomBundle?.directory || []).filter(
    (u) => u.id !== user?.id
  );

  const groupRooms = allRooms.filter((r) => r.type !== "DIRECT");
  const dmRooms = allRooms.filter((r) => r.type === "DIRECT");

  useEffect(() => {
    if (isWide && !selectedRoomId && allRooms.length > 0) {
      setSelectedRoomId(allRooms[0].id);
    }
  }, [isWide, selectedRoomId, allRooms]);

  const activeRoom =
    allRooms.find((r) => r.id === selectedRoomId) || null;

  // Poll messages in active room every 3 seconds
  const fetchRoomMessages = useCallback(async () => {
    if (!selectedRoomId || !user) return [];
    return api.listChatMessages(selectedRoomId, user.id);
  }, [selectedRoomId, user]);

  const { data: messagesData, refresh: refreshMessages } = useRealtimeSync(
    fetchRoomMessages,
    [selectedRoomId, user?.id],
    3000
  );

  const messages: RoomChatMessage[] = messagesData || [];
  const pinnedMessages = messages.filter((m) => m.isPinned);

  const filteredContacts = directory.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.identifier.toLowerCase().includes(q) ||
      (u.className || "").toLowerCase().includes(q)
    );
  });

  const filteredGroups = groupRooms.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      (r.description || "").toLowerCase().includes(q)
    );
  });

  const handleStartDirectChat = async (peer: User) => {
    if (!school || !user) return;
    const room = await api.createOrOpenChatRoom({
      schoolId: school.id,
      type: "DIRECT",
      name: peer.name,
      createdById: user.id,
      dmParticipantA: user.id,
      dmParticipantB: peer.id,
    });
    setLeftTab("DM");
    setSelectedRoomId(room.id);
    await refreshRooms();
  };

  const handleCreateGroup = async () => {
    if (!school || !user || !groupTitle.trim()) return;
    setCreatingGroup(true);
    try {
      const created = await api.createOrOpenChatRoom({
        schoolId: school.id,
        type: groupType,
        name: groupTitle.trim(),
        description: groupDesc.trim() || undefined,
        className: groupClass.trim() || undefined,
        createdById: user.id,
      });
      setGroupModalOpen(false);
      setGroupTitle("");
      setGroupClass("");
      setGroupDesc("");
      setLeftTab("GRUP");
      setSelectedRoomId(created.id);
      await refreshRooms();
    } finally {
      setCreatingGroup(false);
    }
  };

  const handlePickChatPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.45,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const uri = await ensureDataUriImage(
          asset.uri,
          asset.base64,
          asset.mimeType,
          720,
          0.62
        );
        if (uri) {
          setPhotoPreview(uri);
        } else {
          setNotice("Gagal memproses foto lampiran ke format cloud Base64.");
        }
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

  const handleSendMessage = async () => {
    if (!activeRoom || !user || sending) return;
    if (!composerText.trim() && !photoPreview && !attachmentLabel) return;

    setSending(true);
    try {
      await api.sendChatMessage({
        roomId: activeRoom.id,
        schoolId: school?.id ?? null,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        content:
          composerText.trim() ||
          (attachmentLabel
            ? `Lampiran Dokumen: ${attachmentLabel}`
            : "Mengirim foto"),
        attachmentUrl: photoPreview || undefined,
        attachmentName: attachmentLabel || undefined,
        replyToId: replyTarget?.id || undefined,
        replyToSender: replyTarget?.senderName || undefined,
        replyToPreview: replyTarget?.content.slice(0, 90) || undefined,
      });
      setComposerText("");
      setReplyTarget(null);
      setPhotoPreview(null);
      setAttachmentLabel(null);
      await Promise.all([refreshMessages(), refreshRooms()]);
      setTimeout(() => {
        messagesScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (e) {
      setNotice((e as Error).message || "Gagal mengirim pesan.");
    } finally {
      setSending(false);
    }
  };

  const handleTogglePin = async (msg: RoomChatMessage) => {
    try {
      await api.togglePinChatMessage(msg.id);
      await refreshMessages();
    } catch {
      // ignore
    }
  };

  const handleDeleteMsg = async (msg: RoomChatMessage) => {
    try {
      await api.deleteChatMessage(msg.id);
      await Promise.all([refreshMessages(), refreshRooms()]);
    } catch {
      // ignore
    }
  };

  const roomBadgeStyle = (type: ChatRoomType) => {
    if (type === "SCHOOL_FORUM")
      return { bg: "#ECFDF5", text: "#065F46", label: "Forum Sekolah" };
    if (type === "CLASS_GROUP")
      return { bg: "#FEF3C7", text: "#B45309", label: "Grup Kelas" };
    if (type === "STAFF_ROOM")
      return { bg: "#EFF6FF", text: "#1D4ED8", label: "Guru & Kepsek" };
    if (type === "CROSS_NAGARI")
      return { bg: "#FEF2F2", text: "#991B1B", label: "Lintas Nagari" };
    return { bg: "#F1F5F9", text: "#334155", label: "DM" };
  };

  const LeftSidebarPanel = (
    <View
      className={`bg-white rounded-3xl border border-slate-200 overflow-hidden ${
        isWide ? "w-[340px]" : "flex-1"
      }`}
    >
      {/* Header & Search */}
      <View className="p-4 border-b border-slate-200 bg-emerald-edukoto">
        <View className="flex-row items-center justify-between mb-2.5">
          <View className="flex-1">
            <Text className="text-white font-extrabold text-base">
              Ruang Chat & Diskusi
            </Text>
            <Text className="text-emerald-100 text-[11px]">
              Sinkron Real-Time 3 dtk · WhatsApp + Classroom
            </Text>
          </View>
          {isStaffOrAdmin && (
            <Pressable
              onPress={() => setGroupModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-songket-gold flex-row items-center gap-1"
            >
              <Plus size={13} color="#FFFFFF" />
              <Text className="text-white text-[11px] font-bold">Grup</Text>
            </Pressable>
          )}
        </View>

        <View className="flex-row bg-black/20 p-1 rounded-xl mb-2.5">
          <Pressable
            onPress={() => setLeftTab("GRUP")}
            className={`flex-1 py-1.5 rounded-lg items-center flex-row justify-center gap-1 ${
              leftTab === "GRUP" ? "bg-white" : ""
            }`}
          >
            <Users
              size={13}
              color={leftTab === "GRUP" ? "#065F46" : "#D1FAE5"}
            />
            <Text
              className={`text-xs font-bold ${
                leftTab === "GRUP" ? "text-emerald-edukoto" : "text-emerald-100"
              }`}
            >
              Grup & Forum ({groupRooms.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setLeftTab("DM")}
            className={`flex-1 py-1.5 rounded-lg items-center flex-row justify-center gap-1 ${
              leftTab === "DM" ? "bg-white" : ""
            }`}
          >
            <MessageSquare
              size={13}
              color={leftTab === "DM" ? "#065F46" : "#D1FAE5"}
            />
            <Text
              className={`text-xs font-bold ${
                leftTab === "DM" ? "text-emerald-edukoto" : "text-emerald-100"
              }`}
            >
              Pesan Langsung ({dmRooms.length})
            </Text>
          </Pressable>
        </View>

        <View className="flex-row items-center bg-white/95 rounded-xl px-3">
          <Search size={14} color="#64748B" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              leftTab === "GRUP"
                ? "Cari forum atau grup kelas..."
                : "Cari guru, kepsek, siswa, atau KKN..."
            }
            className="flex-1 py-2 px-2 text-xs text-slate-900"
          />
        </View>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {leftTab === "GRUP" ? (
          <View className="p-3 gap-2">
            {filteredGroups.map((room) => {
              const active = room.id === activeRoom?.id;
              const badge = roomBadgeStyle(room.type);
              return (
                <Pressable
                  key={room.id}
                  onPress={() => setSelectedRoomId(room.id)}
                  className={`p-3 rounded-2xl border ${
                    active
                      ? "bg-emerald-soft border-emerald-edukoto"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <View className="flex-row items-center justify-between gap-2">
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
                    {room.unreadCount > 0 && (
                      <View className="px-2 py-0.5 rounded-full bg-danger-red">
                        <Text className="text-white text-[10px] font-extrabold">
                          {room.unreadCount}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    className="text-slate-900 font-bold text-sm mt-1.5"
                    numberOfLines={1}
                  >
                    {room.name}
                  </Text>
                  <Text
                    className="text-slate-500 text-xs mt-0.5"
                    numberOfLines={1}
                  >
                    {room.lastMessage
                      ? `${room.lastMessage.senderName}: ${room.lastMessage.content}`
                      : room.description || "Belum ada pesan"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View className="p-3 gap-2">
            {dmRooms.length > 0 && (
              <View className="mb-2">
                <Text className="text-slate-500 text-[10px] font-extrabold uppercase px-1 mb-1.5">
                  Percakapan Aktif
                </Text>
                <View className="gap-1.5">
                  {dmRooms.map((room) => {
                    const active = room.id === activeRoom?.id;
                    return (
                      <Pressable
                        key={room.id}
                        onPress={() => setSelectedRoomId(room.id)}
                        className={`p-3 rounded-2xl border flex-row items-center justify-between ${
                          active
                            ? "bg-emerald-soft border-emerald-edukoto"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <View className="flex-1 mr-2">
                          <Text
                            className="text-slate-900 font-bold text-xs"
                            numberOfLines={1}
                          >
                            {room.name}
                          </Text>
                          <Text
                            className="text-slate-500 text-[11px] mt-0.5"
                            numberOfLines={1}
                          >
                            {room.lastMessage?.content || "Ketuk untuk menyapa"}
                          </Text>
                        </View>
                        {room.unreadCount > 0 && (
                          <View className="px-2 py-0.5 rounded-full bg-emerald-edukoto">
                            <Text className="text-white text-[10px] font-bold">
                              {room.unreadCount}
                            </Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <Text className="text-slate-500 text-[10px] font-extrabold uppercase px-1 mb-1">
              Direktori Warga Sekolah ({filteredContacts.length})
            </Text>
            {filteredContacts.map((contact) => {
              const roleMeta = ROLE_META[contact.role];
              return (
                <Pressable
                  key={contact.id}
                  onPress={() => handleStartDirectChat(contact)}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-center justify-between gap-2"
                >
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-slate-900 font-bold text-xs">
                        {contact.name}
                      </Text>
                      <View className="px-1.5 py-0.5 rounded-full bg-emerald-soft">
                        <Text className="text-emerald-edukoto text-[9px] font-bold">
                          {roleMeta.shortLabel}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-slate-500 text-[10px] mt-0.5">
                      {contact.className || contact.identifier}
                    </Text>
                  </View>
                  <View className="p-1.5 rounded-xl bg-emerald-edukoto">
                    <UserPlus size={13} color="#FFFFFF" />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );

  const ConversationPanel = activeRoom ? (
    <View className="flex-1 bg-white rounded-3xl border border-slate-200 overflow-hidden">
      {/* Room Header */}
      <View className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2.5 flex-1">
          {!isWide && (
            <Pressable
              onPress={() => setSelectedRoomId("")}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300"
            >
              <Text className="text-slate-700 text-xs font-bold">← Daftar</Text>
            </Pressable>
          )}
          <View className="flex-1">
            <Text className="text-slate-900 font-extrabold text-sm" numberOfLines={1}>
              {activeRoom.name}
            </Text>
            <Text className="text-slate-500 text-[11px]" numberOfLines={1}>
              {activeRoom.description || "Saluran diskusi sekolah terenkripsi"}
            </Text>
          </View>
        </View>
        <View className="px-2.5 py-1 rounded-full bg-emerald-soft border border-emerald-200">
          <Text className="text-emerald-edukoto text-[10px] font-bold">
            Live 3 dtk
          </Text>
        </View>
      </View>

      {/* Pinned Messages Banner */}
      {pinnedMessages.length > 0 && (
        <View className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex-row items-center gap-2">
          <Pin size={13} color="#B45309" />
          <Text className="text-amber-900 text-xs flex-1" numberOfLines={1}>
            <Text className="font-bold">Disematkan ({pinnedMessages[pinnedMessages.length - 1].senderName}): </Text>
            {pinnedMessages[pinnedMessages.length - 1].content}
          </Text>
        </View>
      )}

      {/* Messages List */}
      <ScrollView
        ref={messagesScrollRef as React.RefObject<never>}
        className="flex-1 p-4 bg-[#EFEAE2]"
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 ? (
          <View className="py-12 items-center">
            <MessageSquare size={32} color="#64748B" />
            <Text className="text-slate-700 font-bold text-sm mt-2">
              Belum ada pesan di ruang ini
            </Text>
            <Text className="text-slate-500 text-xs text-center mt-1">
              Mulai diskusi kelas, kirim pengumuman, atau sapa rekan sekolah Anda.
            </Text>
          </View>
        ) : (
          <View className="gap-2.5 pb-4">
            {messages.map((msg) => {
              const isMine = msg.senderId === user?.id;
              const canDelete = isMine || isStaffOrAdmin;
              const roleMeta = ROLE_META[msg.senderRole] || ROLE_META.STUDENT;
              const isReadByOthers = msg.readBy.length > 1;
              return (
                <View
                  key={msg.id}
                  className={`max-w-[85%] rounded-2xl p-3 border ${
                    isMine
                      ? "self-end bg-emerald-edukoto border-emerald-800"
                      : "self-start bg-white border-slate-200"
                  }`}
                >
                  <View className="flex-row items-center justify-between gap-2 mb-1">
                    <Text
                      className={`text-[11px] font-extrabold ${
                        isMine ? "text-amber-300" : "text-emerald-edukoto"
                      }`}
                    >
                      {msg.senderName} · {roleMeta.shortLabel}
                    </Text>
                    {msg.isPinned && <Pin size={11} color="#FBBF24" />}
                  </View>

                  {msg.replyToPreview && (
                    <View
                      className={`p-2 rounded-xl mb-1.5 border-l-4 ${
                        isMine
                          ? "bg-black/20 border-amber-300"
                          : "bg-slate-100 border-emerald-600"
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold ${
                          isMine ? "text-amber-200" : "text-emerald-800"
                        }`}
                      >
                        Membalas {msg.replyToSender}
                      </Text>
                      <Text
                        className={`text-[11px] ${
                          isMine ? "text-emerald-100" : "text-slate-600"
                        }`}
                        numberOfLines={2}
                      >
                        {msg.replyToPreview}
                      </Text>
                    </View>
                  )}

                  {msg.attachmentUrl && (
                    <Image
                      source={{ uri: msg.attachmentUrl }}
                      className="w-56 h-36 rounded-xl mb-2"
                      resizeMode="cover"
                    />
                  )}

                  {msg.attachmentName && (
                    <View className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/10 mb-1.5">
                      <Paperclip
                        size={12}
                        color={isMine ? "#FDE68A" : "#065F46"}
                      />
                      <Text
                        className={`text-[11px] font-semibold ${
                          isMine ? "text-white" : "text-slate-700"
                        }`}
                      >
                        {msg.attachmentName}
                      </Text>
                    </View>
                  )}

                  <Text
                    className={`text-xs leading-relaxed ${
                      isMine ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {msg.content}
                  </Text>

                  <View className="flex-row items-center justify-between gap-3 mt-1.5">
                    <View className="flex-row items-center gap-2">
                      <Pressable onPress={() => setReplyTarget(msg)}>
                        <Reply
                          size={12}
                          color={isMine ? "#A7F3D0" : "#64748B"}
                        />
                      </Pressable>
                      {isStaffOrAdmin && (
                        <Pressable onPress={() => handleTogglePin(msg)}>
                          <Pin
                            size={12}
                            color={
                              msg.isPinned
                                ? "#FBBF24"
                                : isMine
                                ? "#A7F3D0"
                                : "#64748B"
                            }
                          />
                        </Pressable>
                      )}
                      {canDelete && (
                        <Pressable onPress={() => handleDeleteMsg(msg)}>
                          <Trash2
                            size={12}
                            color={isMine ? "#FECACA" : "#DC2626"}
                          />
                        </Pressable>
                      )}
                    </View>
                    <View className="flex-row items-center gap-1">
                      <Text
                        className={`text-[10px] ${
                          isMine ? "text-emerald-100" : "text-slate-400"
                        }`}
                      >
                        {formatWibClock(msg.createdAt)}
                      </Text>
                      {isMine && (
                        <CheckCheck
                          size={13}
                          color={isReadByOthers ? "#6EE7B7" : "#D1FAE5"}
                        />
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Reply & Attachment Preview */}
      {(replyTarget || photoPreview || attachmentLabel || notice) && (
        <View className="px-4 py-2 bg-slate-100 border-t border-slate-200 gap-1.5">
          {notice && (
            <Text className="text-danger-red text-xs font-bold">{notice}</Text>
          )}
          {replyTarget && (
            <View className="flex-row items-center justify-between bg-white px-3 py-1.5 rounded-xl border-l-4 border-emerald-edukoto">
              <View className="flex-1 mr-2">
                <Text className="text-emerald-edukoto text-[10px] font-bold">
                  Membalas {replyTarget.senderName}
                </Text>
                <Text className="text-slate-600 text-xs" numberOfLines={1}>
                  {replyTarget.content}
                </Text>
              </View>
              <Pressable onPress={() => setReplyTarget(null)}>
                <X size={14} color="#64748B" />
              </Pressable>
            </View>
          )}
          {photoPreview && (
            <View className="flex-row items-center gap-2">
              <Image
                source={{ uri: photoPreview }}
                className="w-12 h-12 rounded-lg"
                resizeMode="cover"
              />
              <Text className="text-slate-600 text-xs flex-1">
                Foto siap dikirim
              </Text>
              <Pressable onPress={() => setPhotoPreview(null)}>
                <X size={14} color="#DC2626" />
              </Pressable>
            </View>
          )}
          {attachmentLabel && (
            <View className="flex-row items-center justify-between bg-white px-2.5 py-1 rounded-lg">
              <Text className="text-slate-700 text-xs">
                Lampiran: {attachmentLabel}
              </Text>
              <Pressable onPress={() => setAttachmentLabel(null)}>
                <X size={14} color="#DC2626" />
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Composer */}
      <View className="p-3 bg-white border-t border-slate-200 flex-row items-center gap-2">
        <Pressable
          onPress={handlePickChatPhoto}
          className="p-2.5 rounded-xl bg-slate-100"
          accessibilityLabel="Lampirkan Foto"
        >
          <ImageIcon size={17} color="#065F46" />
        </Pressable>
        <Pressable
          onPress={handlePickDocument}
          className="p-2.5 rounded-xl bg-slate-100"
          accessibilityLabel="Lampirkan Dokumen"
        >
          <Paperclip size={17} color="#B45309" />
        </Pressable>
        <TextInput
          value={composerText}
          onChangeText={setComposerText}
          placeholder="Tulis pesan diskusi atau pengumuman..."
          onSubmitEditing={handleSendMessage}
          className="flex-1 bg-slate-100 rounded-2xl px-3.5 py-2.5 text-xs text-slate-900"
        />
        <Pressable
          onPress={handleSendMessage}
          disabled={sending}
          className="p-3 rounded-2xl bg-emerald-edukoto"
        >
          <Send size={16} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  ) : (
    <View className="flex-1 bg-white rounded-3xl border border-slate-200 items-center justify-center p-8">
      <MessageSquare size={42} color="#065F46" />
      <Text className="text-slate-900 font-bold text-base mt-3">
        Pilih Forum atau Kontak
      </Text>
      <Text className="text-slate-500 text-xs text-center mt-1">
        Hubungi Guru, Kepala Sekolah, Siswa, atau Tim KKN UGM Kecamatan IV Koto secara real-time.
      </Text>
    </View>
  );

  return (
    <View
      style={{ padding: isWide ? 20 : 12 }}
      className="flex-1 bg-transparent"
    >
      {isWide ? (
        <View className="flex-1 flex-row gap-4">
          {LeftSidebarPanel}
          {ConversationPanel}
        </View>
      ) : activeRoom ? (
        ConversationPanel
      ) : (
        LeftSidebarPanel
      )}

      {/* Modal Buat Grup Baru */}
      <Modal
        visible={groupModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setGroupModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <Text className="text-slate-900 font-extrabold text-base">
                Buat Grup / Forum Diskusi Baru
              </Text>
              <Pressable
                onPress={() => setGroupModalOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={16} color="#334155" />
              </Pressable>
            </View>

            <View className="mt-3 gap-2.5">
              <View className="flex-row gap-1.5">
                {(
                  [
                    { id: "CLASS_GROUP", label: "Grup Kelas" },
                    { id: "SCHOOL_FORUM", label: "Forum Sekolah" },
                    { id: "STAFF_ROOM", label: "Ruang Guru" },
                  ] as { id: ChatRoomType; label: string }[]
                ).map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => setGroupType(t.id)}
                    className={`flex-1 py-2 rounded-xl border items-center ${
                      groupType === t.id
                        ? "bg-emerald-edukoto border-emerald-edukoto"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        groupType === t.id ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                value={groupTitle}
                onChangeText={setGroupTitle}
                placeholder="Nama Grup (contoh: Matematika Kelas 6A)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
              />
              <TextInput
                value={groupClass}
                onChangeText={setGroupClass}
                placeholder="Kelas Target (opsional, misal: 6A / X IPA 1)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
              />
              <TextInput
                value={groupDesc}
                onChangeText={setGroupDesc}
                placeholder="Deskripsi topik diskusi..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
              />

              <Pressable
                onPress={handleCreateGroup}
                disabled={creatingGroup}
                className="mt-1 py-3 rounded-xl bg-emerald-edukoto items-center"
              >
                <Text className="text-white text-xs font-extrabold">
                  {creatingGroup ? "Menyimpan..." : "Buat & Buka Grup"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

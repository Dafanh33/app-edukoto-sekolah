import {
  Bot,
  HeartHandshake,
  Send,
  Sparkles,
  User as UserIcon,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { ChatMessage } from "@/types";

const QUICK_PROMPTS = {
  belajar: [
    "Bantu aku memahami penjumlahan pecahan langkah demi langkah",
    "Jelaskan Hukum II Newton dengan contoh sederhana",
    "Bagaimana cara menyusun paragraf deskripsi yang baik?",
  ],
  konseling: [
    "Aku sering diejek di kelas, apa yang harus kulakukan?",
    "Bagaimana cara melapor bullying tanpa ketahuan namaku?",
    "Temanku dikucilkan di grup chat, bagaimana cara membantunya?",
  ],
};

export default function EduBotScreen() {
  const { user, school } = useAuth();
  const [mode, setMode] = useState<"belajar" | "konseling">("belajar");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [providerBadge, setProviderBadge] = useState<string>("Siap Membantu");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      role: "assistant",
      mode: "belajar",
      timestamp: new Date().toTimeString().slice(0, 5),
      text: `Assalamu'alaikum ${user?.name || ""}! Saya **EduBot IV Koto** untuk jenjang ${school?.level || "Sekolah"} (${user?.className || school?.shortName}). Pilih mode Belajar atau Konseling di atas, lalu tanyakan apa saja!`,
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: "user",
      mode,
      timestamp: new Date().toTimeString().slice(0, 5),
      text: content,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    try {
      const res = await api.chatEduBot({
        message: content,
        mode,
        schoolName: `${school?.name || "Sekolah Kecamatan IV Koto"}${
          user?.className ? ` (${user.className})` : ""
        }`,
        schoolLevel: school?.level || "UMUM",
        history: messages,
      });
      setProviderBadge(
        res.provider === "gemini"
          ? "Terhubung ke Gemini AI"
          : "Asisten EduBot Lokal Aktif"
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: "assistant",
          mode,
          timestamp: new Date().toTimeString().slice(0, 5),
          text: res.reply,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-paper-white"
    >
      <View className="flex-1 max-w-4xl w-full self-center p-4">
        {/* Header & Mode Switch */}
        <View className="bg-white rounded-3xl p-4 border border-slate-200 mb-3">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center gap-2.5">
              <View className="w-10 h-10 rounded-2xl bg-emerald-edukoto items-center justify-center">
                <Bot size={20} color="#FDE68A" />
              </View>
              <View>
                <Text className="text-slate-900 font-extrabold text-base">
                  EduBot IV Koto
                </Text>
                <Text className="text-slate-500 text-xs">
                  {providerBadge} • {school?.shortName}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row bg-slate-100 p-1 rounded-2xl">
            <Pressable
              onPress={() => setMode("belajar")}
              className={`flex-1 py-2 px-3 rounded-xl flex-row items-center justify-center gap-1.5 ${
                mode === "belajar" ? "bg-emerald-edukoto" : ""
              }`}
            >
              <Sparkles
                size={14}
                color={mode === "belajar" ? "#FFFFFF" : "#475569"}
              />
              <Text
                className={`text-xs font-bold ${
                  mode === "belajar" ? "text-white" : "text-slate-600"
                }`}
              >
                Tutor Belajar Bertahap
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode("konseling")}
              className={`flex-1 py-2 px-3 rounded-xl flex-row items-center justify-center gap-1.5 ${
                mode === "konseling" ? "bg-danger-red" : ""
              }`}
            >
              <HeartHandshake
                size={14}
                color={mode === "konseling" ? "#FFFFFF" : "#475569"}
              />
              <Text
                className={`text-xs font-bold ${
                  mode === "konseling" ? "text-white" : "text-slate-600"
                }`}
              >
                Konseling & Anti-Bullying
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Quick Prompt Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="max-h-11 mb-3"
        >
          <View className="flex-row gap-2 items-center">
            {QUICK_PROMPTS[mode].map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => sendMessage(prompt)}
                className="px-3 py-2 rounded-full bg-white border border-slate-200"
              >
                <Text className="text-slate-700 text-xs font-medium">
                  {prompt}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {/* Chat History */}
        <ScrollView
          className="flex-1 bg-white rounded-3xl p-4 border border-slate-200 mb-3"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-3 pb-4">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <View
                  key={msg.id}
                  className={`flex-row gap-2.5 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <View className="w-8 h-8 rounded-full bg-emerald-soft border border-emerald-300 items-center justify-center">
                      <Bot size={15} color="#065F46" />
                    </View>
                  )}
                  <View
                    className={`max-w-[82%] p-3.5 rounded-2xl ${
                      isUser
                        ? "bg-emerald-edukoto"
                        : "bg-slate-50 border border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-xs leading-relaxed ${
                        isUser ? "text-white" : "text-slate-800"
                      }`}
                    >
                      {msg.text}
                    </Text>
                    <Text
                      className={`text-[10px] mt-1 ${
                        isUser ? "text-emerald-200" : "text-slate-400"
                      }`}
                    >
                      {msg.timestamp}
                    </Text>
                  </View>
                  {isUser && (
                    <View className="w-8 h-8 rounded-full bg-amber-100 items-center justify-center">
                      <UserIcon size={15} color="#B45309" />
                    </View>
                  )}
                </View>
              );
            })}
            {loading && (
              <View className="flex-row items-center gap-2 p-2">
                <ActivityIndicator size="small" color="#065F46" />
                <Text className="text-slate-500 text-xs">
                  EduBot sedang menyusun bimbingan...
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Message Input */}
        <View className="flex-row items-center gap-2 bg-white rounded-2xl p-2 border border-slate-200">
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={
              mode === "belajar"
                ? "Tanyakan materi pelajaran atau soal yang ingin dipahami..."
                : "Ceritakan masalahmu dengan aman di sini..."
            }
            placeholderTextColor="#94A3B8"
            onSubmitEditing={() => sendMessage()}
            className="flex-1 px-3 py-2 text-sm text-slate-900"
          />
          <Pressable
            onPress={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="p-3 rounded-xl bg-emerald-edukoto"
          >
            <Send size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

import { usePathname, useRouter } from "expo-router";
import {
  type LucideIcon,
  BookOpen,
  Bot,
  Building2,
  CalendarClock,
  Camera,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  PlayCircle,
  Settings,
  ShieldAlert,
  Video,
  Wifi,
  X,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LiveTopBar } from "@/components/LiveTopBar";
import { MediaBackground } from "@/components/MediaBackground";
import { MinangkabauBatikPattern } from "@/components/MinangkabauBatikPattern";
import { OtaUpdateBanner } from "@/components/OtaUpdateBanner";
import { SchoolLogo } from "@/components/SchoolLogo";
import { COLORS, ROLE_META } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface NavItem {
  key: string;
  label: string;
  shortLabel: string;
  href: string;
  icon: LucideIcon;
  accent?: string;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    key: "index",
    label: "Beranda Utama",
    shortLabel: "Beranda",
    href: "/(app)",
    icon: Home,
  },
  {
    key: "attendance",
    label: "Absensi Wajah AI",
    shortLabel: "Absensi",
    href: "/(app)/attendance",
    icon: Camera,
  },
  {
    key: "elearning",
    label: "Ruang Kelas Digital",
    shortLabel: "Kelas",
    href: "/(app)/elearning",
    icon: BookOpen,
  },
  {
    key: "daily-log",
    label: "Jurnal Harian Siswa",
    shortLabel: "Jurnal",
    href: "/(app)/daily-log",
    icon: CalendarClock,
  },
  {
    key: "chat",
    label: "Ruang Chat & Diskusi",
    shortLabel: "Chat",
    href: "/(app)/chat",
    icon: MessageSquare,
  },
  {
    key: "meeting",
    label: "EduMeet (Video Call)",
    shortLabel: "EduMeet",
    href: "/(app)/meeting",
    icon: Video,
  },
  {
    key: "bullying",
    label: "Safe-School Anti-Bullying",
    shortLabel: "Lapor Aman",
    href: "/(app)/bullying",
    icon: ShieldAlert,
    accent: COLORS.danger,
  },
  {
    key: "panduan-video",
    label: "Panduan & Video Demo",
    shortLabel: "Panduan",
    href: "/(app)/panduan-video",
    icon: PlayCircle,
  },
  {
    key: "edubot",
    label: "EduBot IV Koto (AI)",
    shortLabel: "EduBot AI",
    href: "/(app)/edubot",
    icon: Bot,
  },
  {
    key: "admin",
    label: "Panel Admin & Profil",
    shortLabel: "Admin",
    href: "/(app)/admin",
    icon: Settings,
  },
];

const MOBILE_PRIMARY_KEYS = [
  "index",
  "attendance",
  "elearning",
  "chat",
  "bullying",
];

export function AdaptiveShell({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { user, school, schools, switchSchoolContext, logout } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [shimmerTick, setShimmerTick] = useState(0);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !school) return;
    let active = true;
    const syncUnread = async () => {
      try {
        const rooms = await api.listChatRooms({
          schoolId: school.id,
          userId: user.id,
          role: user.role,
          className: user.className,
        });
        if (!active) return;
        const total = rooms.reduce((sum, r) => sum + (r.unreadCount || 0), 0);
        setChatUnreadCount(total);
      } catch {
        // silent
      }
    };
    syncUnread();
    const t = setInterval(syncUnread, 6000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [user, school]);

  const isTabletOrDesktop = width >= 768;
  const isDesktop = width >= 1100;
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isStudent = user?.role === "STUDENT";
  const visibleNavItems = isStudent
    ? ALL_NAV_ITEMS.filter((i) => i.key !== "admin")
    : ALL_NAV_ITEMS;

  const activeKey = (() => {
    if (pathname === "/" || pathname === "/(app)" || pathname === "/(app)/index")
      return "index";
    const seg = pathname.split("/").filter(Boolean).pop() || "index";
    return seg;
  })();

  const roleMeta = user ? ROLE_META[user.role] : ROLE_META.STUDENT;

  const navigateTo = (href: string) => {
    setMoreOpen(false);
    setShimmerTick((t) => t + 1);
    router.push(href as never);
  };

  const handleLogout = async () => {
    setMoreOpen(false);
    await logout();
    router.replace("/login");
  };

  const SchoolSwitcherModal = (
    <Modal
      visible={switcherOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setSwitcherOpen(false)}
    >
      <View className="flex-1 bg-black/50 justify-center p-4">
        <View className="bg-white rounded-3xl p-5 max-w-md w-full self-center max-h-[80%]">
          <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
            <Text className="text-slate-900 font-bold text-base">
              Pindah Sekolah (Super Admin)
            </Text>
            <Pressable
              onPress={() => setSwitcherOpen(false)}
              className="p-2 rounded-full bg-slate-100"
            >
              <X size={16} color="#334155" />
            </Pressable>
          </View>
          <ScrollView className="mt-3">
            {schools.map((s) => (
              <Pressable
                key={s.id}
                onPress={async () => {
                  await switchSchoolContext(s.id);
                  setSwitcherOpen(false);
                }}
                className={`p-3 rounded-2xl mb-2 border flex-row items-center gap-3 ${
                  s.id === school?.id
                    ? "bg-emerald-soft border-emerald-edukoto"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <SchoolLogo logoUrl={s.logoUrl} size={36} />
                <View className="flex-1">
                  <Text className="text-slate-900 font-bold text-xs">
                    {s.name}
                  </Text>
                  <Text className="text-slate-500 text-[11px]">{s.nagari}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (isTabletOrDesktop) {
    return (
      <View className="flex-1 flex-row bg-paper-white">
        {/* Persistent Emerald Sidebar with Interactive Minangkabau Batik Pattern */}
        <View
          style={{ width: isDesktop ? 272 : 232, paddingTop: insets.top + 12 }}
          className="bg-emerald-edukoto border-r border-emerald-900/40 justify-between relative overflow-hidden"
        >
          <MinangkabauBatikPattern
            variant="dark"
            opacity={0.11}
            shimmerTrigger={shimmerTick}
          />

          <View className="flex-1 z-10">
            <View className="px-4 pb-4 border-b border-white/15">
              <View className="flex-row items-center gap-3">
                <SchoolLogo logoUrl={school?.logoUrl} size={46} />
                <View className="flex-1">
                  <Text
                    className="text-white font-bold text-base leading-tight"
                    numberOfLines={1}
                  >
                    EduKoto
                  </Text>
                  <Text
                    className="text-amber-300 text-xs font-semibold"
                    numberOfLines={1}
                  >
                    {school?.shortName || "Kec. IV Koto"}
                  </Text>
                  <Text
                    className="text-emerald-100/80 text-[11px]"
                    numberOfLines={1}
                  >
                    {school?.nagari || "Kabupaten Agam"}
                  </Text>
                </View>
              </View>

              {isSuperAdmin && (
                <Pressable
                  onPress={() => setSwitcherOpen(true)}
                  className="mt-2.5 py-1.5 px-2.5 rounded-xl bg-white/15 border border-amber-300/40 flex-row items-center justify-between"
                >
                  <View className="flex-row items-center gap-1.5">
                    <Building2 size={13} color="#FDE68A" />
                    <Text className="text-amber-200 text-[11px] font-bold">
                      Ganti Sekolah ({schools.length})
                    </Text>
                  </View>
                  <ChevronRight size={13} color="#FDE68A" />
                </Pressable>
              )}

              <View className="flex-row h-1 rounded-full overflow-hidden mt-3">
                <View className="flex-1 bg-slate-900" />
                <View className="flex-1 bg-marawa-red" />
                <View className="flex-1 bg-amber-400" />
              </View>
            </View>

            <ScrollView
              className="flex-1 px-3 py-3"
              showsVerticalScrollIndicator={false}
            >
              <Text className="text-emerald-200/70 text-[10px] font-bold uppercase tracking-wider px-2 mb-2">
                Modul Terpadu IV Koto
              </Text>
              {visibleNavItems.map((item) => {
                const active = activeKey === item.key;
                const Icon = item.icon;
                const isDanger = item.key === "bullying";
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => navigateTo(item.href)}
                    className={`flex-row items-center gap-3 px-3 py-2.5 rounded-xl mb-1 ${
                      active
                        ? isDanger
                          ? "bg-danger-red"
                          : "bg-white/15 border border-amber-400/40"
                        : "hover:bg-white/10"
                    }`}
                  >
                    <Icon
                      size={18}
                      color={
                        active
                          ? "#FFFFFF"
                          : isDanger
                          ? "#FCA5A5"
                          : "#D1FAE5"
                      }
                    />
                    <Text
                      className={`flex-1 text-sm ${
                        active
                          ? "text-white font-bold"
                          : isDanger
                          ? "text-red-100 font-semibold"
                          : "text-emerald-50 font-medium"
                      }`}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {item.key === "chat" && chatUnreadCount > 0 && (
                      <View className="px-2 py-0.5 rounded-full bg-amber-400">
                        <Text className="text-slate-900 text-[10px] font-extrabold">
                          {chatUnreadCount}
                        </Text>
                      </View>
                    )}
                    {active && <ChevronRight size={14} color="#FDE68A" />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View
            style={{ paddingBottom: insets.bottom + 14 }}
            className="px-4 pt-3 border-t border-white/15 bg-emerald-deep/70 z-10"
          >
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-1 mr-2">
                <Text
                  className="text-white font-semibold text-sm"
                  numberOfLines={1}
                >
                  {user?.name || "Pengguna"}
                </Text>
                <Text className="text-amber-300 text-xs" numberOfLines={1}>
                  {roleMeta.shortLabel} · {user?.identifier}
                </Text>
              </View>
              <Pressable
                onPress={handleLogout}
                className="p-2 rounded-lg bg-white/10"
                accessibilityLabel="Keluar"
              >
                <LogOut size={16} color="#FEE2E2" />
              </Pressable>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Wifi size={12} color="#6EE7B7" />
              <Text className="text-emerald-200 text-[11px]">
                Sinkronisasi Aman & OTA Aktif
              </Text>
            </View>
          </View>
        </View>

        {/* Main Split-View Workspace with LiveTopBar + Optional Custom Dashboard Photo/Video Background */}
        <View className="flex-1 bg-paper-white relative overflow-hidden">
          <MediaBackground
            mediaUrl={school?.dashboardBgUrl}
            mediaType={school?.dashboardBgType}
            scrimColor="rgba(248, 250, 252, 0.88)"
          />
          <LiveTopBar />
          <OtaUpdateBanner />
          <View
            style={{ paddingTop: 10 }}
            className="bg-white/95 border-b border-slate-200 px-6 pb-3 flex-row items-center justify-between relative overflow-hidden"
          >
            <MinangkabauBatikPattern
              variant="light"
              opacity={0.08}
              shimmerTrigger={shimmerTick}
            />
            <View className="flex-row items-center gap-3 z-10">
              <SchoolLogo
                logoUrl={school?.logoUrl}
                size={34}
                roundedClassName="rounded-lg"
              />
              <View className="px-2.5 py-1 rounded-full bg-emerald-soft border border-emerald-200">
                <Text className="text-emerald-edukoto text-xs font-bold">
                  {school?.level} · {school?.code}
                </Text>
              </View>
              <Text
                className="text-slate-900 font-bold text-base"
                numberOfLines={1}
              >
                {school?.name || "EduKoto Portal"}
              </Text>
            </View>
            <View className="flex-row items-center gap-3 z-10">
              <Pressable
                onPress={() => navigateTo("/(app)/bullying")}
                className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-danger-red"
              >
                <ShieldAlert size={14} color="#FFFFFF" />
                <Text className="text-white text-xs font-bold">
                  Lapor Perundungan
                </Text>
              </Pressable>
              <Pressable
                onPress={() => navigateTo("/(app)/edubot")}
                className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300"
              >
                <Bot size={14} color="#B45309" />
                <Text className="text-amber-800 text-xs font-bold">
                  EduBot AI
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="flex-1 z-10">{children}</View>
        </View>
        {SchoolSwitcherModal}
      </View>
    );
  }

  // Mobile Ergonomic Shell with LiveTopBar + Batik Top Header + OTA Banner + Bottom Tabs
  const primaryTabs = visibleNavItems.filter((i) =>
    MOBILE_PRIMARY_KEYS.includes(i.key)
  );

  return (
    <View className="flex-1 bg-paper-white relative">
      <MediaBackground
        mediaUrl={school?.dashboardBgUrl}
        mediaType={school?.dashboardBgType}
        scrimColor="rgba(248, 250, 252, 0.90)"
      />

      <LiveTopBar includeSafeAreaTop />

      {/* Native Mobile Top Header with Interactive Minangkabau Batik Pattern */}
      <View
        style={{ paddingTop: 8 }}
        className="bg-emerald-edukoto px-4 pb-3 relative overflow-hidden"
      >
        <MinangkabauBatikPattern
          variant="dark"
          opacity={0.13}
          shimmerTrigger={shimmerTick}
        />
        <View className="flex-row items-center justify-between z-10">
          <View className="flex-row items-center gap-2.5 flex-1 mr-2">
            <SchoolLogo
              logoUrl={school?.logoUrl}
              size={38}
              roundedClassName="rounded-xl"
            />
            <View className="flex-1">
              <Text
                className="text-white font-bold text-sm leading-tight"
                numberOfLines={1}
              >
                {school?.shortName || "EduKoto IV Koto"}
              </Text>
              <Text
                className="text-amber-300 text-[11px] font-medium"
                numberOfLines={1}
              >
                {user?.name} · {roleMeta.shortLabel}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            {isSuperAdmin && (
              <Pressable
                onPress={() => setSwitcherOpen(true)}
                className="p-2 rounded-xl bg-white/15"
                accessibilityLabel="Ganti Sekolah"
              >
                <Building2 size={16} color="#FDE68A" />
              </Pressable>
            )}
            <Pressable
              onPress={() => navigateTo("/(app)/edubot")}
              className="px-2.5 py-1.5 rounded-full bg-amber-500 flex-row items-center gap-1"
            >
              <Bot size={14} color="#FFFFFF" />
              <Text className="text-white text-[11px] font-bold">AI</Text>
            </Pressable>
            <Pressable
              onPress={() => setMoreOpen(true)}
              className="p-2 rounded-xl bg-white/15"
              accessibilityLabel="Menu Lainnya"
            >
              <Menu size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
        <View className="flex-row h-0.5 rounded-full overflow-hidden mt-2.5 z-10">
          <View className="flex-1 bg-slate-900" />
          <View className="flex-1 bg-marawa-red" />
          <View className="flex-1 bg-amber-400" />
        </View>
      </View>

      <OtaUpdateBanner />

      <View className="flex-1 z-10">{children}</View>

      {/* Bottom Tab Bar */}
      <View
        style={{ paddingBottom: Math.max(insets.bottom, 8) }}
        className="bg-white border-t border-slate-200 pt-2 px-1 flex-row items-center justify-around z-10"
      >
        {primaryTabs.map((item) => {
          const active = activeKey === item.key;
          const Icon = item.icon;
          const isDanger = item.key === "bullying";
          const iconColor = active
            ? isDanger
              ? COLORS.danger
              : COLORS.emerald
            : isDanger
            ? "#EF4444"
            : "#64748B";
          return (
            <Pressable
              key={item.key}
              onPress={() => navigateTo(item.href)}
              className={`items-center justify-center py-1 px-2 rounded-xl relative ${
                active ? (isDanger ? "bg-red-50" : "bg-emerald-soft") : ""
              }`}
            >
              <Icon size={20} color={iconColor} />
              {item.key === "chat" && chatUnreadCount > 0 && (
                <View className="absolute -top-0.5 right-0.5 px-1.5 min-w-[16px] h-4 rounded-full bg-danger-red items-center justify-center">
                  <Text className="text-white text-[9px] font-extrabold">
                    {chatUnreadCount > 9 ? "9+" : chatUnreadCount}
                  </Text>
                </View>
              )}
              <Text
                className={`text-[10px] mt-0.5 ${
                  active
                    ? isDanger
                      ? "text-danger-red font-bold"
                      : "text-emerald-edukoto font-bold"
                    : isDanger
                    ? "text-red-500 font-semibold"
                    : "text-slate-500 font-medium"
                }`}
                numberOfLines={1}
              >
                {item.shortLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Mobile Full Module Drawer */}
      <Modal
        visible={moreOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setMoreOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <View
            style={{ paddingBottom: insets.bottom + 16 }}
            className="bg-white rounded-t-3xl p-5 max-h-[85%]"
          >
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-200">
              <View className="flex-row items-center gap-3">
                <SchoolLogo logoUrl={school?.logoUrl} size={40} />
                <View>
                  <Text className="text-slate-900 font-bold text-base">
                    Menu Lengkap EduKoto
                  </Text>
                  <Text className="text-slate-500 text-xs">{school?.name}</Text>
                </View>
              </View>
              <Pressable
                onPress={() => setMoreOpen(false)}
                className="p-2 rounded-full bg-slate-100"
              >
                <X size={18} color="#334155" />
              </Pressable>
            </View>

            <ScrollView className="mt-3" showsVerticalScrollIndicator={false}>
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeKey === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => navigateTo(item.href)}
                    className={`flex-row items-center gap-3 p-3.5 rounded-2xl mb-2 border ${
                      active
                        ? "bg-emerald-soft border-emerald-300"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <View
                      className={`w-10 h-10 rounded-xl items-center justify-center ${
                        item.key === "bullying"
                          ? "bg-red-100"
                          : active
                          ? "bg-emerald-edukoto"
                          : "bg-white border border-slate-200"
                      }`}
                    >
                      <Icon
                        size={19}
                        color={
                          item.key === "bullying"
                            ? COLORS.danger
                            : active
                            ? "#FFFFFF"
                            : COLORS.emerald
                        }
                      />
                    </View>
                    <Text className="text-slate-900 font-bold text-sm flex-1">
                      {item.label}
                    </Text>
                    {item.key === "chat" && chatUnreadCount > 0 && (
                      <View className="px-2 py-0.5 rounded-full bg-danger-red">
                        <Text className="text-white text-[10px] font-extrabold">
                          {chatUnreadCount}
                        </Text>
                      </View>
                    )}
                    <ChevronRight size={16} color="#94A3B8" />
                  </Pressable>
                );
              })}

              <Pressable
                onPress={handleLogout}
                className="flex-row items-center justify-center gap-2 p-3.5 rounded-2xl bg-red-50 border border-red-200 mt-2"
              >
                <LogOut size={18} color="#DC2626" />
                <Text className="text-danger-red font-bold text-sm">
                  Keluar / Ganti Sekolah & Akun
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
      {SchoolSwitcherModal}
    </View>
  );
}

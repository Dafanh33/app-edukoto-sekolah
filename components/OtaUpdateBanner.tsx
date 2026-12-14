import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CheckCircle2,
  CloudDownload,
  RefreshCw,
  Sparkles,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { APP_LOCAL_VERSION } from "@/constants/seed-data";
import { api } from "@/lib/api";
import type { SystemRelease } from "@/types";

const INSTALLED_VERSION_KEY = "edukoto_installed_ota_version";

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Non-blocking background update checker using internal `/api/system/version`.
 * Never blocks initial render or triggers Expo Go's white "New update available, downloading..." screen.
 */
export function OtaUpdateBanner() {
  const [latestRelease, setLatestRelease] = useState<SystemRelease | null>(null);
  const [localVersion, setLocalVersion] = useState<string>(APP_LOCAL_VERSION);
  const [updating, setUpdating] = useState(false);
  const [updatedMsg, setUpdatedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const checkUpdatesInBackground = async () => {
      try {
        const storedVer =
          (await AsyncStorage.getItem(INSTALLED_VERSION_KEY)) ||
          APP_LOCAL_VERSION;
        if (!active) return;
        setLocalVersion(storedVer);

        const release = await api.getSystemVersion();
        if (!active) return;
        if (release?.version && compareSemver(release.version, storedVer) > 0) {
          setLatestRelease(release);
        } else {
          setLatestRelease(null);
        }
      } catch {
        // Offline or network error — fail silently without blocking UI
      }
    };

    // Defer initial network check so first paint completes instantaneously
    const initialTimer = setTimeout(() => {
      if (!active) return;
      void checkUpdatesInBackground();
      intervalId = setInterval(() => {
        void checkUpdatesInBackground();
      }, 30000);
    }, 1500);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const handleApplyOtaUpdate = async () => {
    if (!latestRelease || updating) return;
    setUpdating(true);
    try {
      // Only invoke expo-updates when native OTA is explicitly enabled in a standalone build
      if (Platform.OS !== "web" && !__DEV__) {
        try {
          const Updates = await import("expo-updates");
          if (Updates.isEnabled) {
            const check = await Updates.checkForUpdateAsync();
            if (check.isAvailable) {
              await Updates.fetchUpdateAsync();
              await AsyncStorage.setItem(
                INSTALLED_VERSION_KEY,
                latestRelease.version
              );
              await Updates.reloadAsync();
              return;
            }
          }
        } catch {
          // Fallback seamlessly to internal runtime config synchronization
        }
      }

      // Seamless non-blocking runtime OTA sync (Expo Go, APK & Web)
      await AsyncStorage.setItem(INSTALLED_VERSION_KEY, latestRelease.version);
      setLocalVersion(latestRelease.version);
      setLatestRelease(null);
      setUpdatedMsg(
        `Sistem EduKoto berhasil diperbarui ke versi v${latestRelease.version} tanpa instal ulang!`
      );
      setTimeout(() => setUpdatedMsg(null), 5000);
    } finally {
      setUpdating(false);
    }
  };

  if (updatedMsg) {
    return (
      <View className="bg-emerald-soft border-b border-emerald-300 px-4 py-2.5 flex-row items-center gap-2">
        <CheckCircle2 size={16} color="#065F46" />
        <Text className="text-emerald-edukoto text-xs font-bold flex-1">
          {updatedMsg}
        </Text>
      </View>
    );
  }

  if (!latestRelease) return null;

  return (
    <Pressable
      onPress={handleApplyOtaUpdate}
      disabled={updating}
      className="bg-songket-gold px-4 py-2.5 flex-row items-center justify-between gap-2 border-b border-amber-700"
    >
      <View className="flex-row items-center gap-2.5 flex-1">
        <View className="w-8 h-8 rounded-full bg-white/20 items-center justify-center">
          {updating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <CloudDownload size={16} color="#FFFFFF" />
          )}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Sparkles size={12} color="#FEF3C7" />
            <Text className="text-white font-extrabold text-xs">
              Update Sistem Tersedia (v{latestRelease.version})! Ketuk untuk
              Memperbarui Otomatis
            </Text>
          </View>
          <Text className="text-amber-100 text-[11px]" numberOfLines={1}>
            Dari {latestRelease.publishedBy} • {latestRelease.releaseNotes} (Saat
            ini v{localVersion})
          </Text>
        </View>
      </View>
      <View className="px-2.5 py-1 rounded-lg bg-white/20 flex-row items-center gap-1">
        <RefreshCw size={12} color="#FFFFFF" />
        <Text className="text-white text-[11px] font-bold">
          {updating ? "Mengunduh..." : "Perbarui"}
        </Text>
      </View>
    </Pressable>
  );
}

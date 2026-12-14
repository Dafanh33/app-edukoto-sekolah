import { Cloud, CloudRain, CloudSun, Clock, Sun, Wind } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface WeatherState {
  tempC: number;
  condition: string;
  aqiLabel: string;
  wmoCode: number;
  source: "live" | "fallback";
}

const HARI_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatWibDateTime(now: Date): string {
  // Convert safely to Asia/Jakarta (UTC+7) across all devices & Node SSR
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  const wib = new Date(utcMs + 7 * 60 * 60 * 1000);
  const hari = HARI_ID[wib.getDay()];
  const tgl = wib.getDate();
  const bln = BULAN_ID[wib.getMonth()];
  const thn = wib.getFullYear();
  const hh = String(wib.getHours()).padStart(2, "0");
  const mm = String(wib.getMinutes()).padStart(2, "0");
  const ss = String(wib.getSeconds()).padStart(2, "0");
  return `${hari}, ${tgl} ${bln} ${thn} pukul ${hh}:${mm}:${ss} WIB`;
}

function mapWmoToIndonesian(code: number): string {
  if (code === 0) return "Cerah";
  if (code === 1 || code === 2) return "Cerah Berawan";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Berkabut";
  if (code >= 51 && code <= 57) return "Gerimis Ringan";
  if (code >= 61 && code <= 67) return "Hujan Ringan";
  if (code >= 71 && code <= 82) return "Hujan Deras";
  if (code >= 95) return "Hujan Petir";
  return "Cerah Berawan";
}

function mapAqiToLabel(aqi?: number): string {
  if (aqi === undefined || !Number.isFinite(aqi)) return "Udara Baik";
  if (aqi <= 25) return "Udara Sangat Baik";
  if (aqi <= 50) return "Udara Baik";
  if (aqi <= 75) return "Udara Sedang";
  return "Kurang Sehat";
}

export function LiveTopBar({
  includeSafeAreaTop = false,
}: {
  includeSafeAreaTop?: boolean;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompact = width < 640;

  const [clockText, setClockText] = useState<string>(() =>
    formatWibDateTime(new Date())
  );
  const [weather, setWeather] = useState<WeatherState>({
    tempC: 24,
    condition: "Cerah Berawan",
    aqiLabel: "Udara Baik",
    wmoCode: 2,
    source: "fallback",
  });

  useEffect(() => {
    setClockText(formatWibDateTime(new Date()));
    const timer = setInterval(() => {
      setClockText(formatWibDateTime(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchWeather = async () => {
      try {
        const [wxRes, aqiRes] = await Promise.all([
          fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=-0.3125&longitude=100.3542&current=temperature_2m,weather_code&timezone=Asia%2FJakarta"
          ),
          fetch(
            "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-0.3125&longitude=100.3542&current=european_aqi&timezone=Asia%2FJakarta"
          ).catch(() => null),
        ]);

        if (!wxRes.ok || !active) return;
        const wxData = await wxRes.json();
        const current = wxData?.current;
        if (!current) return;

        let aqiVal: number | undefined;
        if (aqiRes && aqiRes.ok) {
          const aqiJson = await aqiRes.json();
          aqiVal = aqiJson?.current?.european_aqi;
        }

        const wmoCode = Number(current.weather_code ?? 2);
        const tempC = Math.round(Number(current.temperature_2m ?? 24));
        if (active) {
          setWeather({
            tempC,
            condition: mapWmoToIndonesian(wmoCode),
            aqiLabel: mapAqiToLabel(aqiVal),
            wmoCode,
            source: "live",
          });
        }
      } catch {
        // Keep clean IV Koto fallback weather offline
      }
    };

    fetchWeather();
    const refreshTimer = setInterval(fetchWeather, 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(refreshTimer);
    };
  }, []);

  const WeatherIcon =
    weather.wmoCode >= 51
      ? CloudRain
      : weather.wmoCode === 0
      ? Sun
      : weather.wmoCode === 3
      ? Cloud
      : CloudSun;

  return (
    <View
      style={{
        backgroundColor: "#064E3B",
        paddingTop: includeSafeAreaTop ? Math.max(insets.top, 6) : 6,
      }}
      className="px-4 pb-2 border-b border-emerald-900/60"
    >
      <View
        className={
          isCompact
            ? "gap-1"
            : "flex-row items-center justify-between gap-4"
        }
      >
        <View className="flex-row items-center gap-1.5">
          <Clock size={12} color="#FBBF24" />
          <Text
            className="text-white text-[11px] font-semibold tracking-tight"
            numberOfLines={1}
          >
            {clockText}
          </Text>
        </View>

        <View className="flex-row items-center gap-2 flex-wrap">
          <View className="flex-row items-center gap-1">
            <WeatherIcon size={13} color="#FBBF24" />
            <Text className="text-amber-300 text-[11px] font-bold">
              IV Koto: {weather.tempC}°C · {weather.condition}
            </Text>
          </View>
          <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-white/10">
            <Wind size={11} color="#6EE7B7" />
            <Text className="text-emerald-200 text-[10px] font-semibold">
              {weather.aqiLabel}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

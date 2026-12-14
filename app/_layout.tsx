import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { Platform } from "react-native";
import { StyleSheet as CssInteropStyleSheet } from "react-native-css-interop";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/lib/auth-context";

const cssStyleSheet = CssInteropStyleSheet as unknown as {
  setFlag?: (name: string, value: string) => void;
};
if (Platform.OS === "web" && typeof cssStyleSheet?.setFlag === "function") {
  cssStyleSheet.setFlag("darkMode", "class");
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="(app)" />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

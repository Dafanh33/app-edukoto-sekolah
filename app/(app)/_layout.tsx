import { Redirect, Stack } from "expo-router";
import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { AdaptiveShell } from "@/components/AdaptiveShell";
import { useAuth } from "@/lib/auth-context";

export default function AppGroupLayout() {
  const { user, school, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-emerald-edukoto">
        <ActivityIndicator size="large" color="#FBBF24" />
        <Text className="text-white font-semibold mt-3">
          Memuat Portal EduKoto IV Koto...
        </Text>
      </View>
    );
  }

  if (!user || !school) {
    return <Redirect href="/login" />;
  }

  return (
    <AdaptiveShell>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="attendance" />
        <Stack.Screen name="elearning" />
        <Stack.Screen name="daily-log" />
        <Stack.Screen name="chat" />
        <Stack.Screen name="meeting" />
        <Stack.Screen name="bullying" />
        <Stack.Screen name="panduan-video" />
        <Stack.Screen name="edubot" />
        <Stack.Screen name="admin" />
      </Stack>
    </AdaptiveShell>
  );
}

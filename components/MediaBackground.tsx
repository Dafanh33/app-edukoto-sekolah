import { VideoView, useVideoPlayer } from "expo-video";
import React from "react";
import { Image, StyleSheet, View } from "react-native";
import type { MediaType } from "@/types";

interface MediaBackgroundProps {
  mediaUrl?: string | null;
  mediaType?: MediaType;
  scrimColor?: string;
}

function LoopingVideoLayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      nativeControls={false}
      contentFit="cover"
    />
  );
}

/**
 * Renders a customizable School Photo or Auto-Looping Muted Video background
 * with an overlay scrim that preserves sharp text readability.
 */
export function MediaBackground({
  mediaUrl,
  mediaType = "DEFAULT",
  scrimColor = "rgba(6, 78, 59, 0.72)",
}: MediaBackgroundProps) {
  if (!mediaUrl || mediaType === "DEFAULT") {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      {mediaType === "VIDEO" ? (
        <LoopingVideoLayer uri={mediaUrl} />
      ) : (
        <Image
          source={{ uri: mediaUrl }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: scrimColor },
        ]}
      />
    </View>
  );
}

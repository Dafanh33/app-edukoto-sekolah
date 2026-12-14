import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from "react-native-svg";

interface MinangkabauBatikPatternProps {
  /**
   * "dark" = for emerald/dark headers (renders Songket Gold & warm ivory accents)
   * "light" = for paper-white cards (renders subtle Songket Gold & Emerald Batik Tanah Liek)
   */
  variant?: "dark" | "light";
  /** Target pattern opacity between 0.08 and 0.14 */
  opacity?: number;
  /** Incrementing pulse key (e.g. on scroll or press) to trigger an interactive golden shimmer */
  shimmerTrigger?: number;
  /** Optional parallax Y offset from parent scroll */
  parallaxY?: number;
}

/**
 * Reusable Minangkabau Batik Tanah Liek & Ukiran Songket SVG Pattern:
 * - Pucuak Rabuang (bamboo shoot geometric triangle border)
 * - Kaluak Paku (curling fern spiral filigree)
 * - Itiak Pulang Patang (rhythmic marching duck wave & diamond band)
 */
export function MinangkabauBatikPattern({
  variant = "dark",
  opacity = 0.12,
  shimmerTrigger = 0,
  parallaxY = 0,
}: MinangkabauBatikPatternProps) {
  const driftX = useSharedValue(0);
  const sheenOpacity = useSharedValue(opacity);

  const clampedOpacity = Math.min(0.14, Math.max(0.08, opacity));
  const primaryStroke = variant === "dark" ? "#FBBF24" : "#D97706";
  const secondaryStroke = variant === "dark" ? "#34D399" : "#065F46";
  const patternId = `minangBatik_${variant}`;

  useEffect(() => {
    driftX.value = withRepeat(
      withSequence(
        withTiming(-18, { duration: 7500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 7500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [driftX]);

  useEffect(() => {
    sheenOpacity.value = withSequence(
      withTiming(Math.min(0.2, clampedOpacity + 0.06), {
        duration: 420,
        easing: Easing.out(Easing.quad),
      }),
      withTiming(clampedOpacity, {
        duration: 900,
        easing: Easing.inOut(Easing.quad),
      })
    );
  }, [shimmerTrigger, clampedOpacity, sheenOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: sheenOpacity.value,
    transform: [
      { translateX: driftX.value },
      { translateY: Math.max(-24, Math.min(24, parallaxY * -0.12)) },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            top: -28,
            left: -28,
            right: -28,
            bottom: -28,
          },
          animatedStyle,
        ]}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern
              id={patternId}
              width="120"
              height="120"
              patternUnits="userSpaceOnUse"
            >
              {/* Motif 1: Pucuak Rabuang (Iconic Minangkabau Bamboo Shoot Triangles) */}
              <Path
                d="M10 30 L30 6 L50 30 Z M70 30 L90 6 L110 30 Z"
                stroke={primaryStroke}
                strokeWidth="1.6"
                fill="none"
              />
              <Path
                d="M20 30 L30 16 L40 30 M80 30 L90 16 L100 30"
                stroke={secondaryStroke}
                strokeWidth="1.2"
                fill="none"
              />

              {/* Motif 2: Kaluak Paku (Curling Fern Spiral Tendrils) */}
              <G
                stroke={primaryStroke}
                strokeWidth="1.7"
                fill="none"
                strokeLinecap="round"
              >
                <Path d="M16 74 C16 54, 42 50, 44 64 C46 74, 34 78, 30 70 C28 65, 34 61, 37 64" />
                <Path d="M104 74 C104 54, 78 50, 76 64 C74 74, 86 78, 90 70 C92 65, 86 61, 83 64" />
              </G>

              {/* Central Songket Diamond Blossom */}
              <Path
                d="M60 44 L72 60 L60 76 L48 60 Z"
                stroke={secondaryStroke}
                strokeWidth="1.5"
                fill="none"
              />
              <Circle cx="60" cy="60" r="3" fill={primaryStroke} />

              {/* Motif 3: Itiak Pulang Patang (Rhythmic S-Wave Band) */}
              <Path
                d="M0 98 Q15 86, 30 98 T60 98 T90 98 T120 98"
                stroke={primaryStroke}
                strokeWidth="1.5"
                fill="none"
              />
              <Path
                d="M0 108 Q15 96, 30 108 T60 108 T90 108 T120 108"
                stroke={secondaryStroke}
                strokeWidth="1.2"
                fill="none"
              />
              <Circle cx="30" cy="98" r="2.2" fill={primaryStroke} />
              <Circle cx="90" cy="98" r="2.2" fill={primaryStroke} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

import React from "react";
import { Image, View } from "react-native";

export const AGAM_LOGO_ASSET = require("../assets/images/logo-agam.png");

interface EduKotoLogoProps {
  size?: number;
  showBackground?: boolean;
  roundedClassName?: string;
}

/**
 * Logo Resmi Pemerintah Kabupaten Agam untuk Portal Pendidikan EduKoto Kecamatan IV Koto.
 */
export function EduKotoLogo({
  size = 48,
  showBackground = true,
  roundedClassName = "rounded-xl",
}: EduKotoLogoProps) {
  const innerSize = showBackground ? Math.round(size * 0.84) : size;

  if (!showBackground) {
    return (
      <Image
        source={AGAM_LOGO_ASSET}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="Logo Kabupaten Agam"
      />
    );
  }

  return (
    <View
      style={{ width: size, height: size }}
      className={`bg-white/95 border border-amber-400/60 items-center justify-center overflow-hidden ${roundedClassName}`}
    >
      <Image
        source={AGAM_LOGO_ASSET}
        style={{ width: innerSize, height: innerSize }}
        resizeMode="contain"
        accessibilityLabel="Logo Resmi Kabupaten Agam"
      />
    </View>
  );
}

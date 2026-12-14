import React from "react";
import { Image, View } from "react-native";

const AGAM_LOGO_ASSET = require("../assets/images/logo-agam.png");

interface SchoolLogoProps {
  logoUrl?: string | null;
  size?: number;
  roundedClassName?: string;
}

/**
 * Menampilkan logo khusus sekolah jika telah dikustomisasi oleh Admin Sekolah,
 * atau secara default menampilkan Logo Resmi Kabupaten Agam.
 */
export function SchoolLogo({
  logoUrl,
  size = 44,
  roundedClassName = "rounded-xl",
}: SchoolLogoProps) {
  const hasCustomLogo = Boolean(
    logoUrl &&
      logoUrl.trim().length > 0 &&
      (logoUrl.startsWith("http://") ||
        logoUrl.startsWith("https://") ||
        logoUrl.startsWith("data:image/"))
  );

  if (hasCustomLogo && logoUrl) {
    return (
      <View
        style={{ width: size, height: size }}
        className={`overflow-hidden border border-amber-500/50 bg-white items-center justify-center ${roundedClassName}`}
      >
        <Image
          source={{ uri: logoUrl }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityLabel="Logo Sekolah"
        />
      </View>
    );
  }

  const innerSize = Math.round(size * 0.84);
  return (
    <View
      style={{ width: size, height: size }}
      className={`overflow-hidden border border-amber-400/60 bg-white/95 items-center justify-center ${roundedClassName}`}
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

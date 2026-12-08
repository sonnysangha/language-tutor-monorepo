import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/hooks/useTheme";
import { flagAssetForTrack, tutorAvatarForTrack } from "@/lib/assets";

export function ProChip({
  locked = false,
  onTint = false,
}: {
  locked?: boolean;
  onTint?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.proChip,
        {
          backgroundColor: onTint ? colors.background : colors.navigationSelected,
        },
      ]}
    >
      {locked && (
        <Ionicons name="lock-closed" size={11} color={colors.sidebarInk} />
      )}
      <Text style={[styles.proChipText, { color: colors.sidebarInk }]}>
        Pro
      </Text>
    </View>
  );
}

export function ProfileAvatar({
  uri,
  size = 44,
}: {
  uri?: string | null;
  size?: number;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.navigationSelected,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {!uri || failed ? (
        <Ionicons
          name="person"
          size={Math.round(size * 0.48)}
          color={colors.lessonInk}
        />
      ) : (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

export function FlagImage({
  slug,
  width = 24,
  height = 16,
}: {
  slug: string;
  width?: number;
  height?: number;
}) {
  return (
    <Image
      source={flagAssetForTrack(slug)}
      style={{ width, height, borderRadius: 3 }}
      resizeMode="cover"
    />
  );
}

export function TutorAvatar({
  slug,
  size = 48,
}: {
  slug: string;
  size?: number;
}) {
  return (
    <Image
      source={tutorAvatarForTrack(slug)}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      resizeMode="cover"
    />
  );
}

export function ProgressBar({
  value,
  max,
}: {
  value: number;
  max: number;
}) {
  const { colors } = useTheme();
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <View
      style={[
        styles.progressTrack,
        { backgroundColor: colors.secondaryBackground },
      ]}
    >
      <View
        style={[
          styles.progressFill,
          { width: `${pct}%`, backgroundColor: colors.accent },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  proChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  proChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  progressTrack: {
    height: 7,
    width: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
});

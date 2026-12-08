import type { ImageSourcePropType } from "react-native";

const FLAGS: Record<"fr" | "de" | "es", ImageSourcePropType> = {
  fr: require("../../assets/images/flag-fr.png"),
  de: require("../../assets/images/flag-de.png"),
  es: require("../../assets/images/flag-es.png"),
};

const TUTOR_AVATARS: Record<"fr" | "de" | "es", ImageSourcePropType> = {
  fr: require("../../assets/images/tutor-avatar.jpg"),
  de: require("../../assets/images/tutor-lukas.jpg"),
  es: require("../../assets/images/tutor-lucia.jpg"),
};

export function flagAssetForTrack(slug: string): ImageSourcePropType {
  if (slug === "de" || slug === "es") return FLAGS[slug];
  return FLAGS.fr;
}

export function tutorAvatarForTrack(slug: string): ImageSourcePropType {
  if (slug === "de" || slug === "es") return TUTOR_AVATARS[slug];
  return TUTOR_AVATARS.fr;
}

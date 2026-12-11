import { NativeTabs, type NativeTabsProps } from "expo-router/native-tabs";
import type { ComponentType, ReactNode } from "react";
import { useTheme } from "@/hooks/useTheme";
import { FONT } from "@/lib/fonts";

// expo-router's NativeTabsProps extends React's PropsWithChildren, but under
// pnpm's strict layout expo-router can't resolve @types/react, so `children`
// drops out of its props type. Re-add it here (types only, no runtime change).
const TabsRoot: ComponentType<NativeTabsProps & { children?: ReactNode }> =
  NativeTabs;

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <TabsRoot
      tintColor={colors.accentInk}
      labelStyle={{ fontFamily: FONT.display }}
    >
      <NativeTabs.Trigger name="(learn)">
        <NativeTabs.Trigger.Icon
          sf={{ default: "book", selected: "book.fill" }}
          md="menu_book"
        />
        <NativeTabs.Trigger.Label>Learn</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="modules">
        <NativeTabs.Trigger.Icon
          sf={{ default: "square.stack", selected: "square.stack.fill" }}
          md="view_agenda"
        />
        <NativeTabs.Trigger.Label>Courses</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Icon
          sf={{
            default: "person.crop.circle",
            selected: "person.crop.circle.fill",
          }}
          md="account_circle"
        />
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </TabsRoot>
  );
}

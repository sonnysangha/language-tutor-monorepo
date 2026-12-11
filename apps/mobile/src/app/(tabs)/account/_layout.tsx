import { Stack } from "expo-router";
import { useStackHeaderOptions } from "@/components/UiPrimitives";

export default function AccountLayout() {
  const screenOptions = useStackHeaderOptions("largeTitle");
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: "Account" }} />
    </Stack>
  );
}

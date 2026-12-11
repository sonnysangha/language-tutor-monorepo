import { Stack } from "expo-router";
import { useStackHeaderOptions } from "@/components/UiPrimitives";

export default function CoursesStackLayout() {
  const headerOptions = useStackHeaderOptions("largeTitle");
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: "Courses" }} />
    </Stack>
  );
}

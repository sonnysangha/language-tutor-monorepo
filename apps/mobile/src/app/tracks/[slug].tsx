import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { useMutation, useQuery } from "convex/react";
import {
  Stack,
  useLocalSearchParams,
  useRouter,
  type ErrorBoundaryProps,
} from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { AuthGateState } from "@/components/AuthGateState";
import {
  CourseAccordion,
  resumeLessonOf,
  overallLessonIndex,
  type TrackItem,
} from "@/components/CourseAccordion";
import {
  Button,
  LessonTicks,
  ProgressBar,
  SectionHeader,
  StateView,
  TutorBlock,
  TutorWorld,
  TYPE,
  useStackHeaderOptions,
  type LessonNodeState,
} from "@/components/UiPrimitives";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme, useTutorColors } from "@/hooks/useTheme";

type TrackSlug = "fr" | "de" | "es";

function parseSlug(value: unknown): TrackSlug | null {
  return value === "fr" || value === "de" || value === "es" ? value : null;
}

/**
 * Ticks for the module holding the next lesson. Lessons unlock in sequence,
 * so the first `completedCount` are done and the recommended one is current.
 */
function moduleTickStates(track: TrackItem): {
  states: LessonNodeState[];
  label: string;
} {
  const rec = resumeLessonOf(track);
  const mod =
    (rec
      ? track.modules.find((m) => m.moduleNumber === rec.moduleNumber)
      : undefined) ??
    track.modules.find(
      (m) => m.status !== "completed" && m.status !== "upcoming"
    );
  if (!mod || mod.totalPublishedCount <= 0) return { states: [], label: "" };
  const currentIndex =
    rec && rec.moduleNumber === mod.moduleNumber ? rec.position - 1 : -1;
  const states = Array.from(
    { length: mod.totalPublishedCount },
    (_, i): LessonNodeState => {
      if (i < mod.completedCount) return "done";
      if (i === currentIndex) return rec?.requiresPro ? "pro" : "current";
      return mod.status === "pro_locked" ? "pro" : "locked";
    }
  );
  return {
    states,
    label: `${mod.completedCount} of ${mod.totalPublishedCount} lessons done in ${mod.title}`,
  };
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  const headerOptions = useStackHeaderOptions("largeTitle");
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.groupedBackground }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <Stack.Screen options={{ ...headerOptions, title: "" }} />
      <StateView
        kind="error"
        icon="cloud-offline-outline"
        message="Couldn't load lessons. Try again."
        actionLabel="Try again"
        onAction={() => void retry()}
      />
    </ScrollView>
  );
}

function CourseHeader({
  track,
  onContinue,
}: {
  track: TrackItem;
  onContinue: () => void;
}) {
  const tutor = useTutorColors(track.slug);
  const tutorName = tutorForCourse(track.slug).name;
  const rec = resumeLessonOf(track);
  const ticks = moduleTickStates(track);

  return (
    <TutorBlock
      slug={track.slug}
      layout="row"
      featured
      kicker={
        rec
          ? `${
              track.modules.find((m) => m.moduleNumber === rec.moduleNumber)
                ?.title ?? "Lesson"
            }. Lesson ${overallLessonIndex(track, rec)} of ${track.totalPublishedCount}`
          : "Course complete"
      }
      title={`${track.displayName} with ${tutorName}`}
      description={rec ? `Next up: ${rec.title}` : "You've finished every lesson. Nice work."}
      meta={
        <View style={{ gap: 10 }}>
          <Text style={[TYPE.count, { color: tutor.ink }]}>
            {`${track.completedCount} of ${track.totalPublishedCount} lessons`}
          </Text>
          <ProgressBar
            value={track.completedCount}
            max={track.totalPublishedCount}
            accessibilityLabel={`${track.completedCount} of ${track.totalPublishedCount} lessons done`}
          />
          {ticks.states.length > 0 ? (
            <LessonTicks states={ticks.states} accessibilityLabel={ticks.label} />
          ) : null}
        </View>
      }
      style={{ marginHorizontal: 16 }}
    >
      {rec ? (
        rec.requiresPro ? (
          <Button
            title="Upgrade to Pro"
            variant="sun"
            icon="sparkles"
            fullWidth
            accessibilityHint="Opens the upgrade screen"
            onPress={onContinue}
          />
        ) : (
          <Button
            title="Continue"
            variant="tutor"
            icon="arrow-forward"
            iconPosition="trailing"
            fullWidth
            accessibilityLabel={`Continue: ${rec.title}`}
            accessibilityHint="Opens the lesson overview"
            onPress={onContinue}
          />
        )
      ) : null}
    </TutorBlock>
  );
}

export default function CourseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug?: string }>();
  const slug = parseSlug(params.slug);
  const { colors } = useTheme();
  const headerOptions = useStackHeaderOptions("largeTitle");
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated && slug ? {} : "skip"
  );

  const track = slug
    ? ((tracks ?? []) as TrackItem[]).find((t) => t.slug === slug)
    : undefined;
  const loading = slug != null && tracks === undefined;

  const rec = track ? resumeLessonOf(track) : null;

  function onContinue() {
    if (!track || !rec) return;
    if (rec.requiresPro) {
      router.push("/billing");
      return;
    }
    void saveTrackPosition({
      trackSlug: track.slug,
      lessonKey: rec.lessonKey,
    }).catch(() => {});
    router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}/overview`);
  }

  return (
    <TutorWorld slug={slug}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ flex: 1, backgroundColor: colors.groupedBackground }}
        contentContainerStyle={
          track
            ? { gap: 28, paddingTop: 8, paddingBottom: 40 }
            : { flexGrow: 1 }
        }
      >
        <Stack.Screen
          options={{ ...headerOptions, title: track?.displayName ?? "" }}
        />

        {slug != null && authGate.state !== "ready" ? (
          <AuthGateState
            state={authGate.state}
            onRetry={authGate.retry}
            onSignOut={authGate.signOut}
          />
        ) : loading ? (
          <StateView kind="loading" />
        ) : !track ? (
          <StateView
            kind="empty"
            icon="map-outline"
            title="Course not found."
            actionLabel="Back to Learn"
            onAction={() => router.navigate("/")}
          />
        ) : (
          <>
            <CourseHeader track={track} onContinue={onContinue} />
            <View style={{ gap: 12 }}>
              <SectionHeader
                title="Your path"
                description="Tap a lesson to open it. Finish each one to unlock the next."
                style={{ paddingHorizontal: 20 }}
              />
              <CourseAccordion track={track} />
            </View>
          </>
        )}
      </ScrollView>
    </TutorWorld>
  );
}

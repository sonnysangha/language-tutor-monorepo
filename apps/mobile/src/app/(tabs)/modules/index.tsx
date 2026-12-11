import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { useRouter, type ErrorBoundaryProps } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { AuthGateState } from "@/components/AuthGateState";
import { type TrackItem } from "@/components/CourseAccordion";
import {
  Button,
  ErrorText,
  haptics,
  ProChip,
  ProgressBar,
  StateView,
  TutorBlock,
  TutorWorld,
  TYPE,
} from "@/components/UiPrimitives";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme, useTutorColors } from "@/hooks/useTheme";

type TrackSlug = "fr" | "de" | "es";

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.groupedBackground }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <StateView
        kind="error"
        icon="cloud-offline-outline"
        message="Couldn't load your courses. Try again."
        actionLabel="Try again"
        onAction={() => void retry()}
      />
    </ScrollView>
  );
}

function CourseTile({
  track,
  busy,
  failed,
  onStart,
}: {
  track: TrackItem;
  busy: boolean;
  failed: boolean;
  onStart: () => void;
}) {
  const router = useRouter();
  const tutor = useTutorColors(track.slug);
  const tutorName = tutorForCourse(track.slug).name;
  const rec = track.recommendedNextLesson;

  return (
    <TutorWorld slug={track.slug}>
      <TutorBlock
        slug={track.slug}
        layout="stack"
        portraitSize={80}
        featured={track.isEnrolled}
        title={`${track.displayName} with ${tutorName}`}
        description={
          rec
            ? `${track.isEnrolled ? "Next" : "Starts with"}: ${rec.title}`
            : undefined
        }
        meta={
          <View style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text style={[TYPE.count, { color: tutor.ink }]}>
                {track.isEnrolled
                  ? `${track.completedCount} of ${track.totalPublishedCount} lessons`
                  : `${track.totalPublishedCount} lessons`}
              </Text>
              {rec?.requiresPro ? <ProChip locked /> : null}
            </View>
            {track.isEnrolled ? (
              <ProgressBar
                value={track.completedCount}
                max={track.totalPublishedCount}
                accessibilityLabel={`${track.completedCount} of ${track.totalPublishedCount} lessons done`}
              />
            ) : null}
          </View>
        }
      >
        <Button
          title={track.isEnrolled ? "Open course" : `Start ${track.displayName}`}
          variant="tutor"
          icon="arrow-forward"
          iconPosition="trailing"
          fullWidth
          loading={busy}
          accessibilityLabel={`${track.isEnrolled ? "Open" : "Start"} ${track.displayName} with ${tutorName}`}
          onPress={() =>
            track.isEnrolled ? router.push(`/tracks/${track.slug}`) : onStart()
          }
        />
        {failed ? <ErrorText message={ENROLL_ERROR} /> : null}
      </TutorBlock>
    </TutorWorld>
  );
}

const ENROLL_ERROR = "Couldn't start this course. Try again.";

export default function CoursesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );

  const enrollInCourse = useMutation(api.progress.enrollInCourse);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const [enrollingSlug, setEnrollingSlug] = useState<string | null>(null);
  const [failedSlug, setFailedSlug] = useState<string | null>(null);

  const loading = authGate.state !== "ready" || tracks === undefined;
  const sorted = [...((tracks ?? []) as TrackItem[])].sort(
    (a, b) => Number(b.isEnrolled) - Number(a.isEnrolled)
  );

  async function handleStart(track: TrackItem) {
    if (enrollingSlug !== null) return;
    setFailedSlug(null);
    setEnrollingSlug(track.slug);
    try {
      await enrollInCourse({ trackSlug: track.slug as TrackSlug });
      haptics.success();
      const rec = track.recommendedNextLesson;
      if (rec && !rec.requiresPro) {
        void saveTrackPosition({
          trackSlug: track.slug as TrackSlug,
          lessonKey: rec.lessonKey,
        }).catch(() => {});
        router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}/overview`);
      } else {
        router.push(`/tracks/${track.slug}`);
      }
    } catch (err) {
      console.warn(err);
      setFailedSlug(track.slug);
      haptics.error();
    } finally {
      setEnrollingSlug(null);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.groupedBackground }}
      contentContainerStyle={
        loading || sorted.length === 0
          ? { flexGrow: 1 }
          : { gap: 20, paddingTop: 8, paddingBottom: 40, paddingHorizontal: 16 }
      }
    >
      {authGate.state !== "ready" ? (
        <AuthGateState
          state={authGate.state}
          onRetry={authGate.retry}
          onSignOut={authGate.signOut}
        />
      ) : loading ? (
        <StateView kind="loading" />
      ) : sorted.length === 0 ? (
        <StateView
          kind="empty"
          icon="book-outline"
          title="No courses yet."
          message="Courses will show up here once they're published."
        />
      ) : (
        sorted.map((t) => (
          <CourseTile
            key={t.slug}
            track={t}
            busy={enrollingSlug === t.slug}
            failed={failedSlug === t.slug}
            onStart={() => void handleStart(t)}
          />
        ))
      )}
    </ScrollView>
  );
}

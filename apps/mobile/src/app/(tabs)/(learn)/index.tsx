import { useUser } from "@clerk/expo";
import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { useMutation, useQuery } from "convex/react";
import { Stack, useRouter, type ErrorBoundaryProps } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { AuthGateState } from "@/components/AuthGateState";
import {
  Button,
  ErrorText,
  haptics,
  LessonTicks,
  ListRow,
  ListSection,
  ProgressBar,
  SectionHeader,
  StateView,
  Surface,
  TutorAvatar,
  TutorBlock,
  TutorWorld,
  TYPE,
  type LessonNodeState,
} from "@/components/UiPrimitives";
import { overallLessonIndex } from "@/components/CourseAccordion";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme } from "@/hooks/useTheme";

const LOAD_ERROR = "Couldn't load your courses. Try again.";
const ENROLL_ERROR = "Couldn't start this course. Try again.";

type TrackSlug = "fr" | "de" | "es";

type NextLesson = {
  moduleNumber: number;
  position: number;
  requiresPro: boolean;
};

type Track = {
  slug: TrackSlug;
  completedCount: number;
  recommendedNextLesson: NextLesson | null;
  modules: Array<{
    moduleNumber: number;
    title: string;
    completedCount: number;
    totalPublishedCount: number;
    status: string;
  }>;
};

/** The module the learner is working through (holds the next lesson). */
function currentModuleOf(track: Track, rec: NextLesson | null) {
  return (
    (rec
      ? track.modules.find((m) => m.moduleNumber === rec.moduleNumber)
      : undefined) ??
    track.modules.find(
      (m) => m.status !== "completed" && m.status !== "upcoming"
    ) ??
    track.modules[0]
  );
}

/**
 * Compact per-lesson ticks for the current module. Lessons unlock in
 * sequence, so the first `completedCount` are done and the recommended one
 * is current.
 */
function moduleTickStates(
  track: Track,
  rec: NextLesson | null
): LessonNodeState[] {
  const mod = currentModuleOf(track, rec);
  if (!mod || mod.totalPublishedCount <= 0) return [];
  const currentIndex =
    rec && rec.moduleNumber === mod.moduleNumber ? rec.position - 1 : -1;
  return Array.from({ length: mod.totalPublishedCount }, (_, i) => {
    if (i < mod.completedCount) return "done";
    if (i === currentIndex) return rec?.requiresPro ? "pro" : "current";
    return mod.status === "pro_locked" ? "pro" : "locked";
  });
}

type ContinueCandidate = {
  positionUpdatedAt: number | null;
  resumeLesson: NextLesson | null;
  recommendedNextLesson: NextLesson | null;
};

/** Where "Continue" lands for a course: the saved spot, else the first open lesson. */
function resumeTargetOf<T extends ContinueCandidate>(track: T) {
  return (track.resumeLesson ?? track.recommendedNextLesson) as
    | NonNullable<T["resumeLesson"]>
    | null;
}

/**
 * The course "Continue" should resume: the enrolled course the learner used
 * most recently (newest saved position), preferring one whose next lesson
 * is open over one that needs Pro.
 */
function pickContinueTrack<T extends ContinueCandidate>(
  enrolled: T[]
): T | undefined {
  const withTarget = enrolled.filter((t) => resumeTargetOf(t) != null);
  const byRecency = [...withTarget].sort(
    (a, b) => (b.positionUpdatedAt ?? -1) - (a.positionUpdatedAt ?? -1)
  );
  return (
    byRecency.find((t) => !resumeTargetOf(t)?.requiresPro) ?? byRecency[0]
  );
}

function greetingFor(date: Date) {
  const h = date.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.groupedBackground }}
    >
      <StateView
        kind="error"
        icon="cloud-offline-outline"
        message={LOAD_ERROR}
        actionLabel="Try again"
        onAction={() => void retry()}
      />
    </ScrollView>
  );
}

export default function LearnScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  // Pro unlocks every lesson, so the free-first-lesson line only fits free
  // learners (and is hidden while the plan is still loading).
  const showFreeLessonCopy = entitlement !== undefined && !entitlement?.hasProLessons;
  const enrollInCourse = useMutation(api.progress.enrollInCourse);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [enrollingSlug, setEnrollingSlug] = useState<TrackSlug | null>(null);
  const [failedSlug, setFailedSlug] = useState<TrackSlug | null>(null);

  const enrolled = (tracks ?? []).filter((t) => t.isEnrolled);
  const others = (tracks ?? []).filter((t) => !t.isEnrolled);
  const hasEnrolled = enrolled.length > 0;
  const continueTrack = pickContinueTrack(enrolled);

  function openLesson(trackSlug: TrackSlug, lessonKey: string) {
    void saveTrackPosition({ trackSlug, lessonKey }).catch(() => {});
    router.push(`/lessons/${encodeURIComponent(lessonKey)}/overview`);
  }

  async function handleStart(track: NonNullable<typeof tracks>[number]) {
    if (enrollingSlug !== null) return;
    setFailedSlug(null);
    setEnrollingSlug(track.slug);
    try {
      await enrollInCourse({ trackSlug: track.slug });
      haptics.success();
      const rec = track.recommendedNextLesson;
      if (rec && !rec.requiresPro) {
        openLesson(track.slug, rec.lessonKey);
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

  const firstName = user?.firstName?.trim();
  const greeting = `${greetingFor(new Date())}${firstName ? `, ${firstName}` : ""}.`;

  let body: ReactNode;
  if (authGate.state !== "ready") {
    body = (
      <AuthGateState
        state={authGate.state}
        onRetry={authGate.retry}
        onSignOut={authGate.signOut}
      />
    );
  } else if (tracks === undefined) {
    body = <StateView kind="loading" />;
  } else if (tracks.length === 0) {
    body = (
      <StateView
        kind="empty"
        icon="book-outline"
        title="No courses available."
      />
    );
  } else {
    const rec = continueTrack ? resumeTargetOf(continueTrack) : null;
    const continueTutor = continueTrack
      ? tutorForCourse(continueTrack.slug).name
      : null;
    const continueModule =
      continueTrack && rec
        ? continueTrack.modules.find((m) => m.moduleNumber === rec.moduleNumber)
        : undefined;

    body = (
      <>
        <View style={{ paddingHorizontal: 20, gap: 4 }}>
          <Text
            accessibilityRole="header"
            style={[TYPE.h3, { color: colors.label }]}
          >
            {greeting}
          </Text>
          <Text style={[TYPE.subhead, { color: colors.secondaryLabel }]}>
            {continueTrack && rec && continueTutor
              ? `${continueTutor} is ready for “${rec.title}”.`
              : hasEnrolled
                ? "Pick up where you left off."
                : showFreeLessonCopy
                  ? "Pick a tutor to start. Your first lesson in each course is free, calls included."
                  : "Pick a tutor to start."}
          </Text>
        </View>

        {continueTrack && rec && continueTutor ? (
          <TutorWorld slug={continueTrack.slug}>
            <TutorBlock
              slug={continueTrack.slug}
              layout="row"
              featured
              kicker={`${continueTrack.displayName}, ${
                continueModule?.title ?? "Lesson"
              }. Lesson ${overallLessonIndex(continueTrack, rec)} of ${
                continueTrack.totalPublishedCount
              }`}
              title={rec.title}
              description={
                rec.requiresPro
                  ? `This lesson is part of Pro. Upgrade to keep going with ${continueTutor}.`
                  : `${continueTutor} has the next scene ready. Pick up where you left off.`
              }
              meta={
                <LessonTicks
                  states={moduleTickStates(continueTrack, rec)}
                  accessibilityLabel={`${continueModule?.completedCount ?? 0} of ${
                    continueModule?.totalPublishedCount ?? 0
                  } lessons done in ${continueModule?.title ?? "this module"}`}
                />
              }
              style={{ marginHorizontal: 16 }}
            >
              {rec.requiresPro ? (
                <Button
                  title="Upgrade to Pro"
                  variant="sun"
                  icon="sparkles"
                  fullWidth
                  accessibilityHint="Opens the upgrade screen"
                  onPress={() => router.push("/billing")}
                />
              ) : (
                <Button
                  title="Continue"
                  variant="tutor"
                  icon="arrow-forward"
                  iconPosition="trailing"
                  fullWidth
                  accessibilityLabel={`Continue ${rec.title} with ${continueTutor}`}
                  accessibilityHint="Opens the lesson overview"
                  onPress={() => openLesson(continueTrack.slug, rec.lessonKey)}
                />
              )}
            </TutorBlock>
          </TutorWorld>
        ) : null}

        {hasEnrolled ? (
          <View style={{ gap: 12 }}>
            <SectionHeader
              title="Your courses"
              style={{ paddingHorizontal: 20 }}
            />
            <View style={{ marginHorizontal: 16, gap: 12 }}>
              {enrolled.map((tr) => {
                const tutorName = tutorForCourse(tr.slug).name;
                return (
                  <TutorWorld key={tr.slug} slug={tr.slug}>
                    <Surface
                      tone="card"
                      depth="md"
                      onPress={() => router.push(`/tracks/${tr.slug}`)}
                      accessibilityLabel={`${tr.displayName} with ${tutorName}, ${tr.completedCount} of ${tr.totalPublishedCount} lessons`}
                      accessibilityHint="Opens the course"
                      contentStyle={{ gap: 12 }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <TutorAvatar slug={tr.slug} size={48} />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text
                            numberOfLines={1}
                            style={[TYPE.title3, { color: colors.label }]}
                          >
                            {tr.displayName}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[TYPE.subhead, { color: colors.secondaryLabel }]}
                          >
                            {`with ${tutorName}`}
                          </Text>
                        </View>
                        <Text style={[TYPE.count, { color: colors.secondaryLabel }]}>
                          {`${tr.completedCount} of ${tr.totalPublishedCount}`}
                        </Text>
                      </View>
                      <ProgressBar
                        value={tr.completedCount}
                        max={tr.totalPublishedCount}
                      />
                    </Surface>
                  </TutorWorld>
                );
              })}
            </View>
          </View>
        ) : null}

        {others.length > 0 ? (
          <ListSection
            header={hasEnrolled ? "Start another language" : "Choose your tutor"}
            description={
              hasEnrolled && showFreeLessonCopy
                ? "Your first lesson in each course is free, calls included."
                : undefined
            }
            separatorInset={76}
          >
            {others.map((tr) => {
              const busy = enrollingSlug === tr.slug;
              const tutorName = tutorForCourse(tr.slug).name;
              return (
                <View key={tr.slug} style={{ opacity: busy ? 0.6 : 1 }}>
                  <TutorWorld slug={tr.slug}>
                    <ListRow
                      title={tr.displayName}
                      emphasized
                      subtitle={`with ${tutorName} · ${tr.totalPublishedCount} lessons`}
                      leading={<TutorAvatar slug={tr.slug} size={48} />}
                      trailing={
                        <Button
                          title="Start"
                          size="sm"
                          variant="secondary"
                          loading={busy}
                          accessibilityLabel={`Start ${tr.displayName} with ${tutorName}`}
                          onPress={() => void handleStart(tr)}
                        />
                      }
                      accessibilityLabel={`${tr.displayName}, with ${tutorName}, ${tr.totalPublishedCount} lessons`}
                      accessibilityHint="Starts this course"
                      accessibilityState={{ busy }}
                      onPress={() => void handleStart(tr)}
                    >
                      {failedSlug === tr.slug ? (
                        <ErrorText message={ENROLL_ERROR} />
                      ) : null}
                    </ListRow>
                  </TutorWorld>
                </View>
              );
            })}
          </ListSection>
        ) : null}
      </>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 40, gap: 28 }}
    >
      <Stack.Screen
        options={{
          title:
            tracks && tracks.length > 0 && !hasEnrolled
              ? "Choose a language"
              : "Learn",
        }}
      />
      {body}
    </ScrollView>
  );
}

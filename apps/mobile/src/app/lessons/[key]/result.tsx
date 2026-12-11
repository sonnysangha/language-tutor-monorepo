import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { getLessonGuide, tutorForCourse } from "@language-tutor/contracts";
import { useMutation, useQuery } from "convex/react";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Button,
  EDGE,
  HeaderTextButton,
  RADIUS,
  SectionHeader,
  StateView,
  TutorBlock,
  TutorWorld,
  TYPE,
  useReduceMotion,
  useStackHeaderOptions,
} from "@/components/UiPrimitives";
import {
  CorrectionCard,
  NewPhraseCard,
  NoteCard,
} from "@/components/TeachingCards";
import { AuthGateState } from "@/components/AuthGateState";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useLessonColors, useTheme } from "@/hooks/useTheme";
import { clearLessonRecap, getLessonRecap } from "@/lib/lessonRecap";

export default function LessonResultScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ key?: string; source?: string }>();
  const lessonKey = decodeURIComponent(
    typeof params.key === "string" ? params.key : "fr.m01.hello"
  );
  const sourceParam = typeof params.source === "string" ? params.source : "";

  const { colors } = useTheme();
  const headerOptions = useStackHeaderOptions("standard");
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const [advancing, setAdvancing] = useState(false);
  // This visit's chat recap, read once; per-visit only, so it is dropped
  // when the screen goes away.
  const [recap] = useState(() => getLessonRecap(lessonKey));
  useEffect(() => () => clearLessonRecap(lessonKey), [lessonKey]);

  const granted = lesson?.access === "granted" ? lesson : null;
  const trackSlug = granted?.trackSlug;
  // Header actions use the lesson accent ink, like Finish on the lesson.
  // Fall back to the key's language so Done never flashes another course's
  // colour while the lesson loads.
  const lessonColors = useLessonColors(trackSlug ?? lessonKey.split(".")[0]);

  /**
   * Swap this result screen, and the finished lesson under it, for `route`
   * in one atomic reset, so Back returns to wherever the learner started.
   */
  function replaceLessonWith(route: {
    name: string;
    params: Record<string, string>;
  }) {
    const state = navigation.getState();
    if (!state) {
      router.replace(
        route.name === "tracks/[slug]"
          ? `/tracks/${route.params.slug}`
          : `/lessons/${encodeURIComponent(route.params.key ?? "")}/overview`
      );
      return;
    }
    const routes = state.routes.slice(0, state.index + 1);
    // Drop this result, then the finished lesson and its overview if they
    // sit directly below it.
    let end = routes.length - 1;
    if (routes[end - 1]?.name === "lessons/[key]/index") end -= 1;
    if (routes[end - 1]?.name === "lessons/[key]/overview") end -= 1;
    const keep = routes.slice(0, end);
    const next = [...keep, route];
    navigation.dispatch({
      type: "RESET",
      payload: { ...state, routes: next, index: next.length - 1 },
    });
  }

  function goToCourse() {
    if (!trackSlug) {
      router.back();
      return;
    }
    const routes = navigation.getState()?.routes ?? [];
    const courseInStack = routes.some(
      (r) =>
        r.name === "tracks/[slug]" &&
        (r.params as { slug?: string } | undefined)?.slug === trackSlug
    );
    if (courseInStack) {
      router.dismissTo(`/tracks/${trackSlug}`);
    } else {
      replaceLessonWith({ name: "tracks/[slug]", params: { slug: trackSlug } });
    }
  }

  async function goToNextLesson(nextLessonKey: string) {
    if (!trackSlug) return;
    setAdvancing(true);
    await saveTrackPosition({ trackSlug, lessonKey: nextLessonKey }).catch(
      () => {}
    );
    replaceLessonWith({
      name: "lessons/[key]/overview",
      params: { key: nextLessonKey },
    });
    setAdvancing(false);
  }

  const screenOptions = (
    <Stack.Screen
      options={{
        ...headerOptions,
        title: "",
        contentStyle: { backgroundColor: colors.groupedBackground },
        headerBackVisible: false,
        headerRight: () => (
          <HeaderTextButton
            title="Done"
            emphasized
            color={lessonColors.accentInk}
            onPress={goToCourse}
          />
        ),
      }}
    />
  );

  if (lesson === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        {authGate.state !== "ready" ? (
          <AuthGateState
            state={authGate.state}
            onRetry={authGate.retry}
            onSignOut={authGate.signOut}
          />
        ) : (
          <StateView kind="loading" />
        )}
      </View>
    );
  }

  if (!granted) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        <StateView
          kind="error"
          message="Couldn't load this lesson. Try again."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const guide = getLessonGuide(granted.lessonKey);
  const recapPhrases = recap?.phrases ?? [];
  const phrases =
    recapPhrases.length > 0
      ? recapPhrases
      : (guide?.keyPhrases.slice(0, 4) ?? []).map((p) => ({
          text: p.phrase,
          meaning: p.meaning,
          soundsLike: null as string | null,
        }));
  const corrections = recap?.corrections ?? [];
  const takeaway = recap?.takeaway?.trim() || null;
  const tip = guide?.languageNote.tip ?? null;
  const source = sourceParam || granted.completionSource || "learner";
  const tutor = tutorForCourse(granted.trackSlug);
  const nextLessonKey = granted.nextLessonKey;

  // The note is in the tutor's own voice, so it never names her in the third
  // person. One note only: the chat's recap when there is one, else this line.
  const completeLine =
    source === "tutor"
      ? "I marked this lesson complete. Nice work!"
      : `Nice work finishing lesson ${granted.position} with me!`;

  return (
    <TutorWorld slug={granted.trackSlug}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ flex: 1, backgroundColor: colors.groupedBackground }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 40,
          gap: 24,
        }}
      >
        {screenOptions}

        <TutorBlock
          slug={granted.trackSlug}
          featured
          showPortrait={false}
          kicker={`Lesson ${granted.position} complete`}
          title={granted.title}
          meta={<CheckBadge />}
        >
          {granted.nextLessonRequiresPro ? (
            <Button
              title="Upgrade to Pro"
              icon="sparkles"
              variant="sun"
              size="lg"
              fullWidth
              style={{ flexBasis: "100%" }}
              onPress={() => router.push("/billing")}
            />
          ) : nextLessonKey ? (
            <Button
              title="Next lesson"
              icon="arrow-forward"
              iconPosition="trailing"
              variant="tutor"
              size="lg"
              fullWidth
              style={{ flexBasis: "100%" }}
              loading={advancing}
              onPress={() => void goToNextLesson(nextLessonKey)}
            />
          ) : (
            <Button
              title="Back to course"
              variant="tutor"
              size="lg"
              fullWidth
              style={{ flexBasis: "100%" }}
              onPress={goToCourse}
            />
          )}
          {granted.nextLessonRequiresPro || nextLessonKey ? (
            <Button
              title="Back to course"
              variant="secondary"
              size="lg"
              fullWidth
              style={{ flexBasis: "100%" }}
              onPress={goToCourse}
            />
          ) : null}
        </TutorBlock>

        {granted.nextLessonRequiresPro ? (
          <Text
            style={[TYPE.footnote, { color: colors.secondaryLabel, marginTop: -12 }]}
          >
            {`Lesson ${granted.position + 1} is part of Pro.`}
          </Text>
        ) : null}

        <View style={{ gap: 10 }}>
          {takeaway ? (
            <NoteCard slug={granted.trackSlug} tutorName={tutor.name} label="Recap">
              {takeaway}
            </NoteCard>
          ) : (
            <NoteCard slug={granted.trackSlug} tutorName={tutor.name}>
              {completeLine}
            </NoteCard>
          )}
          {tip ? (
            <View style={[styles.tip, { backgroundColor: colors.fill }]}>
              <Ionicons name="bulb" size={16} color={colors.secondaryLabel} />
              <Text
                selectable
                style={[TYPE.subhead, { color: colors.label, flex: 1 }]}
              >
                {tip}
              </Text>
            </View>
          ) : null}
        </View>

        {corrections.length > 0 ? (
          <View style={{ gap: 10 }}>
            <SectionHeader title="Fix for next time" />
            <View style={{ gap: 10 }}>
              {corrections.map((fix) => (
                <CorrectionCard
                  key={`${fix.yourText}->${fix.better}`}
                  yourText={fix.yourText}
                  better={fix.better}
                  why={fix.why}
                />
              ))}
            </View>
          </View>
        ) : null}

        {phrases.length > 0 ? (
          <View style={{ gap: 10 }}>
            <SectionHeader
              title={recapPhrases.length > 0 ? "Phrases you met" : "Phrases from this lesson"}
            />
            <View style={{ gap: 10 }}>
              {phrases.map((item) => (
                <NewPhraseCard
                  key={item.text}
                  compact
                  text={item.text}
                  meaning={item.meaning}
                  soundsLike={item.soundsLike}
                />
              ))}
            </View>
          </View>
        ) : null}

        <Button
          title="Practise again"
          variant="plain"
          size="md"
          fullWidth
          onPress={() => router.back()}
        />
      </ScrollView>
    </TutorWorld>
  );
}

/** Big check tile in the track accent. Pops once on mount. */
function CheckBadge() {
  const lesson = useLessonColors();
  const reduceMotion = useReduceMotion();
  const scale = useRef(new Animated.Value(reduceMotion ? 1 : 0.6)).current;
  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, scale]);
  return (
    <Animated.View
      accessible
      accessibilityLabel="Lesson complete"
      style={{
        width: 72,
        height: 72,
        borderRadius: 24,
        borderCurve: "continuous",
        backgroundColor: lesson.accent,
        borderBottomWidth: EDGE.md,
        borderBottomColor: lesson.accentEdge,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale }],
      }}
    >
      <Ionicons name="checkmark" size={40} color={lesson.onAccent} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: RADIUS.sm,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});

import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import {
  getLessonGuide,
  tutorForCourse,
  type LessonKeyPhrase,
  type PhraseRegister,
} from "@language-tutor/contracts";
import { useQuery } from "convex/react";
import { useAudioPlayer } from "expo-audio";
import {
  Stack,
  useLocalSearchParams,
  useRouter,
  type ErrorBoundaryProps,
} from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Button,
  Chip,
  ErrorText,
  Kicker,
  ProChip,
  SectionHeader,
  StateView,
  Surface,
  TutorBlock,
  TutorWorld,
  TYPE,
  haptics,
  useStackHeaderOptions,
} from "@/components/UiPrimitives";
import { AuthGateState } from "@/components/AuthGateState";
import { PhraseLine, TutorBubble } from "@/components/TeachingCards";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useLessonColors, useTheme, useTutorColors } from "@/hooks/useTheme";
import { voiceCallsSupported } from "@/hooks/useVoiceCall";
import { requestTutorAudioUrl } from "@/lib/api";
import { enterPlaybackAudioMode } from "@/lib/audioSession";

const LOAD_ERROR = "Couldn't load this lesson. Try again.";
const AUDIO_ERROR = "Couldn't play the phrase. Try again.";

const LANGUAGE_NAMES: Record<string, string> = {
  fr: "French",
  de: "German",
  es: "Spanish",
};

const REGISTER_LABELS: Record<PhraseRegister, string | undefined> = {
  core: undefined,
  casual: "Casual",
  polite: "Polite",
  "follow-up": "Follow-up",
};

function slugFromKey(lessonKey: string) {
  const code = lessonKey.split(".")[0] ?? "fr";
  return code === "de" || code === "es" ? code : "fr";
}

/** "Greet the tutor." -> "greet the tutor" */
function toLearnPhrase(objective: string) {
  const trimmed = objective.trim().replace(/[.!]+$/, "");
  if (!trimmed) return "";
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/**
 * The place in a scene setting, for the pin label: the last capitalised
 * name after "in", "at", "to" or "toward" ("A café terrace in Lyon, mid-morning"
 * -> "Lyon", "A table in Le Marais, Paris" -> "Le Marais, Paris").
 */
function scenePlace(setting: string): string | null {
  const re = /\b(?:in|at|to|toward)\s+(\p{Lu}[^,]*(?:,\s*\p{Lu}[^,]*)*)/gu;
  let place: string | null = null;
  for (const m of setting.matchAll(re)) place = m[1].trim();
  return place;
}

/** Name the tutor and language in generic guide copy. */
function personalize(text: string, tutorName: string, language: string) {
  return text
    .replace(/\byour tutor’s\b/gi, `${tutorName}’s`)
    .replace(/\byour tutor's\b/gi, `${tutorName}'s`)
    .replace(/\bthe tutor’s\b/gi, `${tutorName}’s`)
    .replace(/\bthe tutor's\b/gi, `${tutorName}'s`)
    .replace(/\byour tutor\b/gi, tutorName)
    .replace(/\bthe tutor\b/gi, tutorName)
    .replace(/\b(the|your) target language\b/gi, language);
}

function sentence(text: string) {
  const t = text.trim();
  if (!t) return t;
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** "Beginner · A1" -> "Beginner" */
function levelName(levelLabel: string | undefined) {
  return levelLabel?.split("·")[0]?.trim() || null;
}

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
        message={LOAD_ERROR}
        onAction={() => void retry()}
      />
    </ScrollView>
  );
}

/** A Fredoka section heading over its content. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 10 }}>
      <SectionHeader title={title} description={description} />
      {children}
    </View>
  );
}

/** Round check tile for the Goals list. */
function CheckTile({ done }: { done: boolean }) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  return (
    <View
      style={[
        styles.roundTile,
        { backgroundColor: done ? lesson.accent : colors.fill },
      ]}
    >
      <Ionicons
        name="checkmark"
        size={16}
        color={done ? lesson.onAccent : colors.tertiaryLabel}
      />
    </View>
  );
}

/** Round number tile for "How it works". */
function NumberTile({ n }: { n: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.roundTile, { backgroundColor: colors.fill }]}>
      <Text style={[TYPE.count, { color: colors.secondaryLabel }]}>{n}</Text>
    </View>
  );
}

/** A tile + text row inside a card surface. */
function TileRow({
  tile,
  children,
  first,
}: {
  tile: ReactNode;
  children: ReactNode;
  first: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.tileRow,
        !first && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.separator,
        },
      ]}
    >
      {tile}
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

export default function LessonOverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ key?: string }>();
  const lessonKey = decodeURIComponent(
    typeof params.key === "string" ? params.key : ""
  );

  const { colors, resolved } = useTheme();
  const headerOptions = useStackHeaderOptions("standard");
  const { getToken } = useAuth();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;

  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated && lessonKey ? { lessonKey } : "skip"
  );
  const prerequisiteKey =
    lesson && lesson.access === "denied" ? lesson.prerequisiteLessonKey : null;
  const prerequisite = useQuery(
    api.catalog.getLesson,
    isAuthenticated && prerequisiteKey ? { lessonKey: prerequisiteKey } : "skip"
  );

  const worldSlug =
    lesson && lesson.access === "granted"
      ? lesson.trackSlug
      : slugFromKey(lessonKey);
  const tutorInk = useTutorColors(worldSlug).ink;

  const audioPlayer = useAudioPlayer(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState(false);

  const getApiToken = useCallback(
    async (skipCache = false) => (await getToken({ skipCache })) ?? null,
    [getToken]
  );

  const screenOptions = (
    <Stack.Screen
      options={{
        ...headerOptions,
        title: "",
        statusBarStyle: resolved === "dark" ? "light" : "dark",
        headerStyle: { backgroundColor: colors.groupedBackground },
        contentStyle: { backgroundColor: colors.groupedBackground },
      }}
    />
  );

  if (!lessonKey || lesson === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        {lessonKey && authGate.state !== "ready" ? (
          <AuthGateState
            state={authGate.state}
            onRetry={authGate.retry}
            onSignOut={authGate.signOut}
          />
        ) : lessonKey ? (
          <StateView kind="loading" />
        ) : (
          <StateView
            kind="error"
            message={LOAD_ERROR}
            actionLabel="Back"
            onAction={() => router.back()}
          />
        )}
      </View>
    );
  }

  if (!lesson || (lesson.access === "denied" && lesson.code === "LESSON_UNPUBLISHED")) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        <StateView
          kind="error"
          message={LOAD_ERROR}
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const granted = lesson.access === "granted" ? lesson : null;
  const denied = lesson.access === "denied" ? lesson : null;
  const slug = granted?.trackSlug ?? slugFromKey(lesson.lessonKey);
  const tutor = tutorForCourse(slug);
  const guide = getLessonGuide(lesson.lessonKey);
  const isCompleted = lesson.isCompleted;
  const proLocked = denied?.code === "FORBIDDEN_PRO_REQUIRED";
  const sequenceLocked = denied?.code === "FORBIDDEN_SEQUENCE_LOCKED";
  const prereqPosition =
    prerequisite && prerequisite.access === "granted"
      ? prerequisite.position
      : null;

  const language = granted?.trackDisplayName ?? LANGUAGE_NAMES[slug] ?? "French";

  const meta = [
    language,
    levelName(guide?.levelLabel),
    granted ? `Lesson ${granted.position}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const learnLine = toLearnPhrase(personalize(lesson.objective, tutor.name, language));

  // Main phrase (with audio) first, then the guide's phrases without repeats.
  const mainPhrase = granted
    ? { phrase: granted.examplePhrase, meaning: granted.englishMeaning }
    : null;
  const otherPhrases: LessonKeyPhrase[] = (guide?.keyPhrases ?? []).filter(
    (p) => p.phrase.trim() !== mainPhrase?.phrase.trim()
  );

  async function playMainPhrase() {
    if (!granted || audioLoading) return;
    setAudioError(false);
    setAudioLoading(true);
    try {
      const tts = await requestTutorAudioUrl(granted.lessonKey, getApiToken);
      const url = tts.ok ? tts.url : granted.referenceAudioUrl;
      if (!url) {
        setAudioError(true);
        return;
      }
      // Play even with the ringer switch on silent.
      await enterPlaybackAudioMode();
      audioPlayer.replace(url);
      audioPlayer.play();
    } catch {
      setAudioError(true);
    } finally {
      setAudioLoading(false);
    }
  }

  const encodedKey = encodeURIComponent(lesson.lessonKey);

  function startLesson() {
    haptics.light();
    router.push(`/lessons/${encodedKey}`);
  }

  function callTutor() {
    haptics.light();
    router.push(`/lessons/${encodedKey}?call=1`);
  }

  function openPrerequisite() {
    if (!prerequisiteKey) return;
    haptics.light();
    router.replace(`/lessons/${encodeURIComponent(prerequisiteKey)}/overview`);
  }

  function upgrade() {
    haptics.light();
    router.push("/billing");
  }

  // ------------------------------------------------------------ actions

  let actions: ReactNode;
  if (proLocked) {
    actions = (
      <Button
        title="Upgrade to Pro"
        icon="sparkles"
        variant="sun"
        size="lg"
        fullWidth
        style={{ flexBasis: "100%" }}
        onPress={upgrade}
      />
    );
  } else if (sequenceLocked) {
    actions = prerequisiteKey ? (
      <Button
        title={
          prereqPosition != null
            ? `Go to lesson ${prereqPosition}`
            : "Go to previous lesson"
        }
        variant="tutor"
        size="lg"
        fullWidth
        style={{ flexBasis: "100%" }}
        onPress={openPrerequisite}
      />
    ) : null;
  } else {
    actions = (
      <>
        <Button
          title={isCompleted ? "Practise again" : "Start chat"}
          icon="chatbubbles"
          variant="tutor"
          size="lg"
          style={styles.action}
          onPress={startLesson}
        />
        {voiceCallsSupported() ? (
          <Button
            title={`Call ${tutor.name}`}
            icon="call"
            variant="secondary"
            size="lg"
            style={styles.action}
            accessibilityLabel={`Call ${tutor.name}`}
            onPress={callTutor}
          />
        ) : null}
      </>
    );
  }

  const statusLine = isCompleted ? (
    <Chip icon="checkmark-circle" label="Completed" tone="success" />
  ) : proLocked ? (
    <View style={styles.statusRow}>
      <ProChip locked />
      <Text style={[TYPE.subhead, { color: tutorInk, flex: 1 }]}>
        Pro unlocks every lesson in French, German and Spanish.
      </Text>
    </View>
  ) : sequenceLocked ? (
    <View style={styles.statusRow}>
      <Ionicons name="lock-closed" size={15} color={tutorInk} />
      <Text style={[TYPE.subhead, { color: tutorInk, flex: 1 }]}>
        {prereqPosition != null
          ? `Finish lesson ${prereqPosition} first.`
          : "Finish the previous lesson first."}
      </Text>
    </View>
  ) : null;

  const steps = [
    "Read the scene and the key phrases.",
    `Chat or call ${tutor.name}. ${tutor.name} plays the scene with you and corrects you as you go.`,
    "Finish the lesson when you feel ready.",
  ];

  const lessonLine = granted
    ? `Lesson ${granted.position} with ${tutor.name}`
    : `with ${tutor.name}`;
  const detailLine = [
    meta,
    guide ? `About ${guide.estimatedMinutes} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <TutorWorld slug={slug}>
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 16) + 24,
            gap: 28,
          }}
        >
          {/* Header */}
          <TutorBlock
            slug={slug}
            featured
            kicker={lessonLine}
            title={lesson.title}
            description={learnLine ? `You'll learn to ${learnLine}.` : undefined}
            meta={
              <View style={{ gap: 10 }}>
                {detailLine ? (
                  <Text
                    style={[
                      TYPE.footnote,
                      { color: tutorInk, fontVariant: ["tabular-nums"] },
                    ]}
                  >
                    {detailLine}
                  </Text>
                ) : null}
                {statusLine}
              </View>
            }
          >
            {actions}
          </TutorBlock>

          {/* Goals */}
          {guide && guide.practiceSteps.length > 0 ? (
            <Section title="Goals">
              <Surface padding={0} contentStyle={{ paddingHorizontal: 16 }}>
                {guide.practiceSteps.map((step, index) => (
                  <TileRow
                    key={step}
                    first={index === 0}
                    tile={<CheckTile done={isCompleted} />}
                  >
                    <Text style={[TYPE.body, { color: colors.label }]}>
                      {sentence(personalize(step, tutor.name, language))}
                    </Text>
                  </TileRow>
                ))}
              </Surface>
            </Section>
          ) : null}

          {/* The scene */}
          {guide ? (
            <Section title="The scene">
              <Surface tone="tutorSoft" contentStyle={{ gap: 8 }}>
                <Kicker icon="location" tone="tutor">
                  {scenePlace(guide.setting) ?? language}
                </Kicker>
                <Text selectable style={[TYPE.body, { color: colors.label }]}>
                  {sentence(guide.setting)}
                </Text>
                {guide.roleplayBrief ? (
                  <Text
                    style={[TYPE.subhead, { color: colors.secondaryLabel }]}
                  >
                    {sentence(
                      personalize(guide.roleplayBrief, tutor.name, language)
                    )}
                  </Text>
                ) : null}
              </Surface>
            </Section>
          ) : null}

          {/* Key phrases */}
          {mainPhrase || otherPhrases.length > 0 ? (
            <Section title="Key phrases">
              <View style={{ gap: 8 }}>
                {mainPhrase ? (
                  <TutorBubble slug={slug} tail={false} style={styles.phraseBubble}>
                    <PhraseLine
                      slug={slug}
                      phrase={mainPhrase.phrase}
                      meaning={mainPhrase.meaning}
                      onPlay={() => void playMainPhrase()}
                      playLoading={audioLoading}
                    />
                  </TutorBubble>
                ) : null}
                {otherPhrases.map((p) => {
                  const register = REGISTER_LABELS[p.register];
                  return (
                    <TutorBubble
                      key={p.phrase}
                      slug={slug}
                      tail={false}
                      style={styles.phraseBubble}
                    >
                      <View style={{ gap: 6 }}>
                        <PhraseLine slug={slug} phrase={p.phrase} meaning={p.meaning} />
                        {register ? (
                          <View style={{ flexDirection: "row" }}>
                            <Chip label={register} tone="tutor" />
                          </View>
                        ) : null}
                      </View>
                    </TutorBubble>
                  );
                })}
                {audioError ? (
                  <ErrorText
                    message={AUDIO_ERROR}
                    actionLabel="Try again"
                    onAction={() => void playMainPhrase()}
                  />
                ) : null}
              </View>
            </Section>
          ) : null}

          {/* Language note */}
          {guide ? (
            <Section title="Language note">
              <Surface contentStyle={{ gap: 8 }}>
                <Text style={[TYPE.title3, { color: colors.label }]}>
                  {guide.languageNote.title}
                </Text>
                <Text selectable style={[TYPE.body, { color: colors.label }]}>
                  {guide.languageNote.explanation}
                </Text>
                {guide.languageNote.tip ? (
                  <View
                    style={[styles.tip, { backgroundColor: colors.fill }]}
                  >
                    <Ionicons name="bulb" size={16} color={colors.secondaryLabel} />
                    <Text
                      selectable
                      style={[TYPE.subhead, { color: colors.label, flex: 1 }]}
                    >
                      {guide.languageNote.tip}
                    </Text>
                  </View>
                ) : null}
              </Surface>
            </Section>
          ) : null}

          {/* How it works */}
          <Section title="How it works">
            <Surface padding={0} contentStyle={{ paddingHorizontal: 16 }}>
              {steps.map((step, index) => (
                <TileRow
                  key={step}
                  first={index === 0}
                  tile={<NumberTile n={index + 1} />}
                >
                  <Text style={[TYPE.body, { color: colors.label }]}>{step}</Text>
                </TileRow>
              ))}
            </Surface>
          </Section>

          {/* Start again at the end, so the learner needn't scroll back up. */}
          {actions ? (
            <View style={styles.bottomActions}>{actions}</View>
          ) : null}
        </ScrollView>
      </View>
    </TutorWorld>
  );
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  action: {
    flexGrow: 1,
    flexBasis: 140,
  },
  bottomActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  roundTile: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tileRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
  },
  phraseBubble: {
    maxWidth: "100%",
    alignSelf: "stretch",
  },
  tip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 12,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
});

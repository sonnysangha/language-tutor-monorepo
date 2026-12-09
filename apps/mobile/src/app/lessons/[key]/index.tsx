import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import type { Id } from "@language-tutor/backend/dataModel";
import {
  getLessonGuide,
  tutorForCourse,
  type PhraseRegister,
} from "@language-tutor/contracts";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TutorAvatar } from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";
import { useVoiceCall } from "@/hooks/useVoiceCall";
import {
  askTextTutor,
  navigateVoiceLesson,
  requestTutorAudioUrl,
  type TextTutorMessage,
} from "@/lib/api";

type LessonTab = "practice" | "guide";

const REGISTER_LABELS: Record<PhraseRegister, string> = {
  core: "Core",
  casual: "Casual",
  polite: "Polite",
  "follow-up": "Follow-up",
};

const STAGE_LABELS = ["Warm-up", "Expand", "Roleplay", "Ready to complete"];

export default function LessonScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ key?: string }>();
  const lessonKey = decodeURIComponent(
    typeof params.key === "string" ? params.key : "fr.m01.hello"
  );

  const { colors } = useTheme();
  const { getToken } = useAuth();
  const { isAuthenticated } = useConvexAuth();

  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  const createAttempt = useMutation(api.attempts.createAttempt);
  const cancelActiveAttempt = useMutation(api.attempts.cancelActiveAttempt);
  const completeLessonManually = useMutation(
    api.progress.completeLessonManually
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const audioPlayer = useAudioPlayer(null);
  const voice = useVoiceCall();

  const [activeTab, setActiveTab] = useState<LessonTab>("practice");
  const [showHints, setShowHints] = useState(false);

  const [activeAttemptId, setActiveAttemptId] =
    useState<Id<"lessonAttempts"> | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState("");

  const [textMessages, setTextMessages] = useState<TextTutorMessage[]>([]);
  const [textDraft, setTextDraft] = useState("");
  const [textSending, setTextSending] = useState<string | null>(null);
  const [textError, setTextError] = useState("");
  const [navError, setNavError] = useState("");
  const [completing, setCompleting] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const activeAttempt = useQuery(
    api.attempts.getAttempt,
    isAuthenticated && activeAttemptId ? { attemptId: activeAttemptId } : "skip"
  );

  const getApiToken = useCallback(
    async (skipCache = false) => {
      return (await getToken({ skipCache })) ?? null;
    },
    [getToken]
  );

  useEffect(() => {
    setActiveTab("practice");
    setShowHints(false);
    setTextMessages([]);
    setTextDraft("");
    setTextError("");
    setAudioError("");
    setNavError("");
  }, [lessonKey]);

  // React to server-side session expiry or tutor-triggered lesson switch
  useEffect(() => {
    if (!activeAttempt || !activeAttemptId) return;

    if (!activeAttempt.isActive && voice.status === "live") {
      void voice.end(null, getApiToken);
      setActiveAttemptId(null);
    }

    if (
      activeAttempt.isActive &&
      activeAttempt.requestedLessonKey &&
      activeAttempt.requestedLessonKey !== lessonKey
    ) {
      const targetKey = activeAttempt.requestedLessonKey;
      if (lesson && lesson.access === "granted") {
        void saveTrackPosition({
          trackSlug: lesson.trackSlug,
          lessonKey: targetKey,
        }).catch(() => {});
      }
      router.replace(`/lessons/${encodeURIComponent(targetKey)}`);
    }
  }, [
    activeAttempt,
    activeAttemptId,
    voice,
    getApiToken,
    lessonKey,
    lesson,
    saveTrackPosition,
    router,
  ]);

  async function handlePlayAudio() {
    if (!lesson || lesson.access !== "granted") return;
    setAudioError("");
    setAudioLoading(true);
    try {
      const tts = await requestTutorAudioUrl(lesson.lessonKey, getApiToken);
      const url = tts.ok ? tts.url : lesson.referenceAudioUrl;
      if (!url) {
        setAudioError(tts.ok ? "Audio unavailable." : tts.error);
        return;
      }
      audioPlayer.replace(url);
      audioPlayer.play();
    } catch {
      setAudioError("Couldn’t play the audio. Try again.");
    } finally {
      setAudioLoading(false);
    }
  }

  async function sendTextMessage(messageText: string) {
    const trimmed = messageText.trim();
    if (!trimmed || textSending || !lesson || lesson.access !== "granted") {
      return;
    }

    setActiveTab("practice");
    setShowHints(false);
    setTextDraft("");
    setTextError("");
    setTextSending(trimmed);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    const res = await askTextTutor(
      lesson.lessonKey,
      textMessages.map((m) => ({ role: m.role, content: m.content })),
      trimmed,
      getApiToken
    );

    setTextSending(null);
    if (!res.ok) {
      setTextError(res.error);
      setTextDraft(trimmed);
      return;
    }

    setTextMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: trimmed },
      { id: `a-${Date.now() + 1}`, role: "assistant", content: res.reply },
    ]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }

  async function handleSendText() {
    await sendTextMessage(textDraft);
  }

  async function handleStartVoice() {
    if (!lesson || lesson.access !== "granted") return;
    setActiveTab("practice");
    setShowHints(false);
    let createdId: Id<"lessonAttempts"> | null = null;
    try {
      const created = await createAttempt({
        lessonKey: lesson.lessonKey,
        idempotencyKey: `${lesson.lessonKey}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      createdId = created.attemptId;

      const started = await voice.start({
        attemptId: String(created.attemptId),
        getApiToken,
        onDisconnect: () => {
          if (createdId) {
            void cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
          }
          setActiveAttemptId(null);
        },
      });

      if (!started.ok) {
        await cancelActiveAttempt({ attemptId: created.attemptId }).catch(
          () => {}
        );
        return;
      }

      setActiveAttemptId(created.attemptId);
    } catch {
      if (createdId) {
        await cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
      }
    }
  }

  async function handleEndVoice() {
    const id = activeAttemptId;
    setActiveAttemptId(null);
    await voice.end(id ? String(id) : null, getApiToken);
    if (id) {
      await cancelActiveAttempt({ attemptId: id }).catch(() => {});
    }
  }

  async function handleMarkComplete() {
    if (!lesson || lesson.access !== "granted" || completing) return;
    setCompleting(true);
    try {
      const res = await completeLessonManually({
        lessonKey: lesson.lessonKey,
        ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
      });
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      router.push({
        pathname: "/lessons/[key]/result",
        params: { key: lesson.lessonKey, source: res.source },
      });
    } catch (err) {
      setNavError(
        err instanceof Error ? err.message : "Could not save progress."
      );
    } finally {
      setCompleting(false);
    }
  }

  async function handleSwitchLesson(
    targetKey: string,
    direction: "next" | "previous"
  ) {
    if (!lesson || lesson.access !== "granted") return;
    setNavError("");
    if (voice.status === "live" && activeAttemptId) {
      const res = await navigateVoiceLesson(
        String(activeAttemptId),
        lesson.lessonKey,
        direction,
        getApiToken
      );
      if (!res.ok) setNavError(res.error);
      return;
    }
    void saveTrackPosition({
      trackSlug: lesson.trackSlug,
      lessonKey: targetKey,
    }).catch(() => {});
    router.replace(`/lessons/${encodeURIComponent(targetKey)}`);
  }

  function handleAdvance() {
    if (!lesson || lesson.access !== "granted") return;
    if (!lesson.nextLessonKey) {
      router.push(`/tracks/${lesson.trackSlug}`);
      return;
    }
    if (lesson.nextLessonRequiresPro) {
      router.push("/billing");
      return;
    }
    if (!lesson.nextLessonLocked) {
      void handleSwitchLesson(lesson.nextLessonKey, "next");
    }
  }

  const granted = lesson && lesson.access === "granted" ? lesson : null;
  const tutor = granted ? tutorForCourse(granted.trackSlug) : null;
  const guide = granted ? getLessonGuide(granted.lessonKey) : null;

  const showVoiceConversation =
    voice.status === "live" || voice.status === "ended";
  const showOpeningExamples =
    !showVoiceConversation && textMessages.length === 0 && !textSending;

  const learnerTurns =
    textMessages.filter((m) => m.role === "user").length +
    voice.turns.filter((t) => t.learner).length;
  const stageIndex =
    granted?.isCompleted && learnerTurns === 0
      ? 3
      : Math.min(learnerTurns, STAGE_LABELS.length - 1);
  const stageCaption =
    granted?.isCompleted && learnerTurns === 0
      ? "Completed · Practice anytime"
      : `${STAGE_LABELS[stageIndex]} · ${stageIndex + 1}/${STAGE_LABELS.length}`;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.navigationBorder,
              backgroundColor: colors.background,
            },
          ]}
        >
          <Pressable
            onPress={() => {
              if (activeAttemptId) void handleEndVoice();
              router.back();
            }}
            style={styles.iconBtn}
          >
            <Ionicons name="chevron-back" size={24} color={colors.sidebarInk} />
          </Pressable>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={[styles.headerTitle, { color: colors.label }]}
            >
              {lesson ? lesson.title : "Lesson"}
            </Text>
            {granted && (
              <Text style={{ fontSize: 12, color: colors.secondaryLabel }}>
                {granted.trackDisplayName} · Module {granted.moduleNumber} ·
                Lesson {granted.position}
                {guide ? ` · ~${guide.estimatedMinutes} min` : ""}
              </Text>
            )}
          </View>

          {granted &&
            (granted.isCompleted ? (
              <Pressable
                onPress={handleAdvance}
                disabled={
                  granted.nextLessonLocked && !granted.nextLessonRequiresPro
                }
                style={[styles.nextBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.nextBtnText}>
                  {!granted.nextLessonKey
                    ? "Done"
                    : granted.nextLessonRequiresPro
                      ? "Unlock"
                      : "Next"}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void handleMarkComplete()}
                disabled={completing}
                accessibilityLabel="Mark complete"
                style={styles.iconBtn}
              >
                {completing ? (
                  <ActivityIndicator size="small" color={colors.sidebarInk} />
                ) : (
                  <Ionicons
                    name={
                      stageIndex >= 3
                        ? "checkmark-circle"
                        : "checkmark-circle-outline"
                    }
                    size={26}
                    color={
                      stageIndex >= 3 ? colors.lessonSuccess : colors.sidebarInk
                    }
                  />
                )}
              </Pressable>
            ))}
        </View>

        {granted && guide && (
          <View
            style={[
              styles.tabBarWrap,
              { borderBottomColor: colors.navigationBorder },
            ]}
          >
            <View
              style={[
                styles.segmentedControl,
                { backgroundColor: colors.secondaryBackground },
              ]}
            >
              <Pressable
                onPress={() => setActiveTab("practice")}
                style={[
                  styles.segmentItem,
                  activeTab === "practice" && {
                    backgroundColor: colors.navigationSelected,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    {
                      color:
                        activeTab === "practice"
                          ? colors.sidebarInk
                          : colors.secondaryLabel,
                    },
                  ]}
                >
                  Practice
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTab("guide")}
                style={[
                  styles.segmentItem,
                  activeTab === "guide" && {
                    backgroundColor: colors.navigationSelected,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    {
                      color:
                        activeTab === "guide"
                          ? colors.sidebarInk
                          : colors.secondaryLabel,
                    },
                  ]}
                >
                  Lesson Guide ({guide.keyPhrases.length} phrases)
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {lesson === undefined ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={colors.accent} />
              <Text style={{ color: colors.secondaryLabel }}>
                Loading lesson…
              </Text>
            </View>
          ) : lesson.access === "denied" ? (
            <View style={styles.centerBox}>
              <Ionicons
                name="lock-closed-outline"
                size={36}
                color={colors.secondaryLabel}
              />
              <Text style={[styles.deniedTitle, { color: colors.label }]}>
                {lesson.code === "FORBIDDEN_PRO_REQUIRED"
                  ? "Pro lesson"
                  : "Finish the previous lesson first"}
              </Text>
              <Text
                style={{
                  color: colors.secondaryLabel,
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                {lesson.message}
              </Text>
              {lesson.code === "FORBIDDEN_PRO_REQUIRED" ? (
                <Pressable
                  onPress={() => router.push("/billing")}
                  style={[styles.deniedBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.deniedBtnText}>Upgrade to Pro</Text>
                </Pressable>
              ) : lesson.prerequisiteLessonKey ? (
                <Pressable
                  onPress={() =>
                    router.replace(
                      `/lessons/${encodeURIComponent(lesson.prerequisiteLessonKey!)}`
                    )
                  }
                >
                  <Text
                    style={{
                      color: colors.sidebarInk,
                      fontWeight: "600",
                      marginTop: 6,
                    }}
                  >
                    Go to previous lesson
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : activeTab === "guide" && guide ? (
            <View style={styles.guideWrap}>
              <View style={styles.guideSection}>
                <Text
                  style={[styles.kicker, { color: colors.sidebarInk }]}
                >
                  {guide.levelLabel} · ~{guide.estimatedMinutes} MIN
                </Text>
                <Text style={[styles.guideHeading, { color: colors.label }]}>
                  {guide.setting}
                </Text>
                <Text
                  style={[styles.guideBody, { color: colors.secondaryLabel }]}
                >
                  {guide.roleplayBrief}
                </Text>

                <View style={styles.goalList}>
                  {guide.practiceSteps.map((step, idx) => (
                    <View key={step} style={styles.goalRow}>
                      <View
                        style={[
                          styles.goalNum,
                          { backgroundColor: colors.navigationSelected },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: colors.sidebarInk,
                          }}
                        >
                          {idx + 1}
                        </Text>
                      </View>
                      <Text
                        style={[styles.goalText, { color: colors.label }]}
                      >
                        {step}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.navigationBorder },
                ]}
              />

              <View style={styles.guideSection}>
                <Text style={[styles.sectionTitle, { color: colors.label }]}>
                  Key phrases
                </Text>
                <View>
                  {guide.keyPhrases.map((item, idx) => (
                    <View
                      key={item.phrase}
                      style={[
                        styles.phraseListItem,
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.navigationBorder,
                        },
                      ]}
                    >
                      <View style={styles.phraseListHeader}>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <View style={styles.phraseTitleLine}>
                            <Text
                              style={[
                                styles.phraseListTitle,
                                { color: colors.label },
                              ]}
                            >
                              {item.phrase}
                            </Text>
                            <View
                              style={[
                                styles.registerPill,
                                {
                                  backgroundColor:
                                    item.register === "core"
                                      ? colors.navigationSelected
                                      : colors.secondaryBackground,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: "600",
                                  color:
                                    item.register === "core"
                                      ? colors.sidebarInk
                                      : colors.secondaryLabel,
                                }}
                              >
                                {REGISTER_LABELS[item.register]}
                              </Text>
                            </View>
                          </View>
                          <Text
                            style={{
                              fontSize: 14,
                              color: colors.label,
                              marginTop: 2,
                            }}
                          >
                            {item.meaning}
                          </Text>
                        </View>

                        {idx === 0 ? (
                          <Pressable
                            disabled={
                              audioLoading ||
                              voice.status === "live" ||
                              voice.status === "connecting"
                            }
                            onPress={() => void handlePlayAudio()}
                            accessibilityLabel="Play pronunciation"
                            style={[
                              styles.miniActionBtn,
                              { backgroundColor: colors.navigationSelected },
                            ]}
                          >
                            {audioLoading ? (
                              <ActivityIndicator
                                size="small"
                                color={colors.sidebarInk}
                              />
                            ) : (
                              <Ionicons
                                name="volume-high"
                                size={17}
                                color={colors.sidebarInk}
                              />
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => {
                              setTextDraft(item.phrase);
                              setActiveTab("practice");
                            }}
                            accessibilityLabel={`Try ${item.phrase} in chat`}
                            style={[
                              styles.miniActionBtn,
                              { backgroundColor: colors.secondaryBackground },
                            ]}
                          >
                            <Ionicons
                              name="chatbubble-outline"
                              size={15}
                              color={colors.sidebarInk}
                            />
                          </Pressable>
                        )}
                      </View>
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.secondaryLabel,
                          marginTop: 4,
                        }}
                      >
                        Sounds like {item.pronunciation}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          lineHeight: 19,
                          color: colors.secondaryLabel,
                          marginTop: 4,
                        }}
                      >
                        {item.note}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.navigationBorder },
                ]}
              />

              <View style={styles.guideSection}>
                <Text style={[styles.sectionTitle, { color: colors.label }]}>
                  Language & culture note
                </Text>
                <View
                  style={[
                    styles.noteCallout,
                    {
                      borderLeftColor: colors.accent,
                      backgroundColor: colors.secondaryBackground,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "700",
                      color: colors.label,
                    }}
                  >
                    {guide.languageNote.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 14,
                      lineHeight: 21,
                      color: colors.label,
                    }}
                  >
                    {guide.languageNote.explanation}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      lineHeight: 19,
                      color: colors.sidebarInk,
                      fontWeight: "500",
                    }}
                  >
                    Tip: {guide.languageNote.tip}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.navigationBorder },
                ]}
              />

              <View style={styles.guideSection}>
                <Text style={[styles.sectionTitle, { color: colors.label }]}>
                  Sample conversation
                </Text>
                <View style={{ gap: 10 }}>
                  {guide.sampleDialogue.map((turn, idx) =>
                    turn.speaker === "tutor" ? (
                      <View key={idx} style={styles.sampleTutorRow}>
                        <TutorAvatar slug={lesson.trackSlug} size={24} />
                        <View
                          style={[
                            styles.sampleBubble,
                            { backgroundColor: colors.secondaryBackground },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: colors.label,
                            }}
                          >
                            {turn.text}
                          </Text>
                          <Text
                            style={{
                              fontSize: 12,
                              color: colors.secondaryLabel,
                              marginTop: 3,
                            }}
                          >
                            {turn.translation}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View key={idx} style={styles.sampleLearnerRow}>
                        <View
                          style={[
                            styles.sampleBubble,
                            {
                              backgroundColor: colors.navigationSelected,
                              borderTopRightRadius: 6,
                              borderTopLeftRadius: 16,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: colors.label,
                            }}
                          >
                            {turn.text}
                          </Text>
                          <Text
                            style={{
                              fontSize: 12,
                              color: colors.secondaryLabel,
                              marginTop: 3,
                            }}
                          >
                            {turn.translation}
                          </Text>
                        </View>
                      </View>
                    )
                  )}
                </View>
              </View>

              <Pressable
                onPress={() => setActiveTab("practice")}
                style={[styles.primaryCta, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.primaryCtaText}>
                  Practice with {tutor?.name}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {lesson.previousLessonKey && (
                <Pressable
                  onPress={() =>
                    void handleSwitchLesson(
                      lesson.previousLessonKey!,
                      "previous"
                    )
                  }
                  style={styles.prevRow}
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={colors.sidebarInk}
                  />
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color: colors.sidebarInk,
                    }}
                  >
                    Previous lesson
                  </Text>
                </Pressable>
              )}

              <View style={styles.tutorHero}>
                <TutorAvatar slug={lesson.trackSlug} size={54} />
                <Text style={[styles.tutorName, { color: colors.label }]}>
                  {tutor?.name}
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: colors.secondaryLabel,
                    textAlign: "center",
                    lineHeight: 20,
                  }}
                >
                  {guide ? guide.setting : lesson.objective}
                </Text>
              </View>

              <View style={styles.stageWrap}>
                <View style={styles.stageBars}>
                  {STAGE_LABELS.map((label, idx) => (
                    <View
                      key={label}
                      style={[
                        styles.stageBar,
                        {
                          backgroundColor:
                            idx <= stageIndex
                              ? stageIndex === 3
                                ? colors.lessonSuccess
                                : colors.accent
                              : colors.navigationBorder,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    color:
                      stageIndex === 3
                        ? colors.lessonSuccess
                        : colors.secondaryLabel,
                    fontWeight: "600",
                  }}
                >
                  {stageCaption}
                </Text>
              </View>

              <View style={styles.thread}>
                <View style={styles.tutorRow}>
                  <TutorAvatar slug={lesson.trackSlug} size={28} />
                  <View style={{ flex: 1, gap: 8 }}>
                    {showOpeningExamples && (
                      <View
                        style={[
                          styles.tutorBubble,
                          { backgroundColor: colors.secondaryBackground },
                        ]}
                      >
                        <Text
                          style={{
                            color: colors.label,
                            fontSize: 15,
                            lineHeight: 21,
                          }}
                        >
                          Hi, I’m {tutor?.name}. Let’s practice how to{" "}
                          {lesson.objective
                            .trim()
                            .replace(/[.!?]+$/, "")
                            .replace(/^./, (c) => c.toLowerCase())}{" "}
                          and build it into a real conversation.
                        </Text>
                      </View>
                    )}

                    <View
                      style={[
                        styles.phraseCard,
                        { backgroundColor: colors.secondaryBackground },
                      ]}
                    >
                      <View style={styles.phraseRow}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={[styles.phraseText, { color: colors.label }]}
                          >
                            {lesson.examplePhrase}
                          </Text>
                          <Text
                            style={{
                              fontSize: 14,
                              color: colors.secondaryLabel,
                              marginTop: 4,
                            }}
                          >
                            {lesson.englishMeaning}
                          </Text>
                        </View>

                        <Pressable
                          disabled={
                            audioLoading ||
                            voice.status === "live" ||
                            voice.status === "connecting"
                          }
                          onPress={() => void handlePlayAudio()}
                          accessibilityLabel="Play pronunciation"
                          style={[
                            styles.listenBtn,
                            { backgroundColor: colors.navigationSelected },
                          ]}
                        >
                          {audioLoading ? (
                            <ActivityIndicator
                              size="small"
                              color={colors.sidebarInk}
                            />
                          ) : (
                            <Ionicons
                              name="volume-high"
                              size={19}
                              color={colors.sidebarInk}
                            />
                          )}
                        </Pressable>
                      </View>

                      {lesson.pronunciationCue ? (
                        <Text
                          style={{
                            fontSize: 12,
                            color: colors.secondaryLabel,
                            marginTop: 8,
                          }}
                        >
                          Sounds like {lesson.pronunciationCue}
                        </Text>
                      ) : null}

                      {guide ? (
                        <Pressable
                          onPress={() => setActiveTab("guide")}
                          style={styles.guideLinkRow}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: "600",
                              color: colors.sidebarInk,
                            }}
                          >
                            See {guide.keyPhrases.length - 1} more phrases,
                            grammar note & dialogue
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={15}
                            color={colors.sidebarInk}
                          />
                        </Pressable>
                      ) : null}

                      {audioError ? (
                        <Text
                          style={{
                            fontSize: 12,
                            color: colors.error,
                            marginTop: 6,
                          }}
                        >
                          {audioError}
                        </Text>
                      ) : null}
                    </View>

                    {showOpeningExamples && (
                      <View
                        style={[
                          styles.tutorBubble,
                          { backgroundColor: colors.secondaryBackground },
                        ]}
                      >
                        <Text
                          style={{
                            color: colors.label,
                            fontSize: 15,
                            lineHeight: 21,
                          }}
                        >
                          Start a live call to speak out loud, or tap a starter
                          below to chat.
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {showOpeningExamples && guide && (
                  <View style={styles.starterWrap}>
                    {guide.quickStarters.map((starter) => (
                      <Pressable
                        key={starter.label}
                        onPress={() => void sendTextMessage(starter.message)}
                        style={({ pressed }) => [
                          styles.starterChip,
                          {
                            borderColor: colors.phraseBorder,
                            backgroundColor: colors.phraseSurface,
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: colors.sidebarInk,
                            fontSize: 14,
                            fontWeight: "600",
                          }}
                        >
                          {starter.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                {showVoiceConversation &&
                  (voice.turns.length > 0 ? (
                    voice.turns.map((turn) =>
                      turn.learner ? (
                        <View key={turn.id} style={styles.learnerRow}>
                          <View
                            style={[
                              styles.learnerBubble,
                              { backgroundColor: colors.chatLearner },
                            ]}
                          >
                            <Text style={{ color: "#ffffff", fontSize: 15 }}>
                              {turn.text}
                            </Text>
                          </View>
                        </View>
                      ) : (
                        <View key={turn.id} style={styles.tutorRow}>
                          <TutorAvatar slug={lesson.trackSlug} size={28} />
                          <View
                            style={[
                              styles.tutorBubble,
                              { backgroundColor: colors.secondaryBackground },
                            ]}
                          >
                            <Text style={{ color: colors.label, fontSize: 15 }}>
                              {turn.text}
                            </Text>
                          </View>
                        </View>
                      )
                    )
                  ) : voice.status === "live" ? (
                    <Text
                      style={{
                        textAlign: "center",
                        color: colors.secondaryLabel,
                        fontSize: 14,
                      }}
                    >
                      Listening…
                    </Text>
                  ) : null)}

                {textMessages.map((msg) =>
                  msg.role === "user" ? (
                    <View key={msg.id} style={styles.learnerRow}>
                      <View
                        style={[
                          styles.learnerBubble,
                          { backgroundColor: colors.chatLearner },
                        ]}
                      >
                        <Text style={{ color: "#ffffff", fontSize: 15 }}>
                          {msg.content}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View key={msg.id} style={styles.tutorRow}>
                      <TutorAvatar slug={lesson.trackSlug} size={28} />
                      <View
                        style={[
                          styles.tutorBubble,
                          { backgroundColor: colors.secondaryBackground },
                        ]}
                      >
                        <Text
                          style={{
                            color: colors.label,
                            fontSize: 15,
                            lineHeight: 21,
                          }}
                        >
                          {msg.content}
                        </Text>
                      </View>
                    </View>
                  )
                )}

                {textSending ? (
                  <>
                    <View style={styles.learnerRow}>
                      <View
                        style={[
                          styles.learnerBubble,
                          { backgroundColor: colors.chatLearner },
                        ]}
                      >
                        <Text style={{ color: "#ffffff", fontSize: 15 }}>
                          {textSending}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.tutorRow}>
                      <TutorAvatar slug={lesson.trackSlug} size={28} />
                      <View
                        style={[
                          styles.tutorBubble,
                          { backgroundColor: colors.secondaryBackground },
                        ]}
                      >
                        <Text style={{ color: colors.secondaryLabel }}>
                          Typing…
                        </Text>
                      </View>
                    </View>
                  </>
                ) : null}
              </View>
            </>
          )}
        </ScrollView>

        {granted && activeTab === "practice" && (
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.navigationBorder,
                backgroundColor: colors.background,
              },
            ]}
          >
            {showHints && guide && (
              <View
                style={[
                  styles.hintSheet,
                  {
                    backgroundColor: colors.secondaryBackground,
                    borderColor: colors.navigationBorder,
                  },
                ]}
              >
                <View style={styles.hintHeader}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: colors.sidebarInk,
                    }}
                  >
                    PHRASE BANK & HINT
                  </Text>
                  <Pressable onPress={() => setShowHints(false)}>
                    <Ionicons
                      name="close"
                      size={18}
                      color={colors.secondaryLabel}
                    />
                  </Pressable>
                </View>
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.secondaryLabel,
                    lineHeight: 18,
                  }}
                >
                  {granted.retryHint}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingTop: 4 }}
                >
                  {guide.keyPhrases.map((item) => (
                    <Pressable
                      key={item.phrase}
                      onPress={() => {
                        setTextDraft(item.phrase);
                        setShowHints(false);
                      }}
                      style={[
                        styles.hintChip,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.phraseBorder,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "600",
                          color: colors.label,
                        }}
                      >
                        {item.phrase}
                      </Text>
                      <Text
                        style={{ fontSize: 11, color: colors.secondaryLabel }}
                      >
                        {item.meaning}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {voice.error ? (
              <Text style={{ fontSize: 12, color: colors.error }}>
                {voice.error}
              </Text>
            ) : null}
            {textError ? (
              <Text style={{ fontSize: 12, color: colors.error }}>
                {textError}
              </Text>
            ) : null}
            {navError ? (
              <Text style={{ fontSize: 12, color: colors.error }}>
                {navError}
              </Text>
            ) : null}

            {voice.status === "live" ? (
              <View style={styles.liveRow}>
                <View style={styles.liveLabelRow}>
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: colors.lessonSuccess },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={{ color: colors.secondaryLabel, flex: 1 }}
                  >
                    {voice.muted
                      ? "Mic muted"
                      : `On a call with ${tutor?.name}`}
                  </Text>
                </View>

                <Pressable
                  onPress={voice.toggleMute}
                  style={[
                    styles.roundBtn,
                    {
                      backgroundColor: voice.muted
                        ? colors.navigationSelected
                        : colors.secondaryBackground,
                    },
                  ]}
                >
                  <Ionicons
                    name={voice.muted ? "mic-off" : "mic"}
                    size={20}
                    color={voice.muted ? colors.sidebarInk : colors.label}
                  />
                </Pressable>

                <Pressable
                  onPress={() => void handleEndVoice()}
                  style={[styles.roundBtn, { backgroundColor: colors.error }]}
                >
                  <Ionicons name="call" size={20} color="#ffffff" />
                </Pressable>
              </View>
            ) : voice.status === "connecting" ? (
              <View style={styles.ringingRow}>
                <ActivityIndicator size="small" color={colors.accent} />
                <Text style={{ color: colors.secondaryLabel }}>
                  Ringing {tutor?.name}…
                </Text>
              </View>
            ) : (
              <View style={styles.composerRow}>
                {guide && (
                  <Pressable
                    onPress={() => setShowHints((prev) => !prev)}
                    accessibilityLabel="Toggle phrase hints"
                    style={[
                      styles.roundBtn,
                      {
                        backgroundColor: showHints
                          ? colors.navigationSelected
                          : colors.secondaryBackground,
                      },
                    ]}
                  >
                    <Ionicons
                      name={showHints ? "bulb" : "bulb-outline"}
                      size={20}
                      color={
                        showHints ? colors.sidebarInk : colors.secondaryLabel
                      }
                    />
                  </Pressable>
                )}

                <View
                  style={[
                    styles.composerInputWrap,
                    {
                      borderColor: colors.phraseBorder,
                      backgroundColor: colors.background,
                    },
                  ]}
                >
                  <TextInput
                    value={textDraft}
                    onChangeText={(v) => {
                      setTextDraft(v);
                      setTextError("");
                    }}
                    placeholder={`Message ${tutor?.name ?? "tutor"}`}
                    placeholderTextColor={colors.secondaryLabel}
                    maxLength={1000}
                    returnKeyType="send"
                    onSubmitEditing={() => void handleSendText()}
                    style={[styles.composerInput, { color: colors.label }]}
                  />
                  <Pressable
                    disabled={!textDraft.trim() || Boolean(textSending)}
                    onPress={() => void handleSendText()}
                    style={[
                      styles.sendBtn,
                      {
                        backgroundColor: colors.accent,
                        opacity: !textDraft.trim() || textSending ? 0.4 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="arrow-up" size={18} color="#ffffff" />
                  </Pressable>
                </View>

                <Pressable
                  disabled={Boolean(textSending)}
                  onPress={() => void handleStartVoice()}
                  accessibilityLabel={`Call ${tutor?.name ?? "tutor"}`}
                  style={[
                    styles.roundBtn,
                    { backgroundColor: colors.navigationSelected },
                  ]}
                >
                  <Ionicons name="call" size={20} color={colors.sidebarInk} />
                </Pressable>
              </View>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  nextBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  nextBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  tabBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  segmentedControl: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  centerBox: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 12,
  },
  deniedTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  deniedBtn: {
    marginTop: 6,
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  deniedBtnText: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 15,
  },
  prevRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tutorHero: {
    alignItems: "center",
    gap: 5,
    paddingTop: 4,
  },
  tutorName: {
    fontSize: 17,
    fontWeight: "700",
  },
  stageWrap: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  stageBars: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 260,
    gap: 6,
  },
  stageBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  thread: {
    gap: 12,
  },
  tutorRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  tutorBubble: {
    maxWidth: "85%",
    borderRadius: 18,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  phraseCard: {
    borderRadius: 18,
    padding: 16,
  },
  phraseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  phraseText: {
    fontSize: 21,
    fontWeight: "700",
  },
  listenBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  guideLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 12,
    paddingTop: 10,
  },
  starterWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8,
    paddingLeft: 36,
  },
  starterChip: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  learnerRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  learnerBubble: {
    maxWidth: "80%",
    borderRadius: 18,
    borderTopRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  guideWrap: {
    gap: 20,
  },
  guideSection: {
    gap: 10,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  guideHeading: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 26,
  },
  guideBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  goalList: {
    gap: 10,
    marginTop: 6,
  },
  goalRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  goalNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  goalText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  phraseListItem: {
    paddingVertical: 14,
  },
  phraseListHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  phraseTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  phraseListTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  registerPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  noteCallout: {
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  sampleTutorRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  sampleLearnerRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  sampleBubble: {
    maxWidth: "84%",
    borderRadius: 16,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryCta: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryCtaText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  hintSheet: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  hintHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hintChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  composerInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 24,
    paddingLeft: 14,
    paddingRight: 5,
    minHeight: 46,
    gap: 6,
  },
  composerInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  liveLabelRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  ringingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
});

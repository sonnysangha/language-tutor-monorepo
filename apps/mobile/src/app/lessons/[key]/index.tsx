import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import type { Id } from "@language-tutor/backend/dataModel";
import { tutorForCourse } from "@language-tutor/contracts";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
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
  const completeLessonManually = useMutation(api.progress.completeLessonManually);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const audioPlayer = useAudioPlayer(null);
  const voice = useVoiceCall();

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

  async function handleSendText() {
    const trimmed = textDraft.trim();
    if (!trimmed || textSending || !lesson || lesson.access !== "granted") return;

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

  async function handleStartVoice() {
    if (!lesson || lesson.access !== "granted") return;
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
  const showVoiceConversation =
    voice.status === "live" || voice.status === "ended";
  const showOpeningExamples =
    !showVoiceConversation && textMessages.length === 0 && !textSending;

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
              </Text>
            )}
          </View>

          {granted && (
            granted.isCompleted ? (
              <Pressable
                onPress={handleAdvance}
                disabled={
                  granted.nextLessonLocked && !granted.nextLessonRequiresPro
                }
                style={[
                  styles.nextBtn,
                  { backgroundColor: colors.accent },
                ]}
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
                    name="checkmark-circle-outline"
                    size={26}
                    color={colors.sidebarInk}
                  />
                )}
              </Pressable>
            )
          )}
        </View>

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
                  style={[
                    styles.deniedBtn,
                    { backgroundColor: colors.accent },
                  ]}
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
          ) : (
            <>
              {lesson.previousLessonKey && (
                <Pressable
                  onPress={() =>
                    void handleSwitchLesson(lesson.previousLessonKey!, "previous")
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
                <TutorAvatar slug={lesson.trackSlug} size={56} />
                <Text style={[styles.tutorName, { color: colors.label }]}>
                  {tutor?.name}
                </Text>
                {lesson.objective ? (
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.secondaryLabel,
                      textAlign: "center",
                    }}
                  >
                    {lesson.objective}
                  </Text>
                ) : null}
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
                        <Text style={{ color: colors.label, fontSize: 15 }}>
                          Hi, I’m {tutor?.name}. Let’s learn one phrase
                          together.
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
                        <Text style={{ color: colors.label, fontSize: 15 }}>
                          Your turn. Say it out loud on a call, or type it
                          below.
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {showOpeningExamples && (
                  <View style={styles.learnerRow}>
                    <View
                      style={[
                        styles.exampleBubble,
                        { borderColor: colors.accent },
                      ]}
                    >
                      <Text style={{ color: colors.sidebarInk, fontSize: 15 }}>
                        {lesson.examplePhrase}
                      </Text>
                    </View>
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
                        <Text style={{ color: colors.label, fontSize: 15 }}>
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

        {granted && (
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.navigationBorder,
                backgroundColor: colors.background,
              },
            ]}
          >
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
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 18,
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
    gap: 6,
    paddingVertical: 6,
  },
  tutorName: {
    fontSize: 17,
    fontWeight: "700",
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
  learnerRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  exampleBubble: {
    maxWidth: "80%",
    borderRadius: 18,
    borderTopRightRadius: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  learnerBubble: {
    maxWidth: "80%",
    borderRadius: 18,
    borderTopRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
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

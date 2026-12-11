import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import type { Id } from "@language-tutor/backend/dataModel";
import {
  buildChatOpeningTurn,
  getLessonGuide,
  tutorForCourse,
  type TranscriptTurn,
  type TutorTurn,
} from "@language-tutor/contracts";
import {
  type CallFeedback,
  stableTurnKey,
} from "@language-tutor/contracts/call-feedback";
import { tutorFirstPerson } from "@language-tutor/contracts/tutor-opening";
import { ConvexError } from "convex/values";
import {
  useConvexConnectionState,
  useMutation,
  useQuery,
} from "convex/react";
import { useAudioPlayer } from "expo-audio";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import {
  useHeaderHeight,
  usePreventRemove,
} from "expo-router/react-navigation";
import {
  type ComponentRef,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Button,
  EDGE,
  ErrorText,
  HeaderTextButton,
  IconButton,
  IconTile,
  Kicker,
  ProChip,
  RADIUS,
  SectionHeader,
  SegmentedControl,
  StateView,
  Surface,
  TYPE,
  TutorAvatar,
  TutorWorld,
  TypingDots,
  haptics,
  useReduceMotion,
} from "@/components/UiPrimitives";
import {
  BubbleText,
  CorrectionCard,
  FeedbackNote,
  FeedbackPanel,
  LearnerBubble,
  NewPhraseCard,
  PhraseLine,
  TutorBubble,
} from "@/components/TeachingCards";
import { AuthGateState } from "@/components/AuthGateState";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useLessonColors, useTheme } from "@/hooks/useTheme";
import {
  type CallFeedbackMap,
  useCallFeedback,
} from "@/hooks/useCallFeedback";
import { useVoiceCall } from "@/hooks/useVoiceCall";
import { announce } from "@/lib/a11y";
import {
  askTextTutor,
  endVoiceAttempt,
  navigateVoiceLesson,
  requestTutorAudioUrl,
  type TextTutorMessage,
} from "@/lib/api";
import { enterPlaybackAudioMode } from "@/lib/audioSession";
import {
  loadLessonChat,
  saveLessonChat,
  subscribeLateCallFeedback,
} from "@/lib/lessonChat";
import { openLessonOverviewInPlace } from "@/lib/lessonNav";
import { type LessonRecap, setLessonRecap } from "@/lib/lessonRecap";

type LessonTab = "practice" | "guide";

type CallSegment = {
  /** The call's id; late call feedback finds its segment by it. */
  id: string;
  afterMessageCount: number;
  turns: TranscriptTurn[];
  durationSec: number;
  /** Feedback panels, keyed by stableTurnKey of the turn each one follows. */
  feedback?: CallFeedbackMap;
};

type ThreadItem =
  | {
      kind: "bubble";
      key: string;
      role: "tutor" | "learner";
      text?: string;
      node?: ReactNode;
      /** VoiceOver text for a `node` bubble (speaker is added on render). */
      a11yText?: string;
    }
  | { kind: "divider"; key: string; label: string }
  | {
      kind: "card";
      key: string;
      node: ReactNode;
      /** Full thread width (feedback panels), not indented under the avatar. */
      wide?: boolean;
      /** Fade and rise in on mount (live call feedback). */
      enter?: boolean;
    };

/** How close to the end (pt) still counts as reading the newest turn. */
const NEAR_BOTTOM_PT = 120;

const TAB_OPTIONS: { value: LessonTab; label: string }[] = [
  { value: "practice", label: "Practice" },
  { value: "guide", label: "Guide" },
];

type Notice = {
  text: string;
  action?: { label: string; onPress: () => void };
  /** Set when the notice mirrors voice.error, so it clears with it. */
  fromCall?: boolean;
  /** Set for a failed send, so editing the draft clears it. */
  fromSend?: boolean;
};

const ERR_SEND = "Couldn't send your message. Try again.";
const ERR_CALL = "Couldn't start the call. Try again.";
const ERR_AUDIO = "Couldn't play the audio. Try again.";
const ERR_FINISH = "Couldn't finish the lesson. Try again.";
const ERR_PROGRESS = "Couldn't save your progress. Try again.";
const ERR_OFFLINE_CALL = "You're offline. Reconnect to start a call.";
const ERR_OFFLINE_FINISH = "You're offline. Reconnect to finish the lesson.";
const ERR_SLOW = "The connection is slow. Try again.";
/** Convex queues mutations while offline instead of failing them. */
const MUTATION_TIMEOUT_MS = 15_000;

class MutationTimeout extends Error {}

/** Rejects with MutationTimeout if `promise` hasn't settled in time. */
function withTimeout<T>(promise: Promise<T>, ms = MUTATION_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new MutationTimeout()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/** The learner-facing message a Convex mutation threw, if any. */
function convexMessage(err: unknown): string | null {
  if (err instanceof ConvexError) {
    const data = err.data as { message?: unknown } | string | undefined;
    if (typeof data === "string") return data;
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  }
  return null;
}

/** Help chips above the composer once the chat has started (mirrors web). */
const HELP_CHIPS: { label: string; message: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  {
    label: "Give me a hint",
    message: "I'm stuck. Can you give me a hint for what to say next?",
    icon: "bulb-outline",
  },
  {
    label: "Explain in English",
    message: "Can you explain your last line in English?",
    icon: "language-outline",
  },
  {
    label: "Say it simpler",
    message: "Can you say that more simply?",
    icon: "leaf-outline",
  },
];

function slugFromKey(lessonKey: string) {
  const code = lessonKey.split(".")[0] ?? "fr";
  return code === "de" || code === "es" ? code : "fr";
}

function formatDuration(totalSec: number) {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Call feedback lands while the learner is reading her reply: fade and rise
 * in gently instead of popping. Reduce Motion shows it at once.
 */
function FadeInPanel({
  animate,
  reduceMotion,
  children,
}: {
  animate: boolean;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const still = !animate || reduceMotion;
  const progress = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      progress.setValue(1);
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
    // Only on mount: a panel animates in once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/**
 * The live call pill text. It owns the one-second tick so only this Text
 * re-renders, not the whole thread. Not a live region: a ticking timer would
 * be re-announced every second (call state is announced separately).
 */
function CallTimer({
  startedAt,
  tutorName,
  muted,
  reconnecting,
  color,
}: {
  startedAt: number;
  tutorName: string;
  muted: boolean;
  reconnecting: boolean;
  color: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, (now - startedAt) / 1000);
  return (
    <Text
      numberOfLines={1}
      style={[TYPE.count, { color, flex: 1, fontSize: 17 }]}
    >
      {reconnecting
        ? `Reconnecting to ${tutorName}…`
        : `${tutorName} · ${formatDuration(seconds)}${muted ? " · Muted" : ""}`}
    </Text>
  );
}

export default function LessonScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const params = useLocalSearchParams<{ key?: string; call?: string }>();
  const lessonKey = decodeURIComponent(
    typeof params.key === "string" ? params.key : "fr.m01.hello"
  );

  const { colors } = useTheme();
  const { getToken } = useAuth();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;

  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  const prerequisiteKey =
    lesson && lesson.access === "denied" ? lesson.prerequisiteLessonKey : null;
  const prerequisite = useQuery(
    api.catalog.getLesson,
    isAuthenticated && prerequisiteKey ? { lessonKey: prerequisiteKey } : "skip"
  );

  const createAttempt = useMutation(api.attempts.createAttempt);
  const cancelActiveAttempt = useMutation(api.attempts.cancelActiveAttempt);
  const completeLessonManually = useMutation(
    api.progress.completeLessonManually
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const worldSlug =
    lesson && lesson.access === "granted"
      ? lesson.trackSlug
      : slugFromKey(lessonKey);
  // Lesson colour roles: neutral surfaces, track accent for the learner and
  // actions, green for feedback, amber for new phrases.
  const lessonColors = useLessonColors(worldSlug);

  const audioPlayer = useAudioPlayer(null);
  const voice = useVoiceCall();

  const [activeTab, setActiveTab] = useState<LessonTab>("practice");
  const [inputFocused, setInputFocused] = useState(false);

  const [activeAttemptId, setActiveAttemptId] =
    useState<Id<"lessonAttempts"> | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);

  const [textMessages, setTextMessages] = useState<TextTutorMessage[]>([]);
  const [textDraft, setTextDraft] = useState("");
  const [textSending, setTextSending] = useState<string | null>(null);
  // One notice line above the composer. Every failure site writes it, so the
  // newest error wins.
  const [notice, setNotice] = useState<Notice | null>(null);
  const [completing, setCompleting] = useState(false);
  // True from the Call tap until voice.start() takes over (createAttempt is
  // in flight), so the ringing state shows at once and a second tap is a no-op.
  const [dialing, setDialing] = useState(false);

  const [callSegments, setCallSegments] = useState<CallSegment[]>([]);
  const [liveStartedAt, setLiveStartedAt] = useState<number | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const reduceMotion = useReduceMotion();
  const connection = useConvexConnectionState();

  const callStartCountRef = useRef(0);
  // Bumped when a call starts or is cancelled; a start that finds it changed
  // after an await was cancelled and cleans up after itself.
  const callGenRef = useRef(0);
  const autoCallRef = useRef(false);
  const liveStartedAtRef = useRef<number | null>(null);
  const prevStatusRef = useRef(voice.status);
  // lesson.isCompleted as first seen on this screen, so a completion that
  // lands while the learner is here (e.g. the tutor marks it during a call)
  // counts as earning the finish.
  const initialCompletedRef = useRef<{ key: string; done: boolean } | null>(
    null
  );
  const lessonDoneRef = useRef(false);
  /** Lesson a tutor-triggered switch is moving to (set until it lands). */
  const switchingToRef = useRef<string | null>(null);
  /** Messages already announced to VoiceOver. */
  const announcedCountRef = useRef(0);

  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  // Follow new turns and feedback only while the learner is at the end, so
  // scrolling up to reread isn't yanked back.
  const nearBottomRef = useRef(true);
  const onThreadScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      nearBottomRef.current =
        contentSize.height - (contentOffset.y + layoutMeasurement.height) <
        NEAR_BOTTOM_PT;
    },
    []
  );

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

  // The chat survives Back, other lessons and tutor lesson switches for this
  // app session (web keeps it in sessionStorage): restore it when the lesson
  // opens and save it when the lesson changes or the screen closes.
  const chatRef = useRef({ messages: textMessages, callSegments });
  chatRef.current = { messages: textMessages, callSegments };
  const lessonKeyRef = useRef(lessonKey);
  lessonKeyRef.current = lessonKey;

  // Feedback for a call that already ended goes into its saved segment. The
  // lesson store is updated by the hook; this keeps the copy in state (which
  // overwrites the store on save) in step when this screen shows that lesson.
  useEffect(
    () =>
      subscribeLateCallFeedback((segmentLessonKey, callId, turnKey, cards) => {
        if (segmentLessonKey !== lessonKeyRef.current) return;
        setCallSegments((segments) =>
          segments.some((seg) => seg.id === callId)
            ? segments.map((seg) =>
                seg.id === callId
                  ? { ...seg, feedback: { ...seg.feedback, [turnKey]: cards } }
                  : seg
              )
            : segments
        );
      }),
    []
  );
  const callFeedback = useCallFeedback({
    turns: voice.turns,
    lessonKey,
    getApiToken,
  });
  useEffect(() => {
    const saved = loadLessonChat(lessonKey);
    setActiveTab("practice");
    setTextMessages(saved?.messages ?? []);
    setTextDraft("");
    setNotice(null);
    setCallSegments(saved?.callSegments ?? []);
    autoCallRef.current = false;
    lessonDoneRef.current = false;
    switchingToRef.current = null;
    announcedCountRef.current = saved?.messages.length ?? 0;
    return () => {
      saveLessonChat(lessonKey, chatRef.current);
    };
  }, [lessonKey]);

  // Composer sits on the keyboard; the home-indicator inset only applies
  // when the keyboard is down.
  useEffect(() => {
    const show = Keyboard.addListener(
      process.env.EXPO_OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true)
    );
    const hide = Keyboard.addListener(
      process.env.EXPO_OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false)
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // "Call {tutor}" on the overview opens this screen with ?call=1. Start the
  // call once, as soon as the lesson is granted and the line is idle.
  useEffect(() => {
    if (
      autoCallRef.current ||
      params.call !== "1" ||
      !lesson ||
      lesson.access !== "granted" ||
      voice.status !== "idle" ||
      dialing
    ) {
      return;
    }
    autoCallRef.current = true;
    router.setParams({ call: undefined });
    void handleStartVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.call, lesson, voice.status, dialing]);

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
      // setParams lands on the next render; switch once per target.
      if (switchingToRef.current === targetKey) return;
      switchingToRef.current = targetKey;
      if (lesson && lesson.access === "granted") {
        void saveTrackPosition({
          trackSlug: lesson.trackSlug,
          lessonKey: targetKey,
        }).catch(() => {});
      }
      // Switch lesson in place: replacing the screen would unmount it and
      // hang up the call. The lessonKey effect saves and swaps the chat.
      router.setParams({ key: targetKey });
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

  // Track call start/end: timer, haptics and the transcript segment snapshot.
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = voice.status;
    if (prev === voice.status) return;

    if (voice.status === "live") {
      callFeedback.beginCall();
      const startedAt = Date.now();
      liveStartedAtRef.current = startedAt;
      setLiveStartedAt(startedAt);
      haptics.light();
      return;
    }

    if (prev === "live") {
      haptics.light();
      const startedAt = liveStartedAtRef.current;
      liveStartedAtRef.current = null;
      setLiveStartedAt(null);
      // Requests the last exchange too; feedback still in flight lands in
      // this segment later (subscribeLateCallFeedback).
      const finished = callFeedback.finishCall(voice.turns);
      if (voice.turns.length > 0) {
        const snapshot = [...voice.turns];
        const durationSec = startedAt ? (Date.now() - startedAt) / 1000 : 0;
        const feedback = finished?.feedback ?? {};
        setCallSegments((segments) => [
          ...segments,
          {
            id: finished?.callId ?? `call-${Date.now()}`,
            afterMessageCount: callStartCountRef.current,
            turns: snapshot,
            durationSec,
            ...(Object.keys(feedback).length > 0 ? { feedback } : {}),
          },
        ]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.status, voice.turns]);

  // Keep the latest turn in view, including on the way back from Guide and
  // when the learner sends; otherwise only while they're already at the end.
  const prevTabRef = useRef(activeTab);
  const prevSendingRef = useRef(textSending);
  useEffect(() => {
    const tabChanged = prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;
    const sent = Boolean(textSending) && prevSendingRef.current !== textSending;
    prevSendingRef.current = textSending;
    // Guide shares this ScrollView, so it would inherit Practice's offset.
    if (activeTab === "guide") {
      if (tabChanged) scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (activeTab !== "practice") return;
    if (!tabChanged && !sent && !nearBottomRef.current) return;
    nearBottomRef.current = true;
    const id = setTimeout(
      () =>
        scrollRef.current?.scrollToEnd({
          animated: !reduceMotion && !tabChanged,
        }),
      80
    );
    return () => clearTimeout(id);
  }, [
    activeTab,
    textMessages,
    voice.turns,
    textSending,
    callSegments,
    callFeedback.liveFeedback,
    reduceMotion,
  ]);

  function clearNotices() {
    setNotice(null);
    if (voice.error && (voice.status === "failed" || voice.status === "ended")) {
      voice.reset();
    }
  }

  async function handlePlayAudio() {
    if (!lesson || lesson.access !== "granted") return;
    setAudioLoading(true);
    try {
      const tts = await requestTutorAudioUrl(lesson.lessonKey, getApiToken);
      const url = tts.ok ? tts.url : lesson.referenceAudioUrl;
      if (!url) {
        setNotice({ text: ERR_AUDIO });
        return;
      }
      // Play even with the ringer switch on silent.
      await enterPlaybackAudioMode();
      audioPlayer.replace(url);
      audioPlayer.play();
    } catch {
      setNotice({ text: ERR_AUDIO });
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
    clearNotices();
    setTextDraft("");
    setTextSending(trimmed);

    const res = await askTextTutor(
      lesson.lessonKey,
      textMessages.map((m) => ({ role: m.role, content: m.content })),
      trimmed,
      getApiToken
    );

    setTextSending(null);
    if (!res.ok) {
      setNotice({ text: res.error || ERR_SEND, fromSend: true });
      setTextDraft(trimmed);
      return;
    }

    setTextMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: trimmed },
      {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        content: res.reply,
        turn: res.turn,
      },
    ]);
  }

  async function handleSendText() {
    await sendTextMessage(textDraft);
  }

  async function handleStartVoice() {
    if (!lesson || lesson.access !== "granted") return;
    if (dialing || voice.status === "connecting" || voice.status === "live") {
      return;
    }
    setActiveTab("practice");
    clearNotices();
    if (!voice.callsAvailable) {
      setNotice({ text: callsUnavailableText });
      return;
    }
    if (!connection.isWebSocketConnected) {
      setNotice({ text: ERR_OFFLINE_CALL });
      return;
    }
    const gen = ++callGenRef.current;
    const isStale = () => gen !== callGenRef.current;
    callStartCountRef.current = textMessages.length;
    setDialing(true);
    announce(`Calling ${tutorName}`);
    let createdId: Id<"lessonAttempts"> | null = null;
    try {
      const pending = createAttempt({
        lessonKey: lesson.lessonKey,
        idempotencyKey: `${lesson.lessonKey}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      const created = await withTimeout(pending).catch((err: unknown) => {
        // A mutation queued while offline may still land later: cancel it then.
        if (err instanceof MutationTimeout) {
          void pending
            .then((late) => cancelActiveAttempt({ attemptId: late.attemptId }))
            .catch(() => {});
        }
        throw err;
      });
      createdId = created.attemptId;
      if (isStale()) {
        await cancelActiveAttempt({ attemptId: created.attemptId }).catch(
          () => {}
        );
        return;
      }

      // After typed chat, the call picks up from where the chat left off.
      const lastTutorTurn = tutorTurns.at(-1);
      const progress = textMessages.some((m) => m.role === "user")
        ? {
            goalsMet: [...goalsMet].sort((a, b) => a - b).slice(0, 32),
            ...(lastTutorTurn
              ? { lastTutorLine: lastTutorTurn.prompt.text.slice(0, 500) }
              : {}),
          }
        : undefined;
      const started = await voice.start({
        attemptId: String(created.attemptId),
        getApiToken,
        progress,
        onDisconnect: () => {
          if (createdId) {
            void cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
          }
          setActiveAttemptId(null);
        },
      });

      if (isStale()) {
        // Cancelled while connecting: the worker may already have accepted
        // the offer, so always tell it (POST /end is idempotent).
        void endVoiceAttempt(String(created.attemptId), getApiToken);
        await cancelActiveAttempt({ attemptId: created.attemptId }).catch(
          () => {}
        );
        return;
      }

      if (!started.ok) {
        await cancelActiveAttempt({ attemptId: created.attemptId }).catch(
          () => {}
        );
        return;
      }

      setActiveAttemptId(created.attemptId);
    } catch (err) {
      if (createdId) {
        await cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
      }
      if (!isStale()) {
        setNotice({
          text:
            err instanceof MutationTimeout
              ? ERR_SLOW
              : (convexMessage(err) ?? ERR_CALL),
        });
      }
    } finally {
      // A cancelled start was already cleared by handleEndVoice.
      if (!isStale()) setDialing(false);
    }
  }

  async function handleEndVoice() {
    callGenRef.current++;
    setDialing(false);
    const id = activeAttemptId;
    setActiveAttemptId(null);
    // Without an id (still ringing) the hook ends the call it is starting.
    await voice.end(id ? String(id) : null, getApiToken);
    if (id) {
      await cancelActiveAttempt({ attemptId: id }).catch(() => {});
    }
  }

  async function handleMarkComplete(confirmed = false) {
    if (!lesson || lesson.access !== "granted" || completing) return;
    // Finish is earned: confirm before finishing with goals still open
    // (mirrors web), so a stray tap can't complete the lesson.
    if (!confirmed && !lessonDone && !allGoalsMet) {
      Alert.alert(
        "Finish without completing the goals?",
        goalTotal > 0
          ? `You've met ${goalsMet.size} of ${goalTotal} goals so far.`
          : undefined,
        [
          { text: "Keep practising", style: "cancel" },
          {
            text: "Finish lesson",
            onPress: () => void handleMarkComplete(true),
          },
        ]
      );
      return;
    }
    if (!connection.isWebSocketConnected) {
      setNotice({ text: ERR_OFFLINE_FINISH });
      return;
    }
    setCompleting(true);
    try {
      const res = await withTimeout(
        completeLessonManually({
          lessonKey: lesson.lessonKey,
          ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
        })
      );
      haptics.success();
      // Already celebrated with this haptic; don't buzz again when the
      // completion flips lessonDone.
      lessonDoneRef.current = true;
      setLessonRecap(lesson.lessonKey, buildRecap());
      // The result screen opens on top of this one, so hang up first. The
      // attempt was just used to complete the lesson, so it isn't cancelled.
      if (dialing || voice.status === "live" || voice.status === "connecting") {
        callGenRef.current++;
        setDialing(false);
        const id = activeAttemptId;
        setActiveAttemptId(null);
        await voice.end(id ? String(id) : null, getApiToken);
      }
      router.push({
        pathname: "/lessons/[key]/result",
        params: { key: lesson.lessonKey, source: res.source },
      });
    } catch (err) {
      setNotice({
        text:
          err instanceof MutationTimeout
            ? ERR_SLOW
            : (convexMessage(err) ?? ERR_FINISH),
      });
    } finally {
      setCompleting(false);
    }
  }

  function handleSeeRecap() {
    if (!lesson || lesson.access !== "granted") return;
    setLessonRecap(lesson.lessonKey, buildRecap());
    router.push({
      pathname: "/lessons/[key]/result",
      params: { key: lesson.lessonKey },
    });
  }

  /** Corrections, phrases and takeaway from this visit's chat. */
  function buildRecap(): LessonRecap {
    const corrections: LessonRecap["corrections"] = [];
    const phrases: LessonRecap["phrases"] = [];
    const seenFix = new Set<string>();
    const seenPhrase = new Set<string>();
    const norm = (t: string) => t.trim().toLowerCase();
    const addPhrase = (p: TutorTurn["phrase"]) => {
      if (!p || seenPhrase.has(norm(p.text))) return;
      seenPhrase.add(norm(p.text));
      phrases.push({ text: p.text, meaning: p.meaning, soundsLike: p.soundsLike });
    };
    if (openingTurn) addPhrase(openingTurn.phrase);
    let takeaway: string | null = null;
    for (const turn of tutorTurns) {
      const fix = turn.correction;
      if (fix && !seenFix.has(norm(fix.better))) {
        seenFix.add(norm(fix.better));
        corrections.push({ yourText: fix.yourText, better: fix.better, why: fix.why });
      }
      addPhrase(turn.phrase);
      if (turn.stage === "recap" || turn.lessonComplete) takeaway = turn.feedback;
    }
    return {
      corrections: corrections.slice(-4),
      phrases: phrases.slice(0, 6),
      takeaway,
    };
  }

  async function handleSwitchLesson(
    targetKey: string,
    direction: "next" | "previous"
  ) {
    if (!lesson || lesson.access !== "granted") return;
    if (voice.status === "live" && activeAttemptId) {
      const res = await navigateVoiceLesson(
        String(activeAttemptId),
        lesson.lessonKey,
        direction,
        getApiToken
      );
      if (!res.ok) setNotice({ text: res.error || ERR_PROGRESS });
      return;
    }
    void saveTrackPosition({
      trackSlug: lesson.trackSlug,
      lessonKey: targetKey,
    }).catch(() => {});
    // Outside a call, open the target lesson's overview in place of this
    // overview + chat pair (as web does), so Back doesn't land on a stale
    // overview and the learner sees the new lesson's goals first.
    openLessonOverviewInPlace(navigation, router, targetKey);
  }

  const granted = lesson && lesson.access === "granted" ? lesson : null;
  const tutor = granted ? tutorForCourse(granted.trackSlug) : null;
  const tutorName = tutor?.name ?? "your tutor";
  const guide = granted ? getLessonGuide(granted.lessonKey) : null;

  const callActive =
    dialing || voice.status === "live" || voice.status === "connecting";
  const ringing = dialing || voice.status === "connecting";
  const callsUnavailableText = `Calls aren't available in this version of the app. You can still chat with ${tutorName}.`;

  // Surface call errors through the same notice line, mapped to tutor copy.
  const voiceError = voice.error;
  const micDenied = voice.micDenied;
  const callsAvailable = voice.callsAvailable;
  useEffect(() => {
    if (!voiceError) {
      setNotice((n) => (n?.fromCall ? null : n));
      return;
    }
    if (micDenied) {
      setNotice({
        text: `Allow microphone access to call ${tutorName}.`,
        action: {
          label: "Open Settings",
          onPress: () => void Linking.openSettings(),
        },
        fromCall: true,
      });
    } else if (!callsAvailable) {
      setNotice({ text: callsUnavailableText, fromCall: true });
    } else {
      setNotice({ text: voiceError, fromCall: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceError, micDenied, callsAvailable, tutorName]);

  usePreventRemove(callActive, ({ data }) => {
    Alert.alert(`End call with ${tutorName}?`, undefined, [
      { text: "Keep talking", style: "cancel" },
      {
        text: "End call",
        style: "destructive",
        onPress: async () => {
          await handleEndVoice();
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  // Latest values for the unmount / app-state handlers below.
  const latestRef = useRef({
    activeAttemptId,
    callActive,
    handleEndVoice,
    cancelActiveAttempt,
  });
  latestRef.current = {
    activeAttemptId,
    callActive,
    handleEndVoice,
    cancelActiveAttempt,
  };

  // Unmount (sign-out, a render error, any forced removal): cancel an
  // in-flight start and end the attempt. useVoiceCall's own unmount cleanup
  // releases the mic and POSTs /end to the voice worker.
  useEffect(
    () => () => {
      callGenRef.current++;
      const { activeAttemptId: id, cancelActiveAttempt: cancel } =
        latestRef.current;
      if (id) void cancel({ attemptId: id }).catch(() => {});
    },
    []
  );

  // iOS suspends the app (and the mic) in the background, so a call can't
  // continue there: hang up cleanly instead of leaving it half-open.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "background" || !latestRef.current.callActive) return;
      void latestRef.current.handleEndVoice();
      setNotice({ text: `The call ended when you left the app. Call ${tutorName} again any time.` });
    });
    return () => sub.remove();
  }, [tutorName]);

  // VoiceOver: announce call state changes (live regions are Android-only).
  const prevAnnouncedStatusRef = useRef(voice.status);
  useEffect(() => {
    const prev = prevAnnouncedStatusRef.current;
    prevAnnouncedStatusRef.current = voice.status;
    if (prev === voice.status) return;
    if (voice.status === "live") announce(`Connected to ${tutorName}. Start talking.`);
    else if (voice.status === "ended" && prev === "live") announce("Call ended.");
    // Failures show in the notice line, which ErrorText announces itself.
  }, [voice.status, tutorName]);
  const prevReconnectingRef = useRef(false);
  useEffect(() => {
    if (prevReconnectingRef.current === voice.reconnecting) return;
    prevReconnectingRef.current = voice.reconnecting;
    if (voice.status !== "live") return;
    announce(voice.reconnecting ? "Connection lost. Reconnecting." : "Reconnected.");
  }, [voice.reconnecting, voice.status]);
  const prevMutedRef = useRef(voice.muted);
  useEffect(() => {
    if (prevMutedRef.current === voice.muted) return;
    prevMutedRef.current = voice.muted;
    if (voice.status === "live") announce(voice.muted ? "Muted" : "Unmuted");
  }, [voice.muted, voice.status]);

  // VoiceOver: read each new tutor reply (prompt, plus any correction).
  useEffect(() => {
    if (textMessages.length <= announcedCountRef.current) {
      announcedCountRef.current = textMessages.length;
      return;
    }
    const fresh = textMessages.slice(announcedCountRef.current);
    announcedCountRef.current = textMessages.length;
    const reply = [...fresh].reverse().find((m) => m.role === "assistant");
    if (!reply) return;
    const turn = reply.turn;
    const parts = turn
      ? [
          turn.correction ? `Correction: ${turn.correction.better}.` : "",
          turn.phrase ? `New phrase: ${turn.phrase.text}, ${turn.phrase.meaning}.` : "",
          `${turn.prompt.text}. ${turn.prompt.meaning}`,
        ]
      : [reply.content];
    announce(`${tutorName} replied. ${parts.filter(Boolean).join(" ")}`);
  }, [textMessages, tutorName]);

  // ------------------------------------------------------- earned finish
  const openingTurn = granted
    ? buildChatOpeningTurn(
        granted.lessonKey,
        {
          examplePhrase: granted.examplePhrase,
          englishMeaning: granted.englishMeaning,
          pronunciationCue: granted.pronunciationCue,
          tutorOpener: granted.tutorOpener,
        },
        tutorName
      )
    : null;
  const tutorTurns = textMessages.flatMap((m) =>
    m.role === "assistant" && m.turn ? [m.turn] : []
  );
  const goalTotal = guide?.practiceSteps.length ?? 0;
  const goalsMet = new Set<number>();
  for (const turn of tutorTurns) {
    for (const g of turn.goalsMet ?? []) {
      if (Number.isInteger(g) && g >= 0 && g < goalTotal) goalsMet.add(g);
    }
  }
  const allGoalsMet = goalTotal > 0 && goalsMet.size >= goalTotal;

  useEffect(() => {
    if (!granted) return;
    if (initialCompletedRef.current?.key !== granted.lessonKey) {
      initialCompletedRef.current = {
        key: granted.lessonKey,
        done: granted.isCompleted,
      };
    }
  }, [granted]);
  const completedDuringVisit = Boolean(
    granted?.isCompleted &&
      initialCompletedRef.current?.key === granted.lessonKey &&
      !initialCompletedRef.current.done
  );
  const lessonDone =
    !textSending &&
    !callActive &&
    (allGoalsMet ||
      tutorTurns.some((t) => t.lessonComplete) ||
      completedDuringVisit);

  useEffect(() => {
    if (lessonDone && !lessonDoneRef.current) {
      lessonDoneRef.current = true;
      haptics.success();
    }
  }, [lessonDone]);

  const noticeText = notice?.text ?? "";
  const noticeAction = notice?.action ?? null;

  // ---------------------------------------------------------------- header

  let headerRight: (() => ReactNode) | undefined;
  if (granted) {
    if (!granted.isCompleted) {
      headerRight = () => (
        <HeaderTextButton
          title="Finish"
          emphasized={false}
          color={lessonColors.accentInk}
          disabled={completing || ringing}
          onPress={() => void handleMarkComplete()}
          accessibilityLabel="Finish lesson"
        />
      );
    } else if (granted.nextLessonRequiresPro) {
      headerRight = () => (
        <HeaderTextButton
          title="Upgrade"
          color={lessonColors.accentInk}
          onPress={() => router.push("/billing")}
          accessibilityLabel="Upgrade to Pro"
        />
      );
    } else if (granted.nextLessonKey && !granted.nextLessonLocked) {
      const nextKey = granted.nextLessonKey;
      headerRight = () => (
        <HeaderTextButton
          title="Next"
          emphasized
          color={lessonColors.accentInk}
          onPress={() => void handleSwitchLesson(nextKey, "next")}
          accessibilityLabel="Next lesson"
        />
      );
    }
  }

  const headerTitleText = granted?.title ?? "";
  const headerSubtitle = granted
    ? `Lesson ${granted.position} with ${tutorName}`
    : "";

  const screenOptions = (
    <Stack.Screen
      options={{
        title: headerTitleText,
        headerTitle: () => (
          <View style={styles.headerTitle}>
            {granted ? (
              <TutorAvatar slug={granted.trackSlug} size={30} />
            ) : null}
            <View style={{ flexShrink: 1 }}>
              <Text
                numberOfLines={1}
                style={[TYPE.heading, { color: colors.label }]}
              >
                {headerTitleText}
              </Text>
              {headerSubtitle ? (
                <Text
                  numberOfLines={1}
                  style={[TYPE.caption, { color: colors.secondaryLabel }]}
                >
                  {headerSubtitle}
                </Text>
              ) : null}
            </View>
          </View>
        ),
        headerRight,
      }}
    />
  );

  // ---------------------------------------------------------------- loading

  if (lesson === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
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

  // ---------------------------------------------------------------- denied

  if (lesson.access === "denied") {
    let content: ReactNode;
    if (lesson.code === "FORBIDDEN_SEQUENCE_LOCKED") {
      const prereqPosition =
        prerequisite && prerequisite.access === "granted"
          ? prerequisite.position
          : null;
      const prereqKey = lesson.prerequisiteLessonKey;
      content = (
        <>
          <IconTile icon="lock-closed" size={52} tone="tutor" />
          <Text
            accessibilityRole="header"
            style={[TYPE.title2, { color: colors.label }]}
          >
            {prereqPosition != null
              ? `Finish lesson ${prereqPosition} first`
              : "Finish the previous lesson first"}
          </Text>
          {prereqKey ? (
            <Button
              title={
                prereqPosition != null
                  ? `Go to lesson ${prereqPosition}`
                  : "Go to previous lesson"
              }
              variant="tutor"
              size="lg"
              fullWidth
              onPress={() =>
                router.replace(
                  `/lessons/${encodeURIComponent(prereqKey)}/overview`
                )
              }
            />
          ) : null}
        </>
      );
    } else if (lesson.code === "FORBIDDEN_PRO_REQUIRED") {
      content = (
        <>
          <ProChip locked />
          <Text
            accessibilityRole="header"
            style={[TYPE.title2, { color: colors.label }]}
          >
            This lesson is part of Pro
          </Text>
          <Text style={[TYPE.body, { color: colors.secondaryLabel }]}>
            Pro unlocks every lesson in French, German and Spanish.
          </Text>
          <Button
            title="Upgrade to Pro"
            icon="sparkles"
            variant="sun"
            size="lg"
            fullWidth
            onPress={() => router.push("/billing")}
          />
        </>
      );
    } else {
      content = (
        <>
          <IconTile icon="alert-circle" size={52} />
          <Text
            accessibilityRole="header"
            style={[TYPE.title2, { color: colors.label }]}
          >
            Couldn't open this lesson.
          </Text>
          <Button
            title="Back to courses"
            variant="plain"
            size="md"
            onPress={() => router.navigate("/modules")}
          />
        </>
      );
    }

    return (
      <TutorWorld slug={worldSlug}>
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.groupedBackground }}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.deniedWrap}
        >
          {screenOptions}
          <Surface depth="md" padding={20} contentStyle={{ gap: 12, alignItems: "flex-start" }}>
            {content}
          </Surface>
        </ScrollView>
      </TutorWorld>
    );
  }

  // ---------------------------------------------------------------- granted

  const trackSlug = lesson.trackSlug;

  // Build the merged, chronological thread.
  const items: ThreadItem[] = [
    {
      kind: "bubble",
      key: "intro-hello",
      role: "tutor",
      // The "Before you start" card already says "I'm {tutor}" and the
      // first goal, so the bubble only greets.
      text: openingTurn
        ? "Hi!"
        : introLine(tutorName, lesson.objective, lesson.title),
    },
  ];

  // The opening turn renders like any model turn: scene note, the core
  // phrase, then the tutor's first line. It is never sent back in history.
  if (openingTurn) {
    const phrase = openingTurn.phrase;
    items.push({
      kind: "card",
      wide: true,
      key: "opening-fb",
      node: (
        <FeedbackPanel slug={trackSlug} title="Before you start" tone="intro">
          {openingTurn.feedback ? (
            <FeedbackNote>{openingTurn.feedback}</FeedbackNote>
          ) : null}
          {phrase ? (
            <NewPhraseCard
              text={phrase.text}
              meaning={phrase.meaning}
              soundsLike={phrase.soundsLike}
              hint="Tap to use in your reply"
              accessibilityLabel={`New phrase: ${phrase.text}, ${phrase.meaning}. Tap to use it in your reply.`}
              onPress={() => setTextDraft(phrase.text)}
              onPlay={() => {
                if (!callActive) void handlePlayAudio();
              }}
              playLoading={audioLoading}
            />
          ) : null}
        </FeedbackPanel>
      ),
    });
    items.push({
      kind: "bubble",
      key: "opening-prompt",
      role: "tutor",
      a11yText: `${openingTurn.prompt.text}. ${openingTurn.prompt.meaning}`,
      node: (
        <PhraseLine
          slug={trackSlug}
          phrase={openingTurn.prompt.text}
          meaning={openingTurn.prompt.meaning}
        />
      ),
    });
  }

  /**
   * The green "Feedback on your reply" panel, shared by typed turns and call
   * turns. Without `onUsePhrase` (a live call) the phrase card isn't
   * pressable. Phrase audio is never offered here, so nothing plays over a call.
   */
  const renderFeedbackPanel = (
    cards: Pick<TutorTurn, "feedback" | "correction" | "phrase">,
    opts: {
      label?: string | null;
      onUsePhrase?: (text: string) => void;
      /** A call exchange: a "What to say next" panel, the reply first. */
      call?: boolean;
    } = {}
  ) => {
    const fix = cards.correction;
    const phrase = cards.phrase;
    const usePhrase = opts.onUsePhrase;
    const note = cards.feedback?.trim() ? (
      <FeedbackNote>{cards.feedback}</FeedbackNote>
    ) : null;
    const phraseCard = phrase ? (
      <NewPhraseCard
        text={phrase.text}
        meaning={phrase.meaning}
        soundsLike={phrase.soundsLike}
        label="Try saying"
        hint={usePhrase ? "Tap to use in your reply" : undefined}
        accessibilityLabel={
          usePhrase
            ? `Try saying: ${phrase.text}, ${phrase.meaning}. Tap to use it in your reply.`
            : undefined
        }
        onPress={usePhrase ? () => usePhrase(phrase.text) : undefined}
      />
    ) : null;
    const fixCard = fix ? (
      <CorrectionCard
        yourText={fix.yourText}
        better={fix.better}
        why={fix.why}
        style={{ borderWidth: 0 }}
      />
    ) : null;
    if (opts.call) {
      return (
        <FeedbackPanel slug={trackSlug} title="What to say next" label={opts.label ?? null}>
          {note}
          {phraseCard}
          {fixCard}
        </FeedbackPanel>
      );
    }
    return (
      <FeedbackPanel
        slug={trackSlug}
        title="Feedback on your reply"
        label={opts.label ?? null}
      >
        {note}
        {fixCard}
        {phraseCard}
      </FeedbackPanel>
    );
  };

  const hasCards = (cards: CallFeedback | undefined): cards is CallFeedback =>
    Boolean(cards && (cards.feedback.trim() || cards.correction || cards.phrase));

  /**
   * Call turns, each exchange followed by its feedback panel once it has
   * arrived. A panel is keyed on the first turn of her reply but sits after
   * that reply's last bubble, so it stays put while she keeps talking.
   */
  const pushCallTurns = (
    turns: TranscriptTurn[],
    prefix: string,
    feedback: CallFeedbackMap | undefined,
    opts: { onUsePhrase?: (text: string) => void; enter?: boolean } = {}
  ) => {
    // The panel for the current run of same-speaker turns, if one arrived.
    let panel: { anchor: string; cards: CallFeedback } | null = null;
    turns.forEach((turn, i) => {
      items.push({
        kind: "bubble",
        key: `${prefix}-${turn.id}`,
        role: turn.learner ? "learner" : "tutor",
        text: turn.text,
      });
      const anchor = stableTurnKey(turn.id);
      const cards = feedback?.[anchor];
      if (hasCards(cards)) panel = { anchor, cards };
      const next = turns[i + 1];
      if (panel && (!next || next.learner !== turn.learner)) {
        items.push({
          kind: "card",
          wide: true,
          enter: opts.enter,
          // Stable across renumbering, so the panel never remounts.
          key: `${prefix}-${panel.anchor}-fb`,
          node: renderFeedbackPanel(panel.cards, { onUsePhrase: opts.onUsePhrase, call: true }),
        });
        panel = null;
      }
    });
  };

  const pushSegment = (segment: CallSegment, index: number) => {
    pushCallTurns(segment.turns, `seg${index}`, segment.feedback, {
      onUsePhrase: setTextDraft,
    });
    items.push({
      kind: "divider",
      key: `seg${index}-end`,
      label: `Call ended · ${formatDuration(segment.durationSec)}`,
    });
  };

  callSegments.forEach((seg, idx) => {
    if (seg.afterMessageCount === 0) pushSegment(seg, idx);
  });
  let prevStage: TutorTurn["stage"] = openingTurn?.stage ?? "warmup";
  textMessages.forEach((msg, i) => {
    if (msg.role === "assistant" && msg.turn) {
      const turn = msg.turn;
      const label =
        turn.stage === "twist" && prevStage !== "twist"
          ? "Twist"
          : turn.stage === "recap" && prevStage !== "recap"
            ? "Recap"
            : null;
      if (turn.stage) prevStage = turn.stage;
      // Her reply reads first; the feedback on yours follows it.
      items.push({
        kind: "bubble",
        key: `${msg.id}-prompt`,
        role: "tutor",
        a11yText: `${turn.prompt.text}. ${turn.prompt.meaning}`,
        node: (
          <PhraseLine
            slug={trackSlug}
            phrase={turn.prompt.text}
            meaning={turn.prompt.meaning}
          />
        ),
      });
      if (turn.feedback || turn.correction || turn.phrase) {
        items.push({
          kind: "card",
          wide: true,
          key: `${msg.id}-fb`,
          node: renderFeedbackPanel(turn, { label, onUsePhrase: setTextDraft }),
        });
      }
    } else {
      items.push({
        kind: "bubble",
        key: msg.id,
        role: msg.role === "user" ? "learner" : "tutor",
        text: msg.content,
      });
    }
    callSegments.forEach((seg, idx) => {
      if (seg.afterMessageCount === i + 1) pushSegment(seg, idx);
    });
  });
  callSegments.forEach((seg, idx) => {
    if (seg.afterMessageCount > textMessages.length) pushSegment(seg, idx);
  });

  if (voice.status === "live") {
    // No "use in your reply" during a call: there is no composer to fill.
    pushCallTurns(voice.turns, "live", callFeedback.liveFeedback, {
      enter: true,
    });
  }

  if (textSending) {
    items.push({
      kind: "bubble",
      key: "pending-learner",
      role: "learner",
      text: textSending,
    });
    items.push({
      kind: "bubble",
      key: "pending-typing",
      role: "tutor",
      node: <TypingDots accessibilityLabel={`${tutorName} is typing`} />,
    });
  }

  if (lessonDone) {
    items.push({
      kind: "card",
      key: "celebration",
      node: (
        <Surface
          tone="tutorSoft"
          depth="md"
          padding={16}
          contentStyle={{ gap: 12 }}
        >
          <View style={styles.celebrateHead}>
            <Ionicons name="trophy" size={22} color={lessonColors.accentInk} />
            <Text
              accessibilityRole="header"
              style={[TYPE.title3, { color: colors.label, flex: 1 }]}
            >
              {goalTotal > 0 ? `You hit all ${goalTotal} goals!` : "Lesson complete!"}
            </Text>
          </View>
          {guide && goalTotal > 0 ? (
            <View style={{ gap: 8 }}>
              {guide.practiceSteps.map((step) => (
                <View
                  key={step}
                  accessible
                  accessibilityState={{ checked: true }}
                  accessibilityLabel={step}
                  style={styles.celebrateStep}
                >
                  <View
                    style={[styles.checkDot, { backgroundColor: lessonColors.accent }]}
                  >
                    <Ionicons name="checkmark" size={13} color={lessonColors.onAccent} />
                  </View>
                  <Text style={[TYPE.subhead, { color: colors.label, flex: 1 }]}>
                    {step}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {lesson.isCompleted ? (
            <Button
              title="See recap"
              icon="sparkles"
              variant="tutor"
              size="md"
              fullWidth
              onPress={handleSeeRecap}
            />
          ) : (
            <Button
              title="Finish lesson"
              icon="checkmark-circle"
              variant="tutor"
              size="md"
              fullWidth
              loading={completing}
              disabled={completing}
              onPress={() => void handleMarkComplete()}
            />
          )}
        </Surface>
      ),
    });
  }

  const showBackToCourse = lesson.isCompleted && !lesson.nextLessonKey;

  const suggestions = (
    guide && guide.keyPhrases.length > 0
      ? guide.keyPhrases.slice(0, 3).map((p) => p.phrase)
      : [lesson.examplePhrase]
  ).filter(Boolean);
  const showHelpChips =
    textMessages.length > 0 && !textSending && !callActive;
  const showSuggestions =
    textMessages.length === 0 &&
    callSegments.length === 0 &&
    !textDraft &&
    !textSending &&
    !callActive;


  // ---------------------------------------------------------------- render

  const renderThread = () =>
    items.map((item, index) => {
      const prev = items[index - 1];
      const next = items[index + 1];
      const sameAsPrev =
        prev &&
        prev.kind === "bubble" &&
        item.kind === "bubble" &&
        prev.role === item.role;
      const marginTop = index === 0 ? 0 : sameAsPrev ? 2 : 12;

      if (item.kind === "card") {
        return (
          <View
            key={item.key}
            style={
              item.wide
                ? { marginTop: index === 0 ? 0 : 14, marginBottom: 6 }
                : { marginTop: index === 0 ? 0 : 8, marginLeft: 36, marginRight: 24 }
            }
          >
            {item.enter ? (
              <FadeInPanel animate reduceMotion={reduceMotion}>
                {item.node}
              </FadeInPanel>
            ) : (
              item.node
            )}
          </View>
        );
      }

      if (item.kind === "divider") {
        return (
          <View key={item.key} style={[styles.divider, { marginTop: 16 }]}>
            <View style={[styles.dividerPill, { backgroundColor: colors.fill }]}>
              <Ionicons name="call" size={12} color={colors.secondaryLabel} />
              <Text
                style={[
                  TYPE.overline,
                  { color: colors.secondaryLabel, fontVariant: ["tabular-nums"] },
                ]}
              >
                {item.label}
              </Text>
            </View>
          </View>
        );
      }

      const isTutor = item.role === "tutor";
      const lastInRun =
        !next || next.kind !== "bubble" || next.role !== item.role;
      // VoiceOver: name the speaker, since only alignment and colour do.
      const spoken = item.text ?? item.a11yText;
      const bubbleLabel = spoken
        ? `${isTutor ? tutorName : "You"}: ${spoken}`
        : undefined;

      return (
        <View
          key={item.key}
          style={[
            styles.bubbleRow,
            { marginTop, justifyContent: isTutor ? "flex-start" : "flex-end" },
          ]}
        >
          {isTutor ? (
            lastInRun ? (
              <TutorAvatar slug={trackSlug} size={28} />
            ) : (
              <View style={{ width: 28 }} />
            )
          ) : null}
          {isTutor ? (
            <TutorBubble
              slug={trackSlug}
              tail={lastInRun}
              accessibilityLabel={bubbleLabel}
            >
              {item.node ?? <BubbleText role="tutor">{item.text}</BubbleText>}
            </TutorBubble>
          ) : (
            <LearnerBubble tail={lastInRun} accessibilityLabel={bubbleLabel}>
              {item.node ?? <BubbleText role="learner">{item.text}</BubbleText>}
            </LearnerBubble>
          )}
        </View>
      );
    });

  const renderGuide = () => {
    if (!guide) return null;
    return (
      <View style={styles.guideWrap}>
        <Surface tone="tutorSoft" depth="sm" padding={18} contentStyle={{ gap: 10 }}>
          <Kicker icon="location" tone="tutor">
            {`${guide.levelLabel} · ${guide.estimatedMinutes} min`}
          </Kicker>
          <Text
            accessibilityRole="header"
            style={[TYPE.title2, { color: colors.label }]}
          >
            {guide.setting}
          </Text>
          <Text selectable style={[TYPE.body, { color: colors.label }]}>
            {guide.roleplayBrief}
          </Text>
        </Surface>

        <View style={styles.guideSection}>
          <SectionHeader title="Goals" />
          <Surface padding={0} contentStyle={{ paddingHorizontal: 16 }}>
            {guide.practiceSteps.map((step, idx) => {
              const met = goalsMet.has(idx);
              return (
              <View
                key={step}
                accessible
                accessibilityLabel={`Goal ${idx + 1}: ${step}`}
                accessibilityState={met ? { checked: true } : undefined}
                style={[
                  styles.stepRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colors.separator,
                  },
                ]}
              >
                <View
                  style={[
                    styles.stepTile,
                    {
                      backgroundColor: met ? lessonColors.accent : colors.fill,
                    },
                  ]}
                >
                  {met ? (
                    <Ionicons
                      name="checkmark"
                      size={16}
                      color={lessonColors.onAccent}
                    />
                  ) : (
                    <Text style={[TYPE.count, { color: colors.secondaryLabel }]}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  selectable
                  style={[TYPE.body, { color: colors.label, flex: 1 }]}
                >
                  {step}
                </Text>
              </View>
              );
            })}
          </Surface>
        </View>

        <View style={styles.guideSection}>
          <SectionHeader
            title="Key phrases"
            description="Tap one to use it in your reply."
          />
          <View style={{ gap: 8 }}>
            {guide.keyPhrases.map((item) => (
              <Surface
                key={item.phrase}
                depth="sm"
                padding={14}
                radius={RADIUS.card}
                accessibilityLabel={`${item.phrase}, ${item.meaning}`}
                accessibilityHint="Adds this phrase to your message"
                onPress={() => {
                  haptics.selection();
                  setTextDraft(item.phrase);
                  setActiveTab("practice");
                }}
                contentStyle={styles.phraseCardRow}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[TYPE.phraseSm, { color: colors.label }]}>
                    {item.phrase}
                  </Text>
                  <Text
                    style={[TYPE.subhead, { color: colors.secondaryLabel }]}
                  >
                    {item.register !== "core"
                      ? `${item.meaning} · ${item.register}`
                      : item.meaning}
                  </Text>
                </View>
                <Ionicons
                  name="arrow-up-circle"
                  size={22}
                  color={lessonColors.accentInk}
                />
              </Surface>
            ))}
          </View>
        </View>

        <View style={styles.guideSection}>
          <SectionHeader title="Language note" />
          <Surface contentStyle={{ gap: 8 }}>
            <Text style={[TYPE.title3, { color: colors.label }]}>
              {guide.languageNote.title}
            </Text>
            <Text selectable style={[TYPE.body, { color: colors.label }]}>
              {guide.languageNote.explanation}
            </Text>
            {guide.languageNote.tip ? (
              <View style={[styles.tip, { backgroundColor: colors.fill }]}>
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
        </View>

        <View style={styles.guideSection}>
          <SectionHeader title="Sample dialogue" />
          <View style={{ gap: 8 }}>
            {guide.sampleDialogue.map((turn, idx) => {
              const isTutorTurn = turn.speaker === "tutor";
              return (
                <View
                  key={idx}
                  accessible
                  accessibilityLabel={`${isTutorTurn ? tutorName : "You"}: ${turn.text}. ${turn.translation}`}
                  style={[
                    styles.bubbleRow,
                    { justifyContent: isTutorTurn ? "flex-start" : "flex-end" },
                  ]}
                >
                  {isTutorTurn ? (
                    <TutorBubble slug={trackSlug}>
                      <Text style={[TYPE.phraseSm, { color: colors.label }]}>
                        {turn.text}
                      </Text>
                      <Text
                        style={[TYPE.footnote, { color: colors.secondaryLabel }]}
                      >
                        {turn.translation}
                      </Text>
                    </TutorBubble>
                  ) : (
                    <LearnerBubble>
                      <Text style={[TYPE.phraseSm, { color: lessonColors.onLearnerBubble }]}>
                        {turn.text}
                      </Text>
                      <Text
                        style={[
                          TYPE.footnote,
                          { color: lessonColors.onLearnerBubbleMuted },
                        ]}
                      >
                        {turn.translation}
                      </Text>
                    </LearnerBubble>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {noticeText ? <ErrorText message={noticeText} /> : null}
          <Button
            title="Start practising"
            icon="chatbubbles"
            variant="tutor"
            size="lg"
            fullWidth
            onPress={() => {
              clearNotices();
              setActiveTab("practice");
            }}
          />
          {lesson.previousLessonKey ? (
            <Button
              title="Previous lesson"
              icon="arrow-back"
              variant="plain"
              size="sm"
              style={{ alignSelf: "center" }}
              onPress={() =>
                void handleSwitchLesson(lesson.previousLessonKey!, "previous")
              }
            />
          ) : null}
        </View>
      </View>
    );
  };

  const pillStyle = [
    styles.pill,
    { backgroundColor: colors.elevated, borderColor: colors.border },
  ];

  const renderComposer = () => {
    if (ringing) {
      return (
        <View style={styles.composerRow}>
          <View style={[pillStyle, styles.callPill]}>
            <TutorAvatar slug={trackSlug} size={30} />
            <Text
              numberOfLines={1}
              accessibilityLiveRegion="polite"
              style={[TYPE.button, { color: colors.label, flex: 1 }]}
            >
              Ringing {tutorName}…
            </Text>
            <ActivityIndicator size="small" color={colors.secondaryLabel} />
          </View>
          <IconButton
            icon="close"
            variant="solidDestructive"
            size={52}
            accessibilityLabel="Cancel call"
            onPress={() => void handleEndVoice()}
          />
        </View>
      );
    }

    if (voice.status === "live") {
      return (
        <View style={styles.composerRow}>
          <View
            style={[
              pillStyle,
              styles.callPill,
              { backgroundColor: lessonColors.chipSurface, borderColor: lessonColors.chipBorder },
            ]}
          >
            <View
              style={[styles.liveDot, { backgroundColor: lessonColors.accent }]}
            />
            <CallTimer
              startedAt={liveStartedAt ?? Date.now()}
              tutorName={tutorName}
              muted={voice.muted}
              reconnecting={voice.reconnecting}
              color={colors.label}
            />
            <IconButton
              icon={voice.muted ? "mic-off" : "mic"}
              variant="secondary"
              size={36}
              accessibilityLabel={voice.muted ? "Unmute" : "Mute"}
              onPress={() => {
                haptics.selection();
                voice.toggleMute();
              }}
            />
          </View>
          <IconButton
            icon="call"
            variant="solidDestructive"
            size={52}
            accessibilityLabel="End call"
            onPress={() => void handleEndVoice()}
          />
        </View>
      );
    }

    const canSend = Boolean(textDraft.trim()) && !textSending;
    return (
      <View style={styles.composerRow}>
        <View
          style={[
            pillStyle,
            inputFocused && { borderColor: lessonColors.focusRing },
          ]}
        >
          <TextInput
            value={textDraft}
            onChangeText={(v) => {
              setTextDraft(v);
              setNotice((n) => (n?.fromSend ? null : n));
            }}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder={
              textMessages.length > 0
                ? `Message ${tutorName}`
                : voice.callsAvailable
                  ? "Reply below, or call me to practise out loud"
                  : "Reply below to practise with me"
            }
            placeholderTextColor={colors.tertiaryLabel}
            maxLength={1000}
            multiline
            accessibilityLabel={`Message ${tutorName}`}
            style={[
              styles.input,
              { color: colors.label, fontSize: TYPE.body.fontSize },
            ]}
          />
          <IconButton
            icon="arrow-up"
            // Accent only once there is something to send; neutral otherwise.
            variant={canSend ? "tutor" : "secondary"}
            size={38}
            disabled={!canSend}
            accessibilityLabel="Send"
            onPress={() => void handleSendText()}
          />
        </View>

        {voice.callsAvailable ? (
          <IconButton
            icon="call"
            variant="tutor"
            size={52}
            disabled={Boolean(textSending)}
            accessibilityLabel={`Call ${tutorName}`}
            onPress={() => void handleStartVoice()}
          />
        ) : null}
      </View>
    );
  };

  return (
    <TutorWorld slug={trackSlug}>
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {screenOptions}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        {guide ? (
          <View style={styles.segmentWrap}>
            <SegmentedControl
              options={TAB_OPTIONS}
              value={activeTab}
              onChange={(value) => {
                clearNotices();
                setActiveTab(value);
              }}
              accessibilityLabel="Lesson view"
            />
          </View>
        ) : null}

        {guide && activeTab === "practice" ? (
          // Scene and goal progress share one bar with a divider under it, so the
          // thread scrolls cleanly beneath instead of a pill floating over it.
          <View style={[styles.contextBar, { borderBottomColor: colors.separator }]}>
            <View
              accessible
              accessibilityLabel={`The scene: ${guide.setting}`}
              style={[
                styles.contextPill,
                styles.scenePill,
                {
                  backgroundColor: lessonColors.chipSurface,
                  borderColor: lessonColors.chipBorder,
                },
              ]}
            >
              <Ionicons name="location" size={15} color={lessonColors.accentInk} />
              <Text
                numberOfLines={1}
                style={[TYPE.label, { color: colors.label, flex: 1 }]}
              >
                {guide.setting}
              </Text>
            </View>

            {goalTotal > 0 ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  clearNotices();
                  setActiveTab("guide");
                }}
                accessibilityRole="button"
                accessibilityLabel={`${goalsMet.size} of ${goalTotal} goals met`}
                accessibilityHint="Shows the lesson goals"
                hitSlop={4}
                style={({ pressed }) => [
                  styles.contextPill,
                  {
                    backgroundColor: allGoalsMet ? lessonColors.accent : lessonColors.chipSurface,
                    borderColor: allGoalsMet ? lessonColors.accent : lessonColors.chipBorder,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={allGoalsMet ? "checkmark-circle" : "flag"}
                  size={15}
                  color={allGoalsMet ? lessonColors.onAccent : lessonColors.chipIcon}
                />
                <Text
                  style={[
                    TYPE.label,
                    {
                      color: allGoalsMet ? lessonColors.onAccent : colors.label,
                      fontVariant: ["tabular-nums"],
                    },
                  ]}
                >
                  {`${goalsMet.size}/${goalTotal} goals`}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          onScroll={onThreadScroll}
          scrollEventThrottle={32}
          style={{ flex: 1 }}
          contentContainerStyle={
            activeTab === "guide" && guide
              ? styles.guideScroll
              : styles.threadScroll
          }
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          // Dragging the thread puts the keyboard away. Not "interactive":
          // the KeyboardAvoidingView keeps the list above the keyboard, so
          // the finger never reaches it and iOS never dismissed it.
          keyboardDismissMode="on-drag"
        >
          {activeTab === "guide" && guide ? (
            renderGuide()
          ) : (
            <View>
              {renderThread()}
              {showBackToCourse ? (
                <Button
                  title="Back to course"
                  variant="secondary"
                  size="md"
                  onPress={() => router.navigate(`/tracks/${trackSlug}`)}
                  style={{ marginLeft: 36, marginTop: 8 }}
                />
              ) : null}
            </View>
          )}
        </ScrollView>

        {activeTab === "practice" && (
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.background,
                paddingBottom: keyboardVisible ? 8 : insets.bottom + 8,
              },
            ]}
          >
            {noticeText ? (
              <ErrorText
                message={noticeText}
                actionLabel={noticeAction?.label}
                onAction={noticeAction?.onPress}
              />
            ) : null}

            {showSuggestions && suggestions.length > 0 ? (
              <View style={{ gap: 6 }}>
              <Text style={[TYPE.overline, { color: colors.secondaryLabel }]}>
                Start with one of these
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 8 }}
              >
                {suggestions.map((phrase) => (
                  <Pressable
                    key={phrase}
                    onPress={() => {
                      haptics.selection();
                      setTextDraft(phrase);
                    }}
                    accessibilityRole="button"
                    accessibilityHint="Puts this in your reply"
                    style={({ pressed }) => [
                      styles.suggestion,
                      {
                        backgroundColor: lessonColors.chipSurface,
                        borderColor: lessonColors.chipBorder,
                        borderBottomWidth: pressed ? 2 : 2 + EDGE.sm,
                        marginTop: pressed ? EDGE.sm : 0,
                      },
                    ]}
                  >
                    <Text style={[TYPE.phraseSm, { color: colors.label, fontSize: 16 }]}>
                      {phrase}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              </View>
            ) : null}

            {showHelpChips ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 8 }}
              >
                {HELP_CHIPS.map((chip) => (
                  <Pressable
                    key={chip.label}
                    onPress={() => {
                      haptics.selection();
                      void sendTextMessage(chip.message);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={chip.label}
                    accessibilityHint={`Asks ${tutorName}: ${chip.message}`}
                    style={({ pressed }) => [
                      styles.suggestion,
                      styles.helpChip,
                      {
                        backgroundColor: colors.elevated,
                        borderColor: colors.border,
                        borderBottomWidth: pressed ? 2 : 2 + EDGE.sm,
                        marginTop: pressed ? EDGE.sm : 0,
                      },
                    ]}
                  >
                    <Ionicons name={chip.icon} size={15} color={lessonColors.chipIcon} />
                    <Text style={[TYPE.label, { color: colors.label }]}>
                      {chip.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            {renderComposer()}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
    </TutorWorld>
  );
}

const styles = StyleSheet.create({
  deniedWrap: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  headerTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: 240,
  },
  segmentWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  contextBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contextPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.full,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  scenePill: {
    flex: 1,
    minWidth: 0,
  },
  bubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  callPill: {
    alignItems: "center",
    paddingLeft: 10,
    height: 52,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  divider: {
    alignItems: "center",
  },
  dividerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  footer: {
    borderTopWidth: 2,
    paddingTop: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  guideScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  guideSection: {
    gap: 10,
  },
  guideWrap: {
    gap: 28,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 38,
    paddingTop: 9,
    paddingBottom: 9,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 6,
  },
  phraseCardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    minHeight: 52,
    borderRadius: 26,
    borderCurve: "continuous",
    borderWidth: 2,
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 5,
    gap: 8,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
  },
  stepTile: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  threadScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  tip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: RADIUS.sm,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  celebrateHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  celebrateStep: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  checkDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  helpChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  suggestion: {
    borderRadius: RADIUS.md,
    borderCurve: "continuous",
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});

/** Opening line. Skips the goal when it only repeats the lesson title. */
function introLine(tutorName: string, objective: string, title: string): string {
  const norm = (s: string) => s.trim().replace(/[.!]+$/, "").toLowerCase();
  if (!objective.trim() || norm(objective) === norm(title)) {
    return `Hi, I'm ${tutorName}. Here's today's phrase.`;
  }
  const goal = tutorFirstPerson(objective.trim().replace(/[.!]+$/, ""));
  return `Hi, I'm ${tutorName}. Today's goal: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}.`;
}

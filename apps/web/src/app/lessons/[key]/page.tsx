"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import type { Id } from "@language-tutor/backend/dataModel";
import {
  tutorForCourse,
  type TranscriptTurn,
} from "@language-tutor/contracts";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Check,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Volume2,
  AudioWaveform,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TutorAvatar } from "@/components/UiPrimitives";
import {
  askTextTutor,
  navigateVoiceLesson,
  requestTutorAudioUrl,
  WebVoiceSession,
  type TextTutorMessage,
} from "@/lib/voice-client";

type VoiceStatus = "idle" | "connecting" | "live" | "ended" | "failed";

export default function LessonPage() {
  const params = useParams<{ key: string }>();
  const router = useRouter();
  const lessonKey = decodeURIComponent(params.key ?? "fr.m01.hello");

  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();

  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  const createAttempt = useMutation(api.attempts.createAttempt);
  const cancelActiveAttempt = useMutation(api.attempts.cancelActiveAttempt);
  const completeLessonManually = useMutation(api.progress.completeLessonManually);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [activeAttemptId, setActiveAttemptId] =
    useState<Id<"lessonAttempts"> | null>(null);
  const [voiceTurns, setVoiceTurns] = useState<TranscriptTurn[]>([]);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceMicDenied, setVoiceMicDenied] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [navError, setNavError] = useState("");

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState("");

  const [textMessages, setTextMessages] = useState<TextTutorMessage[]>([]);
  const [textDraft, setTextDraft] = useState("");
  const [textSending, setTextSending] = useState<string | null>(null);
  const [textError, setTextError] = useState("");
  const [completing, setCompleting] = useState(false);

  const voiceSessionRef = useRef<WebVoiceSession | null>(null);
  const refAudioRef = useRef<HTMLAudioElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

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

  // Stop audio & voice session on unmount
  useEffect(() => {
    return () => {
      voiceSessionRef.current?.cleanup();
      if (refAudioRef.current) {
        refAudioRef.current.pause();
        refAudioRef.current = null;
      }
    };
  }, []);

  // Reset per-lesson UI state when switching lessons outside an active call
  useEffect(() => {
    setTextMessages([]);
    setTextDraft("");
    setTextError("");
    setAudioError("");
    setNavError("");
  }, [lessonKey]);

  // React to server-side attempt expiry or tutor-triggered lesson navigation
  useEffect(() => {
    if (!activeAttempt || !activeAttemptId) return;

    if (!activeAttempt.isActive && voiceStatus === "live") {
      setVoiceStatus("ended");
      voiceSessionRef.current?.cleanup();
      setActiveAttemptId(null);
      setVoiceMuted(false);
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
    voiceStatus,
    lessonKey,
    lesson,
    saveTrackPosition,
    router,
  ]);

  const stopReferenceAudio = useCallback(() => {
    if (refAudioRef.current) {
      try {
        refAudioRef.current.pause();
        refAudioRef.current.currentTime = 0;
      } catch {}
      refAudioRef.current = null;
    }
  }, []);

  const handlePlayAudio = async () => {
    if (!lesson || lesson.access !== "granted") return;
    setAudioError("");
    setAudioLoading(true);
    stopReferenceAudio();

    try {
      // Try live tutor TTS first, gracefully fall back to authored Convex reference clip
      const tts = await requestTutorAudioUrl(lesson.lessonKey, getApiToken);
      const url = tts.ok ? tts.url : lesson.referenceAudioUrl;
      if (!url) {
        setAudioError(tts.ok ? "Audio unavailable." : tts.error);
        return;
      }
      const audio = new Audio(url);
      refAudioRef.current = audio;
      await audio.play();
    } catch {
      setAudioError("Couldn’t play the audio. Try again.");
    } finally {
      setAudioLoading(false);
    }
  };

  const handleSendText = async () => {
    const trimmed = textDraft.trim();
    if (!trimmed || textSending || !lesson || lesson.access !== "granted") return;

    setTextDraft("");
    setTextError("");
    setTextSending(trimmed);
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);

    const history = textMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    const res = await askTextTutor(
      lesson.lessonKey,
      history,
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
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const handleStartVoice = async () => {
    if (!lesson || lesson.access !== "granted") return;
    stopReferenceAudio();
    setVoiceError("");
    setVoiceMicDenied(false);
    setVoiceTurns([]);
    setVoiceStatus("connecting");

    let createdId: Id<"lessonAttempts"> | null = null;
    try {
      const created = await createAttempt({
        lessonKey: lesson.lessonKey,
        idempotencyKey: `${lesson.lessonKey}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      createdId = created.attemptId;

      const session = new WebVoiceSession();
      voiceSessionRef.current = session;
      const started = await session.start({
        attemptId: String(created.attemptId),
        getApiToken,
        onTranscript: (turns) => {
          setVoiceTurns(turns);
          setTimeout(
            () => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }),
            50
          );
        },
        onDisconnect: () => {
          setVoiceStatus("failed");
          setVoiceError("The call dropped. Try again.");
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
        setVoiceStatus(
          started.code === "VOICE_SESSION_REPLACED" ? "ended" : "failed"
        );
        setVoiceMicDenied(started.micDenied);
        setVoiceError(
          started.code === "VOICE_SESSION_REPLACED" ? "" : started.error
        );
        return;
      }

      setActiveAttemptId(created.attemptId);
      setVoiceStatus("live");
      setVoiceMuted(false);
    } catch (err) {
      if (createdId) {
        await cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
      }
      setVoiceStatus("failed");
      setVoiceError(
        err instanceof Error ? err.message : "Unable to start voice practice."
      );
    }
  };

  const handleToggleMute = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    voiceSessionRef.current?.setMuted(next);
  };

  const handleEndVoice = async () => {
    const id = activeAttemptId;
    setVoiceStatus("ended");
    setActiveAttemptId(null);
    setVoiceMuted(false);
    if (voiceSessionRef.current) {
      await voiceSessionRef.current.end(id ? String(id) : "", getApiToken);
    }
    if (id) {
      await cancelActiveAttempt({ attemptId: id }).catch(() => {});
    }
  };

  const handleMarkComplete = async () => {
    if (!lesson || lesson.access !== "granted" || completing) return;
    setCompleting(true);
    setVoiceError("");
    try {
      const res = await completeLessonManually({
        lessonKey: lesson.lessonKey,
        ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
      });
      router.push(
        `/lessons/${encodeURIComponent(lesson.lessonKey)}/result?source=${encodeURIComponent(res.source)}`
      );
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : "Could not save completion."
      );
    } finally {
      setCompleting(false);
    }
  };

  const handleSwitchLesson = async (
    targetKey: string,
    direction: "next" | "previous"
  ) => {
    if (!lesson || lesson.access !== "granted") return;
    setNavError("");
    if (voiceStatus === "live" && activeAttemptId) {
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
  };

  const handleAdvance = () => {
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
  };

  if (!isLoaded || (isSignedIn && convexLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2
          className="h-5 w-5 animate-spin"
          style={{ color: "var(--text-secondary)" }}
        />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h2 className="text-xl font-bold">Sign in to open this lesson</h2>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-6 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            Sign in
          </button>
        </SignInButton>
      </div>
    );
  }

  const granted = lesson && lesson.access === "granted" ? lesson : null;
  const tutor = granted ? tutorForCourse(granted.trackSlug) : null;
  const showVoiceConversation =
    voiceStatus === "live" || voiceStatus === "ended";
  const showOpeningExamples =
    !showVoiceConversation && textMessages.length === 0 && !textSending;

  return (
    <div className="flex min-h-dvh flex-1 flex-col md:h-dvh">
      <header
        className="flex min-h-14 shrink-0 items-center gap-2 border-b px-3 py-2 md:px-4"
        style={{
          backgroundColor: "var(--bg-page)",
          borderColor: "var(--nav-border)",
        }}
      >
        <button
          type="button"
          onClick={() => {
            if (activeAttemptId) void handleEndVoice();
            router.back();
          }}
          aria-label="Back"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-[var(--tint-hover)]"
          style={{ color: "var(--sidebar-ink)" }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold md:text-lg">
            {lesson ? lesson.title : "Lesson"}
          </h1>
          {granted && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {granted.trackDisplayName} · Module {granted.moduleNumber} ·
              Lesson {granted.position}
            </p>
          )}
        </div>

        {granted && (
          <div className="flex shrink-0 items-center gap-2">
            {granted.previousLessonKey && (
              <button
                type="button"
                onClick={() =>
                  void handleSwitchLesson(granted.previousLessonKey!, "previous")
                }
                className="hidden cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-[var(--tint-hover)] sm:inline-flex"
                style={{ color: "var(--sidebar-ink)" }}
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </button>
            )}

            {granted.isCompleted ? (
              <button
                type="button"
                onClick={handleAdvance}
                disabled={
                  granted.nextLessonLocked && !granted.nextLessonRequiresPro
                }
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: "var(--brand-accent)" }}
              >
                {!granted.nextLessonKey
                  ? "Done"
                  : granted.nextLessonRequiresPro
                    ? "Unlock next"
                    : "Next lesson"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleMarkComplete()}
                disabled={completing}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-semibold hover:bg-[var(--tint-hover)] disabled:opacity-50"
                style={{ color: "var(--sidebar-ink)" }}
              >
                <Check className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {completing ? "Saving…" : "Mark complete"}
                </span>
              </button>
            )}
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:px-8">
          {lesson === undefined ? (
            <div
              className="flex flex-col items-center gap-3 py-16 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading lesson…</span>
            </div>
          ) : lesson.access === "denied" ? (
            <div className="flex flex-col items-center gap-4 py-12 text-center">
              <Lock
                className="h-8 w-8"
                style={{ color: "var(--text-secondary)" }}
              />
              <h2 className="text-lg font-semibold">
                {lesson.code === "FORBIDDEN_PRO_REQUIRED"
                  ? "Pro lesson"
                  : lesson.code === "FORBIDDEN_SEQUENCE_LOCKED"
                    ? "Complete the previous lesson first"
                    : "Lesson unavailable"}
              </h2>
              <p
                className="max-w-sm text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                {lesson.message}
              </p>
              {lesson.code === "FORBIDDEN_PRO_REQUIRED" ? (
                <Link
                  href="/billing"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl px-6 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                >
                  Upgrade to Pro
                </Link>
              ) : lesson.prerequisiteLessonKey ? (
                <Link
                  href={`/lessons/${encodeURIComponent(lesson.prerequisiteLessonKey)}`}
                  className="text-sm font-semibold"
                  style={{ color: "var(--sidebar-ink)" }}
                >
                  Go to previous lesson
                </Link>
              ) : null}
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2 py-2 text-center">
                <TutorAvatar slug={lesson.trackSlug} size={56} />
                <h2 className="text-base font-semibold">{tutor?.name}</h2>
                {lesson.objective && (
                  <p
                    className="text-sm"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {lesson.objective}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex items-end gap-2.5">
                  <TutorAvatar slug={lesson.trackSlug} size={28} />
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                    {showOpeningExamples && (
                      <div
                        className="max-w-[85%] rounded-2xl rounded-tl-md px-4 py-2.5 text-sm"
                        style={{ backgroundColor: "var(--bg-secondary)" }}
                      >
                        Hi, I’m {tutor?.name}. Let’s learn one phrase together.
                      </div>
                    )}

                    <div
                      className="w-full max-w-[92%] rounded-2xl p-4"
                      style={{ backgroundColor: "var(--bg-secondary)" }}
                    >
                      <div className="flex items-center gap-4">
                        <div className="min-w-0 flex-1">
                          <div
                            lang={lesson.trackSlug}
                            className="text-xl font-semibold tracking-tight"
                          >
                            {lesson.examplePhrase}
                          </div>
                          <div
                            className="mt-1 text-sm"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {lesson.englishMeaning}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handlePlayAudio()}
                          disabled={
                            audioLoading ||
                            voiceStatus === "live" ||
                            voiceStatus === "connecting"
                          }
                          aria-label="Play pronunciation"
                          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-90 disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--nav-selected)",
                            color: "var(--sidebar-ink)",
                          }}
                        >
                          {audioLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      {lesson.pronunciationCue && (
                        <p
                          className="mt-2 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Sounds like {lesson.pronunciationCue}
                        </p>
                      )}
                      {audioError && (
                        <p
                          role="alert"
                          className="mt-2 text-xs"
                          style={{ color: "var(--brand-error)" }}
                        >
                          {audioError}
                        </p>
                      )}
                    </div>

                    {showOpeningExamples && (
                      <div
                        className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm"
                        style={{ backgroundColor: "var(--bg-secondary)" }}
                      >
                        Your turn. Say it out loud on a call, or type it below.
                      </div>
                    )}
                  </div>
                </div>

                {showOpeningExamples && (
                  <div className="flex justify-end">
                    <div
                      lang={lesson.trackSlug}
                      className="max-w-[80%] rounded-2xl rounded-tr-md border border-dashed px-4 py-2.5 text-sm"
                      style={{
                        borderColor: "var(--brand-accent)",
                        color: "var(--sidebar-ink)",
                      }}
                    >
                      {lesson.examplePhrase}
                    </div>
                  </div>
                )}

                {showVoiceConversation && (
                  <div className="flex flex-col gap-2">
                    {voiceTurns.length > 0 ? (
                      voiceTurns.map((turn) =>
                        turn.learner ? (
                          <div key={turn.id} className="flex justify-end">
                            <div
                              className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tr-md px-4 py-2.5 text-sm text-white"
                              style={{ backgroundColor: "var(--chat-learner)" }}
                            >
                              {turn.text}
                            </div>
                          </div>
                        ) : (
                          <div key={turn.id} className="flex items-end gap-2.5">
                            <TutorAvatar slug={lesson.trackSlug} size={28} />
                            <div
                              className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tl-md px-4 py-2.5 text-sm"
                              style={{ backgroundColor: "var(--bg-secondary)" }}
                            >
                              {turn.text}
                            </div>
                          </div>
                        )
                      )
                    ) : voiceStatus === "live" ? (
                      <div
                        className="flex items-center justify-center gap-2 py-2 text-sm"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <AudioWaveform
                          className="h-4 w-4"
                          style={{ color: "var(--sidebar-ink)" }}
                        />
                        <span>Listening…</span>
                      </div>
                    ) : null}
                  </div>
                )}

                {textMessages.map((msg) =>
                  msg.role === "user" ? (
                    <div key={msg.id} className="flex justify-end">
                      <div
                        className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tr-md px-4 py-2.5 text-sm text-white"
                        style={{ backgroundColor: "var(--chat-learner)" }}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-end gap-2.5">
                      <TutorAvatar slug={lesson.trackSlug} size={28} />
                      <div
                        className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tl-md px-4 py-2.5 text-sm"
                        style={{ backgroundColor: "var(--bg-secondary)" }}
                      >
                        {msg.content}
                      </div>
                    </div>
                  )
                )}

                {textSending && (
                  <>
                    <div className="flex justify-end">
                      <div
                        className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tr-md px-4 py-2.5 text-sm text-white"
                        style={{ backgroundColor: "var(--chat-learner)" }}
                      >
                        {textSending}
                      </div>
                    </div>
                    <div className="flex items-end gap-2.5">
                      <TutorAvatar slug={lesson.trackSlug} size={28} />
                      <div
                        className="rounded-2xl rounded-tl-md px-4 py-2.5 text-sm"
                        style={{
                          backgroundColor: "var(--bg-secondary)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Typing…
                      </div>
                    </div>
                  </>
                )}
                <div ref={threadEndRef} className="h-1" />
              </div>
            </>
          )}
        </div>
      </div>

      {granted && (
        <footer
          className="shrink-0 border-t px-4 py-3 md:px-8"
          style={{
            backgroundColor: "var(--bg-page)",
            borderColor: "var(--nav-border)",
          }}
        >
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
            {voiceMicDenied && (
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Allow microphone access in your browser to talk with{" "}
                {tutor?.name}.
              </p>
            )}
            {voiceError && (
              <p
                role="alert"
                className="text-xs"
                style={{ color: "var(--brand-error)" }}
              >
                {voiceError}
              </p>
            )}
            {textError && (
              <p
                role="alert"
                className="text-xs"
                style={{ color: "var(--brand-error)" }}
              >
                {textError}
              </p>
            )}
            {navError && (
              <p
                role="alert"
                className="text-xs"
                style={{ color: "var(--brand-error)" }}
              >
                {navError}
              </p>
            )}

            {voiceStatus === "live" ? (
              <div className="flex min-h-11 items-center gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full"
                    style={{ backgroundColor: "var(--lesson-success)" }}
                  />
                  <span
                    className="truncate text-sm"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {voiceMuted ? "Mic muted" : `On a call with ${tutor?.name}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-pressed={voiceMuted}
                  aria-label={
                    voiceMuted ? "Unmute microphone" : "Mute microphone"
                  }
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full"
                  style={{
                    backgroundColor: voiceMuted
                      ? "var(--nav-selected)"
                      : "var(--bg-secondary)",
                    color: voiceMuted
                      ? "var(--sidebar-ink)"
                      : "var(--text-primary)",
                  }}
                >
                  {voiceMuted ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleEndVoice()}
                  aria-label="End call"
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: "var(--brand-error)" }}
                >
                  <PhoneOff className="h-5 w-5" />
                </button>
              </div>
            ) : voiceStatus === "connecting" ? (
              <div
                className="flex min-h-11 items-center gap-2 text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Ringing {tutor?.name}…</span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendText();
                }}
                className="flex items-center gap-2"
              >
                <div
                  className="flex min-h-11 flex-1 items-center gap-2 rounded-full border pl-4 pr-1.5"
                  style={{
                    borderColor: "var(--phrase-border)",
                    backgroundColor: "var(--bg-page)",
                  }}
                >
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => {
                      setTextDraft(e.target.value);
                      setTextError("");
                    }}
                    maxLength={1000}
                    placeholder={`Message ${tutor?.name ?? "tutor"}`}
                    aria-label={`Message ${tutor?.name ?? "tutor"}`}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!textDraft.trim() || Boolean(textSending)}
                    aria-label="Send message"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-40"
                    style={{ backgroundColor: "var(--brand-accent)" }}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleStartVoice()}
                  disabled={Boolean(textSending)}
                  aria-label={`Call ${tutor?.name ?? "tutor"}`}
                  title={`Call ${tutor?.name ?? "tutor"}`}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--tint-hover)] disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--nav-selected)",
                    color: "var(--sidebar-ink)",
                  }}
                >
                  <Phone className="h-5 w-5" />
                </button>
              </form>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}

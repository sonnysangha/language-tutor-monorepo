export const VOICE_SERVICE_URL = (
  process.env.EXPO_PUBLIC_VOICE_SERVICE_URL ?? "http://localhost:8787"
).replace(/\/$/, "");

export const WEB_APP_URL = (
  process.env.EXPO_PUBLIC_WEB_APP_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export type TokenProvider = (skipCache?: boolean) => Promise<string | null>;

export interface TextTutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export async function requestTutorAudioUrl(
  lessonKey: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/tutor-audio?lessonKey=${encodeURIComponent(lessonKey)}`;
  try {
    let token = await getApiToken(false);
    if (!token) return { ok: false, error: "Sign in to play audio." };

    let res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      token = await getApiToken(true);
      if (!token) return { ok: false, error: "Sign in again to play audio." };
      res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    const body = (await res.json().catch(() => ({}))) as {
      url?: string;
      message?: string;
    };
    if (!res.ok || !body.url) {
      return { ok: false, error: body.message ?? "Could not load tutor audio." };
    }
    return { ok: true, url: body.url };
  } catch {
    return { ok: false, error: "Voice service is unreachable." };
  }
}

export async function askTextTutor(
  lessonKey: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  message: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/lessons/${encodeURIComponent(lessonKey)}/chat`;
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          ...history.slice(-14).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1000),
          })),
          { role: "user", content: message },
        ],
      }),
    });
  };

  try {
    let res = await send(false);
    if (!res) return { ok: false, error: "Sign in again to message your tutor." };
    if (res.status === 401) {
      res = await send(true);
      if (!res || res.status === 401) {
        return { ok: false, error: "Sign in again to message your tutor." };
      }
    }
    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      message?: string;
    };
    if (res.ok && data.reply?.trim()) {
      return { ok: true, reply: data.reply.trim() };
    }
    return { ok: false, error: data.message ?? "Couldn’t get a reply. Try again." };
  } catch {
    return { ok: false, error: "Couldn’t reach your tutor. Try again." };
  }
}

export async function navigateVoiceLesson(
  attemptId: string,
  lessonKey: string,
  direction: "next" | "previous",
  getApiToken: TokenProvider
): Promise<{ ok: true } | { ok: false; error: string }> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/navigate?lessonKey=${encodeURIComponent(lessonKey)}&direction=${direction}`;
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  };

  try {
    let res = await send(false);
    if (!res) return { ok: false, error: "Sign in again to switch lessons." };
    if (res.status === 401) res = await send(true);
    if (!res || !res.ok) {
      const body = (await res?.json().catch(() => ({}))) as { message?: string };
      return { ok: false, error: body.message ?? "Could not switch lessons." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not switch lessons. Try again." };
  }
}

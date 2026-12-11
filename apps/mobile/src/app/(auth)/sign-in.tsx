import {
  isClerkAPIResponseError,
  useSignIn,
  useSignUp,
  useSSO,
} from "@clerk/expo";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Button,
  ErrorText,
  FONT,
  RADIUS,
  Surface,
  TutorAvatar,
  TYPE,
  haptics,
  useAccessibilityAnnouncement,
} from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";

type AuthMode = "sign_in" | "sign_up";

const RESEND_COOLDOWN_SECONDS = 30;

const FIELD_LABELS: Record<string, string> = {
  first_name: "first name",
  last_name: "last name",
  username: "username",
  password: "password",
  phone_number: "phone number",
  legal_accepted: "acceptance of the terms",
};

/** Message for a sign-in that verified the code but still isn't complete. */
function signInIncompleteMessage(status: string) {
  if (status === "needs_second_factor") {
    return "Your account uses two-step verification, which the app can't finish yet. Continue with Google, or sign in on the web.";
  }
  if (status === "needs_new_password") {
    return "Your account needs a new password. Reset it on the web, then sign in here.";
  }
  return "We couldn't finish signing you in. Try again or continue with Google.";
}

/** Message for a sign-up that verified the code but still isn't complete. */
function signUpIncompleteMessage(missingFields: readonly string[]) {
  const named = missingFields
    .map((f) => FIELD_LABELS[f] ?? f.replace(/_/g, " "))
    .filter(Boolean);
  if (named.length > 0) {
    return `We couldn't finish creating your account: it still needs your ${named.join(", ")}. Continue with Google, or sign up on the web.`;
  }
  return "We couldn't finish creating your account. Try again or continue with Google.";
}

function getClerkErrorCode(error: unknown) {
  if (isClerkAPIResponseError(error)) {
    return error.errors?.[0]?.code ?? "";
  }
  if (error && typeof error === "object") {
    return (error as { code?: string }).code ?? "";
  }
  return "";
}

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { signIn, fetchStatus: signInFetch } = useSignIn();
  const { signUp, fetchStatus: signUpFetch } = useSignUp();
  const { startSSOFlow } = useSSO();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "verify">("email");
  const [mode, setMode] = useState<AuthMode>("sign_in");
  const [localError, setLocalError] = useState("");
  const [ssoLoading, setSsoLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [codeSent, setCodeSent] = useState(false);
  const codeSentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focusedField, setFocusedField] = useState<"email" | "code" | null>(
    null
  );

  const busy =
    signInFetch === "fetching" || signUpFetch === "fetching" || ssoLoading;

  useEffect(() => {
    if (localError) haptics.error();
  }, [localError]);

  // iOS ignores accessibilityLiveRegion, so speak "Code sent" to VoiceOver.
  useAccessibilityAnnouncement(codeSent ? "Code sent" : null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(
    () => () => {
      if (codeSentTimer.current) clearTimeout(codeSentTimer.current);
    },
    []
  );

  // The root Stack.Protected guard switches to the app once a session is
  // active, so there is nothing to navigate to here.
  const navigateAfterAuth = () => {};

  function startCooldown() {
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function handleSendEmailCode() {
    const trimmed = email.trim();
    if (!trimmed) {
      setLocalError("Enter your email.");
      return;
    }
    setLocalError("");

    const { error } = await signIn.emailCode.sendCode({
      emailAddress: trimmed,
    });

    if (error) {
      if (getClerkErrorCode(error) === "form_identifier_not_found") {
        const { error: createErr } = await signUp.create({
          emailAddress: trimmed,
        });
        if (createErr) {
          setLocalError("Couldn't create your account. Try again.");
          return;
        }
        const { error: sendErr } = await signUp.verifications.sendEmailCode();
        if (sendErr) {
          setLocalError("Couldn't send the code. Try again.");
          return;
        }
        setMode("sign_up");
        setCode("");
        setStep("verify");
        startCooldown();
        return;
      }

      setLocalError("Couldn't send the code. Try again.");
      return;
    }

    setMode("sign_in");
    setCode("");
    setStep("verify");
    startCooldown();
  }

  async function handleResendCode() {
    if (busy || cooldown > 0) return;
    setLocalError("");

    const { error } =
      mode === "sign_up"
        ? await signUp.verifications.sendEmailCode()
        : await signIn.emailCode.sendCode({ emailAddress: email.trim() });

    if (error) {
      setLocalError("Couldn't send the code. Try again.");
      return;
    }

    startCooldown();
    setCodeSent(true);
    if (codeSentTimer.current) clearTimeout(codeSentTimer.current);
    codeSentTimer.current = setTimeout(() => setCodeSent(false), 3000);
  }

  async function handleVerifyCode(value: string = code) {
    const trimmedCode = value.trim();
    if (trimmedCode.length !== 6) {
      setLocalError("Enter the 6-digit code.");
      return;
    }
    setLocalError("");

    if (mode === "sign_in") {
      const { error } = await signIn.emailCode.verifyCode({
        code: trimmedCode,
      });
      if (error) {
        setLocalError("That code didn't work. Check it and try again.");
        return;
      }
      if (signIn.status === "complete") {
        await signIn.finalize({ navigate: navigateAfterAuth });
      } else {
        // e.g. needs_second_factor: say so instead of stalling silently.
        setLocalError(signInIncompleteMessage(signIn.status));
      }
      return;
    }

    const { error } = await signUp.verifications.verifyEmailCode({
      code: trimmedCode,
    });
    if (error) {
      setLocalError("That code didn't work. Check it and try again.");
      return;
    }
    if (signUp.status === "complete") {
      await signUp.finalize({ navigate: navigateAfterAuth });
    } else {
      // e.g. missing_requirements when the instance asks for more fields.
      setLocalError(signUpIncompleteMessage(signUp.missingFields ?? []));
    }
  }

  async function handleGoogleSSO() {
    setLocalError("");
    setSsoLoading(true);
    try {
      const redirectUrl = Linking.createURL("/(tabs)", {
        scheme: "languagetutor",
      });
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl,
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
      }
    } catch {
      setLocalError("Couldn't sign in with Google. Try again.");
    } finally {
      setSsoLoading(false);
    }
  }

  function handleReset() {
    signIn.reset();
    signUp.reset();
    setCode("");
    setLocalError("");
    setCooldown(0);
    setCodeSent(false);
    setStep("email");
  }

  const inputStyle = (field: "email" | "code") => ({
    minHeight: 54,
    borderRadius: RADIUS.md,
    borderCurve: "continuous" as const,
    backgroundColor: colors.elevated,
    borderWidth: 2,
    borderColor: focusedField === field ? colors.ring : colors.input,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...TYPE.body,
    lineHeight: undefined,
    color: colors.label,
  });

  const resendLabel =
    cooldown > 0
      ? `Resend code in 0:${String(cooldown).padStart(2, "0")}`
      : "Resend code";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 20,
        gap: 16,
      }}
    >
      <TutorCover />

      <View style={{ gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={[TYPE.largeTitle, { color: colors.label }]}
        >
          Language Tutor
        </Text>
        <Text style={[TYPE.body, { color: colors.secondaryLabel }]}>
          Practise French, German or Spanish with a tutor who talks back. The
          first lesson in each course is free.
        </Text>
      </View>

      {step === "email" ? (
        <View style={{ gap: 12 }}>
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={[TYPE.label, { color: colors.label }]}
          >
            Email
          </Text>
          <TextInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setLocalError("");
            }}
            placeholder="you@example.com"
            placeholderTextColor={colors.tertiaryLabel}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            returnKeyType="go"
            onSubmitEditing={() => void handleSendEmailCode()}
            accessibilityLabel="Email"
            onFocus={() => setFocusedField("email")}
            onBlur={() => setFocusedField(null)}
            style={inputStyle("email")}
          />
          <Text style={[TYPE.footnote, { color: colors.secondaryLabel }]}>
            We&apos;ll email you a 6-digit code. New here? We&apos;ll create
            your account.
          </Text>

          {localError ? <ErrorText message={localError} /> : null}

          <Button
            title="Continue"
            size="lg"
            variant="primary"
            fullWidth
            loading={busy && !ssoLoading}
            disabled={busy}
            onPress={() => void handleSendEmailCode()}
          />
          <OrDivider />
          <Button
            title="Continue with Google"
            size="lg"
            variant="secondary"
            icon="logo-google"
            fullWidth
            loading={ssoLoading}
            disabled={busy}
            onPress={() => void handleGoogleSSO()}
          />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <Text
              accessibilityRole="header"
              style={[TYPE.title2, { color: colors.label }]}
            >
              Check your email
            </Text>
            <Text style={[TYPE.body, { color: colors.secondaryLabel }]}>
              Enter the code we sent to {email.trim()}.
            </Text>
          </View>

          <TextInput
            value={code}
            onChangeText={(v) => {
              const digits = v.replace(/[^0-9]/g, "").slice(0, 6);
              setCode(digits);
              setLocalError("");
              if (digits.length === 6 && !busy) {
                void handleVerifyCode(digits);
              }
            }}
            placeholder="000000"
            placeholderTextColor={colors.tertiaryLabel}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void handleVerifyCode()}
            accessibilityLabel="6-digit code"
            onFocus={() => setFocusedField("code")}
            onBlur={() => setFocusedField(null)}
            style={[
              inputStyle("code"),
              {
                fontFamily: FONT.display,
                fontSize: 24,
                letterSpacing: 8,
                textAlign: "center",
                fontVariant: ["tabular-nums"],
              },
            ]}
          />

          {localError ? <ErrorText message={localError} /> : null}

          <Button
            title="Continue"
            size="lg"
            variant="primary"
            fullWidth
            loading={busy}
            disabled={busy}
            onPress={() => void handleVerifyCode()}
          />

          <View style={{ alignItems: "flex-start", gap: 4 }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Button
                title={resendLabel}
                variant="plain"
                size="sm"
                disabled={busy || cooldown > 0}
                onPress={() => void handleResendCode()}
              />
              {codeSent ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[TYPE.footnote, { color: colors.secondaryLabel }]}
                >
                  Code sent
                </Text>
              ) : null}
            </View>
            <Button
              title="Use a different email"
              variant="plain"
              size="sm"
              onPress={handleReset}
            />
          </View>
        </View>
      )}

      <View nativeID="clerk-captcha" />
    </ScrollView>
  );
}

const COVER_SLUGS = ["fr", "de", "es"] as const;

/** The three tutors on their colour discs, with one line (the web's TutorCover). */
function TutorCover() {
  const { colors } = useTheme();
  return (
    <Surface
      tone="primary"
      depth="lg"
      radius={RADIUS.block}
      padding={20}
      contentStyle={{ gap: 14 }}
    >
      <View
        accessible
        accessibilityLabel="Your tutors: Sally, Lukas and Lucía"
        style={{ flexDirection: "row" }}
      >
        {COVER_SLUGS.map((slug, index) => (
          <View
            key={slug}
            style={{
              marginLeft: index === 0 ? 0 : -14,
              padding: 3,
              borderRadius: 40,
              backgroundColor: colors.accent,
              zIndex: COVER_SLUGS.length - index,
            }}
          >
            <TutorAvatar slug={slug} size={64} />
          </View>
        ))}
      </View>
      <Text style={[TYPE.h3, { color: colors.onAccent }]}>
        Your tutors are waiting.
      </Text>
    </Surface>
  );
}

function OrDivider() {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginVertical: 4,
      }}
    >
      <View style={{ flex: 1, height: 2, backgroundColor: colors.border }} />
      <Text style={[TYPE.overline, { color: colors.secondaryLabel }]}>or</Text>
      <View style={{ flex: 1, height: 2, backgroundColor: colors.border }} />
    </View>
  );
}

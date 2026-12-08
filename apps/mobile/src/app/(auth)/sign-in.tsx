import {
  isClerkAPIResponseError,
  useSignIn,
  useSignUp,
  useSSO,
} from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useState } from "react";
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
import { FlagImage } from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";

type AuthMode = "sign_in" | "sign_up";

function getClerkErrorInfo(error: unknown, fallback: string) {
  if (isClerkAPIResponseError(error)) {
    const first = error.errors?.[0];
    return {
      code: first?.code ?? "",
      message: first?.longMessage ?? first?.message ?? fallback,
    };
  }
  if (error && typeof error === "object") {
    const e = error as { code?: string; longMessage?: string; message?: string };
    return {
      code: e.code ?? "",
      message: e.longMessage ?? e.message ?? fallback,
    };
  }
  return { code: "", message: fallback };
}

export default function SignInScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { signIn, errors: signInErrors, fetchStatus: signInFetch } = useSignIn();
  const { signUp, errors: signUpErrors, fetchStatus: signUpFetch } = useSignUp();
  const { startSSOFlow } = useSSO();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "verify">("email");
  const [mode, setMode] = useState<AuthMode>("sign_in");
  const [localError, setLocalError] = useState("");
  const [ssoLoading, setSsoLoading] = useState(false);

  const busy =
    signInFetch === "fetching" || signUpFetch === "fetching" || ssoLoading;

  const navigateAfterAuth = ({
    session,
  }: {
    session?: { currentTask?: unknown } | null;
  }) => {
    if (session?.currentTask) return;
    router.replace("/(tabs)");
  };

  async function handleSendEmailCode() {
    const trimmed = email.trim();
    if (!trimmed) {
      setLocalError("Enter your email address.");
      return;
    }
    setLocalError("");

    const { error } = await signIn.emailCode.sendCode({
      emailAddress: trimmed,
    });

    if (error) {
      const info = getClerkErrorInfo(error, "Could not send sign-in code.");
      if (info.code === "form_identifier_not_found") {
        const { error: createErr } = await signUp.create({
          emailAddress: trimmed,
        });
        if (createErr) {
          setLocalError(
            getClerkErrorInfo(createErr, "Could not create account.").message
          );
          return;
        }
        const { error: sendErr } = await signUp.verifications.sendEmailCode();
        if (sendErr) {
          setLocalError(
            getClerkErrorInfo(sendErr, "Could not send verification code.")
              .message
          );
          return;
        }
        setMode("sign_up");
        setStep("verify");
        return;
      }

      setLocalError(info.message);
      return;
    }

    setMode("sign_in");
    setStep("verify");
  }

  async function handleVerifyCode() {
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setLocalError("Enter the verification code sent to your email.");
      return;
    }
    setLocalError("");

    if (mode === "sign_in") {
      const { error } = await signIn.emailCode.verifyCode({
        code: trimmedCode,
      });
      if (error) {
        setLocalError(
          getClerkErrorInfo(error, "Invalid verification code.").message
        );
        return;
      }
      if (signIn.status === "complete") {
        await signIn.finalize({ navigate: navigateAfterAuth });
      }
      return;
    }

    const { error } = await signUp.verifications.verifyEmailCode({
      code: trimmedCode,
    });
    if (error) {
      setLocalError(
        getClerkErrorInfo(error, "Invalid verification code.").message
      );
      return;
    }
    if (signUp.status === "complete") {
      await signUp.finalize({ navigate: navigateAfterAuth });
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
        router.replace("/(tabs)");
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Google sign-in failed."
      );
    } finally {
      setSsoLoading(false);
    }
  }

  function handleReset() {
    signIn.reset();
    signUp.reset();
    setCode("");
    setLocalError("");
    setStep("email");
  }

  const fieldError =
    localError ||
    signInErrors?.fields?.identifier?.message ||
    signInErrors?.fields?.code?.message ||
    signUpErrors?.fields?.emailAddress?.message ||
    signUpErrors?.fields?.code?.message ||
    "";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.flagRow}>
            {(["fr", "de", "es"] as const).map((slug, idx) => (
              <View
                key={slug}
                style={[
                  styles.flagWrap,
                  {
                    marginLeft: idx === 0 ? 0 : -10,
                    borderColor: colors.background,
                  },
                ]}
              >
                <FlagImage slug={slug} width={44} height={30} />
              </View>
            ))}
          </View>

          <Text style={[styles.title, { color: colors.label }]}>
            Speak a new language with a live tutor
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondaryLabel }]}>
            French, German and Spanish. Your first lesson in each is free.
          </Text>

          {step === "email" ? (
            <View style={styles.form}>
              <TextInput
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setLocalError("");
                }}
                placeholder="Email address"
                placeholderTextColor={colors.secondaryLabel}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="go"
                onSubmitEditing={() => void handleSendEmailCode()}
                style={[
                  styles.input,
                  {
                    borderColor: colors.phraseBorder,
                    backgroundColor: colors.phraseSurface,
                    color: colors.label,
                  },
                ]}
              />

              <Pressable
                onPress={() => void handleSendEmailCode()}
                disabled={busy}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: busy || pressed ? 0.8 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Continue with Email</Text>
                )}
              </Pressable>

              <View style={styles.dividerRow}>
                <View
                  style={[
                    styles.dividerLine,
                    { backgroundColor: colors.navigationBorder },
                  ]}
                />
                <Text
                  style={[styles.dividerText, { color: colors.secondaryLabel }]}
                >
                  or
                </Text>
                <View
                  style={[
                    styles.dividerLine,
                    { backgroundColor: colors.navigationBorder },
                  ]}
                />
              </View>

              <Pressable
                onPress={() => void handleGoogleSSO()}
                disabled={busy}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    borderColor: colors.navigationBorder,
                    backgroundColor: colors.phraseSurface,
                    opacity: busy || pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="logo-google" size={18} color={colors.label} />
                <Text style={[styles.secondaryBtnText, { color: colors.label }]}>
                  Continue with Google
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={[styles.verifyInfo, { color: colors.secondaryLabel }]}>
                Enter the 6-digit code sent to {email.trim()}
              </Text>

              <TextInput
                value={code}
                onChangeText={(v) => {
                  setCode(v);
                  setLocalError("");
                }}
                placeholder="Verification code"
                placeholderTextColor={colors.secondaryLabel}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                returnKeyType="done"
                onSubmitEditing={() => void handleVerifyCode()}
                style={[
                  styles.input,
                  {
                    borderColor: colors.phraseBorder,
                    backgroundColor: colors.phraseSurface,
                    color: colors.label,
                  },
                ]}
              />

              <Pressable
                onPress={() => void handleVerifyCode()}
                disabled={busy}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: busy || pressed ? 0.8 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify and continue</Text>
                )}
              </Pressable>

              <View style={styles.verifyActions}>
                <Pressable onPress={() => void handleSendEmailCode()}>
                  <Text style={[styles.linkText, { color: colors.sidebarInk }]}>
                    Resend code
                  </Text>
                </Pressable>
                <Pressable onPress={handleReset}>
                  <Text style={[styles.linkText, { color: colors.secondaryLabel }]}>
                    Use another email
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {fieldError ? (
            <Text style={[styles.errorText, { color: colors.error }]}>
              {fieldError}
            </Text>
          ) : null}

          <View nativeID="clerk-captcha" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  flagRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  flagWrap: {
    borderWidth: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 28,
    maxWidth: 320,
  },
  form: {
    width: "100%",
    maxWidth: 360,
    gap: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 13,
  },
  secondaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  verifyInfo: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 4,
  },
  verifyActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "600",
  },
  errorText: {
    marginTop: 14,
    fontSize: 13,
    textAlign: "center",
    maxWidth: 340,
  },
});

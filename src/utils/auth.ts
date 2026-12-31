import { getNeon } from "./neon";

// Every sign-in call goes through here. Each one throws an AuthFailure on error.

export interface AccountUser {
  id: string;
  email: string;
}

export type AuthFailureReason = "unverified" | "credentials" | "code" | "password" | "other";

export class AuthFailure extends Error {
  reason: AuthFailureReason;

  constructor(reason: AuthFailureReason, message: string) {
    super(message);
    this.name = "AuthFailure";
    this.reason = reason;
  }
}

const KNOWN = new Map<string, [AuthFailureReason, string]>([
  ["EMAIL_NOT_VERIFIED", ["unverified", "Confirm your email first."]],
  ["INVALID_EMAIL_OR_PASSWORD", ["credentials", "Wrong email or password."]],
  ["INVALID_OTP", ["code", "That code is not right."]],
  ["OTP_EXPIRED", ["code", "That code has expired. Ask for a new one."]],
  ["TOO_MANY_ATTEMPTS", ["code", "Too many tries. Ask for a new code."]],
  ["PASSWORD_TOO_SHORT", ["password", "Use a longer password."]],
  ["PASSWORD_TOO_LONG", ["password", "Use a shorter password."]],
]);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Turns an SDK error into one with a message we can show. The raw code is in `error.error`. */
export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) return error;
  const body = isObj(error) && isObj(error.error) ? error.error : error;
  const code = isObj(body) && typeof body.code === "string" ? body.code : "";
  const known = KNOWN.get(code);
  if (known) return new AuthFailure(...known);
  if (isObj(body) && body.status === 429) {
    return new AuthFailure("other", "Too many tries. Wait a minute and try again.");
  }
  if (error instanceof TypeError) {
    return new AuthFailure("other", "Could not reach the server. Check your connection.");
  }
  return new AuthFailure("other", "Something went wrong. Try again.");
}

type Neon = Awaited<ReturnType<typeof getNeon>>;

/** Runs one auth call. The SDK reports some errors by throwing and others in the result. */
async function call<T>(
  run: (auth: Neon["auth"]) => Promise<{ data: T; error: unknown }>,
): Promise<T> {
  try {
    const { data, error } = await run((await getNeon()).auth);
    if (error) throw error;
    return data;
  } catch (error) {
    throw toAuthFailure(error);
  }
}

/** The signed-in user, or null when there is no session. Throws if Neon can't be reached. */
export async function fetchUser(): Promise<AccountUser | null> {
  const data = await call((auth) => auth.getSession());
  return data ? { id: data.user.id, email: data.user.email } : null;
}

/** Creates the account and emails a code. The account can't be used until it is confirmed. */
export async function signUp(email: string, password: string): Promise<void> {
  await call((auth) => auth.signUp.email({ email, password, name: email.split("@")[0] }));
}

export async function signIn(email: string, password: string): Promise<void> {
  await call((auth) => auth.signIn.email({ email, password }));
}

/** Leaves the page for Google. Neon sends the browser back here afterwards. */
export async function signInWithGoogle(): Promise<void> {
  const { origin } = window.location;
  await call((auth) =>
    auth.signIn.social({
      provider: "google",
      callbackURL: origin,
      errorCallbackURL: `${origin}/?${AUTH_FAILED_PARAM}=1`,
    }),
  );
}

export async function sendCode(email: string): Promise<void> {
  await call((auth) => auth.emailOtp.sendVerificationOtp({ email, type: "email-verification" }));
}

/** Confirms the email address and signs the user in. */
export async function confirmEmail(email: string, otp: string): Promise<void> {
  await call((auth) => auth.emailOtp.verifyEmail({ email, otp }));
}

export async function sendPasswordCode(email: string): Promise<void> {
  await call((auth) => auth.emailOtp.requestPasswordReset({ email }));
}

export async function resetPassword(email: string, otp: string, password: string): Promise<void> {
  await call((auth) => auth.emailOtp.resetPassword({ email, otp, password }));
}

export async function signOut(): Promise<void> {
  await call((auth) => auth.signOut());
}

/** Set by us on the URL Google sign-in returns to when it fails. */
export const AUTH_FAILED_PARAM = "sign-in-failed";
/** Set by Neon on the URL a successful Google sign-in returns to. The SDK removes it. */
export const VERIFIER_PARAM = "neon_auth_session_verifier";

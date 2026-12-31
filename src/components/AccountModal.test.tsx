import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AccountModal from "./AccountModal";
import * as auth from "../utils/auth";
import { AccountCtx, type AccountContextType } from "../utils/useAccount";
import type { Sync } from "../utils/useSync";

vi.mock("../utils/auth", async (original) => ({
  ...(await original<typeof auth>()),
  signIn: vi.fn(),
  signUp: vi.fn(),
  confirmEmail: vi.fn(),
  sendCode: vi.fn(),
  sendPasswordCode: vi.fn(),
  resetPassword: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

function open(over: Partial<AccountContextType> = {}, initialError = "", sync: Partial<Sync> = {}) {
  const fullSync: Sync = { status: "off", choose: vi.fn(), leave: vi.fn(), ...sync };
  const onClose = vi.fn();
  const account = { user: null, refresh: vi.fn(), signOut: vi.fn(), ...over };
  render(
    <AccountCtx.Provider value={account}>
      <AccountModal sync={fullSync} onClose={onClose} initialError={initialError} />
    </AccountCtx.Provider>,
  );
  return { onClose, ...account, sync: fullSync };
}

const button = (name: string): HTMLElement => screen.getByRole("button", { name });

describe("AccountModal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("signs in and closes", async () => {
    const user = userEvent.setup();
    const { refresh, onClose } = open();
    await user.type(screen.getByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(button("Sign in"));
    expect(auth.signIn).toHaveBeenCalledWith("me@example.com", "correct horse");
    expect(refresh).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open with a message when the password is wrong", async () => {
    vi.mocked(auth.signIn).mockRejectedValue(
      new auth.AuthFailure("credentials", "Wrong email or password."),
    );
    const user = userEvent.setup();
    const { onClose } = open();
    await user.type(screen.getByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText("Password"), "nope");
    await user.click(button("Sign in"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("creates an account, then confirms it with the emailed code", async () => {
    const user = userEvent.setup();
    const { onClose } = open();
    await user.click(button("Create account"));
    await user.type(screen.getByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText(/^Password/), "correct horse");
    await user.click(button("Create account"));
    expect(auth.signUp).toHaveBeenCalledWith("me@example.com", "correct horse");
    expect(onClose).not.toHaveBeenCalled();

    await user.type(await screen.findByLabelText("Code"), " 123456 ");
    await user.click(button("Confirm"));
    expect(auth.confirmEmail).toHaveBeenCalledWith("me@example.com", "123456");
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for the code when signing in to an unconfirmed account", async () => {
    vi.mocked(auth.signIn).mockRejectedValue(new auth.AuthFailure("unverified", "Confirm"));
    const user = userEvent.setup();
    open();
    await user.type(screen.getByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(button("Sign in"));
    expect(await screen.findByLabelText("Code")).toBeInTheDocument();
    await user.click(button("Send a new code"));
    expect(auth.sendCode).toHaveBeenCalledWith("me@example.com");
  });

  it("resets a password and signs in with it", async () => {
    const user = userEvent.setup();
    open();
    await user.click(button("Forgot password?"));
    await user.type(screen.getByLabelText("Email"), "me@example.com");
    await user.click(button("Email me a code"));
    await user.type(await screen.findByLabelText("Code"), "123456");
    await user.type(screen.getByLabelText(/^New password/), "new password");
    await user.click(button("Set password and sign in"));
    expect(auth.resetPassword).toHaveBeenCalledWith("me@example.com", "123456", "new password");
    expect(auth.signIn).toHaveBeenCalledWith("me@example.com", "new password");
  });

  it("offers Google and shows why a previous try failed", async () => {
    const user = userEvent.setup();
    open({}, "Google sign-in did not finish.");
    expect(screen.getByRole("alert")).toHaveTextContent("Google sign-in did not finish.");
    await user.click(button("Continue with Google"));
    expect(auth.signInWithGoogle).toHaveBeenCalled();
  });

  const me = { user: { id: "u1", email: "me@example.com" } };

  it("shows who is signed in and signs out", async () => {
    const user = userEvent.setup();
    const { sync } = open(me, "", { status: "synced" });
    expect(screen.getByText("me@example.com")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/are synced/);
    await user.click(button("Sign out"));
    expect(sync.leave).toHaveBeenCalledWith(false);
  });

  it("says so when clearing the device is not safe", async () => {
    const user = userEvent.setup();
    const leave = vi.fn().mockRejectedValue(new Error("nothing was removed"));
    open(me, "", { status: "failed", leave });
    await user.click(button("Sign out and clear this device"));
    expect(leave).toHaveBeenCalledWith(true);
    expect(await screen.findByRole("alert")).toHaveTextContent("nothing was removed");
  });

  it("asks what to do with another account's data", async () => {
    const user = userEvent.setup();
    const { sync } = open(me, "", { status: "choose" });
    expect(screen.queryByRole("button", { name: /clear this device/ })).toBeNull();
    await user.click(button("Add to this account"));
    expect(sync.choose).toHaveBeenCalledWith(true);
    await user.click(button("Remove from this device"));
    expect(sync.choose).toHaveBeenCalledWith(false);
  });
});

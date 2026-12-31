import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AccountProvider } from "./accountContext";
import { fetchUser } from "./auth";
import { useAccount } from "./useAccount";

vi.mock("./neon", () => ({ accountsEnabled: true, getNeon: vi.fn() }));
vi.mock("./auth", async (original) => ({
  ...(await original<typeof import("./auth")>()),
  fetchUser: vi.fn(),
}));

const ME = { id: "u1", email: "me@example.com" };

function Who() {
  return <p>{useAccount().user?.email ?? "nobody"}</p>;
}

const start = (): void => {
  render(
    <AccountProvider>
      <Who />
    </AccountProvider>,
  );
};

describe("AccountProvider", () => {
  beforeEach(() => {
    vi.mocked(fetchUser).mockReset();
    window.history.replaceState(null, "", "/");
  });

  it("makes no request for a signed-out visitor", () => {
    start();
    expect(screen.getByText("nobody")).toBeInTheDocument();
    expect(fetchUser).not.toHaveBeenCalled();
  });

  it("picks up the session when Google sends the browser back", async () => {
    vi.mocked(fetchUser).mockResolvedValue(ME);
    window.history.replaceState(null, "", "/?neon_auth_session_verifier=x");
    start();
    expect(await screen.findByText(ME.email)).toBeInTheDocument();
  });

  it("stays signed in while offline", async () => {
    localStorage.setItem("account", JSON.stringify(ME));
    vi.mocked(fetchUser).mockRejectedValue(new Error("offline"));
    start();
    await waitFor(() => expect(fetchUser).toHaveBeenCalled());
    expect(screen.getByText(ME.email)).toBeInTheDocument();
  });

  it("signs out when the session has ended", async () => {
    localStorage.setItem("account", JSON.stringify(ME));
    vi.mocked(fetchUser).mockResolvedValue(null);
    start();
    expect(await screen.findByText("nobody")).toBeInTheDocument();
    expect(localStorage.getItem("account")).toBe("null");
  });
});

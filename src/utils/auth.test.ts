import { describe, expect, it } from "vitest";
import { toAuthFailure } from "./auth";

/** The shape the SDK throws: the server's own code sits in `error`. */
const sdkError = (code: string, status = 400): Error =>
  Object.assign(new Error("raw server text"), { code: "mapped", error: { code, status } });

describe("toAuthFailure", () => {
  it("recognises an unconfirmed address", () => {
    expect(toAuthFailure(sdkError("EMAIL_NOT_VERIFIED", 403)).reason).toBe("unverified");
  });

  it("explains a wrong password and a wrong code", () => {
    expect(toAuthFailure(sdkError("INVALID_EMAIL_OR_PASSWORD", 401)).message).toBe(
      "Wrong email or password.",
    );
    expect(toAuthFailure(sdkError("INVALID_OTP")).message).toBe("That code is not right.");
  });

  it("reads errors returned in the result instead of thrown", () => {
    expect(toAuthFailure({ code: "OTP_EXPIRED", status: 400 }).reason).toBe("code");
  });

  it("tells rate limits and dropped connections apart", () => {
    expect(toAuthFailure(sdkError("", 429)).message).toMatch(/Wait a minute/);
    expect(toAuthFailure(new TypeError("Failed to fetch")).message).toMatch(/connection/);
  });

  it("never shows raw server text", () => {
    expect(toAuthFailure(sdkError("SOMETHING_NEW", 500)).message).toBe(
      "Something went wrong. Try again.",
    );
  });
});

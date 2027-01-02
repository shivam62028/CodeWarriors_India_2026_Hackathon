import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

export const judgeCookie = "briefready-judge";
export const judgeDuration = 4 * 60 * 60;
function key() {
  const value = process.env.JUDGE_SESSION_SECRET;
  if (!value || value.length < 32)
    throw new Error("Judge session signing is not configured.");
  return new TextEncoder().encode(value);
}
export async function startJudgeSession() {
  return new SignJWT({ mode: "judge" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("briefready")
    .setAudience("review-workspace")
    .setIssuedAt()
    .setExpirationTime("4h")
    .sign(key());
}
export async function isJudgeSession(token?: string) {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: "briefready",
      audience: "review-workspace",
    });
    return payload.mode === "judge";
  } catch {
    return false;
  }
}

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "../lib/auth-client";
export default function Access() {
  const [judge, setJudge] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void fetch("/api/access", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setJudge(Boolean(d.judge)))
      .catch(() => {});
    const auth = authClient();
    if (!auth) return;
    void auth.auth
      .getSession()
      .then(({ data }) => setEmail(data.session?.user.email || ""));
    const { data } = auth.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email || "");
      if (!session)
        void fetch("/api/access", { cache: "no-store" })
          .then((r) => r.json())
          .then((d) => {
            if (!d.judge) window.location.assign("/login");
          })
          .catch(() => window.location.assign("/login"));
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function leave(signOut: boolean) {
    setError("");
    try {
      const response = await fetch("/api/access", { method: "POST" });
      if (!response.ok) throw new Error("Could not end judge access.");
      if (signOut) {
        const result = await authClient()?.auth.signOut();
        if (result?.error) throw result.error;
      }
      window.location.assign(signOut || !email ? "/login" : "/");
    } catch {
      setError("Could not end this session. Please try again.");
    }
  }
  return (
    <section className="accessBar" aria-label="Workspace access">
      <div>
        <strong>
          {judge
            ? "Judge workspace"
            : email
              ? "Signed in"
              : "Checking your session…"}
        </strong>
        <p>
          {judge
            ? "Full review tools, no account needed. Drafts stay in this browser."
            : email
              ? email + " · Drafts stay in this browser."
              : "Validating workspace access."}
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="accessActions">
        {email ? (
          <button className="link" onClick={() => leave(true)}>
            Sign out
          </button>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
        {judge && (
          <button className="secondary" onClick={() => leave(false)}>
            Exit judge mode
          </button>
        )}
      </div>
    </section>
  );
}

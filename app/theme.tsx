"use client";
import { useEffect, useState } from "react";
export default function Theme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      let preference = "";
      try {
        preference = localStorage.getItem("briefready:theme") || "";
      } catch {
        /* Optional preference. */
      }
      const next =
        preference === "dark" || (preference !== "light" && media.matches);
      document.documentElement.dataset.theme = next ? "dark" : "light";
      setDark(next);
    };
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function toggle() {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("briefready:theme", next ? "dark" : "light");
    } catch {
      /* Works for this page. */
    }
    setDark(next);
  }
  return (
    <div className="themeBar">
      <button
        className="secondary themeToggle"
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        onClick={toggle}
      >
        <span aria-hidden="true">{dark ? "☀" : "☾"}</span>{" "}
        {dark ? "Light mode" : "Dark mode"}
      </button>
    </div>
  );
}

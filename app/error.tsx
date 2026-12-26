'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell standalone">
      <h1>Something went wrong</h1>
      <p>The page stopped working. Your saved drafts are still in this browser.</p>
      <button className="primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}

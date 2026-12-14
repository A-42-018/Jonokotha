"use client";

/** Shown only when the root layout itself fails, so it cannot use the app's styles or language setting: both languages, plain inline styles.
 * Having our own also keeps Next's built-in global error page (its styles and icon) out of every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="bn">
      <body style={{ margin: 0, fontFamily: "system-ui, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif", color: "#0f172a", background: "#fff" }}>
        <main role="alert" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>কিছু একটা ভুল হয়েছে</h1>
          <p style={{ margin: 0 }}>Something went wrong.</p>
          <button type="button" onClick={() => retry()} style={{ minHeight: 44, padding: "0 20px", fontSize: "1rem", fontWeight: 600, color: "#fff", background: "#006a4e", border: 0, borderRadius: 8, cursor: "pointer" }}>
            আবার চেষ্টা করুন · Try again
          </button>
        </main>
      </body>
    </html>
  );
}

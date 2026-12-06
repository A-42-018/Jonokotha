# Architecture diagram

Source of truth: `docs/architecture.md` (decision: one Next.js app, modular monolith) and `docs/aibc/ai-architecture.md`. This picture only draws what those files already describe. Renders in any Mermaid viewer (GitHub, VS Code preview); for the printed copy export it to SVG or PDF.

```mermaid
flowchart LR
  subgraph Citizen["Citizen (phone, PWA)"]
    A["Report form /report<br/>type or speak, Bangla or English"]
    B["Case page /issue/ref<br/>public status, no personal data"]
  end
  subgraph App["One Next.js 16 app on Vercel"]
    C["API /api/v1/**<br/>every route through run()"]
    D["Services in src/lib<br/>no business logic in routes"]
    E["AI layer src/lib/ai<br/>PII removal first, forced tool call,<br/>schema check, keyword fallback"]
  end
  subgraph DB["Supabase"]
    F[("Postgres + RLS<br/>audited SQL functions")]
    G["Auth"]
    H["Storage (photos, EXIF removed)"]
  end
  subgraph Office["MP office"]
    I["Queue and case workspace /office"]
    J["Copilot: summary, missing info,<br/>reply draft (staff accept or edit)"]
  end
  M["Model provider<br/>(report text only, personal details removed)"]
  A --> C --> D --> F
  D --> E --> M
  C --> G
  D --> H
  F --> B
  F --> I
  I --> J --> E
  J -. "a person decides" .-> I
```

## Plain reading

1. The citizen's text passes through personal-detail removal (`src/lib/pii.ts`) before any model call or storage.
2. The model can only fill a fixed form (forced tool call and schema); if it fails, a keyword fallback answers (`src/lib/ai/`).
3. All data access goes through row-level security or audited SQL functions; public pages read views that omit the reporter (`docs/aibc/data-sovereignty.md`).
4. The office copilot may only cite facts that exist in the case; an unsupported number or date is dropped (`src/lib/ai/support-check.ts`).
5. Every AI step ends at a person: the citizen sends, the staff member decides.

Not in the picture because not done: a live SMS or WhatsApp channel (planned), a real pilot office (planned).

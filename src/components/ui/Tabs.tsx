"use client";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx, focusRing } from "./cx";

export type TabItem = { id: string; label: string; panel: ReactNode; disabled?: boolean };

/** Accessible tabs: roving tabindex, Arrow/Home/End keys (Arrow direction follows RTL), panels linked by aria-controls. */
export default function Tabs({ tabs, label, value, defaultValue, onChange, variant = "underline", lead, below }: {
  tabs: TabItem[];
  /** Accessible name of the tab list. */
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** "pills": a rounded segmented control inside a card, with `lead` beside it (such as a search box) and `below` under both. */
  variant?: "underline" | "pills";
  lead?: ReactNode;
  below?: ReactNode;
}) {
  const uid = useId();
  const [inner, setInner] = useState(defaultValue ?? tabs.find((x) => !x.disabled)?.id ?? "");
  const current = value ?? inner;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(id: string) {
    setInner(id);
    onChange?.(id);
    refs.current[id]?.focus();
  }

  function onKey(e: KeyboardEvent) {
    const enabled = tabs.filter((x) => !x.disabled);
    const i = enabled.findIndex((x) => x.id === current);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const prev = rtl ? "ArrowRight" : "ArrowLeft";
    let target: number | null = null;
    if (e.key === next) target = (i + 1) % enabled.length;
    else if (e.key === prev) target = (i - 1 + enabled.length) % enabled.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = enabled.length - 1;
    if (target === null) return;
    e.preventDefault();
    select(enabled[target].id);
  }

  const pills = variant === "pills";
  const list = (
      <div role="tablist" aria-label={label} onKeyDown={onKey} className={pills ? "jk-sand flex shrink-0 gap-1 overflow-x-auto rounded-full p-1" : "flex overflow-x-auto overflow-y-hidden border-b border-line"}>
        {tabs.map((x) => {
          const active = x.id === current;
          return (
            <button
              key={x.id}
              ref={(el) => { refs.current[x.id] = el; }}
              role="tab"
              type="button"
              id={`${uid}-tab-${x.id}`}
              aria-selected={active}
              aria-controls={`${uid}-panel-${x.id}`}
              tabIndex={active ? 0 : -1}
              disabled={x.disabled}
              onClick={() => select(x.id)}
              className={cx(
                "min-h-11 shrink-0 px-4 disabled:cursor-not-allowed disabled:opacity-50",
                pills
                  ? cx("flex-1 rounded-full font-semibold", active ? "jk-seg-on bg-civic text-white" : "hover:text-civic")
                  : cx("-mb-px border-b-4 font-medium", active ? "border-civic text-civic" : "border-transparent text-muted hover:text-foreground"),
                focusRing,
              )}
            >
              {x.label}
            </button>
          );
        })}
      </div>
  );
  return (
    <div>
      {pills ? (
        <div className="jk-card space-y-3 p-3 sm:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {lead && <div className="min-w-0 flex-1">{lead}</div>}
            {list}
          </div>
          {below}
        </div>
      ) : list}
      {tabs.map((x) => (
        <div key={x.id} role="tabpanel" id={`${uid}-panel-${x.id}`} aria-labelledby={`${uid}-tab-${x.id}`} hidden={x.id !== current} tabIndex={0} className={cx("pt-4", focusRing)}>
          {x.id === current && x.panel}
        </div>
      ))}
    </div>
  );
}

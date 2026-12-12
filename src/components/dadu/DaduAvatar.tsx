"use client";
import { useSyncExternalStore } from "react";
import type { Mood } from "@/lib/helper/types";

/**
 * Mina, the helper: our own flat, hand-drawn character (not any existing cartoon): a young woman in a green kameez with a marigold orna, side-parted dark hair
 * with a low bun and a marigold, a red teep and small gold earrings. Colours are fixed (the same in light and dark). Poses change the mouth, eyebrows and one arm;
 * "talk" animates the mouth, and nothing moves under reduced motion. The picture is decorative (`aria-hidden`): her name is always in the text beside it.
 * The component and file names still say "dadu", the helper's first character, so flags, routes and tests keep their names.
 */
const C = { green: "#006A4E", greenDark: "#00553E", gold: "#D6B25C", marigold: "#F4A236", red: "#C73A2E", skin: "#C9906A", hair: "#2A1E1A", lip: "#8E2F3A", ink: "#2B2018" };

const subscribe = (cb: () => void) => { const m = window.matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Mouth({ mood, still }: { mood: Mood; still: boolean }) {
  if (mood === "talk") {
    return (
      <ellipse cx="60" cy="68" rx="4.5" ry="2.6" fill={C.lip}>
        {!still && <animate attributeName="ry" values="1.2;3.6;1.6;3.2;1.2" dur="0.7s" repeatCount="indefinite" />}
      </ellipse>
    );
  }
  if (mood === "sorry") return <path d="M54 70 Q60 65.5 66 70" stroke={C.lip} strokeWidth="2" fill="none" strokeLinecap="round" />;
  if (mood === "think") return <ellipse cx="62" cy="69" rx="2.2" ry="1.8" fill={C.lip} />;
  if (mood === "happy" || mood === "greet") return <path d="M52 66 Q60 76 68 66 Z" fill={C.lip} />;
  return <path d="M54 67 Q60 72 66 67" stroke={C.lip} strokeWidth="2.6" fill="none" strokeLinecap="round" />;
}

export default function DaduAvatar({ mood = "idle", size = "full", className }: { mood?: Mood; size?: "head" | "full"; className?: string }) {
  const still = useSyncExternalStore(subscribe, reduced, () => true);
  const brow = mood === "sorry" ? ["M42 42 L54 44", "M78 42 L66 44"] : mood === "think" ? ["M42 43 L55 41", "M78 39 L65 39"] : ["M42 43 Q48 39 55 42", "M78 43 Q72 39 65 42"];
  const wave = mood === "greet" || mood === "happy";
  return (
    <svg viewBox={size === "head" ? "22 12 76 76" : "0 0 120 150"} className={className} aria-hidden="true" focusable="false">
      {/* hair behind the head, and the bun with its marigold */}
      <circle cx="88" cy="68" r="11" fill={C.hair} />
      <ellipse cx="60" cy="50" rx="31" ry="34" fill={C.hair} />
      {size === "full" && (
        <g>
          {/* kameez */}
          <path d="M28 150 L32 100 Q36 84 60 84 Q84 84 88 100 L92 150 Z" fill={C.green} />
          <path d="M48 84 Q60 100 72 84" fill="none" stroke={C.gold} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M40 134 L80 134" stroke={C.gold} strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" />
          {/* orna */}
          <path d="M34 92 Q44 84 52 88 Q62 118 90 132 L92 150 L74 150 Q48 122 34 92 Z" fill={C.marigold} />
          {/* arms */}
          <path d="M32 100 Q22 122 34 136" stroke={C.greenDark} strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cx="35" cy="137" r="5" fill={C.skin} />
          {wave ? <path d="M88 100 Q104 92 99 72" stroke={C.greenDark} strokeWidth="9" fill="none" strokeLinecap="round" /> : <path d="M88 100 Q98 122 86 136" stroke={C.greenDark} strokeWidth="9" fill="none" strokeLinecap="round" />}
          <circle cx={wave ? 99 : 85} cy={wave ? 69 : 137} r="5" fill={C.skin} />
        </g>
      )}
      {/* neck and face */}
      <rect x="53" y="72" width="14" height="15" rx="5" fill={C.skin} />
      <ellipse cx="60" cy="52" rx="25" ry="29" fill={C.skin} />
      {/* side-parted hair over the forehead */}
      <path d="M34 50 Q32 18 62 20 Q90 20 86 52 Q82 36 70 29 Q58 44 34 50 Z" fill={C.hair} />
      {[0, 72, 144, 216, 288].map((deg) => <circle key={deg} cx="87" cy="33" r="3.4" fill={C.marigold} transform={`rotate(${deg} 87 37)`} />)}
      <circle cx="87" cy="37" r="2.6" fill={C.red} />
      {/* earrings, teep, eyebrows, eyes */}
      <circle cx="35" cy="63" r="3" fill={C.gold} />
      <circle cx="85" cy="63" r="3" fill={C.gold} />
      <circle cx="60" cy="40" r="2.2" fill={C.red} />
      {brow.map((d) => <path key={d} d={d} stroke={C.hair} strokeWidth="2" fill="none" strokeLinecap="round" />)}
      {mood === "happy" ? (
        <>
          <path d="M44 52 Q48 47 52 52" stroke={C.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M68 52 Q72 47 76 52" stroke={C.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={mood === "think" ? 50 : 48} cy={mood === "think" ? 49 : 51} r="3" fill={C.ink} />
          <circle cx={mood === "think" ? 74 : 72} cy={mood === "think" ? 49 : 51} r="3" fill={C.ink} />
          <path d="M44 49 L41 47 M76 49 L79 47" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {/* cheeks, nose, mouth */}
      <circle cx="43" cy="61" r="4" fill={C.red} opacity="0.18" />
      <circle cx="77" cy="61" r="4" fill={C.red} opacity="0.18" />
      <path d="M60 53 Q58 59 61 60" stroke="#9E6B45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <Mouth mood={mood} still={still} />
      {mood === "think" && <path d="M84 100 Q84 84 68 76" stroke={C.skin} strokeWidth="6" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

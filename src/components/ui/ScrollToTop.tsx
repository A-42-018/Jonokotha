"use client";
import { useLayoutEffect } from "react";

/**
 * Put in a route's loading screen. When a link or a submit leaves a long page, the loading screen is shorter than the old page, so the browser would clamp
 * the scroll position down to the footer and show it until the new page arrives. Scrolling to the top before the first paint keeps the screen at the top.
 */
export default function ScrollToTop() {
  useLayoutEffect(() => { if (window.scrollY > 0) window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, []);
  return null;
}

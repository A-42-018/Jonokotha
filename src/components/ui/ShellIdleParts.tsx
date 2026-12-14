"use client";
import QueueSync from "@/components/offline/QueueSync";
import OfflineBanner from "./OfflineBanner";

export default function ShellIdleParts() {
  return <><OfflineBanner /><QueueSync /></>;
}

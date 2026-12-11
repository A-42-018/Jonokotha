"use client";
import dynamic from "next/dynamic";
import type { ChartProps } from "./TrendChart";

/** The chart library is fetched only when this page shows a chart, after the table is already readable. */
const Chart = dynamic(() => import("./TrendChart"), { ssr: false, loading: () => <div className="h-[240px]" /> });

export default function TrendChartLazy({ description, ...props }: ChartProps & { description: string }) {
  return <div role="img" aria-label={description}><Chart {...props} /></div>;
}

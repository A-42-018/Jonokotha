import type { Heatmap } from "../heatmap-api";
import { DEMO_CASES } from "./cases";
import { ago } from "./util";

/** Same small-group rule as the real map: a square is shown only from this many reports; the rest are only counted. */
const MIN_GROUP = 5;

/** The density layer of the demo map: the sample cases counted in squares of `cellM` metres, built the way the real answer is shaped. */
export function demoHeatmap(category: string | null, days = 30, cellM = 1000): Heatmap {
  const dLat = cellM / 111_320;
  const dLng = cellM / (111_320 * Math.cos((23.8069 * Math.PI) / 180));
  const cells = new Map<string, { lat: number; lng: number; cats: Map<string, number>; count: number }>();
  for (const c of DEMO_CASES) {
    if (c.days > days || (category && c.category !== category)) continue;
    const y = Math.floor(c.lat / dLat), x = Math.floor(c.lng / dLng);
    const cell = cells.get(`${y}:${x}`) ?? { lat: (y + 0.5) * dLat, lng: (x + 0.5) * dLng, cats: new Map<string, number>(), count: 0 };
    cell.count++;
    cell.cats.set(c.category, (cell.cats.get(c.category) ?? 0) + 1);
    cells.set(`${y}:${x}`, cell);
  }
  const all = [...cells.values()];
  const shown = all.filter((c) => c.count >= MIN_GROUP).sort((a, b) => b.count - a.count);
  return {
    cells: shown.map((c) => ({ lat: c.lat, lng: c.lng, count: c.count, top_category: [...c.cats].sort((a, b) => b[1] - a[1])[0][0], previous_period_count: null, emerging: false })),
    cells_hidden: all.length - shown.length, min_group_size: MIN_GROUP, cell_size_m: cellM, period_days: days, category, generated_at: ago(0),
    definition: "Sample data: invented example reports counted in square cells.", is_sample: true,
  };
}

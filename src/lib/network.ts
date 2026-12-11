import { linkHorizontal } from "d3";
import type { Lang } from "./i18n";
import { CATEGORIES, type Agency, type Category } from "./types";

/**
 * "Who handles what" (/transparency/network, WP C): problem categories on one side, responsible offices on the other.
 * Runs on the server, so D3 is not sent to the browser. Categories are ordered by office, so no two lines cross.
 */
const ROW = 48;

export interface NetNode { id: string; label: string; y: number }
export interface NetOffice extends NetNode { name: string; source: string; url?: string; checkedAt?: string; categories: string[] }
export interface NetLink { category: string; office: string; d: string }
export interface Network { row: number; height: number; categories: NetNode[]; offices: NetOffice[]; links: NetLink[] }

/** A long official name with an abbreviation in brackets is shown as the abbreviation. */
export function shortName(name: string): string {
  const m = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (!m) return name;
  return m[1].length > 24 ? m[2] : m[1];
}

export function buildNetwork(agencies: Agency[], lang: Lang, categoryLabel: (c: Category) => string): Network {
  // Each category sits with the first office that lists it, which is how a report is routed (pickAgency).
  const taken = new Set<Category>();
  const groups = agencies.map((a) => {
    const mine = a.categories.filter((c) => CATEGORIES.includes(c) && !taken.has(c));
    mine.forEach((c) => taken.add(c));
    return { agency: a, mine };
  }).filter((g) => g.mine.length > 0);

  const categories: NetNode[] = [], offices: NetOffice[] = [], links: NetLink[] = [];
  const path = linkHorizontal<unknown, [number, number]>().source((d) => (d as [number, number][])[0]).target((d) => (d as [number, number][])[1]);
  for (const { agency, mine } of groups) {
    const ys = mine.map((c) => {
      const y = categories.length * ROW + ROW / 2;
      categories.push({ id: c, label: categoryLabel(c), y });
      return y;
    });
    const y = (ys[0] + ys[ys.length - 1]) / 2;
    const name = lang === "bn" ? agency.nameBn : agency.nameEn;
    offices.push({ id: agency.id, name, label: shortName(name), y, source: agency.source, url: agency.url, checkedAt: agency.checkedAt, categories: mine.map(categoryLabel) });
    mine.forEach((c, i) => links.push({ category: c, office: agency.id, d: path([[0, ys[i]], [100, y]] as unknown as Parameters<typeof path>[0]) ?? "" }));
  }
  return { row: ROW, height: categories.length * ROW, categories, offices, links };
}

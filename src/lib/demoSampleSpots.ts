/**
 * Sample map points for the example cases, around the centre of the sample area, keyed by the case number. Invented points, not
 * addresses. Kept apart from the case texts because the area page (browser code) needs them without loading the demo data.
 */
const at = (dLat: number, dLng: number) => ({ lat: Number((23.8069 + dLat).toFixed(4)), lng: Number((90.3687 + dLng).toFixed(4)) });

export const SAMPLE_SPOTS: Record<string, { lat: number; lng: number }> = {
  // 0101 to 0112: the same points as in demo/cases.ts (tests/unit/sample-issues.test.ts keeps them equal).
  "0101": at(0.004, 0.002), "0102": at(-0.003, 0.006), "0103": at(0.006, -0.004), "0104": at(-0.007, -0.002), "0105": at(0.009, 0.007), "0106": at(0.001, 0.01),
  "0107": at(-0.002, -0.008), "0108": at(0.011, -0.001), "0109": at(-0.009, 0.004), "0110": at(0.003, 0.014), "0111": at(-0.005, -0.011), "0112": at(0.005, 0.012),
  "0113": at(0.0025, -0.0055), "0114": at(0.0045, 0.0035), "0115": at(-0.0045, -0.0055), "0116": at(0.0075, 0.0015), "0117": at(-0.0115, -0.0065), "0118": at(0.0135, 0.0045),
  "0119": at(-0.0065, 0.0095), "0120": at(0.0145, -0.0045), "0121": at(-0.0125, 0.0015), "0122": at(0.0015, -0.0125), "0123": at(-0.0025, 0.0105), "0124": at(-0.0085, -0.0095),
  "0125": at(-0.0135, -0.0025), "0126": at(0.0035, -0.0095), "0127": at(0.0085, -0.0085), "0128": at(0.0105, -0.0105), "0129": at(0.0065, -0.0015), "0130": at(-0.0105, 0.0085),
  "0131": at(-0.0145, -0.0085), "0132": at(0.0125, 0.0095), "0133": at(-0.0075, -0.0045), "0134": at(-0.0035, 0.0015), "0135": at(0.0005, 0.0165), "0136": at(-0.0055, -0.0135),
  "0137": at(0.0015, 0.0065),
};

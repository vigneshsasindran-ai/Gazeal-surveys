// Pricing only is shared; each brand keeps its own components and styling.
// Keep the server rules in backend/pricing.py in step with this module.
export const LEGACY_PRICING_VERSION = "legacy-v1";
export const CURRENT_PRICING_VERSION = "seller-marketing-v2";

const SCHEDULES = {
  [LEGACY_PRICING_VERSION]: {
    matrix: [[776, 1006, 1374], [1006, 1235, 1604], [1235, 1466, 1834], [1718, 2063, 2408]],
    quoteFrom: 2_500_000,
  },
  [CURRENT_PRICING_VERSION]: {
    matrix: [[795, 995], [995, 1195], [1195, 1395]],
    quoteFrom: 2_000_000,
  },
};

export const BED_OPTS = [{ label: "1 to 3" }, { label: "4 to 5" }, { label: "6+" }];
export const LISTED_OPTS = [
  { label: "N/A", add: 0 },
  { label: "Grade 2 or 2*", add: 200 },
  { label: "Grade 1", add: null },
];
const BAND_LABELS = [
  "Up to £999,999",
  "£1,000,000 – £1,499,999",
  "£1,500,000 – £1,999,999",
  "£2,000,000 – £2,499,999",
];
const money = (value) => new Intl.NumberFormat("en-GB", {
  style: "currency", currency: "GBP", maximumFractionDigits: 0,
}).format(value);

export function quoteThreshold(version = CURRENT_PRICING_VERSION) {
  return SCHEDULES[version]?.quoteFrom ?? null;
}

// An empty or invalid entry must never reuse a previous/default property value.
export function parsePropertyInput(text) {
  const digits = String(text).replace(/[£,\s]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return Number.isFinite(value) && value > 0 ? Math.min(100_000_000, value) : null;
}

export function priceFor({ value, beds, listed }, version = CURRENT_PRICING_VERSION) {
  const schedule = SCHEDULES[version];
  const bedIndex = BED_OPTS.findIndex((option) => option.label === beds);
  const listedOption = LISTED_OPTS.find((option) => option.label === listed);
  if (!schedule || !Number.isFinite(value) || value <= 0 || value > 100_000_000 || bedIndex < 0 || !listedOption) {
    return { quote: true, price: null, band: null };
  }
  const tier = value < 1_000_000 ? 0 : value < 1_500_000 ? 1 : value < 2_000_000 ? 2 : 3;
  const band = value >= schedule.quoteFrom ? `${money(schedule.quoteFrom)} and above` : BAND_LABELS[tier];
  const base = schedule.matrix[tier]?.[bedIndex];
  if (value >= schedule.quoteFrom || listedOption.add === null || base == null) {
    return { quote: true, price: null, band };
  }
  return { quote: false, price: base + listedOption.add, band };
}

// Landing-page prices are derived from exactly the same rules as calculators.
export const PRICING_ROWS = [0, 1, 2].map((tier) => ({
  id: tier,
  band: BAND_LABELS[tier].replace(" – ", " to "),
  beds13: money(SCHEDULES[CURRENT_PRICING_VERSION].matrix[tier][0]),
  beds45: money(SCHEDULES[CURRENT_PRICING_VERSION].matrix[tier][1]),
}));

export const QUOTATION_NOTES = [
  { title: `Property value: ${money(quoteThreshold())} +`, body: "By individual quotation." },
  { title: "6+ beds", body: "By individual quotation." },
];
/**
 * Recognise Gulf (GCC) locations in free text such as "Dubai, UAE",
 * "Riyadh - Saudi Arabia" or "Remote (GCC)". Used by connectors whose
 * locations are written by employers rather than as country codes.
 */

export const GULF_CODES = ["AE", "QA", "SA", "KW", "BH", "OM"] as const;
export type GulfCode = (typeof GULF_CODES)[number];

const COUNTRY_PATTERNS: [GulfCode, RegExp][] = [
  ["AE", /\b(united arab emirates|u\.a\.e\.?|uae|emirates|dubai|abu dhabi|sharjah|ajman|ras al[- ]?khaimah|fujairah|umm al[- ]quwain|al ain)\b/i],
  ["QA", /\b(qatar|doha|lusail|al wakrah|ras laffan)\b/i],
  ["SA", /\b(saudi|ksa|riyadh|jeddah|jiddah|dammam|al[- ]?khobar|khobar|dhahran|makkah|mecca|madinah|medina|neom|jubail|tabuk|abha|yanbu)\b/i],
  ["KW", /\bkuwait\b/i],
  ["BH", /\b(bahrain|manama)\b/i],
  ["OM", /\b(oman|muscat|sohar|salalah|duqm)\b/i],
];

const CITY_PATTERNS: [string, RegExp][] = [
  ["Dubai", /\bdubai\b/i], ["Abu Dhabi", /\babu dhabi\b/i], ["Sharjah", /\bsharjah\b/i], ["Ajman", /\bajman\b/i],
  ["Ras Al Khaimah", /\bras al[- ]?khaimah\b/i], ["Fujairah", /\bfujairah\b/i], ["Al Ain", /\bal ain\b/i],
  ["Doha", /\bdoha\b/i], ["Lusail", /\blusail\b/i],
  ["Riyadh", /\briyadh\b/i], ["Jeddah", /\b(jeddah|jiddah)\b/i], ["Dammam", /\bdammam\b/i], ["Al Khobar", /\b(al[- ]?khobar|khobar)\b/i],
  ["Dhahran", /\bdhahran\b/i], ["Makkah", /\b(makkah|mecca)\b/i], ["Madinah", /\b(madinah|medina)\b/i], ["NEOM", /\bneom\b/i],
  ["Kuwait City", /\bkuwait city\b/i], ["Manama", /\bmanama\b/i], ["Muscat", /\bmuscat\b/i],
];

/** Wider regions that include the Gulf, e.g. a "Remote – MENA" role. */
const REGION_PATTERN = /\b(gcc|gulf|middle east|mena|meta|emea)\b/i;

/** All Gulf countries mentioned in the text (ISO codes such as "AE" also count when given alone). */
export function gulfCountries(text: string | undefined | null): GulfCode[] {
  if (!text) return [];
  const t = text.trim();
  if ((GULF_CODES as readonly string[]).includes(t.toUpperCase())) return [t.toUpperCase() as GulfCode];
  return COUNTRY_PATTERNS.filter(([, re]) => re.test(t)).map(([code]) => code);
}

export function gulfCity(text: string | undefined | null): string | undefined {
  if (!text) return undefined;
  return CITY_PATTERNS.find(([, re]) => re.test(text))?.[0];
}

/** True for text naming a region that includes the Gulf, without naming a specific country. */
export function mentionsGulfRegion(text: string | undefined | null): boolean {
  return Boolean(text && REGION_PATTERN.test(text));
}

/**
 * Turn a location text into our location fields, if it is in the Gulf.
 * One country → countryCode (+ city when recognised). Several → region text only, so we never pick one at random.
 * Returns undefined for locations outside the Gulf.
 */
export function gulfLocation(
  text: string | undefined | null,
  opts: { allowRegion?: boolean } = {},
): { countryCode?: string; city?: string; region?: string } | undefined {
  const codes = gulfCountries(text);
  if (codes.length === 1) return { countryCode: codes[0], city: gulfCity(text) };
  if (codes.length > 1) return { region: (text ?? "").trim().slice(0, 120) };
  if (opts.allowRegion && mentionsGulfRegion(text)) return { region: (text ?? "").trim().slice(0, 120) };
  return undefined;
}

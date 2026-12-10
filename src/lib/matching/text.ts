/** Small text helpers shared by the matching engine. No AI: plain, testable rules. */

const STOPWORDS = new Set(
  `a about above after again against all also am an and any are as at be because been before being below between both
  but by can could did do does doing down during each either etc few for from further had has have having he her here
  hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our
  ours out over own same she should so some such than that the their theirs them then there these they this those
  through to too under until up us very via was we were what when where which while who whom why will with within
  without would you your yours yourself per across along among around upon whether onto
  ability able experience experienced year years team teams role roles work working company companies business job
  jobs candidate candidates position opportunity opportunities including include includes responsible responsibilities
  strong excellent good great new key based level levels plus within well across using use used make makes making
  help helps helping support supports supporting ensure ensures ensuring provide provides providing develop develops
  join looking seeking apply application applications day days time full part remote hybrid office location
  requirements requirement required preferred skills skill knowledge understanding minimum must essential desirable
  ideal ideally successful world global environment fast paced growing dynamic passionate culture benefits salary
  competitive offer offers equal employer people person like want need needs other others every one two three four
  five six seven eight nine ten first etc inc ltd llc gmbh`.split(/\s+/),
);

/** Very small stemmer: "auditor", "auditing", "audits" -> "audit"; "accountant", "accounting" -> "account". */
export function stem(word: string): string {
  let w = word.toLowerCase();
  for (const suffix of ["ations", "ation", "ments", "ment", "ings", "ing", "ants", "ant", "ors", "or", "ers", "er", "ies", "ial", "al", "ed", "es", "s", "e"]) {
    if (w.length - suffix.length >= 4 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length);
      if (suffix === "ies") w += "y";
      break;
    }
  }
  return w;
}

/** Lower-case words of 3+ letters, without stop-words. */
export function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}][\p{L}\p{N}+#.]*[\p{L}\p{N}+#]|[\p{L}]{3,}/gu) ?? [])
    .map((w) => w.replace(/\.+$/, ""))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

export function stems(text: string): Set<string> {
  return new Set(words(text).map(stem));
}

/** Splits an advert into sentences / bullet lines. */
export function sentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?;])\s+(?=[A-Z0-9•\-*])/)
    .map((s) => s.replace(/^[\s•\-*·]+/, "").trim())
    .filter((s) => s.length > 2);
}

const SENIORITY_WORDS = new Set(["senior", "sr", "junior", "jr", "lead", "principal", "staff", "head", "chief", "assistant", "associate", "trainee", "intern", "graduate", "entry", "level", "mid", "i", "ii", "iii", "iv"]);

/** The meaningful words of a job title, stemmed, without seniority words ("Senior Internal Auditor" -> internal, audit). */
export function titleStems(title: string): string[] {
  const cleaned = title.toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^\p{L}\p{N}+#]+/gu, " ");
  return [...new Set(cleaned.split(" ").filter((w) => w.length >= 2 && !SENIORITY_WORDS.has(w) && !STOPWORDS.has(w)).map(stem))];
}

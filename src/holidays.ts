// Public holidays and awareness days as data and rules: no dependency, no network.
// Dates follow each country's usual national calendar; regional holidays are left out.

type Rule =
  | { m: number; d: number; n: string }
  /** days after Easter Sunday (negative: before) */
  | { e: number; n: string }
  /** the `nth` weekday `wd` (1 Monday ... 7 Sunday) of month `m`; nth -1 = the last one */
  | { m: number; wd: number; nth: number; n: string }
  /** the first weekday `wd` strictly after day `d` of month `m` (Monday after 24 May ...) */
  | { m: number; wd: number; after: number; n: string };

const f = (m: number, d: number, n: string): Rule => ({ m, d, n });
const e = (days: number, n: string): Rule => ({ e: days, n });
const w = (m: number, wd: number, nth: number, n: string): Rule => ({ m, wd, nth, n });

const NEW_YEAR = f(1, 1, "New Year's Day");
const CHRISTMAS = f(12, 25, "Christmas Day");
const GOOD_FRIDAY = e(-2, "Good Friday");
const EASTER_MONDAY = e(1, "Easter Monday");
const EASTER = e(0, "Easter Sunday");
const LABOUR = f(5, 1, "Labour Day");
const BOXING = f(12, 26, "Boxing Day");
const ASCENSION = e(39, "Ascension Day");
const WHIT_MONDAY = e(50, "Whit Monday");

export const COUNTRIES: Record<string, { name: string; rules: Rule[] }> = {
  US: {
    name: "United States",
    rules: [
      NEW_YEAR,
      w(1, 1, 3, "Martin Luther King Jr. Day"),
      w(2, 1, 3, "Presidents' Day"),
      w(5, 1, -1, "Memorial Day"),
      f(6, 19, "Juneteenth"),
      f(7, 4, "Independence Day"),
      w(9, 1, 1, "Labor Day"),
      w(10, 1, 2, "Columbus Day"),
      f(11, 11, "Veterans Day"),
      w(11, 4, 4, "Thanksgiving"),
      CHRISTMAS,
    ],
  },
  GB: {
    name: "United Kingdom",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      EASTER_MONDAY,
      w(5, 1, 1, "Early May bank holiday"),
      w(5, 1, -1, "Spring bank holiday"),
      w(8, 1, -1, "Summer bank holiday"),
      CHRISTMAS,
      BOXING,
    ],
  },
  CA: {
    name: "Canada",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      { m: 5, wd: 1, after: 17, n: "Victoria Day" },
      f(7, 1, "Canada Day"),
      w(9, 1, 1, "Labour Day"),
      f(9, 30, "National Day for Truth and Reconciliation"),
      w(10, 1, 2, "Thanksgiving"),
      f(11, 11, "Remembrance Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  AU: {
    name: "Australia",
    rules: [
      NEW_YEAR,
      f(1, 26, "Australia Day"),
      GOOD_FRIDAY,
      e(1, "Easter Monday"),
      f(4, 25, "Anzac Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  NZ: {
    name: "New Zealand",
    rules: [
      NEW_YEAR,
      f(2, 6, "Waitangi Day"),
      GOOD_FRIDAY,
      EASTER_MONDAY,
      f(4, 25, "Anzac Day"),
      w(6, 1, 1, "King's Birthday"),
      w(10, 1, 4, "Labour Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  IE: {
    name: "Ireland",
    rules: [
      NEW_YEAR,
      f(3, 17, "St Patrick's Day"),
      EASTER_MONDAY,
      w(5, 1, 1, "May bank holiday"),
      w(6, 1, 1, "June bank holiday"),
      w(8, 1, 1, "August bank holiday"),
      w(10, 1, -1, "October bank holiday"),
      CHRISTMAS,
      f(12, 26, "St Stephen's Day"),
    ],
  },
  DE: {
    name: "Germany",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      EASTER_MONDAY,
      f(5, 1, "Tag der Arbeit"),
      ASCENSION,
      WHIT_MONDAY,
      f(10, 3, "Day of German Unity"),
      CHRISTMAS,
      BOXING,
    ],
  },
  FR: {
    name: "France",
    rules: [
      NEW_YEAR,
      EASTER_MONDAY,
      f(5, 1, "Fête du Travail"),
      f(5, 8, "Victory in Europe Day"),
      ASCENSION,
      WHIT_MONDAY,
      f(7, 14, "Bastille Day"),
      f(8, 15, "Assumption"),
      f(11, 1, "All Saints' Day"),
      f(11, 11, "Armistice Day"),
      CHRISTMAS,
    ],
  },
  ES: {
    name: "Spain",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      e(-2, "Good Friday"),
      LABOUR,
      f(8, 15, "Assumption"),
      f(10, 12, "National Day"),
      f(11, 1, "All Saints' Day"),
      f(12, 6, "Constitution Day"),
      f(12, 8, "Immaculate Conception"),
      CHRISTMAS,
    ],
  },
  IT: {
    name: "Italy",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      EASTER,
      EASTER_MONDAY,
      f(4, 25, "Liberation Day"),
      f(5, 1, "Labour Day"),
      f(6, 2, "Republic Day"),
      f(8, 15, "Ferragosto"),
      f(11, 1, "All Saints' Day"),
      f(12, 8, "Immaculate Conception"),
      CHRISTMAS,
      BOXING,
    ],
  },
  NL: {
    name: "Netherlands",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      EASTER,
      EASTER_MONDAY,
      f(4, 27, "King's Day"),
      f(5, 5, "Liberation Day"),
      ASCENSION,
      WHIT_MONDAY,
      CHRISTMAS,
      BOXING,
    ],
  },
  BE: {
    name: "Belgium",
    rules: [
      NEW_YEAR,
      EASTER_MONDAY,
      LABOUR,
      ASCENSION,
      WHIT_MONDAY,
      f(7, 21, "Belgian National Day"),
      f(8, 15, "Assumption"),
      f(11, 1, "All Saints' Day"),
      f(11, 11, "Armistice Day"),
      CHRISTMAS,
    ],
  },
  AT: {
    name: "Austria",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      EASTER_MONDAY,
      f(5, 1, "Staatsfeiertag"),
      ASCENSION,
      WHIT_MONDAY,
      e(60, "Corpus Christi"),
      f(8, 15, "Assumption"),
      f(10, 26, "National Day"),
      f(11, 1, "All Saints' Day"),
      f(12, 8, "Immaculate Conception"),
      CHRISTMAS,
      f(12, 26, "St Stephen's Day"),
    ],
  },
  CH: {
    name: "Switzerland",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      EASTER_MONDAY,
      ASCENSION,
      WHIT_MONDAY,
      f(8, 1, "Swiss National Day"),
      CHRISTMAS,
      f(12, 26, "St Stephen's Day"),
    ],
  },
  SE: {
    name: "Sweden",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      GOOD_FRIDAY,
      EASTER_MONDAY,
      f(5, 1, "May Day"),
      ASCENSION,
      f(6, 6, "National Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  NO: {
    name: "Norway",
    rules: [
      NEW_YEAR,
      e(-3, "Maundy Thursday"),
      GOOD_FRIDAY,
      EASTER_MONDAY,
      f(5, 1, "Labour Day"),
      f(5, 17, "Constitution Day"),
      ASCENSION,
      WHIT_MONDAY,
      CHRISTMAS,
      BOXING,
    ],
  },
  DK: {
    name: "Denmark",
    rules: [
      NEW_YEAR,
      e(-3, "Maundy Thursday"),
      GOOD_FRIDAY,
      EASTER_MONDAY,
      ASCENSION,
      WHIT_MONDAY,
      f(6, 5, "Constitution Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  FI: {
    name: "Finland",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      GOOD_FRIDAY,
      EASTER_MONDAY,
      f(5, 1, "May Day"),
      ASCENSION,
      f(12, 6, "Independence Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  PL: {
    name: "Poland",
    rules: [
      NEW_YEAR,
      f(1, 6, "Epiphany"),
      EASTER,
      EASTER_MONDAY,
      f(5, 1, "Labour Day"),
      f(5, 3, "Constitution Day"),
      e(60, "Corpus Christi"),
      f(8, 15, "Assumption"),
      f(11, 1, "All Saints' Day"),
      f(11, 11, "Independence Day"),
      CHRISTMAS,
      BOXING,
    ],
  },
  PT: {
    name: "Portugal",
    rules: [
      NEW_YEAR,
      GOOD_FRIDAY,
      EASTER,
      f(4, 25, "Freedom Day"),
      LABOUR,
      f(6, 10, "Portugal Day"),
      f(8, 15, "Assumption"),
      f(10, 5, "Republic Day"),
      f(11, 1, "All Saints' Day"),
      f(12, 1, "Restoration of Independence"),
      f(12, 8, "Immaculate Conception"),
      CHRISTMAS,
    ],
  },
  BR: {
    name: "Brazil",
    rules: [
      NEW_YEAR,
      e(-47, "Carnival Tuesday"),
      GOOD_FRIDAY,
      f(4, 21, "Tiradentes Day"),
      LABOUR,
      e(60, "Corpus Christi"),
      f(9, 7, "Independence Day"),
      f(10, 12, "Our Lady of Aparecida"),
      f(11, 2, "All Souls' Day"),
      f(11, 15, "Republic Day"),
      CHRISTMAS,
    ],
  },
  MX: {
    name: "Mexico",
    rules: [
      NEW_YEAR,
      w(2, 1, 1, "Constitution Day"),
      w(3, 1, 3, "Benito Juárez's birthday"),
      LABOUR,
      f(9, 16, "Independence Day"),
      w(11, 1, 3, "Revolution Day"),
      CHRISTMAS,
    ],
  },
  IN: {
    name: "India",
    rules: [
      f(1, 26, "Republic Day"),
      GOOD_FRIDAY,
      f(8, 15, "Independence Day"),
      f(10, 2, "Gandhi Jayanti"),
      CHRISTMAS,
    ],
  },
  JP: {
    name: "Japan",
    rules: [
      NEW_YEAR,
      w(1, 1, 2, "Coming of Age Day"),
      f(2, 11, "National Foundation Day"),
      f(2, 23, "Emperor's Birthday"),
      f(4, 29, "Shōwa Day"),
      f(5, 3, "Constitution Memorial Day"),
      f(5, 4, "Greenery Day"),
      f(5, 5, "Children's Day"),
      w(7, 1, 3, "Marine Day"),
      f(8, 11, "Mountain Day"),
      w(9, 1, 3, "Respect for the Aged Day"),
      w(10, 1, 2, "Sports Day"),
      f(11, 3, "Culture Day"),
      f(11, 23, "Labor Thanksgiving Day"),
    ],
  },
  ZA: {
    name: "South Africa",
    rules: [
      NEW_YEAR,
      f(3, 21, "Human Rights Day"),
      GOOD_FRIDAY,
      e(1, "Family Day"),
      f(4, 27, "Freedom Day"),
      f(5, 1, "Workers' Day"),
      f(6, 16, "Youth Day"),
      f(8, 9, "National Women's Day"),
      f(9, 24, "Heritage Day"),
      f(12, 16, "Day of Reconciliation"),
      CHRISTMAS,
      f(12, 26, "Day of Goodwill"),
    ],
  },
  SG: {
    name: "Singapore",
    rules: [NEW_YEAR, GOOD_FRIDAY, LABOUR, f(8, 9, "National Day"), CHRISTMAS],
  },
};

/** Days brands post about, in every country. */
export const AWARENESS: Rule[] = [
  f(2, 14, "Valentine's Day"),
  f(3, 8, "International Women's Day"),
  f(3, 20, "International Day of Happiness"),
  f(4, 22, "Earth Day"),
  f(4, 23, "World Book Day"),
  f(5, 4, "Star Wars Day"),
  w(5, 7, 2, "Mother's Day (US)"),
  f(6, 5, "World Environment Day"),
  w(6, 7, 3, "Father's Day (US)"),
  f(7, 30, "International Day of Friendship"),
  f(9, 21, "International Day of Peace"),
  f(10, 10, "World Mental Health Day"),
  f(10, 31, "Halloween"),
  { m: 11, wd: 5, after: 22, n: "Black Friday" },
  { m: 11, wd: 1, after: 25, n: "Cyber Monday" },
  f(12, 31, "New Year's Eve"),
];

/** Easter Sunday of `year` (anonymous Gregorian algorithm), as [month, day]. */
export function easter(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * (b % 4) + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return [month, ((h + l - 7 * m + 114) % 31) + 1];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

function dayOf(rule: Rule, year: number): string {
  if ("e" in rule) {
    const [m, d] = easter(year);
    return iso(utc(year, m, d + rule.e));
  }
  if ("d" in rule) return iso(utc(year, rule.m, rule.d));
  if ("after" in rule) {
    const from = utc(year, rule.m, rule.after);
    return iso(utc(year, rule.m, rule.after + ((rule.wd - (from.getUTCDay() || 7) + 7) % 7 || 7)));
  }
  if (rule.nth > 0) {
    const first = utc(year, rule.m, 1);
    return iso(
      utc(year, rule.m, 1 + ((rule.wd - (first.getUTCDay() || 7) + 7) % 7) + 7 * (rule.nth - 1)),
    );
  }
  const last = utc(year, rule.m + 1, 0);
  return iso(utc(year, rule.m, last.getUTCDate() - (((last.getUTCDay() || 7) - rule.wd + 7) % 7)));
}

export type Holiday = { day: string; name: string; country: string; kind: "public" | "awareness" };

/**
 * The holidays of `countries` (ISO codes; "AWARENESS" adds the brand days) on the days from
 * `from` to `to` inclusive ("YYYY-MM-DD"), sorted by day. An unknown code is ignored.
 */
export function holidaysBetween(countries: string[], from: string, to: string): Holiday[] {
  const out: Holiday[] = [];
  const years = [Number(from.slice(0, 4)), Number(to.slice(0, 4))];
  for (let year = years[0] as number; year <= (years[1] as number); year++)
    for (const code of new Set(countries)) {
      const country = COUNTRIES[code];
      const kind = code === "AWARENESS" ? "awareness" : "public";
      const rules = code === "AWARENESS" ? AWARENESS : country?.rules;
      for (const rule of rules ?? []) {
        const day = dayOf(rule, year);
        if (day >= from && day <= to) out.push({ day, name: rule.n, country: code, kind });
      }
    }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
}

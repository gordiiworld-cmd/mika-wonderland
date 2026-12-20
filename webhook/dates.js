// Date-only values are calendar days, never instants in the server's time zone.
const monthNames = new Map();
function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[.,]/gu, " ").trim().replace(/\s+/gu, " ");
}
for (const locale of ["en","uk","ru","de","fr","es","it","pl","pt"]) {
  for (const month of ["short","long"]) {
    for (const day of [undefined,"numeric"]) {
      const fmt = new Intl.DateTimeFormat(locale, { month, day, timeZone: "UTC" });
      for (let i = 1; i <= 12; i++) {
        const name = fmt.formatToParts(Date.UTC(2024, i - 1, 15)).find(p => p.type === "month").value;
        const key = normalize(name);
        if (/^\p{L}+$/u.test(key)) {
          monthNames.set(key, monthNames.has(key) && monthNames.get(key) !== i ? null : i);
        }
      }
    }
  }
}
monthNames.set("sept", 9);

function calendarDay(year, month, day) {
  if (year < 1000 || year > 9998 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const t = new Date(Date.UTC(year, month - 1, day));
  return t.getUTCMonth() === month - 1 && t.getUTCDate() === day ? t.toISOString().slice(0, 10) : null;
}

function parseDay(input) {
  if (typeof input !== "string" || input.length > 255) return null;
  let text = normalize(input).replace(/(\d)(st|nd|rd|th)\b/g, "$1")
    .replace(/\s+de\s+/g, " ").replace(/\s+[гр]$/u, "");
  if (/^\d{8}$/.test(text)) {
    const compact = [calendarDay(+text.slice(0,4), +text.slice(4,6), +text.slice(6))];
    const parts = text.match(/^(\d{2})(\d{2})(\d{4})$/);
    compact.push(calendarDay(+parts[3],+parts[1],+parts[2]),calendarDay(+parts[3],+parts[2],+parts[1]));
    const choices = [...new Set(compact.filter(Boolean))];
    return choices.length === 1 ? choices[0] : null;
  }
  text = text.replace(/\s*[-/–]\s*/gu, " ");
  const parts = text.split(" ");
  if (parts.length !== 3) return null;
  const first = /^\d{4}$/.test(parts[0]);
  const year = first ? parts.shift() : parts.pop();
  if (!/^\d{4}$/.test(year)) return null;
  const [a, b] = parts;
  const number = value => /^\d{1,2}$/.test(value);
  if (monthNames.get(a) && number(b)) return calendarDay(+year, monthNames.get(a), +b);
  if (monthNames.get(b) && number(a)) return calendarDay(+year, monthNames.get(b), +a);
  if (!number(a) || !number(b)) return null;
  const monthFirst = calendarDay(+year, +a, +b);
  if (first) return monthFirst;
  const dayFirst = calendarDay(+year, +b, +a);
  if (monthFirst && dayFirst && monthFirst !== dayFirst) return null;
  return monthFirst || dayFirst;
}

function todayIn(timeZone, now = Date.now()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

module.exports = { parseDay, todayIn };

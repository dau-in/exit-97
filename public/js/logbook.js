// What was played, on which days and for how long, kept year after year.
// { [key]: { name, id, by, days: { '2026-12-25': seconds }, beaten: '2026-12-26' } }
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function tick(log, key, hack, seconds, today = day()) {
  const e = (log[key] ??= { days: {} });
  Object.assign(e, { name: hack.name, id: hack.id ?? 0, by: (hack.authors ?? []).join(', ') });
  e.days[today] = (e.days[today] ?? 0) + seconds;
}
export const years = (log) => [...new Set(Object.values(log).flatMap((e) => Object.keys(e.days).map((d) => d.slice(0, 4))))].sort().reverse();

// One year in two halves: December, which is what this is all about, and everything else.
export function yearOf(log, year) {
  const part = (test) => Object.entries(log).flatMap(([key, e]) => {
    const days = Object.keys(e.days).filter((d) => d.startsWith(`${year}-`) && test(d.slice(5, 7) === '12')).sort();
    return days.length ? [{ key, ...e, first: days[0], last: days.at(-1), seconds: days.reduce((n, d) => n + e.days[d], 0) }] : [];
  }).sort((a, b) => a.first.localeCompare(b.first) || a.name.localeCompare(b.name));
  return { december: part((d) => d), rest: part((d) => !d) };
}
export function span(seconds) {
  const m = Math.round(seconds / 60);
  return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
// Two logbooks into one. Days found in both keep the longer time, so restoring twice adds nothing.
export function merge(mine, theirs) {
  const out = structuredClone(mine);
  for (const [key, e] of Object.entries(theirs ?? {})) {
    if (!e || typeof e.name !== 'string' || typeof e.days !== 'object' || !e.days) continue;
    const to = Object.hasOwn(out, key) ? out[key] : Object.defineProperty(out, key, { value: { name: e.name, id: Number(e.id) || 0, by: String(e.by ?? ''), days: {} }, enumerable: true, writable: true, configurable: true })[key];
    for (const [d, s] of Object.entries(e.days)) if (isDay(d) && s >= 0 && Number.isFinite(s)) to.days[d] = Math.max(to.days[d] ?? 0, s);
    if (!to.beaten && isDay(e.beaten)) to.beaten = e.beaten;
  }
  return out;
}

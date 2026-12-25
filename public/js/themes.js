// A theme is a set of colours in style.css ([data-theme]) plus a scene in scene.js.
// from and to are [month, day], both included, and may cross the new year.
export const THEMES = [
  { id: 'christmas', from: [12, 1], to: [1, 6], preset: ['christmas', 'Christmas'],
    icons: { load: 'tree', rom: 'gift', parts: 'gift', filters: 'snowflake', keys: 'cane', video: 'snowman', pause: 'cocoa', slots: 'stocking', hotkeys: 'cane', credits: 'reindeer', sound: 'bell', logbook: 'candle', backup: 'gift', restore: 'gift' } },
];
const FALLBACK = THEMES[0]; // until there is an everyday theme

export function currentTheme(date = new Date()) {
  const n = ([m, d]) => m * 100 + d;
  const today = n([date.getMonth() + 1, date.getDate()]);
  const active = THEMES.find(({ from, to }) => n(from) <= n(to)
    ? today >= n(from) && today <= n(to)
    : today >= n(from) || today <= n(to));
  return { ...(active ?? FALLBACK), inSeason: !!active };
}

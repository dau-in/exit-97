# Exit 97

Browser player for Super Mario World ROM hacks. Plain JavaScript modules, no dependencies, no build.

- `npm run dev` serves `public/` and runs `api/` the way Vercel does. `npm test` before committing; `test:e2e` and `test:speed` need Playwright.
- Everything in the project is in English. Plain punctuation, no decorative symbols.
- Commits are one short line, with no agent signature.
- Never commit ROMs, patches or saves. The user's ROM must never leave the browser.
- Do not add Snes9x or RetroArch to the repo (non-commercial and GPL). Do not copy ZSNES code or art (GPL).
- Text from SMW Central is untrusted: put it in the page as text, never as HTML.
- SMW Central allows about one request per second. Keep responses cached.
- A new file in `public/js` also goes in the `SHELL` list of `public/sw.js`, or it breaks offline.
- Sizes in CSS are multiples of `var(--u)`, one pixel of the virtual screen.
- A theme is an entry in `themes.js`, a `[data-theme]` block in `style.css`, and its scene in `scene.js`.

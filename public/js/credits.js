import { el } from './ui.js';
import { createRoom } from './room.js';
import { playRoll, wordmark } from './roll.js';
import { sprite } from './sprites.js';

const link = (href, t) => el('a', { href, target: '_blank', rel: 'noopener' }, t);
const picture = async (src, options) => { const i = Object.assign(new Image(), options, { src }); try { await i.decode(); return i; } catch { return null; } };
const AVATAR = 'https://avatars.githubusercontent.com/u/259484817?s=230';

// shot: PNG bytes of the last hack played, if there is one.
export async function credits({ played, shot, chime, closed }) {
  const url = shot && URL.createObjectURL(new Blob([shot], { type: 'image/png' }));
  // The picture on the wall comes from GitHub, so it is always the current one. Offline, the sign hangs there instead.
  const late = new Promise((ok) => { setTimeout(ok, 1500); });
  const [screen, portrait] = await Promise.all([url && picture(url), Promise.race([late, picture(AVATAR, { crossOrigin: 'anonymous' })]), document.fonts.load('10px Exit97', 'DAUIN')]);
  const sign = portrait ? null : await picture('icons/icon-192.png');
  if (url) URL.revokeObjectURL(url);

  const authors = [...new Set(played.flatMap((h) => h.authors ?? []))].sort((a, b) => a.localeCompare(b));
  const part = (icon, title, ...names) => el('section', {},
    el('h3', {}, el('img', { src: sprite(icon).toDataURL(), alt: '' }), title, el('img', { src: sprite(icon).toDataURL(), alt: '' })),
    ...names.map(([name, note]) => el('p', {}, el('span', { className: 'name' }, name), note && el('small', {}, note))));
  const roll = el('div', { className: 'roll', tabIndex: 0, ariaLabel: 'Credits' },
    ...(authors.length ? [part('gift', 'The hacks you played', ...authors.map((a) => [a]))] : []),
    part('tree', authors.length ? 'And all the others' : 'The hacks', [link('https://www.smwcentral.net', 'SMW Central'), 'and everyone who builds there']),
    part('snowflake', 'Emulation', [link('https://github.com/snes9xgit/snes9x', 'Snes9x')], [link('https://www.retroarch.com', 'RetroArch')]),
    part('cane', 'In a browser', [link('https://nostalgist.js.org', 'Nostalgist.js'), 'arianrhodsandlot'], [link('https://github.com/101arrowz/fflate', 'fflate'), '101arrowz']),
    part('bell', 'Music', ['Franz Xaver Gruber', 'Silent Night, 1818'], ['Whoever sang the others first']),
    part('stocking', 'The picture on the wall', [link('https://x.com/inoitoh', '@inoitoh')]),
    part('candle', 'Where the habit began', [link('https://www.zsnes.com', 'ZSNES')]),
    part('snowman', 'Also on this television', [link('https://channelthree.vercel.app', 'Channel 3')]),
    part('reindeer', 'And you', ['Player 1', 'thank you for playing']),
    el('p', { className: 'fine' }, 'A fan project, not affiliated with Nintendo. No ROMs included.'),
    el('p', { className: 'last' }, 'See you next December'));
  const stage = el('div', { className: 'sky' }, roll);
  playRoll(stage, roll, { hit: chime, closed });

  return [
    el('div', { className: 'home' },
      createRoom({ screen, portrait, sign, label: 'A room at night with Christmas lights. Someone with long pale hair and a Santa hat sits on the rug, playing on an old television. It snows outside.' }),
      portrait && el('a', { className: 'frame', href: 'https://x.com/inoitoh', target: '_blank', rel: 'noopener', title: 'Art by @inoitoh', ariaLabel: 'Art by @inoitoh' })),
    el('div', { className: 'sign' },
      el('a', { href: 'https://github.com/dau-in', target: '_blank', rel: 'noopener', ariaLabel: 'dauin on GitHub' }, wordmark('dauin')),
      el('p', {}, el('span', {}, 'Just for fun, I guess...'))),
    stage,
  ];
}

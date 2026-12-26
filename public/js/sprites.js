// Original 16x16 sprites, most of them for the Christmas theme. One letter per pixel.
const PALETTE = { k: '#1c1330', w: '#fff6e6', s: '#cbbfdc', r: '#d02f42', d: '#8c1b33', g: '#36a05a', G: '#1d6340', y: '#ffc23d', b: '#5fb4ff', o: '#d98247', n: '#94542f', c: '#f6d3a8', i: '#8fc4ee' };
export const CHRISTMAS = {
  gamepad: '..................................................................kkkkkkkkkkkk...kssssssssssssk.ksskssssssssrsskkskkkssssssbsyskksskssskksssgsskksssssssssssssskkssskkkkkkkksssk.kkk........kkk.................................................................',
  bell: '.......yy.............kyyk...........kyyyyk.........kyyyyyyk........kywyyyyk.......kywyyyyyyk......kywyyyyyyk......kywyyyyyyk......kyyyyyyyok.....kywyyyyyyyok....kyyyyyyyyook...kyyyyyyyyyyook..kkkkkkkkkkkkkk.......kook.............kk.......................',
  candle: '.......y..............yy..............yoy............yoroy...........yorry............ooy..............k.............kkkkk...........kwwsk...........kwwsk..gg...g...kwwsk.gGg...ggg.kwwsk.ggG....gGgkwwskgGg....kkkkkkkkkkkkk....krrryyrrrdk......kkkkkkkkk....',
  tree: '.......yy.............yyyy.............yy.............kggk...........kgggGk.........kgrgggGk.........kggbGk.........kggggyGk.......kgbgggggGk.......kggrgGGk.......kgggggbgGk.....kgygggggggGk...kggggbggrgGGGk...kkkkknnkkkkk........knnk............kkkk......',
  snowflake: '.......ii............i.ww.i...........iwwi.......i.....ww.....i...wi...ww...iw....iww..ww..wwi......wwwwwwww....iwiwwwwkkwwwwiwiiwiwwwwkkwwwwiwi....wwwwwwww......iww..ww..wwi....wi...ww...iw...i.....ww.....i.......iwwi...........i.ww.i............ii.......',
  cane: '....kkkkkk.........krrwwrrk.......krrwwwrrrk......kwwwkkkwwwk.....kwwk...kwwk.....krrk...krrk.....krrk...krrk......kk....kwwk............kwwk............krrk............krrk............kwwk............kwwk............krrk............krrk.............kk....',
  gift: '....kk....kk.......kggk..kggk......kgkgkkgkgk.......kggggggk.....kkkkkkggkkkkkk..krrrrrggrrrrdk..krrrrrggrrrrdk..kkkkkkggkkkkkk...krrrrggrrrdk....krrrrggrrrdk....krrrrggrrrdk....krrrrggrrrdk....krrrrggrrrdk....kddddGGddddk....kkkkkkkkkkkk..................',
  cocoa: '.....s..s.............s..s...........s..s...........kkkkkkkk.......kwwswwswwk.....kwswwwwwwswk....kkkkkkkkkkkkk...krrrrrrrrdkrrk..krwwrwwrrdk.rk..krwwwwwrrdk.rk..krrwwwrrrdkrrk..krrrwrrrrdkkk....krrrrrrdk........kddddddk.........kkkkkk.....................',
  stocking: '....kkkkkkkk.......kwwwwwwwsk......kwwwwwwwsk.......kkkkkkkk........krrrrrdk........krgrrrdk........krrrgrdk........krrrrrdk........krgrrrdk.......kkrrrgrdk.....kkrrrrrrrdk....kggrrrrrrrdk....kgggrrrrrdk.....kGggrrrddk.......kkkkkkkk.......................',
  snowman: '.....kkkkk..........krrrrrk........krrrrrrrkk......kwwwwwwwwwk.....kkwwwwwkkk......kwkwwkwwsk......kwwwoowwsk......kkwwwwwskk.....krrrrrrrrrdk..nnkkwwwrrwskknn...kwwwwrrwwsk.....kwwwkddwwwsk....kwwwwwwwwwsk....kwwwkwwwwssk.....kwwwwwwssk.......kkkkkkkk....',
  reindeer: '.n.n........n.n..nnn........nnn....nn......nn.......nkkkkkkn.....kkkooooooookkk.kcokooooooookock.kkkokooookokkk....kooooooook......kooccccook.......kccrrcck........kccrrcck........kkcccckk.......krrkkkkrrk......kdrrrrrrdk.......kkkkkkkk....................',
};
const cache = {};
export function sprite(name) {
  const rows = CHRISTMAS[name].match(/.{16}/g);
  return (cache[name] ??= (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), x = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((p, i) => { if (PALETTE[p]) { x.fillStyle = PALETTE[p]; x.fillRect(i, j, 1, 1); } }));
    return c;
  })());
}

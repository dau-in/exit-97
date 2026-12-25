// Draws the game through a shader, on a canvas laid over the emulator's own.
// Everything is worked out from the 256x224 source, at the monitor's real resolution.
const VERT = 'attribute vec2 p; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size;      // of the output, in device pixels
uniform int kind;       // 0 sharp, 1 soft, 2 smooth 2x
uniform float scan, mask, bleed, glow, curve, back; // back: seconds of rewinding, 0 when playing
const vec2 SRC = vec2(256., 224.);

vec3 px(vec2 p) { return texture2D(tex, (clamp(floor(p), vec2(0.), SRC - 1.) + .5) / SRC).rgb; }

// Bilinear with an adjustable edge: k = 1 is plain bilinear, k = scale keeps pixels crisp
// but blends the fraction of a pixel that does not fit the monitor's grid.
vec3 bil(vec2 p, vec2 k) {
  vec2 q = p - .5, i = floor(q), f = clamp((q - i - .5) * k + .5, 0., 1.);
  return mix(mix(px(i), px(i + vec2(1., 0.)), f.x), mix(px(i + vec2(0., 1.)), px(i + 1.), f.x), f.y);
}
bool same(vec3 a, vec3 b) { return dot(abs(a - b), vec3(1.)) < .02; }
// Scale2x: rounds a corner when the two neighbours that meet there agree.
vec3 scale2x(vec2 p) {
  vec2 q = fract(p), d = vec2(q.x < .5 ? -1. : 1., q.y < .5 ? -1. : 1.);
  vec3 c = px(p), h = px(p + vec2(d.x, 0.)), v = px(p + vec2(0., d.y));
  return same(h, v) && !same(h, px(p - vec2(d.x, 0.))) && !same(v, px(p - vec2(0., d.y))) ? h : c;
}
// A television gets colour with far less detail than brightness, so it smears sideways.
const mat3 YIQ = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312);
const mat3 RGB = mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703);
vec3 line(float x, float y) {
  vec3 c = bil(vec2(x, y), vec2(mix(2.2, 1.2, bleed), 1e4));
  if (bleed > 0.) {
    vec3 s = vec3(0.); float w = 0.;
    for (int i = -4; i <= 4; i++) { float g = exp(-float(i * i) / 7.); s += YIQ * bil(vec2(x - .8 + float(i), y), vec2(1., 1e4)) * g; w += g; }
    c = RGB * vec3((YIQ * c).r, mix((YIQ * c).gb, s.gb / w, bleed));
  }
  return pow(clamp(c, 0., 1.), vec3(2.2));
}

vec3 tape(vec3 c, float torn, vec2 p) {
  if (back == 0.) return c;
  float n = fract(sin(dot(floor(p * vec2(.5, 1.)) + floor(back * 30.), vec2(12.9898, 78.233))) * 43758.5453);
  return mix(mix(c, vec3(dot(c, vec3(.3, .59, .11))), .45), vec3(n), torn * step(.72, n));
}

void main() {
  vec2 at = vec2(uv.x, 1. - uv.y);
  float edge = 1.;
  if (curve > 0.) {
    vec2 c = at * 2. - 1.;
    c += c * (c.yx * c.yx) * vec2(.028, .042) * curve;
    vec2 e = smoothstep(vec2(1.), vec2(.992), abs(c));
    edge = e.x * e.y * (1. - .22 * dot(c * c, c * c) * .5);
    at = c * .5 + .5;
  }
  vec2 p = at * SRC;
  float torn = 0.;
  if (back > 0.) { // a tape running backwards: a band that tears as it climbs, and a slight wobble
    torn = smoothstep(.09, 0., abs(fract(at.y + back * .7) - .5));
    p.x += torn * 14. * sin(p.y * 1.7 + back * 60.) + .7 * sin(p.y * .15 + back * 25.);
  }
  if (scan == 0.) {
    vec3 c = kind == 1 ? bil(p, vec2(1.)) : kind == 2 ? scale2x(p) : bil(p, size / SRC);
    gl_FragColor = vec4(tape(c, torn, p) * edge, 1.);
    return;
  }
  // Each source line is a beam: brighter ones are wider, which is what closes the gaps in whites.
  vec3 sum = vec3(0.);
  float y0 = floor(p.y);
  for (int i = -1; i <= 1; i++) {
    float y = y0 + float(i) + .5, d = p.y - y;
    vec3 c = line(p.x, y), w = mix(vec3(.28), vec3(.43), sqrt(c));
    sum += c * exp(-d * d / (w * w));
  }
  vec3 flat_ = line(p.x, y0 + .5), c = mix(flat_, sum, scan);
  if (glow > 0.) {
    vec3 g = vec3(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; g += pow(bil(p + vec2(cos(a), sin(a)) * 2.4, vec2(1.)), vec3(2.2)); }
    c += g / 8. * glow;
  }
  float m = mod(gl_FragCoord.x - .5, 3.);
  vec3 stripe = m < .5 ? vec3(1., .0, .0) : m < 1.5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  c *= mix(vec3(1.), stripe * 1.2 + .6, mask);
  gl_FragColor = vec4(tape(pow(clamp(c * (1. + .15 * scan), 0., 1.), vec3(1. / 2.2)), torn, p) * edge, 1.);
}`;

export const FILTERS = {
  sharp: { name: 'Sharp pixels' },
  soft: { name: 'Soft', kind: 1 },
  smooth: { name: 'Smooth 2x', kind: 2 },
  scanlines: { name: 'Scanlines', scan: .75 },
  crt: { name: 'CRT monitor', scan: .9, mask: .28, glow: .1 },
  tv: { name: 'Living room TV', scan: .9, mask: .22, glow: .12, bleed: .9 },
};

export class Tube {
  constructor(source) {
    this.source = source;
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('No WebGL for the filters');
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.at = Object.fromEntries(['size', 'kind', 'scan', 'mask', 'bleed', 'glow', 'curve', 'back'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    const loop = () => { if (this.dead) return; this.id = requestAnimationFrame(loop); this.draw(); };
    loop();
  }
  set(filter, curved) { this.look = { kind: 0, scan: 0, mask: 0, bleed: 0, glow: 0, ...FILTERS[filter], curve: curved ? 1 : 0 }; }
  resize(w, h) { this.canvas.width = w; this.canvas.height = h; }
  draw() {
    const { gl, at, look, canvas: c } = this;
    if (!look) return;
    gl.viewport(0, 0, c.width, c.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.source);
    gl.uniform2f(at.size, c.width, c.height); gl.uniform1i(at.kind, look.kind);
    for (const k of ['scan', 'mask', 'bleed', 'glow', 'curve']) gl.uniform1f(at[k], look[k]);
    this.since = this.isBack?.() ? this.since || performance.now() : 0;
    gl.uniform1f(at.back, this.since ? (performance.now() - this.since) / 1000 % 60 + .01 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.id); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.remove(); }
}

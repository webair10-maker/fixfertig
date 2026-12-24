/* =========================================================
   webair design — 3D-Szene (reines WebGL, keine Bibliothek)
   Fünf Glas-Ebenen einer Website schweben auseinander und
   setzen sich beim Scrollen zu einer fertigen Seite zusammen.
   ========================================================= */

/* ---------- Mini-Mathematik (Spaltenmatrizen) ---------- */
const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), r = 1 / (n - f);
    return new Float32Array([t / asp,0,0,0, 0,t,0,0, 0,0,(f + n) * r,-1, 0,0,2 * f * n * r,0]); },
  mul(a, b) { const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; }
    return o; },
  tr(x, y, z) { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]); },
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); },
  sc(s) { return new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,1]); },
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/* ---------- Shader ---------- */
const PANEL_VS = `
attribute vec2 aPos;
uniform mat4 uMVP; uniform mediump vec2 uSize;
varying mediump vec2 vUv;
void main(){ vUv = aPos + .5; gl_Position = uMVP * vec4(aPos * uSize, 0., 1.); }`;

const PANEL_FS = `
precision mediump float;
varying vec2 vUv;
uniform float uLayer, uSheen, uLight, uAlpha;
uniform vec2 uSize;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float cover(float d){ return 1. - smoothstep(-.006, .006, d); }
void main(){
  vec2 p = (vUv - .5) * uSize;
  vec3 paper = vec3(.945,.937,.914), ink = vec3(.05,.06,.047), red = vec3(.89,.15,.105);

  if (uLayer > 8.5) {                         // weicher Bodenschatten
    float r = length(p / (uSize * .5));
    gl_FragColor = vec4(0., 0., 0., (1. - smoothstep(.0, 1., r)) * .55 * uAlpha); return;
  }
  float d = box(p, uSize * .5, .07);
  float inside = cover(d);
  if (inside < .002) discard;
  float rim = 1. - smoothstep(.0, .02, abs(d));

  vec3 col = mix(vec3(.82,.88,.85), vec3(1.), vUv.y); float a = .11 + .07 * (1. - vUv.y);   // Glas (leicht mattiert)
  float m;
  float topY = uSize.y * .5;

  if (uLayer < .5) {                                         // 0: Papier mit Schweizer Raster
    col = paper * (.93 + .07 * uLight); a = 1.;
    float cw = uSize.x / 6.;
    float gx = abs(fract((p.x + uSize.x * .5) / cw + .5) - .5) * cw;
    col = mix(col, ink, (1. - smoothstep(0., .007, gx)) * .07);
  } else if (uLayer < 1.5) {                                 // 1: Bild mit Bergen
    vec2 c = vec2(0., topY - .78);
    m = cover(box(p - c, vec2(.98, .56), .02));
    float y = p.y - (c.y - .56);
    vec3 sky = mix(vec3(.07,.18,.12), vec3(.22,.46,.33), clamp(y / 1.12, 0., 1.));
    float h1 = .42 * max(0., 1. - abs(p.x + .38) * 1.7);
    float h2 = .62 * max(0., 1. - abs(p.x - .32) * 1.45);
    float h = max(h1, h2) + .06;
    vec3 snow = mix(paper, paper * .78, step(.32, p.x) * step(p.x, .9) * .6 + step(-.38, p.x) * step(p.x, 0.) * .4);
    vec3 img = mix(sky, snow, step(y, h));
    float sun = cover(length(p - vec2(.58, c.y + .3)) - .1);
    img = mix(img, red, sun * (1. - step(y, h)));
    col = mix(col, img, m); a = mix(a, .97, m);
  } else if (uLayer < 2.5) {                                 // 2: Typografie
    m = cover(box(p - vec2(-.18, -.22), vec2(.8, .1), .0));
    col = mix(col, ink, m); a = mix(a, .92, m);
    m = cover(box(p - vec2(-.86, .02), vec2(.12, .012), .0));
    col = mix(col, red, m); a = mix(a, 1., m);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float w = .9 - fi * .14 - step(1.5, fi) * .12;
      m = cover(box(p - vec2(-.98 + w, -.52 - fi * .14), vec2(w, .022), .02));
      col = mix(col, ink, m); a = mix(a, .62, m);
    }
  } else if (uLayer < 3.5) {                                 // 3: Handlung (Button)
    vec2 bc = vec2(-.46, -topY + .34);
    m = cover(box(p - bc, vec2(.52, .12), .12));
    col = mix(col, red, m); a = mix(a, 1., m);
    m = cover(box(p - bc, vec2(.26, .02), .02));
    col = mix(col, vec3(1.), m);
    m = cover(abs(length(p - vec2(.78, bc.y)) - .1) - .008);
    col = mix(col, vec3(1.), m); a = mix(a, .8, m);
  } else {                                                   // 4: Front mit Kopfzeile
    float hy = topY - .26;
    m = cover(abs(p.y - hy) - .004);
    col = mix(col, vec3(1.), m * .7); a = mix(a, .5, m);
    m = cover(box(p - vec2(-.98, topY - .13), vec2(.045, .045), .0));
    col = mix(col, red, m); a = mix(a, 1., m);
    for (int i = 0; i < 3; i++) {
      m = cover(box(p - vec2(.42 + float(i) * .24, topY - .13), vec2(.08, .012), .01));
      col = mix(col, vec3(1.), m); a = mix(a, .6, m);
    }
  }
  /* Lichtreflex, der über das Glas wandert */
  float s = exp(-pow((p.x * .62 + p.y * .36 - uSheen) * 2.6, 2.));
  float glass = step(.5, uLayer);
  col += vec3(s * .22 * (.4 + .6 * glass));
  a = max(a, s * .16 * glass);
  col = mix(col, vec3(1.), rim * .75);
  a = max(a, rim * (.35 + .5 * glass));
  gl_FragColor = vec4(col, a * inside * uAlpha);
}`;

const DUST_VS = `
attribute vec3 aP;
uniform mat4 uVP; uniform float uT, uPx;
varying mediump float vA;
void main(){
  vec3 p = aP;
  p.y = mod(p.y + uT * (.06 + fract(aP.x * 7.13) * .08) + 4., 8.) - 4.;
  p.x += sin(uT * .2 + aP.z) * .15;
  gl_Position = uVP * vec4(p, 1.);
  gl_PointSize = uPx * (2. + fract(aP.z * 3.7) * 2.5) * 10. / gl_Position.w;
  vA = .55 * smoothstep(4., 2.5, abs(p.y)) * smoothstep(18., 8., gl_Position.w);
}`;
const DUST_FS = `
precision mediump float; varying float vA;
void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.95), vA * (1. - smoothstep(.15, .5, r))); }`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

/* ---------- Szene ---------- */
export function createScene(canvas, { lite = false } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: !lite, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const panel = compile(gl, PANEL_VS, PANEL_FS);
  const dust = compile(gl, DUST_VS, DUST_FS);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5,-.5, .5,-.5, .5,.5, -.5,-.5, .5,.5, -.5,.5]), gl.STATIC_DRAW);

  const N = lite ? 90 : 220, pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pts[i * 3] = (Math.random() - .5) * 11; pts[i * 3 + 1] = (Math.random() - .5) * 8; pts[i * 3 + 2] = Math.random() * 8 - 5; }
  const dustBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);

  const W = 2.4, H = 3.2, LAYERS = 5;
  const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.75);
  let proj, camZ = 10.5, w = 0, h = 0;
  const state = { p: 0, tp: 0, mx: 0, my: 0, tmx: 0, tmy: 0 };
  let raf = 0, running = false, t0 = 0, last = 0, lost = false;

  function resize() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width * dpr)); h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const asp = w / h;
    camZ = asp < .75 ? 12.2 : asp < 1.05 ? 10.4 : 8.9;
    proj = M4.persp(30 * Math.PI / 180, asp, .1, 60);
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const k = 1 - Math.pow(.0015, dt);              // weiches Nachziehen
    state.p += (state.tp - state.p) * k;
    state.mx += (state.tmx - state.mx) * k * .6;
    state.my += (state.tmy - state.my) * k * .6;
    const p = state.p;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);

    const view = M4.tr(0, 0, -camZ);
    const vp = M4.mul(proj, view);

    /* Luft-Partikel */
    gl.useProgram(dust.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
    const la = gl.getAttribLocation(dust.p, 'aP');
    gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(dust.u.uVP, false, vp);
    gl.uniform1f(dust.u.uT, t); gl.uniform1f(dust.u.uPx, dpr);
    gl.drawArrays(gl.POINTS, 0, N);
    gl.disableVertexAttribArray(la);

    /* Gruppe */
    const ry = mix(-.62, -.2, p) + state.mx * .32 + Math.sin(t * .35) * .04;
    const rx = mix(.22, .1, p) - state.my * .18;
    const fy = Math.sin(t * .7) * .09;
    const s = mix(1, 1.08, p);
    const group = M4.mul(M4.tr(.15, fy + .05, 0), M4.mul(M4.ry(ry), M4.mul(M4.rx(rx), M4.sc(s))));
    const spacing = mix(.74, .075, p);

    gl.useProgram(panel.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const pa = gl.getAttribLocation(panel.p, 'aPos');
    gl.enableVertexAttribArray(pa); gl.vertexAttribPointer(pa, 2, gl.FLOAT, false, 0, 0);

    /* Bodenschatten */
    const intro0 = easeOut(clamp(t / 1.6));
    const shadow = M4.mul(M4.tr(.15, -2.35, 0), M4.mul(M4.ry(ry * .5), M4.rx(-Math.PI / 2)));
    gl.uniformMatrix4fv(panel.u.uMVP, false, M4.mul(vp, shadow));
    gl.uniform2f(panel.u.uSize, mix(4.6, 3.6, p), mix(3.4, 2.2, p));
    gl.uniform1f(panel.u.uLayer, 9); gl.uniform1f(panel.u.uAlpha, intro0 * mix(.7, 1, p));
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    /* Ebenen: von hinten nach vorne zeichnen */
    const list = [];
    for (let i = 0; i < LAYERS; i++) {
      const ki = easeOut(clamp((t - .15 - i * .09) / 1.5));
      const z = (i - 2) * spacing;
      const x = (i - 2) * .16 * (1 - p);
      const y = (1 - ki) * -2.6 + Math.sin(t * .9 + i * 1.3) * .035 * (1 - p);
      const model = M4.mul(group, M4.tr(x, y, z));
      const mvp = M4.mul(vp, model);
      list.push({ i, mvp, ki, depth: mvp[15] }); // w der Ebenenmitte = Abstand zur Kamera
    }
    list.sort((a, b) => b.depth - a.depth);
    gl.uniform2f(panel.u.uSize, W, H);
    for (const L of list) {
      gl.uniformMatrix4fv(panel.u.uMVP, false, L.mvp);
      gl.uniform1f(panel.u.uLayer, L.i);
      gl.uniform1f(panel.u.uAlpha, L.ki);
      gl.uniform1f(panel.u.uSheen, ry * 2.4 + L.i * .22 + Math.sin(t * .4) * .35 + (1 - intro0) * -2.5);
      gl.uniform1f(panel.u.uLight, clamp(.65 + Math.cos(ry + .35) * .35 - state.my * .2));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disableVertexAttribArray(pa);
  }

  const api = {
    ok: true,
    setProgress(v) { state.tp = clamp(v); },
    setPointer(x, y) { state.tmx = x; state.tmy = y; },
    start() { if (running || lost) return; running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    resize,
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; api.stop(); canvas.classList.remove('ready'); });
  resize();
  return api;
}

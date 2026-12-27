// 3D Uşak: gerçek sokaklar ve binalar üstünde, gökten dükkânın önüne inen kamera. Kütüphanesiz WebGL2.
// window.sehir3d(canvas) -> { olc, ciz(u, sn), cephe(u), konum(u) }; tarayıcı kaldıramıyorsa null, ana.js düz haritaya döner.
window.sehir3d = (cv) => {
  const V = window.HARITA, S = window.SEHIR; if (!V || !S) return null;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const { PI, sin, cos, tan, atan2, atan, hypot, min, max, exp, log, floor, sqrt } = Math;
  const kis = (x, a = 0, b = 1) => min(b, max(a, x)), yum = (a, b, x) => { x = kis((x - a) / (b - a)); return x * x * (3 - 2 * x); }, ara = (a, b, t) => a + (b - a) * t;

  // ---------------------------------------------------------------- veri (metre; x doğu, z güney)
  const coz = (d, c) => { const p = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; p.push([x * c, y * c]); } return p; };
  const ana = V.ana.map((d) => coz(d, 1)), sokak = V.ara.map((d) => coz(d, 1)), YOL = coz(S.yol, .1), [DX, DZ, YX, YZ] = S.duk;
  const boy = [0]; for (let i = 1; i < YOL.length; i++) boy.push(boy[i - 1] + hypot(YOL[i][0] - YOL[i - 1][0], YOL[i][1] - YOL[i - 1][1]));
  const UZ = boy.at(-1), ADIM = UZ / (YOL.length - 1);
  // yolun yönü: açı sarmaz, köşelerde yumuşak döner
  const ham = YOL.map((_, i) => { const a = YOL[max(0, i - 2)], b = YOL[min(YOL.length - 1, i + 9)]; return atan2(b[0] - a[0], -(b[1] - a[1])); });
  for (let i = 1; i < ham.length; i++) { while (ham[i] - ham[i - 1] > PI) ham[i] -= 2 * PI; while (ham[i] - ham[i - 1] < -PI) ham[i] += 2 * PI; }
  const YONU = ham.map((_, i) => { let t = 0, w = 0; for (let j = -14; j <= 14; j++) { const g = exp(-j * j / 90), k = kis(i + j, 0, ham.length - 1); t += ham[k] * g; w += g; } return t / w; });
  const orn = (L, s) => { const f = kis(s / ADIM, 0, L.length - 1.001), i = floor(f), t = f - i, a = L[i], b = L[i + 1]; return a.length ? [ara(a[0], b[0], t), ara(a[1], b[1], t)] : ara(a, b, t); };
  const SON = atan2(YX, -YZ) + 2 * PI * Math.round((YONU.at(-1) - atan2(YX, -YZ)) / (2 * PI));

  const ham8 = Uint8Array.from(atob(S.bina), (c) => c.charCodeAt(0)), dv = new DataView(ham8.buffer), N = ham8.length / 8, bina = new Float32Array((N + 1) * 7);
  for (let i = 0; i < N; i++) bina.set([dv.getInt16(i * 8, true) / 4, dv.getInt16(i * 8 + 2, true) / 4, ham8[i * 8 + 4] / 2, ham8[i * 8 + 5] / 2, ham8[i * 8 + 6] / 256 * PI, ham8[i * 8 + 7] / 5, (i * 0.6180339) % 1], i * 7);
  bina.set([DX + YX * 11, DZ + YZ * 11, 38, 20, atan2(YZ, YX) + PI / 2, 12.4, 2], N * 7);      // dükkânın binası

  const seg = []; const parca = (p, en, tip) => { for (let i = 1; i < p.length; i++) seg.push(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], en, tip, 0); };
  sokak.forEach((p) => parca(p, 3.4, 0)); ana.forEach((p) => parca(p, 5.6, 1)); const NYOL = seg.length / 7;
  for (let i = 1; i < YOL.length; i++) seg.push(...YOL[i - 1], ...YOL[i], .55, 2, boy[i - 1]); const NSEG = seg.length / 7;

  // sokak lambaları: ana yollar ve rotanın iki yanı
  const lamba = []; const diz = (p, en, ar) => { let k = ar / 2, n = 0; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; for (; k < L; k += ar) { const y = n++ % 2 ? 1 : -1; lamba.push(ara(a[0], b[0], k / L) - (b[1] - a[1]) / L * en * y, 8.2, ara(a[1], b[1], k / L) + (b[0] - a[0]) / L * en * y); } k -= L; } };
  ana.forEach((p) => diz(p, 6.6, 40)); diz(YOL, 6.2, 21); sokak.forEach((p, i) => { if (i % 2) diz(p, 4, 52); });

  // akan araçlar
  const hat = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, s, L: s.at(-1) }; };
  const arac = [], hatlar = ana.map(hat).filter((h) => h.L > 260).sort((a, b) => b.L - a.L), ROTA = hat(YOL);
  hatlar.forEach((h, j) => { for (let i = 0; i < min(9, h.L / 150) && arac.length < 190; i++) arac.push({ h, o: i * 150 + j * 37 % 150, v: 13 + (i * 7 + j * 3) % 6, y: 1, yan: (i + j) % 2 ? 1.6 : -1.6 }); });
  for (let i = 0; i < 30; i++) arac.push({ h: ROTA, o: i * UZ / 15 + (i % 2) * 41, v: 9 + i % 4, y: i % 2 ? 1 : -1, yan: 2.7 });
  const NA = arac.length, aracKutu = new Float32Array(NA * 7), aracIsik = new Float32Array(NA * 4 * 4);
  function aracKoy(sn, G) {
    arac.forEach((a, i) => {
      let d = (a.o + sn * a.v) % a.h.L; if (a.y < 0) d = a.h.L - d; const { p, s } = a.h; let l = 0, r = s.length - 1; while (r - l > 1) { const m = (l + r) >> 1; if (s[m] <= d) l = m; else r = m; }
      const A = p[l], B = p[r], L = s[r] - s[l] || 1, t = (d - s[l]) / L, ux = (B[0] - A[0]) / L * a.y, uz = (B[1] - A[1]) / L * a.y, x = ara(A[0], B[0], t) - uz * a.yan, z = ara(A[1], B[1], t) + ux * a.yan;
      aracKutu.set([x, z, 4.3, 1.8, atan2(uz, ux), 1.4, -1], i * 7);
      const on = (G[0] - x) * ux + (G[2] - z) * uz > 0 ? 1 : -1;      // bize gelenin farı, gidenin stop lambası
      for (const [k, y] of [[0, .62], [1, -.62]]) aracIsik.set([x + ux * 2.2 * on - uz * y, .75, z + uz * 2.2 * on + ux * y, on], (i * 2 + k) * 4);
    });
  }

  // ---------------------------------------------------------------- gölgelendiriciler
  const ORT = `#version 300 es
  precision highp float; uniform mat4 M; uniform vec3 G; uniform float D, R, PX; const vec3 SIS = vec3(.098,.086,.112);
  float sis(float d) { return 1. - exp(-pow(d / D, 1.6)); }\n`;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, k] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, ORT + k); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error('link', gl.getProgramInfoLog(p)); const u = {}; return { p, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }; };

  const gok = prog(`out vec2 q; void main() { q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, 0., 1.); }`,
    `in vec2 q; out vec4 c; uniform vec3 sag, ust, on; uniform vec2 ac;
    float h(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9, 78.2, 37.7))) * 43758.5); }
    void main() { vec3 y = normalize(on + sag * q.x * ac.x + ust * q.y * ac.y); vec3 yer = mix(vec3(.062,.066,.086), vec3(.030,.043,.068), smoothstep(40., 700., G.y));
      if (y.y < 0.) { float d = G.y / -y.y; c = vec4(mix(yer, SIS, sis(d)), 1.); }
      else { float e = exp(-y.y * 7.); vec3 g = mix(vec3(.026,.040,.082), SIS, e) + vec3(.23,.125,.055) * exp(-y.y * 13.) + vec3(.05,.03,.06) * exp(-y.y * 4.); float s = h(y * 210.); g += step(.9975, s) * smoothstep(.06, .35, y.y) * .5 * fract(s * 7919.); c = vec4(g, 1.); } }`);

  const yolP = prog(`layout(location=0) in vec2 k; layout(location=1) in vec4 ab; layout(location=2) in vec3 o; out vec4 v; out vec3 w; flat out vec2 tip;
    void main() { vec2 y = ab.zw - ab.xy; float L = max(length(y), .01); y /= L; vec2 n = vec2(-y.y, y.x);
      vec2 p = mix(ab.xy, ab.zw, k.x); float d = distance(G, vec3(p.x, 0., p.y)); float c = max(o.x, d * PX * (o.y < .5 ? .5 : o.y < 1.5 ? 1.15 : 1.9)); float g = c * (o.y > 1.5 ? 9. : 3.2);
      p += y * (k.x * 2. - 1.) * c * .9 + n * k.y * g; w = vec3(p.x, o.y > 1.5 ? .3 : 0., p.y); v = vec4(k.y * g / c, d, k.x * L, c / o.x); tip = o.yz; gl_Position = M * vec4(w, 1.); }`,
    `in vec4 v; in vec3 w; flat in vec2 tip; out vec4 c; uniform float rota, sn;
    void main() { float a = abs(v.x), d = distance(G, w), cek = 1. - smoothstep(.78, 1.08, a), hale = exp(-a * a * .75), yan = smoothstep(0., 260., R - length(w.xz)); vec3 r;
      if (tip.x > 1.5) { if (tip.y > rota) discard; float ak = pow(.5 + .5 * sin((tip.y + v.z) * .16 - sn * 5.), 6.); r = vec3(1., .74, .42) * cek * (.72 + .5 * ak) + vec3(1., .58, .24) * exp(-a * a * .055) * (.20 + .16 * ak); }
      else { bool A = tip.x > .5; vec3 neon = (A ? vec3(1., .77, .47) : vec3(.86, .56, .30) * .62) * (cek + hale * (A ? .30 : .16)); vec3 son = (A ? vec3(.24,.32,.47) : vec3(.13,.18,.27)) * cek;
        float m = mod(v.z, A ? 40. : 52.) - (A ? 20. : 26.); vec3 asf = vec3(.082,.086,.108) * cek + vec3(1., .64, .33) * (.25 + .75 * exp(-m * m / 120.)) * (cek * .20 + hale * .17); if (A) asf += vec3(.42) * (1. - smoothstep(.02, .045, a)) * step(.5, fract(v.z / 9.));
        r = mix(son, mix(asf, neon * mix(.42, 1., smoothstep(600., 1700., d)), smoothstep(160., 1150., d)), yan); }
      c = vec4(r * (1. - sis(d)), 1.); }`);

  const binaP = prog(`layout(location=0) in vec3 k; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec3 b; out vec3 w; out vec3 e; flat out vec4 t;
    void main() { float ca = cos(b.x), sa = sin(b.x); vec2 q = k.xz * a.zw; vec2 p = a.xy + vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca); float cik = b.z < 0. ? 1. : smoothstep(0., 420., R - length(a.xy)); float h = b.y * (.04 + .96 * cik);
      w = vec3(p.x, k.y * h, p.y); vec2 N = vec2(n.x * ca - n.z * sa, n.x * sa + n.z * ca); e = vec3(abs(n.x) > .5 ? k.z * a.w + a.w * .5 : k.x * a.z + a.z * .5, k.y * h, abs(n.x) > .5 ? a.w : a.z); t = vec4(n.y > .5 ? 1. : 0., b.z, dot(N, normalize(vec2(.6, .8))), cik); gl_Position = M * vec4(w, 1.); }`,
    `in vec3 w; in vec3 e; flat in vec4 t; out vec4 c; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() { float d = distance(G, w), s = sis(d); vec3 r;
      if (t.y < 0.) { r = t.x > .5 ? vec3(.05,.056,.07) : vec3(.022,.025,.034); }
      else if (t.x > .5) { r = mix(vec3(.052,.066,.100), vec3(.082,.094,.128), fract(t.y * 17.)); vec2 g = abs(e.xy); r *= 1.; }
      else { vec3 duv = mix(vec3(.048,.058,.086), vec3(.080,.082,.104), fract(t.y * 31.)) * (.72 + .28 * t.z); duv += vec3(.40,.225,.10) * exp(-e.y / 5.) * (.45 + .55 * fract(t.y * 13.));
        float n = max(1., floor(e.z / 3.3)); vec2 u = vec2(e.x / e.z * n, e.y / 3.1), f = fract(u), i = floor(u), b = fwidth(u); float x = h(i + floor(t.y * 911.) + (t.z > 0. ? 7. : 0.)); float acik = step(.66, x);
        vec2 A = smoothstep(vec2(.22, .26) - b, vec2(.22, .26) + b, f) * (1. - smoothstep(vec2(.78, .80) - b, vec2(.78, .80) + b, f)); float cam = A.x * A.y; vec3 isik = mix(vec3(1., .69, .35), vec3(.86, .87, .92), step(.93, x)) * (.42 + .58 * fract(x * 57.));
        float zem = step(i.y, .5) * step(.42, fract(t.y * 71.)); if (zem > .5) { A = smoothstep(vec2(.05, .10) - b, vec2(.05, .10) + b, f) * (1. - smoothstep(vec2(.95, .86) - b, vec2(.95, .86) + b, f)); cam = A.x * A.y; acik = step(.30, x); isik = mix(vec3(1., .80, .54), fract(x * 23.) > .72 ? vec3(.55, .80, 1.) : vec3(1., .66, .36), .55) * (.75 + .4 * fract(x * 91.)); }
        if (t.y > 1.5) acik = 0.;
        vec3 yk = duv * (1. - cam * .55) + isik * cam * acik * .92; vec3 uz = duv + vec3(1., .69, .35) * .062; r = mix(yk, uz, smoothstep(.28, .85, max(b.x, b.y))); }
      r *= .35 + .65 * t.w; c = vec4(mix(r, SIS, s), 1.); }`);

  const nokP = prog(`layout(location=0) in vec4 p; uniform float boyut, enaz, ALT; uniform int tur; out vec3 r; void main() { gl_Position = M * vec4(p.xyz, 1.); float d = distance(G, p.xyz), b = boyut / (d * PX); gl_PointSize = clamp(b, enaz, ALT); float s = (1. - sis(d)) * min(1., b / enaz + .25);
      if (tur == 0) { r = vec3(1., .68, .36) * .85 * s * smoothstep(0., 260., R - length(p.xz)) * smoothstep(3., 14., d); } else r = (p.w > 0. ? vec3(1., .92, .78) : vec3(1., .13, .07)) * s * smoothstep(0., 260., R - length(p.xz)); }`,
    `in vec3 r; out vec4 c; void main() { float a = length(gl_PointCoord - .5) * 2.; float i = smoothstep(.22, .05, a) + pow(max(0., 1. - a), 2.6) * .55; c = vec4(r * i, 1.); }`);

  const huzP = prog(`uniform vec4 yer; uniform float boy; out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 b = vec3(yer.x, q.y * boy, yer.z); vec2 y = normalize(G.xz - yer.xz + .001); float d = distance(G, b), e = max(yer.w, d * PX * 9.); b.xz += vec2(-y.y, y.x) * (q.x - .5) * e; gl_Position = M * vec4(b, 1.); }`,
    `in vec2 q; out vec4 c; uniform float guc; void main() { float x = abs(q.x - .5) * 2.; c = vec4(vec3(1., .80, .50) * (exp(-x * x * 60.) + exp(-x * x * 7.) * .28) * pow(1. - q.y, 1.6) * guc, 1.); }`);

  // ---------------------------------------------------------------- tamponlar
  const tampon = (v, k = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, k); return b; };
  const oz = (y, n, ad, ofs, bol) => { gl.enableVertexAttribArray(y); gl.vertexAttribPointer(y, n, gl.FLOAT, false, ad * 4, ofs * 4); gl.vertexAttribDivisor(y, bol); };
  const vao = (f) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const kup = []; for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]]]) for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map((i) => (n[i] + a[i] * s + b[i] * t) / 2); kup.push(p[0], p[1] + .5, p[2], ...n); }
  const kupB = tampon(new Float32Array(kup)), dort = tampon(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])), aracB = tampon(aracKutu, gl.DYNAMIC_DRAW), isikB = tampon(aracIsik, gl.DYNAMIC_DRAW);
  const kutuVao = (b) => vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, kupB); oz(0, 3, 6, 0, 0); oz(1, 3, 6, 3, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); oz(2, 4, 7, 0, 1); oz(3, 3, 7, 4, 1); });
  const binaV = kutuVao(tampon(bina)), aracV = kutuVao(aracB), segB = tampon(new Float32Array(seg));
  const yolV = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, dort); oz(0, 2, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, segB); oz(1, 4, 7, 0, 1); oz(2, 3, 7, 4, 1); });
  const lambaD = new Float32Array(lamba.length / 3 * 4); for (let i = 0; i < lamba.length / 3; i++) lambaD.set([lamba[i * 3], lamba[i * 3 + 1], lamba[i * 3 + 2], 1], i * 4);
  const lambaV = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, tampon(lambaD)); oz(0, 4, 4, 0, 0); }), isikV = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, isikB); oz(0, 4, 4, 0, 0); }), bosV = gl.createVertexArray();

  // ---------------------------------------------------------------- kamera
  const FOV = 50 * PI / 180, TF = tan(FOV / 2); let W = 1, H = 1, kalite = 1, oran = 1, hq = 13;
  const olc = () => { W = cv.clientWidth; H = cv.clientHeight; oran = W / H; hq = oran >= 1 ? 13 : 20; const O = min(devicePixelRatio || 1, 1.5) * kalite; cv.width = Math.round(W * O); cv.height = Math.round(H * O); };
  const ileri = (y, p) => [sin(y) * cos(p), sin(p), -cos(y) * cos(p)];
  const yorunge = (x, z, D, y, p) => { const f = ileri(y, p); return [x - f[0] * D, -f[1] * D, z - f[2] * D, y, p]; };
  const kar = (A, B, t) => [ara(A[0], B[0], t), exp(ara(log(A[1]), log(B[1]), t)), ara(A[2], B[2], t), ara(A[3], B[3], t), ara(A[4], B[4], t)];
  const yolda = (u) => { const t = kis((u - 37) / 33); return UZ * ara(t, t * t * (3 - 2 * t), .55); };
  function kamera(u, mx, my) {
    const dik = oran < 1, uz = dik ? 1.18 : 1;
    const K0 = yorunge(-430, 60, 5000 * uz, 0, -PI / 2 + .001), K1 = yorunge(-560, 160, 2350 * uz, .62, -.86), K2 = yorunge(...YOL[0], 460, YONU[0] - .25, -.52);
    let p = kar(K0, K1, yum(6, 25, u)); if (u > 21) p = kar(p, K2, yum(21, 36, u));
    let sal = 1;
    if (u > 30) {
      const s = yolda(u), q = orn(YOL, max(0, s - 14)), h = ara(64, 15, yum(36, 47, u)), y = orn(YONU, s);
      p = kar(p, [...[q[0], h, q[1]], y, -atan((h - 4.5) / 74)], yum(30, 41, u)); p[5] = (orn(YONU, s + 26) - orn(YONU, s - 26)) * -.16 * yum(40, 46, u) * (1 - yum(64, 70, u));
      const f = yum(65, 74, u); if (f > 0) { const d = hq / 2 / TF; p = [...kar(p, [DX - YX * d, hq / 2, DZ - YZ * d, SON, 0], f), p[5]]; } sal = 1 - yum(66, 73, u);
    }
    p[3] += mx * .07 * sal; p[4] += my * .035 * sal * yum(10, 24, u); return p;
  }
  const M = new Float32Array(16); let G, sag, ust, on;
  function kur(p) {
    const [x, y, z, a, b, r = 0] = p; on = ileri(a, b); let R0 = [cos(a), 0, sin(a)], U0 = [-sin(a) * sin(b), cos(b), cos(a) * sin(b)]; const c = cos(r), s = sin(r);
    sag = R0.map((v, i) => v * c + U0[i] * s); ust = U0.map((v, i) => v * c - R0[i] * s); G = [x, y, z];
    const n = max(.6, y * .06), f = 14000, sx = 1 / (TF * oran), sy = 1 / TF, A = (f + n) / (n - f), B = 2 * f * n / (n - f), nok = (v) => -(v[0] * x + v[1] * y + v[2] * z);
    for (let i = 0; i < 3; i++) { M[i * 4] = sag[i] * sx; M[i * 4 + 1] = ust[i] * sy; M[i * 4 + 2] = -on[i] * A; M[i * 4 + 3] = on[i]; }
    M[12] = nok(sag) * sx; M[13] = nok(ust) * sy; M[14] = -nok(on) * A + B; M[15] = nok(on);
  }

  const bas = (P, dal) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('M'), false, M); gl.uniform3fv(P.u('G'), G); gl.uniform1f(P.u('D'), dal[0]); gl.uniform1f(P.u('R'), dal[1]); gl.uniform1f(P.u('PX'), 2 * TF / cv.height); };
  let mx = 0, my = 0;
  function ciz(u, sn, fx = 0, fy = 0) {
    mx += (fx - mx) * .06; my += (fy - my) * .06; kur(kamera(u, mx, my)); aracKoy(sn, G);
    const dal = [ara(560, 12000, yum(5, 8.2, log(G[1]))), 4600 * yum(8, 25, u) + 1];
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    bas(gok, dal); gl.uniform3fv(gok.u('sag'), sag); gl.uniform3fv(gok.u('ust'), ust); gl.uniform3fv(gok.u('on'), on); gl.uniform2f(gok.u('ac'), TF * oran, TF); gl.bindVertexArray(bosV); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.MAX);
    bas(yolP, dal); gl.uniform1f(yolP.u('sn'), sn % 1000); gl.uniform1f(yolP.u('rota'), UZ * yum(24, 38, u) + 1); gl.bindVertexArray(yolV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, u > 23 ? NSEG : NYOL);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); bas(binaP, dal); gl.bindVertexArray(binaV); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, N + 1);
    if (G[1] < 500) { gl.bindBuffer(gl.ARRAY_BUFFER, aracB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, aracKutu); gl.bindVertexArray(aracV); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, NA); }
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.depthMask(false);
    bas(nokP, dal); const O = cv.height / H; gl.uniform1f(nokP.u('ALT'), 120 * O); gl.uniform1i(nokP.u('tur'), 0); gl.uniform1f(nokP.u('boyut'), 7.5); gl.uniform1f(nokP.u('enaz'), 1.6 * O); gl.bindVertexArray(lambaV); gl.drawArrays(gl.POINTS, 0, lambaD.length / 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, isikB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, aracIsik); gl.uniform1i(nokP.u('tur'), 1); gl.uniform1f(nokP.u('boyut'), 2.6); gl.uniform1f(nokP.u('enaz'), 5 * O); gl.bindVertexArray(isikV); gl.drawArrays(gl.POINTS, 0, NA * 2);
    const guc = yum(20, 27, u) * (1 - yum(62, 68, u)) * .9;
    if (guc > 0) { bas(huzP, dal); gl.uniform4f(huzP.u('yer'), DX + YX * 6, 0, DZ + YZ * 6, 7); gl.uniform1f(huzP.u('boy'), 520); gl.uniform1f(huzP.u('guc'), guc); gl.bindVertexArray(bosV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindVertexArray(null);
  }

  // dükkânın fotoğrafı 3D'de cephe gibi durur: sayfadaki öğeye kameranın perspektifi verilir, sonunda tam ekrana oturur
  function cephe(u) {
    const s = yolda(u), g = yum(UZ - 122, UZ - 106, s); if (!g) return null; if (u >= 74) return { o: 1, m: 'none' };
    const m = hq / H, a = [cos(SON) * m, 0, sin(SON) * m], b = [0, -m, 0], c = [DX - a[0] * W / 2, hq, DZ - a[2] * W / 2];
    const T = (v, w) => { const k = (r) => M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + M[12 + r] * w, X = k(0), Y = k(1), q = k(3); return [(X + q) * W / 2, (q - Y) * H / 2, q]; };
    const A = T(a, 0), B = T(b, 0), C = T(c, 1); if (min(C[2], C[2] + A[2] * W, C[2] + B[2] * H, C[2] + A[2] * W + B[2] * H) < 1) return null;
    const n = C[2]; return { o: g, m: `matrix3d(${[A[0], A[1], 0, A[2], B[0], B[1], 0, B[2], 0, 0, n, 0, C[0], C[1], 0, n].map((v) => (v / n).toFixed(9)).join()})` };
  }
  const konum = (u) => { const s = yolda(u); let ad = S.ad[0][1]; for (const [d, a] of S.ad) if (d <= s) ad = a; return { ad, kalan: max(0, UZ - s) }; };
  // cihaz zorlanıyorsa çözünürlük kendiliğinden iner
  let top = 0, say = 0; const olcum = (dt) => { if (dt > 120) return; top += dt; if (++say < 45) return; const o = top / say; top = say = 0; if (o > 21 && kalite > .55) { kalite *= .82; olc(); } };
  olc(); return { olc, ciz, cephe, konum, olcum, get kalite() { return kalite; } };
};

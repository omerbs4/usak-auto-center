// Ana sayfa: sabit Türkiye haritası, 3D Uşak'ta dükkâna yolculuk (sehir.js), kapıdan içeri tezgah. 3D açılamazsa sokak haritası düz çizilir.
// Tek canvas, tek ilerleme değeri (0..100). Sokaklar bir kez çizilip resim olarak ölçeklenir; sahne görünmüyorken hiçbir şey çalışmaz.
(() => {
  const V = window.HARITA, cv = document.querySelector('.sahne__harita');
  if (!V || !cv) return;
  const cx = cv.getContext('2d', { alpha: false });
  const hareketli = document.documentElement.classList.contains('hareketli');
  const $ = (s) => document.querySelector(s);
  const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const oran = (a, b, x) => kis((x - a) / (b - a));
  const yum = (a, b, x) => { x = oran(a, b, x); return x * x * (3 - 2 * x); };
  const renk = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
  const GUN = [12, 17, 25], GECE = [12, 19, 32];

  // ---------------------------------------------------------------- veri
  const coz = (d, c) => { const p = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; p.push(x / c, y / c); } return p; };
  const cizgi = (yol, p) => { yol.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) yol.lineTo(p[i], p[i + 1]); };
  const iller = V.iller.map((il) => { const yol = new Path2D(); for (const h of il.h) { cizgi(yol, coz(h, 10)); yol.closePath(); } return { ad: il.ad, yol }; });
  const usak = iller.find((i) => i.ad === 'Uşak');
  const ana = V.ana.map((d) => coz(d, 1000)), sokak = V.ara.map((d) => coz(d, 1000));
  const K = { x: -4.4, y: -3.46, w: 8.66, h: 6.7 };      // sokak verisinin kapladığı yer (km)

  // ana yollarda akan ışıklar
  const yollar = ana.map((p) => { const s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, s, L: s.at(-1) }; }).filter((y) => y.L > .7).sort((a, b) => b.L - a.L);
  const isiklar = [];
  yollar.forEach((y, j) => { const n = Math.min(7, Math.ceil(y.L / .8)); for (let i = 0; i < n && isiklar.length < 90; i++) isiklar.push({ y, o: (i + (j * .37) % 1) / n, yon: (i + j) % 2 ? 1 : -1 }); });
  function nokta({ p, s, L }, t) {
    const d = t * L; let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= d) a = m; else b = m; }
    const k = (d - s[a]) / (s[b] - s[a] || 1); return [p[a * 2] + (p[b * 2] - p[a * 2]) * k, p[a * 2 + 1] + (p[b * 2 + 1] - p[a * 2 + 1]) * k];
  }
  const far = (r) => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.18, r); g.addColorStop(1, r.replace(')', ' / 0)')); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c; };
  const beyaz = far('rgb(255 226 178)'), kirmizi = far('rgb(255 92 66)');

  // ---------------------------------------------------------------- ölçü
  let W, H, O, dar, k0, k1, S0, sonuk, yanik, golgeUst, golgeAlt;
  function olc() {
    W = cv.clientWidth; H = cv.clientHeight; dar = W / H < 1; O = Math.min(devicePixelRatio || 1, dar ? 2 : 1.5);
    cv.width = Math.round(W * O); cv.height = Math.round(H * O);
    k0 = dar ? W * .97 / 1650 : Math.min(W * .9 / 1650, H * .7 / 700);
    k1 = Math.max(W / 8.1, H / 6.2);
    S0 = dar ? [W / 2 - 505 * k0, H * .4 + 30 * k0] : [W * .52 - 505 * k0, H * .435 + 30 * k0];
    if (!hareketli) S0[1] = H * .5 + 30 * k0;
    sonuk = yanik = null;
    golgeUst = cx.createLinearGradient(0, 0, 0, 130); golgeUst.addColorStop(0, 'rgb(12 19 32 / .92)'); golgeUst.addColorStop(1, 'rgb(12 19 32 / 0)');
    golgeAlt = cx.createLinearGradient(0, H * .45, 0, H); golgeAlt.addColorStop(0, 'rgb(12 19 32 / 0)'); golgeAlt.addColorStop(.75, 'rgb(12 19 32 / .9)'); golgeAlt.addColorStop(1, 'rgb(12 19 32 / .95)');
  }
  // sokaklar iki resim: sönük ve yanık. İlk yaklaşmada, boş bir anda hazırlanır.
  function sehirCiz() {
    if (yanik) return;
    const c = Math.min(k1 * O, dar ? 210 : 290);
    const yap = (f) => {
      const t = document.createElement('canvas'); t.width = K.w * c; t.height = K.h * c;
      const x = t.getContext('2d'); x.setTransform(c, 0, 0, c, -K.x * c, -K.y * c); x.lineCap = x.lineJoin = 'round'; f(x);
      x.globalCompositeOperation = 'destination-in';
      const m = [K.x + K.w / 2, K.y + K.h / 2]; x.translate(...m); x.scale(K.w / 2, K.h / 2);
      const g = x.createRadialGradient(0, 0, .55, 0, 0, 1.05); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2);
      return t;
    };
    const px = 1 / (k1 * O) * O;
    const S = new Path2D(), A = new Path2D(); sokak.forEach((p) => cizgi(S, p)); ana.forEach((p) => cizgi(A, p));
    sonuk = yap((x) => { x.strokeStyle = '#3f5478'; x.lineWidth = 1 * px; x.stroke(S); x.strokeStyle = '#5d759f'; x.lineWidth = 1.8 * px; x.stroke(A); });
    yanik = yap((x) => {
      x.strokeStyle = 'rgb(255 176 92 / .10)'; x.lineWidth = 7 * px; x.stroke(S);
      x.strokeStyle = 'rgb(255 196 128 / .72)'; x.lineWidth = 1 * px; x.stroke(S);
      for (const [w, a] of [[22, .05], [13, .08], [7, .16]]) { x.strokeStyle = `rgb(255 160 70 / ${a})`; x.lineWidth = w * px; x.stroke(A); }
      x.strokeStyle = '#ffd9a3'; x.lineWidth = 2.2 * px; x.stroke(A);
    });
  }

  function ciz(u, zaman, yalnizIl) {
    const gece = yum(4, 12, u);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
    cx.fillStyle = renk(GUN, GECE, gece); cx.fillRect(0, 0, cv.width, cv.height);
    // Türkiye: yerinden oynamaz, gece olurken söner
    const il = 1 - yum(4, 11, u);
    if (il > 0) {
      cx.setTransform(k0 * O, 0, 0, k0 * O, S0[0] * O, S0[1] * O); cx.globalAlpha = il; cx.lineJoin = 'round';
      cx.strokeStyle = renk(GUN, GECE, gece); cx.lineWidth = 1.4 / k0;
      for (const i of iller) { cx.fillStyle = i === usak ? '#f3c78c' : '#1f2938'; cx.fill(i.yol); cx.stroke(i.yol); }
      cx.setTransform(O, 0, 0, O, 0, 0); cx.fillStyle = '#f3c78c'; cx.textAlign = 'center'; cx.font = `520 ${dar ? 14 : 17}px Mona`; cx.fontStretch = 'expanded';
      cx.fillText('Uşak', S0[0], S0[1] - 34 * k0 - 8);
    }
    if (u <= 5 || yalnizIl) return;
    // sokaklar: merkezden dışa doğru yanar
    sehirCiz();
    // kamera merkezden dükkânın sokağına süzülür, dükkân tam oradan açılır
    const k = k1 * (.84 + .16 * yum(5, 30, u)) * Math.pow(1.9, yum(34, 54, u)), g = yum(5, 13, u), kay = yum(27, 50, u), X = W / 2 - V.konum[0] * k * kay, Y = H / 2 - V.konum[1] * k * kay, r = 6.2 * yum(8, 27, u);
    const kur = () => cx.setTransform(k * O, 0, 0, k * O, X * O, Y * O);
    kur(); cx.globalAlpha = g; cx.drawImage(sonuk, K.x, K.y, K.w, K.h);
    if (r > 0) {
      cx.save(); cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.clip(); cx.drawImage(yanik, K.x, K.y, K.w, K.h); cx.restore();
      cx.setTransform(O, 0, 0, O, 0, 0); cx.globalCompositeOperation = 'lighter';
      const f = dar ? 11 : 15;
      for (const q of isiklar) {                          // yolda ışıklar: kaydırdıkça hızlanır
        let t = (q.o + u * .035 + zaman * .036 / q.y.L) % 1; if (q.yon < 0) t = 1 - t;
        const [a, b] = nokta(q.y, t); if (a * a + b * b > r * r) continue;
        const sx = X + a * k, sy = Y + b * k; if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) continue;
        cx.globalAlpha = g * Math.min(1, Math.min(t, 1 - t) * 12); cx.drawImage(q.yon > 0 ? beyaz : kirmizi, sx - f / 2, sy - f / 2, f, f);
      }
      cx.globalCompositeOperation = 'source-over';
    }
    // menünün ve yazının altı biraz karanlık kalsın
    cx.setTransform(O, 0, 0, O, 0, 0); cx.globalAlpha = g; cx.fillStyle = golgeUst; cx.fillRect(0, 0, W, 130);
    cx.globalAlpha = yum(16, 21, u) * (1 - yum(33, 38, u)); cx.fillStyle = golgeAlt; cx.fillRect(0, H * .45, W, H * .55);
    cx.globalAlpha = 1;
  }

  olc();
  if (!hareketli) { const c = () => { olc(); ciz(0, 0); }; document.fonts.load('520 20px Mona', 'Uşak').then(c); addEventListener('resize', c); return; }

  // ---------------------------------------------------------------- dükkân: açılır, sonra kapısından içeri girilir
  const duk = $('.dukkan'), res = duk.querySelector('picture'), img = duk.querySelector('img');
  const KAPI = () => W / H >= 1 ? [1780, 1200, .747, .658] : [890, 1768, .747, .41];     // resmin ölçüsü ve cam kapının yeri
  const kapi = (s) => { const [w, h, a, b] = KAPI(), c = Math.max(W / w, H / h); return [W / 2 - (a * w * c) * s, H / 2 - ((H - h * c) * .35 + b * h * c) * s]; };
  const cv3 = $('.sahne__sehir'); document.documentElement.classList.add('uc-boyut');      // tuval önce görünür olmalı ki boyutu ölçülsün
  const uc = window.sehir3d && window.sehir3d(cv3); if (!uc) document.documentElement.classList.remove('uc-boyut');
  // yolculuk 0-74, dükkân 74-100. Düz haritada aynı süre daha ağır akar.
  const YAKIN = 5, kur = () => {
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    tl.fromTo('.acilis', { opacity: 1, y: 0 }, { opacity: .001, y: -70, duration: 5, ease: 'power2.in' }, 1)
      .fromTo('.sehir', { opacity: .001, y: 70 }, { opacity: 1, y: 0, duration: 4, ease: 'power3.out' }, 13)
      .to('.sehir', { opacity: .001, y: -70, duration: 4, ease: 'power2.in' }, 24)
      .fromTo('.perde', { opacity: 0 }, { opacity: 1, duration: 4 }, 9).to('.perde', { opacity: 0, duration: 5 }, 65);
    if (uc) tl.fromTo(cv3, { opacity: 0 }, { opacity: 1, duration: 6 }, 5).fromTo('.yolda', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 4, ease: 'power3.out' }, 39).to('.yolda', { opacity: 0, y: -40, duration: 3, ease: 'power2.in' }, 64);
    else tl.set(duk, { visibility: 'visible' }, 56).fromTo(duk, { clipPath: 'inset(50% 50% 50% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 16, ease: 'power3.inOut' }, 56);
    tl.fromTo('.dukkan__yazi', { opacity: .001, y: 60 }, { opacity: 1, y: 0, duration: 3, ease: 'power3.out' }, 74.5)
      .to('.dukkan__yazi', { opacity: .001, y: -50, duration: 2.5, ease: 'power2.in' }, 83)
      .fromTo(duk, { '--golge': 0 }, { '--golge': 1, duration: 3 }, 73).to(duk, { '--golge': 0, duration: 5 }, 84)
      .fromTo(res, { scale: 1, x: 0, y: 0 }, { scale: YAKIN, x: () => kapi(YAKIN)[0], y: () => kapi(YAKIN)[1], duration: 15.5, ease: 'power2.in' }, 84)
      .set([cv, cv3], { visibility: 'hidden' }, 80)
      .fromTo(duk, { opacity: 1 }, { opacity: 0, duration: 7, immediateRender: false }, 92.5)
      .fromTo('.serit', { x: () => W * .5 }, { x: 0, duration: 9, ease: 'power3.out' }, 91)
      .to({}, { duration: .001 }, 100);
    return tl;
  };
  let tl = kur();

  // ilk kaydırma takılmasın: resimler açılıştan sonra, boş anda hazırlanır; gecenin her durumu bir kez görünmeden çizilir
  const prova = uc ? [7, 12, 18, 24, 30, 36, 42, 50, 58, 66, 73] : [7, 14, 21, 28, 40, 52, 64]; let isin = false;
  const kopya = document.createElement('canvas').getContext('2d');   // kopyalamak, üstü kapanacak çizimin atlanmasını önler
  const bosta = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 300);
  const hazirla = () => bosta(() => { img.decode().catch(() => {}); if (!uc) sehirCiz(); isin = zorla = true; });
  if (uc) { duk.style.visibility = 'visible'; duk.style.opacity = .001; }
  let u = 0, hedef = 0, acikMi = false, son = -1, zorla = true;
  if (document.readyState === 'complete') hazirla(); else addEventListener('load', hazirla, { once: true });
  document.fonts.load('520 20px Mona', 'Uşak').then(() => { zorla = true; });

  const dokun = matchMedia('(pointer: coarse)').matches, acilis = $('.acilis');
  const fare = [0, 0]; if (!dokun) addEventListener('pointermove', (e) => { fare[0] = e.clientX / innerWidth * 2 - 1; fare[1] = 1 - e.clientY / innerHeight * 2; }, { passive: true });
  const adB = $('.yolda b'), adS = $('.yolda span'); let adSon = '', mSon = '';
  function sahnele(v, t) {
    if (!uc) return ciz(v < 14 ? v : 14 + (v - 14) * .68, t);      // düz harita eski temposunda
    if (v < 12) ciz(Math.min(v, 5) + Math.max(0, v - 5) * 1.05, t, true);
    if (v > 4.5) uc.ciz(v, t, fare[0], fare[1]);
  }
  function yanlar(v) {
    if (!uc) { duk.style.visibility = v > 55 && v < 99.6 ? 'visible' : 'hidden'; return; }
    const c = uc.cephe(v); duk.style.visibility = v < 99.6 ? 'visible' : 'hidden';      // görünmezken de hazır bekler, varışta takılmaz
    duk.style.transform = c ? c.m : 'none'; if (v < 92) duk.style.opacity = c ? c.o : .001;
    if (v > 37 && v < 70) { const k = uc.konum(v), m = k.kalan > 995 ? `${(k.kalan / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(k.kalan / 10) * 10} m`; if (k.ad !== adSon) adB.textContent = adSon = k.ad; if (m !== mSon) { mSon = m; adS.textContent = `Galeriye ${m}`; } }
  }
  const BIT = uc ? 74.5 : 72;
  function dongu(t, dt) {
    const f = hedef - u; u = Math.abs(f) < .002 ? hedef : u + f * (1 - Math.exp(-dt / (dokun ? 110 : 130)));
    if (u === son && !(u > 5 && u < BIT) && !zorla) return;
    zorla = false; const degisti = u !== son; son = u;
    if (u < BIT) {
      if (isin && u < 4) { const p = prova.shift(); if (p) { sahnele(p, t); zorla = true; } else isin = false; }
      if (uc && u > 6) uc.olcum(dt); sahnele(u, t);      // ölçüm tuvali küçültüp silebilir: çizimden önce gelmeli, yoksa kare siyah kalır
    }
    if (!degisti && !(uc && u > 60 && u < BIT)) return;
    tl.time(u); yanlar(u); acilis.inert = u > 5;
    document.documentElement.toggleAttribute('data-gece', u > 8 && u < 95);
  }
  ScrollTrigger.create({
    trigger: '.yol', start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => { hedef = s.progress * 100; }, onRefresh: (s) => { hedef = s.progress * 100; zorla = true; },
  });
  new IntersectionObserver((e) => { const g = e.at(-1).isIntersecting; if (g === acikMi) return; acikMi = g; if (g) { zorla = true; gsap.ticker.add(dongu); } else { gsap.ticker.remove(dongu); document.documentElement.removeAttribute('data-gece'); } }).observe($('.sahne'));
  let genis = innerWidth;
  addEventListener('resize', () => { if (dokun && innerWidth === genis) return; genis = innerWidth; olc(); uc?.olc(); tl.progress(0).kill(); tl = kur(); zorla = true; son = -1; });

  // ---------------------------------------------------------------- tezgah şeridi: sola akar, elle de kaydırılır
  const serit = $('.serit'), yol = $('.serit__yol'), dur = $('.serit__dur'), asil = [...yol.children];
  yol.querySelectorAll('img').forEach((m) => { m.dataset.src = m.getAttribute('src'); m.dataset.srcset = m.srcset; m.removeAttribute('srcset'); m.removeAttribute('src'); });   // ilk açılışta inmesin
  asil.forEach((li) => { const k = li.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.firstElementChild.tabIndex = -1; yol.append(k); });   // sonu başına bağlansın
  let tur = 1, yer = 0, hiz = 0, elde = null, durdu = false, uzerinde = false, odak = false, hedefYer = null;
  const olcSerit = () => { tur = yol.children[asil.length].offsetLeft - asil[0].offsetLeft; };
  const AKIS = () => Math.max(26, innerWidth * .022);      // sn'de piksel
  const koy = gsap.quickSetter(yol, 'x', 'px');
  function aksin(t, dt) {
    const s = Math.min(dt, 50) / 1000;
    if (hedefYer !== null) { const f = hedefYer - yer; yer += f * (1 - Math.exp(-s * 9)); if (Math.abs(f) < .5) hedefYer = null; }
    else if (!elde) { const h = durdu || uzerinde || odak ? 0 : AKIS(); hiz += (h - hiz) * (1 - Math.exp(-s * 2.6)); yer += hiz * s; }
    koy(-(((yer % tur) + tur) % tur));
  }
  serit.addEventListener('pointerdown', (e) => { if (e.button) return; elde = { x: e.clientX, yer, son: e.clientX, t: e.timeStamp, id: e.pointerId, oynadi: false }; hedefYer = null; });
  addEventListener('pointermove', (e) => {
    if (!elde || e.pointerId !== elde.id) return; const d = e.clientX - elde.x;
    if (!elde.oynadi && Math.abs(d) > 6) { elde.oynadi = true; serit.classList.add('tutuldu'); }
    if (!elde.oynadi) return;
    yer = elde.yer - d; const g = Math.max(1, e.timeStamp - elde.t); hiz = hiz * .6 + (elde.son - e.clientX) / g * 1000 * .4; elde.son = e.clientX; elde.t = e.timeStamp;
  });
  let suruklendi = false;
  const birak = (e) => { if (!elde || e.pointerId !== elde.id) return; suruklendi = elde.oynadi; if (!elde.oynadi || e.timeStamp - elde.t > 90) hiz = 0; hiz = kis(hiz, -2600, 2600); elde = null; serit.classList.remove('tutuldu'); setTimeout(() => { suruklendi = false; }, 0); };
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak);
  serit.addEventListener('dragstart', (e) => e.preventDefault());
  serit.addEventListener('click', (e) => {
    if (suruklendi) { e.preventDefault(); e.stopPropagation(); return; }
    const k = e.target.closest('.kart'); if (k) k.querySelector('.kart__foto').style.viewTransitionName = k.dataset.ad;   // fotoğraf ilan sayfasına büyüyerek geçer
  }, true);
  addEventListener('pageshow', () => yol.querySelectorAll('.kart__foto').forEach((f) => { f.style.viewTransitionName = ''; }));
  serit.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); hedefYer = null; yer += e.deltaX; }, { passive: false });
  serit.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') uzerinde = true; }); serit.addEventListener('pointerleave', () => { uzerinde = false; });
  yol.addEventListener('focusin', (e) => { if (!e.target.matches(':focus-visible')) return; odak = true; serit.scrollLeft = 0; hedefYer = e.target.parentNode.offsetLeft - 60; yer = ((yer % tur) + tur) % tur; });
  yol.addEventListener('focusout', () => { odak = false; });
  dur.hidden = false; dur.addEventListener('click', () => { durdu = !durdu; dur.textContent = durdu ? 'Akışı başlat' : 'Akışı durdur'; });
  olcSerit(); addEventListener('resize', olcSerit); document.fonts.ready.then(olcSerit);
  let akiyor = false;
  new IntersectionObserver((e) => { const g = e.at(-1).isIntersecting; if (g === akiyor) return; akiyor = g; if (g) gsap.ticker.add(aksin); else gsap.ticker.remove(aksin); }).observe(serit);
  // fotoğraflar dükkân sahnesindeyken iner; şerit açıldığında boş kutu görünmez
  new IntersectionObserver((e, o) => { if (!e.at(-1).isIntersecting) return; o.disconnect(); yol.querySelectorAll('img').forEach((m) => { m.loading = 'eager'; m.srcset = m.dataset.srcset; m.src = m.dataset.src; }); }, { rootMargin: '250% 0px' }).observe($('.vitrin'));

  const cubuk = $('.ust'); ScrollTrigger.create({ trigger: '.yol', start: 'bottom bottom', onEnter: () => cubuk.classList.add('dolu'), onLeaveBack: () => cubuk.classList.remove('dolu') });
})();

// Ziyaret: şehir merkezinden galeriye rota. Sokaklar bir kez çizilir; üstündeki rota SVG'dir, bölüm görününce kendini çizer.
(() => {
  const V = window.HARITA, kap = document.querySelector('.rota'); if (!V || !kap) return;
  const $ = (s) => kap.querySelector(s), hareketli = document.documentElement.classList.contains('hareketli');
  const cv = $('canvas'), svg = $('svg'), iz = $('.rota__iz'), hat = $('.rota__hat'), isik = $('.rota__isik'), bas = $('.rota__bas'), son = $('.rota__son');
  const sayi = document.querySelector('[data-km]'), km = +sayi.dataset.km, yaz = (t) => { sayi.textContent = (km * t).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
  const coz = (d) => { const p = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; p.push([x / 1000, y / 1000]); } return p; };
  const R = coz(V.rota), xs = R.map((p) => p[0]), ys = R.map((p) => p[1]);
  const ort = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], en = Math.max(...xs) - Math.min(...xs);
  let W = 0, H = 0, L = 0, t = 0, tl = null, tur = 0;
  const bosta = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 30);

  function kur() {
    W = kap.clientWidth; H = kap.clientHeight; if (!W) return;
    const dar = matchMedia('(max-width: 767px), (max-aspect-ratio: 1/1)').matches, O = Math.min(devicePixelRatio || 1, dar ? 2 : 1.5);
    const k = (dar ? W * .74 : Math.min(W * .47, H * 1.3)) / en, cx = dar ? W * .5 : W * .7, cy = H * (dar ? .56 : .5);
    const X = (p) => [cx + (p[0] - ort[0]) * k, cy + (p[1] - ort[1]) * k];
    cv.width = W * O; cv.height = H * O;
    const c = cv.getContext('2d'); c.scale(O, O); c.lineCap = c.lineJoin = 'round';
    // sokaklar parça parça, boş anlarda çizilir: kaydırma takılmaz; ekrana girmeyenler atlanır
    const isler = [], ekle = (liste, renk, kal, n) => { for (let i = 0; i < liste.length; i += n) isler.push(() => {
      c.beginPath();
      for (const d of liste.slice(i, i + n)) { const q = coz(d).map(X); if (q.some((a) => a[0] > -40 && a[0] < W + 40 && a[1] > -40 && a[1] < H + 40)) q.forEach((a, m) => (m ? c.lineTo(...a) : c.moveTo(...a))); }
      c.strokeStyle = renk; c.lineWidth = kal; c.stroke();
    }); };
    ekle(V.ara, '#313e52', dar ? 1 : 1.5, 260); ekle(V.ana, '#50617c', dar ? 2 : 3.2, 90);
    const bu = ++tur, sirada = () => { if (bu !== tur || !isler.length) return; isler.shift()(); bosta(sirada); }; sirada();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const d = R.map((p, i) => (i ? 'L' : 'M') + X(p).map((v) => v.toFixed(1)).join(' ')).join('');
    iz.setAttribute('d', d); hat.setAttribute('d', d); L = hat.getTotalLength(); iz.style.strokeDasharray = hat.style.strokeDasharray = `${L} ${L}`;
    const yer = (el, p) => { const q = X(p); el.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px)`; };
    yer(bas, R[0]); yer(son, R.at(-1)); koy(t);
  }
  function koy(v) {
    t = v; iz.style.strokeDashoffset = hat.style.strokeDashoffset = L * (1 - t);
    const p = hat.getPointAtLength(L * t); isik.setAttribute('transform', `translate(${p.x} ${p.y})`); isik.style.opacity = t > 0 && t < 1 ? 1 : 0;
    yaz(t); kap.classList.toggle('vardi', t >= .995);
  }
  if (!hareketli) { kur(); koy(1); addEventListener('resize', kur); return; }

  const o = { v: 0 };
  tl = gsap.timeline({ paused: true }).to(o, { v: 1, duration: 3.4, ease: 'power2.inOut', onUpdate: () => koy(o.v) }, .25);
  let hazir = false;
  const hazirla = () => { if (!hazir) { hazir = true; kur(); } };
  new IntersectionObserver((e, g) => { if (e.at(-1).isIntersecting) { g.disconnect(); hazirla(); } }, { rootMargin: '300% 0px' }).observe(kap);
  // yarısı görününce rota çizilir; bölümden çıkılıp dönülürse baştan
  new IntersectionObserver((e) => { const g = e.at(-1); if (g.intersectionRatio >= .45) { hazirla(); if (!tl.isActive() && t < 1) tl.restart(); } else if (!g.isIntersecting && hazir) { tl.pause(0); o.v = 0; koy(0); } }, { threshold: [0, .45] }).observe(kap);
  let genis = innerWidth;
  addEventListener('resize', () => { if (!hazir || (matchMedia('(pointer: coarse)').matches && innerWidth === genis)) return; genis = innerWidth; kur(); });
})();

// 3D gez: aracın çevresinde ve içinde kaydırarak dolaşma. Kareler tools/tur_hazirla.py ile videodan hazırlanır.
// Akıcılık için:
//  - kaydırma tarayıcının kendi kaydırması; ekrandaki konum onu yumuşatarak izler
//  - kareler ana iş parçacığı dışında çözülür, bellekte yalnızca bulunulan yerin çevresi tutulur
//  - istenen kare hazır değilse en yakın hazır kare çizilir: boş ekran ya da bekleme olmaz
//  - hiçbir şey hareket etmiyorken döngü durur; düğmeye basılmadan tek kare bile inmez
(() => {
  const dugmeler = [...document.querySelectorAll('[data-tur-ac]')];
  const veri = document.querySelector('script[data-tur]');
  if (!dugmeler.length || !veri) return;
  const T = JSON.parse(veri.textContent);

  const PX = 14;                       // bir kare ilerlemek için kaydırma
  const GECIS = 46;                    // dıştan içe geçişin uzunluğu (kare)
  const SON = 34;                      // turun sonundaki kapanış payı
  const D = T.dis.kare, I = T.ic.kare;
  const IC0 = D - 1 + GECIS;           // içerinin ilk karesinin çizgideki yeri
  const BITIS = IC0 + I - 1;
  const TOPLAM = BITIS + SON;
  const N = D + I;                     // 0..D-1 dış, D..N-1 iç
  const mobil = matchMedia('(pointer: coarse)').matches;
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BELLEK = mobil ? 30 : 52;
  const enSik = navigator.connection?.saveData ? 2 : 1;
  const sinirla = (x, a, b) => Math.min(b, Math.max(a, x));
  const yumusak = (a, b, x) => { x = sinirla((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const adres = (i) => `${T.kok}${i < D ? 'dis' : 'ic'}-${String(i < D ? i : i - D).padStart(3, '0')}.webp`;
  const duraklar = [
    ...T.dis.duraklar.map((d) => ({ ...d, yer: d.kare, bolum: 'dis' })),
    ...T.ic.duraklar.map((d) => ({ ...d, yer: IC0 + d.kare, bolum: 'ic' })),
  ];

  // ---------------------------------------------------------------- kareler: indirme ve çözme
  const kaynak = new Array(N);         // Blob (ya da file:// ile açıldıysa Image)
  const durum = new Uint8Array(N);     // 0 yok, 1 iniyor, 2 indi, 3 inmedi
  const hazir = new Map();             // kare -> ImageBitmap
  const cozulen = new Set();
  const sabit = new Set([0, D - 1, D]);
  let inen = 0, inis = 0, hata = 0, acik = false;
  let yer = 0, hedef = 0, hiz = 0, yon = 1;

  const kareNo = (p) => p <= D - 1 + GECIS / 2 ? sinirla(Math.round(p), 0, D - 1) : D + sinirla(Math.round(p - IC0), 0, I - 1);

  function getir(i) {
    if (location.protocol === 'file:') {
      const im = new Image(); im.src = adres(i);
      return im.decode().then(() => im);
    }
    return fetch(adres(i)).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); });
  }
  // önce seyrek, sonra sık: tur birkaç yüz KB inince başlar, gerisi gezerken tamamlanır
  function siradaki() {
    const m = kareNo(yer);
    for (const i of sabit) if (!durum[i]) return i;
    for (const adim of [8, 4, 2, 1]) {
      if (adim < enSik) break;
      let en = -1, uz = 1e9;
      for (let i = 0; i < N; i += adim) if (!durum[i] && Math.abs(i - m) < uz) { uz = Math.abs(i - m); en = i; }
      if (en >= 0) return en;
    }
    return -1;
  }
  function indir() {
    while (inis < 8) {
      const i = siradaki(); if (i < 0) return;
      durum[i] = 1; inis++;
      getir(i).then((k) => { kaynak[i] = k; durum[i] = 2; inen++; },
        () => { durum[i] = 3; if (hata++ < 60) setTimeout(() => { durum[i] = 0; indir(); }, 1500); })
        .then(() => { inis--; yuklemeyiGoster(); if (acik) { coz(); uyan(); } indir(); });
    }
  }
  function istenenler() {
    const m = kareNo(yer), adim = sinirla(Math.ceil(hiz), 1, 8), l = [...sabit, m];
    const ileri = BELLEK * .5 | 0, geri = BELLEK * .2 | 0;
    for (let k = 1; k <= ileri; k++) { l.push(m + yon * k * adim); if (k <= geri) l.push(m - yon * k); }
    return l.filter((i) => i >= 0 && i < N && durum[i] === 2);
  }
  function coz() {
    if (!acik) return;
    for (const i of istenenler()) {
      if (cozulen.size >= 5) break;
      if (hazir.has(i) || cozulen.has(i)) continue;
      cozulen.add(i);
      createImageBitmap(kaynak[i]).then((b) => {
        if (!acik) { b.close(); return; }
        hazir.set(i, b); bosalt(); uyan();
      }, () => { durum[i] = 3; }).then(() => { cozulen.delete(i); coz(); });
    }
  }
  function bosalt() {
    if (hazir.size <= BELLEK) return;
    const m = kareNo(yer), lazim = new Set(istenenler());   // birazdan çizilecekler atılmaz, yoksa durmadan yeniden çözülür
    while (hazir.size > BELLEK) {
      let en = -1, uz = -1;
      for (const i of hazir.keys()) { const u = Math.abs(i - m); if (!lazim.has(i) && u > uz) { uz = u; en = i; } }
      if (en < 0) return;
      hazir.get(en).close(); hazir.delete(en);
    }
  }
  function enYakin(i) {
    if (hazir.has(i)) return hazir.get(i);
    const a = i < D ? 0 : D, b = i < D ? D : N;
    let en = null, uz = 1e9;
    for (const [k, v] of hazir) if (k >= a && k < b && Math.abs(k - i) < uz) { uz = Math.abs(k - i); en = v; }
    return en;
  }

  // ---------------------------------------------------------------- ekran
  let el, kay, cv, cx, aktif = -1, basladi = false, cizilen = '';
  const X_IKON = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3 3 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  function kur() {
    el = document.createElement('dialog');
    el.className = 'tur'; el.setAttribute('aria-label', `${T.ad}, 3D gezinti`);
    el.innerHTML = `
      <div class="tur__kay" data-lenis-prevent tabindex="0" aria-label="Kaydırarak gezin">
        <div class="tur__yol" style="height:calc(${TOPLAM * PX}px + 100%)">
          <div class="tur__sahne">
            <canvas class="tur__cv" width="${T.dis.w}" height="${T.dis.h}" role="img" aria-label="${T.ad}"></canvas>
            <div class="tur__golge" aria-hidden="true"></div>
            <div class="tur__ust"><p class="tur__ad">${T.ad}</p><button class="tur__kapat" type="button" aria-label="Turu kapat">${X_IKON}</button></div>
            <p class="tur__ipucu"><svg viewBox="0 0 16 24" aria-hidden="true"><rect x="1" y="1" width="14" height="22" rx="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path class="tur__teker" d="M8 6v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>Kaydırarak aracın çevresinde yürüyün</p>
            <div class="tur__alt">
              <svg class="tur__harita" viewBox="-50 -62 100 124" aria-hidden="true">
                <rect class="k" x="-20" y="-40" width="40" height="80" rx="13"/><path class="c" d="M-15-15q15-9 30 0l-3 9h-24zM-13 27h26l-2-7h-22z"/>
                <g class="tur__ben"><path class="b" d="M0 0-13-20h26z"/><circle r="4.5"/></g>
              </svg>
              <div class="tur__yazi">
                <p class="tur__durak" aria-live="polite"></p>
                <div class="tur__duraklar">${['dis', 'ic'].map((b) => `<div role="group" aria-label="${b === 'dis' ? 'Dışı' : 'İçi'}"><span class="tur__bolum">${b === 'dis' ? 'Dışı' : 'İçi'}</span>${duraklar.map((d, i) => d.bolum === b ? `<button type="button" data-durak="${i}">${d.ad}</button>` : '').join('')}</div>`).join('')}</div>
              </div>
            </div>
            <div class="tur__ilerle" aria-hidden="true"><i></i></div>
            <div class="tur__son" inert><p>Aracın çevresini ve içini gezdiniz</p><div><a class="tur__dugme tur__dugme--ana" href="${T.wa}">WhatsApp'tan sor</a><button class="tur__dugme" type="button" data-bastan>Baştan gez</button></div></div>
            <div class="tur__yukle" role="status"><p>Araç hazırlanıyor</p><i><b></b></i></div>
          </div>
        </div>
      </div>`;
    document.body.append(el);
    kay = el.querySelector('.tur__kay');
    cv = el.querySelector('.tur__cv'); cx = cv.getContext('2d', { alpha: false }); cx.imageSmoothingQuality = 'high';
    el.querySelector('.tur__kapat').addEventListener('click', kapat);
    el.addEventListener('cancel', (e) => { e.preventDefault(); kapat(); });
    kay.addEventListener('scroll', () => { hedef = sinirla(kay.scrollTop / PX, 0, TOPLAM); uyan(); }, { passive: true });
    for (const o of ['wheel', 'touchstart', 'keydown']) kay.addEventListener(o, () => { ucus = 0; }, { passive: true });
    el.querySelectorAll('[data-durak]').forEach((b) => b.addEventListener('click', () => git(duraklar[b.dataset.durak].yer)));
    el.querySelector('[data-bastan]').addEventListener('click', () => { kay.focus({ preventScroll: true }); git(0); });
    surukle();
  }

  // fareyle tutup ya da parmakla yana çekerek de gezilir (dikey parmak hareketi tarayıcının kendi kaydırması)
  function surukle() {
    const s = el.querySelector('.tur__sahne'); let id = null, x0 = 0, x = 0, bas = 0, v = 0, t = 0;
    s.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('button, a')) return;
      id = e.pointerId; x0 = x = e.clientX; bas = kay.scrollTop; v = 0; t = e.timeStamp; ucus = 0;
    });
    s.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!s.hasPointerCapture(id)) { if (Math.abs(e.clientX - x0) < 6) return; s.setPointerCapture(id); s.classList.add('is-tut'); }
      const dt = Math.max(1, e.timeStamp - t);
      v = v * .7 + (x - e.clientX) / dt * .3; x = e.clientX; t = e.timeStamp;
      kay.scrollTop = bas + (x0 - x) * 3.2;
    });
    const birak = (e) => {
      if (e.pointerId !== id) return;
      id = null; s.classList.remove('is-tut');
      if (e.type === 'pointerup' && e.timeStamp - t < 60 && Math.abs(v) > .15) git((kay.scrollTop + v * 3.2 * 260) / PX, 700, true);
    };
    s.addEventListener('pointerup', birak); s.addEventListener('pointercancel', birak);
  }

  let ucus = 0;
  function git(p, sure, firlat) {
    const a = kay.scrollTop, b = sinirla(p, 0, TOPLAM) * PX;
    if (azHareket) { kay.scrollTop = b; return; }
    const n = sure || sinirla(Math.abs(b - a) / 2.6, 500, 2600), bu = ++sayac; let t0 = 0; ucus = bu;
    const adim = (t) => {
      if (ucus !== bu || !acik) return;
      t0 ||= t; const k = Math.min(1, (t - t0) / n);
      kay.scrollTop = a + (b - a) * (firlat ? 1 - (1 - k) ** 3 : k * k * k * (k * (k * 6 - 15) + 10));
      if (k < 1) requestAnimationFrame(adim); else ucus = 0;
    };
    requestAnimationFrame(adim);
  }
  let sayac = 0;

  // ---------------------------------------------------------------- çizim
  function resim(b, alfa, zoom = 1, fx = .5, fy = .5) {
    if (!b || alfa <= 0) return;
    const w = cv.width, h = cv.height;
    cx.globalAlpha = alfa;
    cx.drawImage(b, (w - w * zoom) * fx, (h - h * zoom) * fy, w * zoom, h * zoom);
    cx.globalAlpha = 1;
  }
  function ciz() {
    const g = yer - (D - 1);
    if (g > 0 && g < GECIS) {          // ön kapıya yaklaş, içeri geç
      const t = g / GECIS;
      cx.fillStyle = '#1b1c1e'; cx.fillRect(0, 0, cv.width, cv.height);
      resim(enYakin(D - 1), 1 - yumusak(.4, .75, t), 1 + yumusak(0, .8, t) * .7, 1, .3);
      resim(enYakin(D), yumusak(.45, .85, t), 1.22 - yumusak(.4, 1, t) * .22, .7, .3);
      cizilen = '';
    } else {
      const ic = g >= GECIS, p = ic ? sinirla(yer - IC0, 0, I - 1) + D : sinirla(yer, 0, D - 1);
      const i = Math.floor(p), f = p - i, A = hazir.get(i), B = hazir.get(i + 1);
      const ara = hiz < .7 && f > .04 && f < .96 && A && B && i + 1 !== D;   // yavaşken iki kare arası da çizilir
      const no = ara ? i : Math.round(p), b = ara ? A : enYakin(no);
      if (!b) return;
      const imza = ara ? `${i}:${f.toFixed(2)}` : `${no}:${hazir.has(no)}`;
      if (imza === cizilen) return;
      cizilen = imza;
      resim(b, 1); if (ara) resim(B, f);
    }
  }

  const ara = (l, k, x) => {
    let i = 0; while (i < l.length - 2 && x > l[i + 1].kare) i++;
    const a = l[i], b = l[i + 1]; return a[k] + (b[k] - a[k]) * sinirla((x - a.kare) / (b.kare - a.kare), 0, 1);
  };
  let ben, serit, yazi, sonEl;
  function arayuz() {
    ben ||= el.querySelector('.tur__ben'); serit ||= el.querySelector('.tur__ilerle i'); yazi ||= el.querySelector('.tur__durak'); sonEl ||= el.querySelector('.tur__son');
    // haritadaki "ben": dışarıda aracın çevresinde, içeride şoför koltuğunda
    const r = ara(T.dis.duraklar, 'aci', Math.min(yer, D - 1)) * Math.PI / 180;
    const k = yumusak(D - 1, IC0, yer), x1 = Math.sin(r) * 38, y1 = -Math.cos(r) * 53;
    const x = x1 + (-9 - x1) * k, y = y1 + (2 - y1) * k;
    const bak = r * 180 / Math.PI + 180, icBak = 360 + ara(T.ic.duraklar, 'aci', yer - IC0);
    ben.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(bak + (icBak - bak) * k).toFixed(1)})`);
    serit.style.transform = `scaleX(${sinirla(yer / BITIS, 0, 1).toFixed(4)})`;
    let a = 0;
    duraklar.forEach((d, i) => { const once = duraklar[i - 1]; if (once && yer >= (once.yer + d.yer) / 2) a = i; });
    if (a !== aktif) {
      aktif = a; yazi.textContent = duraklar[a].ad;
      el.querySelectorAll('[data-durak]').forEach((b) => {
        const bu = +b.dataset.durak === a; b.toggleAttribute('aria-current', bu);
        if (bu) { const s = b.closest('.tur__duraklar'); s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); }
      });
    }
    el.classList.toggle('is-yurudu', yer > 6);
    const bitti = yer > BITIS + SON * .55;
    if (bitti !== el.classList.contains('is-bitti')) { el.classList.toggle('is-bitti', bitti); sonEl.inert = !bitti; }
  }

  let raf = 0, onceki = 0;
  function uyan() { if (!raf && acik) { onceki = 0; raf = requestAnimationFrame(dongu); } }
  function dongu(t) {
    raf = 0; if (!acik) return;
    const dt = onceki ? Math.min(50, t - onceki) : 16.7; onceki = t;
    const once = yer, varis = Math.round(hedef);       // durunca tam bir karede durur: görüntü net kalır
    const fark = (Math.abs(hedef - yer) < 1 ? varis : hedef) - yer;
    yer = azHareket || Math.abs(fark) < .01 ? yer + fark : yer + fark * (1 - Math.exp(-dt / (mobil ? 70 : 120)));
    const d = yer - once;
    hiz = Math.abs(d) * 16.7 / dt; if (d) yon = d > 0 ? 1 : -1;
    coz(); ciz(); arayuz();
    if (d) raf = requestAnimationFrame(dongu); else hiz = 0;
  }

  function yuklemeyiGoster() {
    if (!el || basladi) return;
    const gerek = Math.ceil(D / 8) + 2, oran = Math.min(1, inen / gerek);
    el.querySelector('.tur__yukle b').style.transform = `scaleX(${oran})`;
    if (oran === 1) { basladi = true; el.classList.add('is-hazir'); }
  }

  // ---------------------------------------------------------------- aç, kapat (telefonun geri tuşu da kapatır)
  let itildi = false;
  function goster() {
    if (acik) return;
    if (!el) kur();
    acik = true; indir(); el.showModal(); window.lenis?.stop();
    document.documentElement.classList.add('tur-acik');
    yer = hedef = 0; cizilen = ''; kay.scrollTop = 0; kay.focus({ preventScroll: true });
    yuklemeyiGoster(); coz(); arayuz(); uyan();
  }
  function gizle() {
    if (!acik) return;
    acik = false; ucus = 0; cancelAnimationFrame(raf); raf = 0; el.close(); window.lenis?.start();
    document.documentElement.classList.remove('tur-acik');
    for (const b of hazir.values()) b.close(); hazir.clear();
  }
  function ac() { if (location.hash !== '#tur') { history.pushState({ tur: 1 }, '', '#tur'); itildi = true; } goster(); }
  function kapat() {
    if (itildi) { itildi = false; history.back(); }
    else history.replaceState(null, '', location.pathname + location.search);
    gizle();
  }
  addEventListener('popstate', () => { if (location.hash === '#tur') goster(); else { itildi = false; gizle(); } });
  for (const b of dugmeler) b.addEventListener('click', (e) => { e.preventDefault(); ac(); });
  // başka sayfadan gelindiyse sayfa geçişi bitince aç: geçiş sürerken fare tekerleği tura ulaşmıyor
  if (location.hash === '#tur') { if (document.readyState === 'complete') goster(); else addEventListener('pageshow', () => goster(), { once: true }); }
})();

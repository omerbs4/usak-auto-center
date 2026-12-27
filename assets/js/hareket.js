// Bütün sayfalar: farede yumuşak kaydırma. Dokunmatikte telefonun kendi kaydırması kalır.
(() => {
  const kok = document.documentElement;      // sınıfı sayfanın başı ekler: yerleşim baştan doğru kurulur, aşağıdaki fotoğraflar erken inmez
  if (!window.gsap || !window.ScrollTrigger) kok.classList.remove('hareketli');
  if (!kok.classList.contains('hareketli')) return;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (window.Lenis && matchMedia('(pointer: fine)').matches) {
    const lenis = window.lenis = new Lenis({ lerp: .1, wheelMultiplier: .95, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  // ilandaki hasar haritası: işlem görmüş parçalar görününce boyanır
  const boyali = document.querySelectorAll('.hasar__map .p:not(.p--orijinal)');
  if (boyali.length) gsap.from(boyali, { opacity: 0, duration: .9, stagger: .18, ease: 'power2.out', scrollTrigger: { trigger: '.hasar__map', start: 'top 62%', once: true } });
})();
// "Şu an açık": çalışma saatlerini Uşak saatine göre okur
(() => {
  const el = document.querySelector('[data-acik]'); if (!el) return;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const s = +p.hour + p.minute / 60, [a, k] = p.weekday === 'Sun' ? [11, 17] : [9, 19];
  el.textContent = s >= a && s < k ? `Şu an açık, ${k}.00'${k === 17 ? 'ye' : 'a'} kadar` : 'Şu an kapalı';
})();

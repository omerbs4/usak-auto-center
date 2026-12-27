// Tezgah: filter and sort the car tiles already on the page (they work without this script).
(() => {
  const grid = document.querySelector('[data-cars]');
  if (!grid) return;
  const cards = [...grid.children];
  const filters = [...document.querySelectorAll('[data-filter]')];
  const sort = document.querySelector('[data-sort]');
  const count = document.querySelector('[data-count]');
  const empty = document.querySelector('[data-empty]');
  const by = {
    'giris': (a, b) => b.dataset.giris.localeCompare(a.dataset.giris),
    'fiyat-artan': (a, b) => (a.dataset.fiyat || 1e12) - (b.dataset.fiyat || 1e12),
    'fiyat-azalan': (a, b) => b.dataset.fiyat - a.dataset.fiyat,
    'km': (a, b) => (a.dataset.km || 1e12) - (b.dataset.km || 1e12),
    'yil': (a, b) => b.dataset.yil - a.dataset.yil,
  };
  const params = new URLSearchParams(location.search);
  for (const f of filters) if (params.get(f.dataset.filter)) f.value = params.get(f.dataset.filter);
  if (params.get('sira') && by[params.get('sira')]) sort.value = params.get('sira');
  function uygula() {
    const want = filters.map((f) => [f.dataset.filter, f.value]).filter(([, v]) => v);
    let shown = 0;
    for (const c of [...cards].sort(by[sort.value] || by.giris)) {
      const ok = want.every(([k, v]) => c.dataset[k] === v);
      c.hidden = !ok; if (ok) shown++;
      grid.append(c);
    }
    count.textContent = `${shown} araç`;
    empty.hidden = shown > 0;
    const q = new URLSearchParams(want);
    if (sort.value !== 'giris') q.set('sira', sort.value);
    history.replaceState(null, '', q.toString() ? `?${q}` : location.pathname);
  }
  // destekleyen tarayıcıda kartlar yeni yerlerine kayar
  const apply = () => document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(uygula) : uygula();
  for (const el of [...filters, sort]) el.addEventListener('change', apply);
  uygula();
})();

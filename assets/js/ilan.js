// İlan: the thumbnails swap the big photograph (the page works without this script: the first photo shows).
(() => {
  const main = document.querySelector('[data-gallery-main]');
  const btns = [...document.querySelectorAll('.gallery__thumbs button')];
  const count = document.querySelector('[data-gallery-count]');
  if (!main || !btns.length) return;
  btns.forEach((b, i) => b.addEventListener('click', () => {
    main.srcset = b.dataset.srcset; main.src = b.dataset.src; main.alt = b.dataset.alt; main.style.objectPosition = b.dataset.pos;
    btns.forEach((x) => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'true');
    if (count) count.textContent = `${i + 1} / ${btns.length}`;
  }));
})();

/* =========================================================
   webair design — Interaktion der Startseite
   ========================================================= */
const CONFIG = {
  email: 'webair10@gmail.com',   // Geschäfts-E-Mail
  formEndpoint: '',              // optional, z. B. https://formspree.io/f/xxxx. Leer = E-Mail-Programm öffnet sich.
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const hero = $('.hero');

/* ---------- Ladeanimation (nur beim ersten Besuch pro Sitzung) ---------- */
function runLoader() {
  return new Promise((done) => {
    const loader = $('.loader');
    if (!root.classList.contains('intro') || !loader) return done();
    try { sessionStorage.setItem('wa-intro', '1'); } catch (e) {}
    const num = $('.loader__num', loader);
    const dur = 1100, t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      num.textContent = String(Math.round(e * 100)).padStart(3, '0');
      loader.style.setProperty('--lp', e);
      if (k < 1) return requestAnimationFrame(tick);
      loader.classList.add('done');
      setTimeout(done, 280);
      setTimeout(() => { loader.remove(); root.classList.remove('intro'); }, 1100);
    })(t0);
  });
}

/* ---------- Text in Wörter zerlegen (für Masken-Animation) ---------- */
function splitWords(el) {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w';
          const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
          w.append(inner); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  walk(el);
  $$('.w', el).forEach((w) => w.setAttribute('aria-hidden', 'true'));
}
$$('[data-split]').forEach(splitWords);

/* ---------- Einblenden beim Scrollen ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
$$('[data-reveal],[data-split]').forEach((el) => {
  const sibs = el.parentElement ? $$(':scope > [data-reveal]', el.parentElement) : [];
  const idx = sibs.indexOf(el);
  if (idx > 0) el.style.setProperty('--d', `${Math.min(idx, 6) * 70}ms`);
  io.observe(el);
});

/* ---------- Navigation: Farbe je nach Bereich, ein-/ausblenden ---------- */
const nav = $('[data-nav]');
const themed = $$('[data-theme]');
const mcta = $('[data-mcta]');
let lastY = 0;
function updateNav() {
  const y = scrollY;
  const probe = 36;
  const cur = themed.find((s) => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
  const th = cur ? cur.dataset.theme : 'dark';
  nav.classList.toggle('is-light', th === 'light');
  nav.classList.toggle('is-scrolled', y > 40);
  nav.classList.toggle('is-hidden', y > 500 && y > lastY + 4);
  if (y < lastY - 4 || y < 500) nav.classList.remove('is-hidden');
  lastY = y;
  if (mcta) {
    const k = $('#kontakt').getBoundingClientRect();
    mcta.classList.toggle('on', y > innerHeight * .9 && !(k.top < innerHeight && k.bottom > 0));
  }
}

/* ---------- Scroll-gekoppelte Effekte ---------- */
const stack = $('[data-stack]');
const steps = $('[data-progress]');
const tilt = $('[data-tilt]');
let scene = null;
function onScroll() {
  updateNav();
  const vh = innerHeight;
  if (hero) {
    const r = hero.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / (r.height * .62)));
    if (scene) scene.setProgress(p);
    if (stack) stack.style.setProperty('--p', p.toFixed(3));
  }
  if (steps) {
    const r = steps.getBoundingClientRect();
    const prog = Math.min(1, Math.max(0, (vh * .6 - r.top) / r.height));
    steps.style.setProperty('--prog', prog.toFixed(3));
    $$('.step', steps).forEach((s) => { const b = s.getBoundingClientRect(); s.classList.toggle('is-on', b.top < vh * .6); });
  }
  if (tilt && !reduced) {
    const r = tilt.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (r.top - vh * .12) / (vh * .7)));
    tilt.style.setProperty('--t', t.toFixed(3));
  }
  /* Beispiel-Website im Bildschirm mitscrollen lassen */
  if (tilt) {
    const fr = $('iframe', tilt);
    try {
      const doc = fr && fr.contentDocument && fr.contentDocument.scrollingElement;
      if (doc) {
        const r = tilt.getBoundingClientRect();
        const k = Math.min(1, Math.max(0, (vh * .35 - r.top) / (r.height * .9)));
        doc.scrollTop = k * (doc.scrollHeight - doc.clientHeight);
      }
    } catch (e) {}
  }
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
addEventListener('resize', () => { onScroll(); scene && scene.resize(); });

/* ---------- Maus-Parallaxe ---------- */
if (finePointer && !reduced) {
  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
    if (scene) scene.setPointer(x, y);
    if (stack) { stack.style.setProperty('--mx', x.toFixed(3)); stack.style.setProperty('--my', y.toFixed(3)); }
  }, { passive: true });

  /* Magnetische Buttons */
  $$('[data-magnetic]').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * .22, y = (e.clientY - r.top - r.height / 2) * .32;
      b.style.transform = `translate(${x}px,${y}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}

/* ---------- 3D-Szene nur, wo sie flüssig läuft ---------- */
function want3D() {
  if (reduced) return false;
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return false;
  return true;
}
async function boot3D() {
  const canvas = $('#gl');
  if (!canvas || !want3D()) return;
  const lite = innerWidth < 820 || (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4;
  try {
    const { createScene } = await import('./scene.js');
    scene = createScene(canvas, { lite });
    if (!scene) return;
    onScroll();
    const vis = new IntersectionObserver(([e]) => { e.isIntersecting && !document.hidden ? scene.start() : scene.stop(); });
    vis.observe(canvas);
    document.addEventListener('visibilitychange', () => { document.hidden ? scene.stop() : scene.start(); });
    scene.start();
    requestAnimationFrame(() => canvas.classList.add('ready'));
  } catch (err) { console.warn('3D deaktiviert:', err); }
}

/* ---------- Formular ---------- */
function initForm() {
  const form = $('#anfrage'), status = $('#f-status');
  $$('[data-paket]').forEach((a) => a.addEventListener('click', () => {
    const r = $(`input[name="paket"][value="${a.dataset.paket}"]`); if (r) r.checked = true;
  }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (d._gotcha) return;
    if (!d.name || !d.firma || !d.ort || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '') || !$('#f-ok').checked) {
      status.textContent = 'Bitte alle Pflichtfelder (*) korrekt ausfüllen und die Datenschutzerklärung bestätigen.'; return;
    }
    delete d._gotcha;
    const body = Object.entries(d).map(([k, v]) => `${k}: ${v}`).join('\n');
    if (CONFIG.formEndpoint) {
      try {
        const r = await fetch(CONFIG.formEndpoint, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
        if (!r.ok) throw new Error(r.status);
        form.reset(); status.textContent = 'Danke! Wir melden uns innert 1 Arbeitstag.'; return;
      } catch (err) { status.textContent = 'Senden fehlgeschlagen – Ihr E-Mail-Programm öffnet sich stattdessen.'; }
    }
    status.textContent = 'Ihr E-Mail-Programm öffnet sich mit der fertigen Anfrage. Bitte dort auf «Senden» klicken.';
    location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent('Anfrage Gratis-Entwurf: ' + d.firma)}&body=${encodeURIComponent(body)}`;
  });
}

/* ---------- Start ---------- */
$('#jahr').textContent = new Date().getFullYear();
initForm();
onScroll();
runLoader().then(() => {
  hero && hero.classList.add('is-in');
  if (document.readyState === 'complete') boot3D();
  else addEventListener('load', boot3D, { once: true });
});

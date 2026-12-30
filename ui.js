const $ = id => document.getElementById(id);
const fmt = n => new Intl.NumberFormat('id-ID').format(Math.round(n));
const pct = n => (n * 100).toFixed(1);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Theme ---
function initTheme() {
  const html = document.documentElement;
  const toggle = $('themeToggle');
  if (!toggle) return;
  const sun = toggle.querySelector('.icon-sun');
  const moon = toggle.querySelector('.icon-moon');
  function sync() {
    const dark = html.getAttribute('data-theme') === 'dark';
    if (sun) sun.style.display = dark ? 'none' : '';
    if (moon) moon.style.display = dark ? '' : 'none';
  }
  sync();
  toggle.addEventListener('click', () => {
    const dark = html.getAttribute('data-theme') === 'dark';
    if (dark) html.removeAttribute('data-theme');
    else html.setAttribute('data-theme', 'dark');
    localStorage.setItem('hp-theme', dark ? 'light' : 'dark');
    sync();
  });
}

// --- App Shell ---
function initShellCore() {
  const appsBtn = $('appsSwitcher');
  const appsDrop = $('appsDropdown');
  if (appsBtn && appsDrop) {
    appsBtn.addEventListener('click', e => { e.stopPropagation(); appsDrop.classList.toggle('open'); });
    document.addEventListener('click', () => appsDrop.classList.remove('open'));
  }
  const menuBtn = $('menuToggle');
  const drawer = $('drawer');
  const backdrop = $('drawerBackdrop');
  const closeBtn = $('drawerClose');
  function openDrawer() { drawer?.classList.add('open'); backdrop?.classList.add('open'); document.body.style.overflow = 'hidden'; }
  function closeDrawer() { drawer?.classList.remove('open'); backdrop?.classList.remove('open'); document.body.style.overflow = ''; }
  menuBtn?.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  const strip = $('betaStrip');
  const dismiss = $('betaDismiss');
  if (strip && sessionStorage.getItem('hp-beta-dismissed')) strip.classList.add('hidden');
  dismiss?.addEventListener('click', () => { strip?.classList.add('hidden'); sessionStorage.setItem('hp-beta-dismissed', '1'); });
}

function initShell() {
  initTheme();
  initShellCore();
  initSpotlight('.tool-card, .result-card, .form-card, .hero__preview');
  initReveals();
}

// --- Cursor Spotlight ---
function initSpotlight(selector) {
  if (reducedMotion) return;
  document.querySelectorAll(selector).forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--x', (e.clientX - r.left) + 'px');
      card.style.setProperty('--y', (e.clientY - r.top) + 'px');
    });
  });
}

// --- Custom Dropdown ---
function initCustomSelect(container, hiddenSelect, onChange) {
  if (!container || !hiddenSelect) return;
  const trigger = container.querySelector('.custom-select__trigger');
  const panel = container.querySelector('.custom-select__panel');
  const options = panel.querySelectorAll('.custom-select__option');

  function setValue(val) {
    hiddenSelect.value = val;
    options.forEach(opt => {
      const selected = opt.dataset.value === val;
      opt.setAttribute('aria-selected', selected);
      if (selected) trigger.textContent = opt.textContent;
    });
    close();
    if (onChange) onChange(val);
  }

  function open() {
    container.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');
    const active = panel.querySelector('[aria-selected="true"]');
    if (active) active.focus();
  }

  function close() {
    container.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', e => { e.stopPropagation(); container.classList.contains('open') ? close() : open(); });

  options.forEach(opt => {
    opt.addEventListener('click', e => { e.stopPropagation(); setValue(opt.dataset.value); });
  });

  trigger.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); open(); }
  });

  panel.addEventListener('keydown', e => {
    const focused = document.activeElement;
    const items = [...options];
    const idx = items.indexOf(focused);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(idx + 1, items.length - 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (idx <= 0) close(); else items[idx - 1].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (focused.dataset.value) setValue(focused.dataset.value); }
    else if (e.key === 'Escape') close();
  });

  document.addEventListener('click', () => close());

  options.forEach(opt => opt.setAttribute('tabindex', '0'));
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-haspopup', 'listbox');
  panel.setAttribute('role', 'listbox');
  options.forEach(opt => opt.setAttribute('role', 'option'));

  setValue(hiddenSelect.value);
}

// --- Animated Toggle ---
function initToggle(label, onChange) {
  if (!label) return;
  const input = label.querySelector('input[type="checkbox"]');
  if (!input) return;

  label.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.checked = !input.checked;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  label.setAttribute('role', 'switch');
  label.setAttribute('tabindex', '0');

  function sync() { label.setAttribute('aria-checked', input.checked); }
  sync();

  input.addEventListener('change', () => {
    sync();
    if (onChange) onChange(input.checked);
  });
}

// --- Number Tween ---
function tweenTo(el, target, duration) {
  if (!el) return;
  if (reducedMotion) { el.textContent = 'Rp ' + fmt(target); el.dataset.current = target; return; }
  duration = duration || 280;
  const from = parseInt(el.dataset.current) || 0;
  if (el._raf) cancelAnimationFrame(el._raf);
  el.dataset.current = target;
  const start = performance.now();
  const diff = target - from;
  (function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = 'Rp ' + fmt(from + diff * eased);
    if (t < 1) el._raf = requestAnimationFrame(frame);
  })(performance.now());
}

// --- Rupiah Input ---
function setupRupiahInput(input) {
  if (!input) return;
  input.addEventListener('input', () => {
    const raw = input.value.replace(/\D/g, '');
    const num = parseInt(raw) || 0;
    input.dataset.raw = num;
    if (!num) { input.value = ''; return; }
    const formatted = fmt(num);
    const cur = input.selectionStart;
    const prev = input.value.length;
    input.value = formatted;
    const d = formatted.length - prev;
    input.setSelectionRange(cur + d, cur + d);
  });
}

function getRaw(id) {
  const el = $(id);
  return parseInt(el?.dataset?.raw) || parseInt(el?.value?.replace(/\D/g, '')) || 0;
}

function setRupiahValue(input, num) {
  if (!input) return;
  if (typeof input === 'string') input = $(input);
  if (!input) return;
  input.value = fmt(num);
  input.dataset.raw = num;
}

// --- SVG Donut ---
function renderDonut(container, segments) {
  if (!container) return;
  const r = 55;
  const circ = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0);

  let svg = '<svg class="donut-chart" viewBox="0 0 140 140">';
  let offset = 0;
  const gap = 0.02;

  segments.forEach(seg => {
    const fraction = total > 0 ? seg.value / total : 0;
    const dash = Math.max(0, fraction - gap) * circ;
    const space = circ - dash;
    svg += '<circle cx="70" cy="70" r="' + r + '" stroke="' + seg.color + '" stroke-dasharray="' + dash + ' ' + space + '" stroke-dashoffset="' + (-offset * circ) + '" />';
    offset += fraction;
  });

  svg += '</svg>';

  let legend = '<div class="donut-legend">';
  segments.forEach(seg => {
    legend += '<div class="donut-legend__item"><span class="donut-legend__dot" style="background:' + seg.color + '"></span><span>' + seg.label + '</span><span class="donut-legend__value">' + seg.display + '</span></div>';
  });
  legend += '</div>';

  container.innerHTML = '<div class="donut-container">' + svg + legend + '</div>';
}

// --- IntersectionObserver Reveal ---
function initReveals() {
  const els = document.querySelectorAll('.reveal, .reveal--init');
  if (!els.length) return;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    els.forEach(el => el.classList.add('visible'));
    return;
  }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
  setTimeout(() => els.forEach(el => el.classList.add('visible')), 800);
}

export {
  $, fmt, pct, reducedMotion,
  initTheme, initShell, initSpotlight,
  initCustomSelect, initToggle,
  tweenTo, setupRupiahInput, getRaw, setRupiahValue,
  renderDonut, initReveals
};

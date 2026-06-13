import './styles.css';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Flip } from 'gsap/Flip';
import barba from '@barba/core';
import { getSession, saveSession, signOut, demoUser, SITUACIONES } from './auth.js';
import { CLIENTES } from './fixtures.js';
import { computeTax, retencionRecibo, LIMITE_4TA } from './tax.js';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, DrawSVGPlugin, Flip);

// Ease de la marca: arranque decidido y frenado suave, como manecilla de reloj
CustomEase.create('suma', '0.7,0,0.18,1');

// Lenis sincronizado con el ticker de GSAP (base de todo el stack)
const lenis = new Lenis({ autoRaf: false, lerp: 0.1 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

// Recalibrar los disparadores ante CUALQUIER cambio de altura del documento
// (la fuente que carga tarde, reflujos, cambio de página). Sin esto, en la
// primera carga los reveals disparaban en posiciones viejas y había que subir
// para verlos aparecer. Coalescemos en un rAF para no recalcular de más.
let _syncRaf;
function syncScroll() {
  cancelAnimationFrame(_syncRaf);
  _syncRaf = requestAnimationFrame(() => {
    lenis.resize();
    ScrollTrigger.refresh();
  });
}
new ResizeObserver(syncScroll).observe(document.body);
window.addEventListener('load', syncScroll);

const fmt = new Intl.NumberFormat('es-PE');

// Contador que "suma" hasta data-target, respetando data-prefix / data-suffix.
function countUp(el, extra = {}) {
  const counter = { v: 0 };
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  return gsap.to(counter, {
    v: Number(el.dataset.target),
    duration: 2,
    ease: 'power2.out',
    snap: { v: 1 },
    onUpdate: () => (el.textContent = prefix + fmt.format(counter.v) + suffix),
    ...extra,
  });
}

/* ---------- Registro demostrable (servicios / clientes / recibos) ----------
 * Hace que el MVP sea explicable: los botones "Agregar" abren un formulario y
 * crean filas reales (con Flip), mostrando todos los estados posibles.
 */

const ESTADO_CLASS = {
  Facturado: 'is-ok',
  Emitido: 'is-ok',
  Declarada: 'is-ok',
  'Por facturar': 'is-wait',
  Borrador: 'is-wait',
  'En proceso': 'is-warn',
  'Por declarar': 'is-warn',
  'No facturado': 'is-danger',
};
const money = (n) => 'S/ ' + fmt.format(Number(n) || 0);
const tagHTML = (estado) => `<span class="tag ${ESTADO_CLASS[estado] || 'is-wait'}">${estado}</span>`;

// Cliente activo del panel (lo fija renderPanel). Permite que los formularios de
// servicios/recibos ofrezcan los clientes YA registrados y deriven su retención.
let panelClient = null;
const TIPO_LABEL = { empresa: 'Empresa · retiene 8 %', persona: 'Persona · no retiene' };
const clienteTipo = (nombre) => panelClient?.clientes.find((c) => c.nombre === nombre)?.tipo || 'persona';
const clienteNombres = () => (panelClient?.clientes || []).map((c) => c.nombre);

// Pasa la fecha del <input type="date"> (YYYY-MM-DD) al formato corto de la tabla.
const fmtFecha = (s) => {
  if (!s) return '—';
  const p = String(s).split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}` : s;
};

// Medidor en vivo del monto: lo posiciona frente al umbral de retención (S/ 1,500),
// que cae a la mitad de la barra. Cruza el hito → cambia de tono (sin → con retención).
function montoMeter(v) {
  const m = Number(v.monto) || 0;
  const tipo = clienteTipo(v.cliente);
  const max = 3000;
  const retiene = tipo === 'empresa' && m > 1500;
  let label;
  if (!m) label = 'Ingresa el monto: te indico si la SUNAT exige retención.';
  else if (m <= 1500) label = `${money(m)} · por debajo de S/ 1,500 → sin retención.`;
  else if (tipo === 'empresa') label = `${money(m)} · supera S/ 1,500 → retención 8 % = ${money(Math.round(m * 0.08))}.`;
  else label = `${money(m)} · ${v.cliente} es persona natural → sin retención.`;
  return { pct: Math.min(100, (m / max) * 100), tickPct: (1500 / max) * 100, tone: retiene ? 'warn' : 'ok', label };
}

const ADDERS = {
  servicio: {
    title: 'Registrar servicio',
    target: '.view[data-view="servicios"] tbody',
    fields: [
      { name: 'fecha', label: 'Fecha', type: 'date', value: '2026-06-13' },
      { name: 'cliente', label: 'Cliente', type: 'select', optionsFrom: clienteNombres, required: true },
      { name: 'desc', label: 'Descripción', type: 'text', placeholder: 'Servicio prestado', required: true },
      { name: 'monto', label: 'Monto (S/)', type: 'number', placeholder: '0', required: true },
      { name: 'estado', label: 'Estado', type: 'select', options: ['Por facturar', 'Facturado', 'En proceso', 'No facturado'] },
    ],
    cells: (v) => [fmtFecha(v.fecha), v.cliente, v.desc, money(v.monto), tagHTML(v.estado)],
    meter: montoMeter,
    done: 'Servicio registrado',
    recalc: true,
  },
  cliente: {
    title: 'Nuevo cliente',
    target: '.view[data-view="clientes"] tbody',
    fields: [
      { name: 'nombre', label: 'Cliente', type: 'text', placeholder: 'Razón social o nombre', required: true },
      { name: 'doc', label: 'RUC / DNI', type: 'text', placeholder: '20XXXXXXXXX', required: true },
      { name: 'tipo', label: 'Tipo', type: 'select', options: [TIPO_LABEL.empresa, TIPO_LABEL.persona] },
      { name: 'facturado', label: 'Facturado estimado al año (S/)', type: 'number', placeholder: '0' },
    ],
    cells: (v) => [v.nombre, v.doc, v.tipo, money(v.facturado)],
    // Al registrar el cliente, queda disponible para elegirlo en Servicios/Recibos.
    onAdd: (v) =>
      panelClient?.clientes.push({
        nombre: v.nombre,
        doc: v.doc,
        tipo: v.tipo && v.tipo.startsWith('Empresa') ? 'empresa' : 'persona',
        facturadoAnio: Number(v.facturado) || 0,
      }),
    hint: (v) =>
      v.tipo && v.tipo.startsWith('Empresa')
        ? 'Las empresas te retienen el 8 % en cada recibo mayor a S/ 1,500.'
        : 'Las personas naturales no retienen: ese ingreso lo declaras tú.',
    done: 'Cliente agregado',
  },
  recibo: {
    title: 'Emitir Recibo por Honorarios',
    target: '.view[data-view="recibos"] tbody',
    fields: [
      { name: 'fecha', label: 'Fecha', type: 'date', value: '2026-06-13' },
      { name: 'cliente', label: 'Cliente', type: 'select', optionsFrom: clienteNombres, required: true },
      { name: 'monto', label: 'Monto (S/)', type: 'number', placeholder: '0', required: true },
    ],
    cells: (v) => {
      const m = Number(v.monto) || 0;
      const ret = clienteTipo(v.cliente) === 'empresa' && m > 1500 ? Math.round(m * 0.08) : 0;
      return ['—', fmtFecha(v.fecha), v.cliente, money(m), ret ? money(ret) : '—', tagHTML('Emitido')];
    },
    meter: montoMeter,
    done: 'Recibo emitido',
  },
};

function fieldHTML(f) {
  let control;
  if (f.type === 'select') {
    const opts = typeof f.optionsFrom === 'function' ? f.optionsFrom() : f.options || [];
    control = `<select name="${f.name}"${f.required ? ' required' : ''}>${opts
      .map((o) => `<option${f.value === o ? ' selected' : ''}>${o}</option>`)
      .join('')}</select>`;
  } else {
    control = `<input name="${f.name}" type="${f.type}" placeholder="${f.placeholder || ''}"${
      f.required ? ' required' : ''
    }${f.value != null && f.value !== '' ? ` value="${f.value}"` : ''} />`;
  }
  return `<label class="field-row"><span>${f.label}</span>${control}</label>`;
}

function recalcServicios(container) {
  let total = 0;
  container.querySelectorAll('.view[data-view="servicios"] tbody tr').forEach((r) => {
    if (r.querySelector('.tag')?.classList.contains('is-ok')) {
      total += Number((r.children[3]?.textContent || '').replace(/[^\d]/g, '')) || 0;
    }
  });
  const foot = container.querySelector('.view[data-view="servicios"] tfoot td:last-child');
  if (foot) foot.textContent = money(total);
}

/* ---------- Modal genérico (formularios), modal de documento y toast ----------
 * setupAdders devuelve helpers reutilizables: `openForm` (promesa con los valores
 * o null), `openDoc` (constancia) y `toast`. Así Declaraciones reutiliza el mismo
 * modal sin duplicar lógica.
 */
function setupAdders(container) {
  const modal = container.querySelector('.modal');
  const card = modal.querySelector('.modal-card');
  const form = modal.querySelector('.modal-form');
  const titleEl = modal.querySelector('.modal-title');
  const toastEl = container.querySelector('.toast');

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    gsap.killTweensOf(toastEl);
    gsap.fromTo(toastEl, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.3 });
    gsap.to(toastEl, { autoAlpha: 0, y: 14, delay: 2.4, duration: 0.4, onComplete: () => (toastEl.hidden = true) });
  }

  // --- Formulario en modal: resuelve con los valores capturados, o null si se cierra ---
  let resolver = null;
  function openForm(cfg, prefill = {}) {
    return new Promise((resolve) => {
      resolver = resolve;
      titleEl.textContent = cfg.title;
      form.innerHTML =
        cfg.fields
          .map((f) => fieldHTML({ ...f, value: prefill[f.name] != null ? prefill[f.name] : f.value }))
          .join('') +
        (cfg.meter
          ? '<div class="modal-meter"><div class="meter-track"><span class="meter-tick"></span><div class="meter-fill"></div></div><p class="meter-label"></p></div>'
          : '') +
        (cfg.hint ? '<p class="modal-hint"></p>' : '') +
        '<div class="modal-actions"><button type="button" class="cta cta--sm" data-close>Cancelar</button><button type="submit" class="btn-add">Guardar</button></div>';
      if (cfg.hint) {
        const hintEl = form.querySelector('.modal-hint');
        const update = () => (hintEl.textContent = cfg.hint(Object.fromEntries(new FormData(form).entries())));
        form.addEventListener('input', update);
        form.addEventListener('change', update);
        update();
      }
      if (cfg.meter) {
        const fill = form.querySelector('.meter-fill');
        const tick = form.querySelector('.meter-tick');
        const labelEl = form.querySelector('.meter-label');
        const update = () => {
          const mt = cfg.meter(Object.fromEntries(new FormData(form).entries()));
          fill.style.width = mt.pct + '%';
          fill.className = 'meter-fill ' + (mt.tone === 'warn' ? 'is-warn' : 'is-ok');
          tick.style.left = mt.tickPct + '%';
          labelEl.textContent = mt.label;
        };
        form.addEventListener('input', update);
        form.addEventListener('change', update);
        update();
      }
      modal.hidden = false;
      gsap
        .timeline()
        .fromTo(modal, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 })
        .fromTo(card, { y: 26, scale: 0.96, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.5)' }, '<')
        .from(form.querySelectorAll('.field-row'), { autoAlpha: 0, y: 10, stagger: 0.05 }, '<0.1');
      form.querySelector('input, select')?.focus();
    });
  }

  function closeForm(value = null) {
    gsap.to(card, { y: 16, scale: 0.97, autoAlpha: 0, duration: 0.2, ease: 'power2.in' });
    gsap.to(modal, { autoAlpha: 0, duration: 0.25, onComplete: () => (modal.hidden = true) });
    const r = resolver;
    resolver = null;
    if (r) r(value);
  }

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeForm(null);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    closeForm(Object.fromEntries(new FormData(form).entries()));
  });

  // --- Botones "Agregar" de las tablas (servicios / clientes / recibos) ---
  function insertRow(cfg, data) {
    const tbody = container.querySelector(cfg.target);
    const state = Flip.getState(tbody.querySelectorAll('tr'));
    const tr = document.createElement('tr');
    tr.innerHTML = cfg.cells(data).map((c) => `<td>${c}</td>`).join('');
    tbody.insertBefore(tr, tbody.firstChild);
    Flip.from(state, { duration: 0.5, ease: 'power2.out' });
    gsap.from(tr, { autoAlpha: 0, duration: 0.5, ease: 'power2.out' });
    if (cfg.recalc) recalcServicios(container);
  }
  container.querySelectorAll('[data-add]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const cfg = ADDERS[btn.dataset.add];
      const data = await openForm(cfg);
      if (!data) return;
      cfg.onAdd?.(data);
      insertRow(cfg, data);
      toast(cfg.done);
    })
  );

  // --- Modal del documento (constancia de declaración) ---
  const docmodal = container.querySelector('.docmodal');
  const docCard = docmodal.querySelector('.doc-card');
  const docPaper = docmodal.querySelector('.doc-paper');
  let pending = null; // { fullDoc, filename }

  function openDoc({ html, fullDoc, filename }) {
    docPaper.innerHTML = html;
    pending = { fullDoc, filename };
    docmodal.hidden = false;
    gsap
      .timeline()
      .fromTo(docmodal, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 })
      .fromTo(docCard, { y: 26, scale: 0.97, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.4)' }, '<');
  }
  function closeDoc() {
    gsap.to(docCard, { y: 16, scale: 0.97, autoAlpha: 0, duration: 0.2, ease: 'power2.in' });
    gsap.to(docmodal, { autoAlpha: 0, duration: 0.25, onComplete: () => (docmodal.hidden = true) });
  }
  docmodal.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeDoc();
  });
  docmodal.querySelector('[data-doc-download]').addEventListener('click', () => {
    if (!pending) return;
    const url = URL.createObjectURL(new Blob([pending.fullDoc], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = pending.filename;
    a.click();
    URL.revokeObjectURL(url);
    toast('Constancia descargada');
  });
  docmodal.querySelector('[data-doc-print]').addEventListener('click', () => {
    if (!pending) return;
    const w = window.open('', '_blank');
    if (!w) {
      toast('Permite las ventanas emergentes para imprimir');
      return;
    }
    w.document.write(pending.fullDoc);
    w.document.close();
    w.focus();
    w.print();
  });

  function onKey(e) {
    if (e.key !== 'Escape') return;
    if (!docmodal.hidden) closeDoc();
    else if (!modal.hidden) closeForm(null);
  }
  document.addEventListener('keydown', onKey);

  return { openForm, openDoc, toast, cleanup: () => document.removeEventListener('keydown', onKey) };
}

// Cada página puede registrar limpieza (tickers, listeners, matchMedia);
// se ejecuta en el leave de toda transición.
let pageCleanup = null;
function runCleanup() {
  pageCleanup?.();
  pageCleanup = null;
}

/* ---------- Nav: estado de sesión ---------- */

const navAuth = document.querySelector('.nav-auth');

function refreshNav() {
  if (!navAuth) return;
  const session = getSession();
  if (session) {
    navAuth.innerHTML = `<span class="nav-chip">${session.initial}</span>Salir`;
    navAuth.dataset.logged = 'true';
  } else {
    navAuth.textContent = 'Iniciar sesión';
    delete navAuth.dataset.logged;
  }
}

navAuth?.addEventListener('click', () => {
  // "Salir" navega a /login.html; antes de irse, cierra la sesión
  if (getSession()) signOut();
});

/* ---------- Home ---------- */

function initHome(container) {
  const q = gsap.utils.selector(container);

  // Hero: el reloj se dibuja, luego la marca "se suma" letra por letra
  const intro = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.8 } });
  intro
    .addLabel('reloj')
    .fromTo(
      q('.logo-clock .lc-face'),
      { drawSVG: 0 },
      { drawSVG: '0% 100%', duration: 1, ease: 'power2.inOut' },
      'reloj'
    )
    .from(q('.lc-tick'), { scale: 0, transformOrigin: '50% 50%', stagger: 0.06 }, 'reloj+=0.5')
    .from(
      q('.lc-hand--min'),
      { rotation: -200, svgOrigin: '50 50', ease: 'back.out(1.4)', duration: 1 },
      'reloj+=0.6'
    )
    .from(
      q('.lc-hand--hour'),
      { rotation: -120, svgOrigin: '50 50', ease: 'back.out(1.4)', duration: 1 },
      '<0.1'
    )
    .from(q('.lc-slice'), { scale: 0, svgOrigin: '50 50', ease: 'back.out(2)' }, '>-0.3')
    .from(q('.lc-plus'), { scale: 0, autoAlpha: 0, svgOrigin: '60 27', ease: 'back.out(3)' }, '<0.2')
    .addLabel('marca', '>-0.4')
    .from(q('.hero-kicker'), { autoAlpha: 0, y: -10 }, 'marca')
    .from(q('.hero-title .ch'), { yPercent: 120, autoAlpha: 0, stagger: 0.06 }, 'marca')
    .from(q('.hero-tag'), { autoAlpha: 0, y: 20 }, '<0.4')
    .from(q('.hero .cta'), { autoAlpha: 0, y: 20 }, '<0.15');

  // Beneficios: aparecen por lotes y el icono se "dibuja" al entrar (DrawSVG)
  gsap.set(q('.benefit'), { autoAlpha: 0, y: 30 });
  ScrollTrigger.batch(q('.benefit'), {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.12, overwrite: true });
      batch.forEach((card) =>
        gsap.fromTo(
          card.querySelectorAll('.benefit-ico circle, .benefit-ico path'),
          { drawSVG: 0 },
          { drawSVG: '0% 100%', duration: 0.9, ease: 'power2.inOut', stagger: 0.1 }
        )
      );
    },
  });

  // Línea de tiempo que se dibuja con el scroll (scrub)
  gsap.fromTo(
    q('.tl-line'),
    { scaleY: 0 },
    {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: q('.tl')[0],
        start: 'top 75%',
        end: 'bottom 75%',
        scrub: true,
      },
    }
  );

  // Hitos que aparecen por lotes
  gsap.set(q('.milestone'), { autoAlpha: 0, y: 30 });
  ScrollTrigger.batch(q('.milestone'), {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.12, overwrite: true }),
  });

  // Bajas, el tiempo avanza: la manecilla gira atada al scroll
  gsap.to(q('.mini-min'), {
    rotation: 360,
    svgOrigin: '30 30',
    ease: 'none',
    scrollTrigger: {
      trigger: container.querySelector('.historia'),
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
    },
  });
}

/* ---------- Nosotros ---------- */

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words
    .map((w) => `<span class="w"><span class="wi">${w}</span></span>`)
    .join(' ');
}

function initNosotros(container) {
  const q = gsap.utils.selector(container);

  const manifesto = container.querySelector('.manifesto');
  splitWords(manifesto);
  gsap.from(q('.manifesto .wi'), {
    yPercent: 110,
    stagger: 0.04,
    duration: 0.7,
    ease: 'power3.out',
    delay: 0.2,
  });

  gsap.set(q('.valor'), { autoAlpha: 0, y: 30 });
  ScrollTrigger.batch(q('.valor'), {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.15, overwrite: true }),
  });
}

/* ---------- Login ---------- */

function initLogin(container) {
  const q = gsap.utils.selector(container);
  const clock = container.querySelector('.login-clock');
  const card = container.querySelector('.login-card');
  const stage = container.querySelector('.login-stage');
  const btn = container.querySelector('.g-btn');
  const chooser = container.querySelector('.chooser');

  // Evitar destello mientras esperamos las fuentes (SplitText mide el texto)
  gsap.set([stage, card], { autoAlpha: 0 });
  document.fonts.ready.then(() => {
    gsap.set([stage, card], { autoAlpha: 1 });
    const title = SplitText.create(q('.login-title'), { type: 'words,chars', mask: 'chars' });

    gsap
      .timeline({ defaults: { ease: 'suma', duration: 0.7 } })
      .fromTo(
        q('.login-clock .lc-face'),
        { drawSVG: 0 },
        { drawSVG: '0% 100%', duration: 0.9, ease: 'power2.inOut' }
      )
      .from(q('.lc-tick'), { scale: 0, transformOrigin: '50% 50%', stagger: 0.05 }, '-=0.4')
      .from(q('.lc-hand'), { scaleY: 0, svgOrigin: '50 50', stagger: 0.1 }, '<')
      .from(q('.lc-slice'), { scale: 0, svgOrigin: '50 50', ease: 'back.out(2)' }, '<0.2')
      .from(q('.lc-plus'), { autoAlpha: 0, scale: 0, svgOrigin: '60 27', ease: 'back.out(3)' }, '<0.15')
      .from(title.chars, { yPercent: 120, stagger: 0.025 }, '-=0.3')
      .from(q('.login-sub'), { autoAlpha: 0, y: 16 }, '-=0.35')
      .from(btn, { autoAlpha: 0, y: 20, scale: 0.92, ease: 'back.out(1.8)' }, '-=0.25')
      .from(q('.login-note'), { autoAlpha: 0 }, '<0.2')
      .from(q('.login-hint'), { autoAlpha: 0, y: 10 }, '<');
  });

  // Interactividad de cursor: solo puntero fino y sin movimiento reducido
  const mm = gsap.matchMedia();
  mm.add(
    {
      fine: '(pointer: fine)',
      noMotion: '(prefers-reduced-motion: reduce)',
    },
    (ctx) => {
      const { fine, noMotion } = ctx.conditions;
      if (!fine || noMotion) return;

      // Las manecillas persiguen al cursor (la de hora, con pereza)
      const minHand = container.querySelector('.lc-hand--min');
      const hourHand = container.querySelector('.lc-hand--hour');
      gsap.set([minHand, hourHand], { svgOrigin: '50 50' });
      const minTo = gsap.quickTo(minHand, 'rotation', { duration: 0.45, ease: 'power3' });
      const hourTo = gsap.quickTo(hourHand, 'rotation', { duration: 1.1, ease: 'power3' });

      // Cursor → inclinación 3D de la tarjeta: mapRange + clamp encadenados
      const tiltY = gsap.utils.pipe(
        gsap.utils.mapRange(0, window.innerWidth, -8, 8),
        gsap.utils.clamp(-8, 8)
      );
      const tiltX = gsap.utils.pipe(
        gsap.utils.mapRange(0, window.innerHeight, 6, -6),
        gsap.utils.clamp(-6, 6)
      );
      gsap.set(card, { transformPerspective: 900 });
      const rotYTo = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power2' });
      const rotXTo = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power2' });

      let acc = 0; // ángulo acumulado: la manecilla nunca da la vuelta larga
      const onMove = (e) => {
        const r = clock.getBoundingClientRect();
        const angle =
          (Math.atan2(e.clientX - (r.left + r.width / 2), r.top + r.height / 2 - e.clientY) *
            180) /
          Math.PI;
        acc += ((angle - acc + 540) % 360) - 180;
        minTo(acc);
        hourTo(acc * 0.92);
        rotYTo(tiltY(e.clientX));
        rotXTo(tiltX(e.clientY));
      };
      window.addEventListener('pointermove', onMove);

      // Botón magnético
      const magX = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3' });
      const magY = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3' });
      const pull = gsap.utils.clamp(-10, 10);
      const onBtnMove = (e) => {
        const b = btn.getBoundingClientRect();
        magX(pull((e.clientX - (b.left + b.width / 2)) * 0.35));
        magY(pull((e.clientY - (b.top + b.height / 2)) * 0.35));
      };
      btn.addEventListener('pointermove', onBtnMove);
      btn.addEventListener('pointerleave', () => {
        magX(0);
        magY(0);
      });

      return () => window.removeEventListener('pointermove', onMove);
    }
  );
  pageCleanup = () => mm.revert();

  // Flujo de "auth": botón → popup simulado → check → iris hacia /panel
  btn.addEventListener(
    'click',
    () => {
      btn.disabled = true;
      btn.classList.add('is-loading');
      const spin = btn.querySelector('.g-spin');
      gsap.set(spin, { display: 'block' });
      const spinTween = gsap.to(spin, { rotation: 360, duration: 0.8, repeat: -1, ease: 'none' });
      gsap.to(btn.querySelector('.g-label'), { autoAlpha: 0.35, duration: 0.3 });

      gsap.fromTo(
        chooser,
        { display: 'flex', autoAlpha: 0, y: 24, scale: 0.85 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.6)', delay: 0.4 }
      );

      chooser.querySelector('.account').addEventListener(
        'click',
        async () => {
          saveSession(demoUser);
          // Cada inicio de sesión arranca en Cliente Uno; el selector del panel
          // cambia luego a los demás clientes de muestra durante la demo.
          localStorage.removeItem('sumtime:demo');
          refreshNav();
          spinTween.kill();

          const ok = gsap.timeline({ defaults: { ease: 'suma' } });
          ok.to(chooser, { autoAlpha: 0, y: 12, scale: 0.9, duration: 0.35 })
            .set(chooser, { display: 'none' })
            .set(spin, { display: 'none' })
            .to(btn.querySelector('.g-label'), { autoAlpha: 0, duration: 0.2 }, '<')
            .set(btn.querySelector('.g-check'), { display: 'block' })
            .fromTo(
              btn.querySelector('.g-check polyline'),
              { drawSVG: 0 },
              { drawSVG: '0% 100%', duration: 0.5, ease: 'power2.out' }
            )
            .to(btn, { scale: 1.06, duration: 0.16, yoyo: true, repeat: 1 }, '<');
          await ok;

          await expandIris(btn);
          barba.go('/panel.html');
        },
        { once: true }
      );
    },
    { once: true }
  );
}

/* ---------- Panel: render desde datos (fixtures + motor tributario) ----------
 * El panel no tiene cifras escritas a mano: cada vista se construye con los datos
 * del cliente (src/fixtures.js) pasados por el motor (src/tax.js). Cambiar de
 * cliente de muestra = volver a renderizar con los mismos generadores de copy.
 */

const SIT_EXPLICA = {
  A: 'Como independiente de 4ta pura, vigilamos tu límite anual y te avisamos si te conviene suspender retenciones.',
  B: 'Con tu suspensión vigente, controlamos que sigas por debajo del límite para no perder el beneficio.',
  C: 'Al ser mixto 4ta + 5ta, sumamos tus rentas de planilla al calcular tu regularización anual.',
};

// Semáforo del Resumen: estado + explicación, derivados del cálculo.
function semaforoCopy(d) {
  if (!d.declaraMes) {
    return {
      tone: 'ok',
      label: 'no te toca pagar.',
      detalle: `Las retenciones de tus recibos (${money(d.retencionMes)}) ya cubren tu impuesto del mes —el 8 % de ${money(d.ingresoMes)}—, así que no pagas nada adicional.`,
    };
  }
  if (d.sobreLimite) {
    return {
      tone: 'warn',
      label: 'te toca declarar y pagar.',
      detalle: `Superaste el límite anual de 4ta (${money(LIMITE_4TA)}), así que este mes haces un pago a cuenta: el 8 % de ${money(d.ingresoMes)} es ${money(d.impuestoMes)} y ya te retuvieron ${money(d.retencionMes)}, por lo que pagas la diferencia: ${money(d.saldoMes)}.`,
    };
  }
  return {
    tone: 'warn',
    label: 'te toca pagar.',
    detalle: `El 8 % de tus ${money(d.ingresoMes)} es ${money(d.impuestoMes)} y solo te retuvieron ${money(d.retencionMes)}, así que pagas la diferencia: ${money(d.saldoMes)}.`,
  };
}

// Mensaje del asistente en el Resumen (suspensión vs. pago del mes).
function asistenteResumen(client, d) {
  if (d.declaraMes) {
    return `Este mes pagas ${money(d.saldoMes)}. Te dejo listo tu Formulario Virtual 616 y el NPS para pagar en el banco. Tu RUC termina en ${client.rucTermina} → vence el ${client.venceJulio}.`;
  }
  if (d.sugerirSuspension) {
    return `Proyectas cerrar el año cerca de ${money(d.proyeccionAnio)}, por debajo del límite de ${money(LIMITE_4TA)}. Te conviene tramitar la suspensión de retenciones (Formulario 1609): dejarían de retenerte el 8 % en cada recibo.`;
  }
  return `Vamos vigilando tu límite anual de ${money(LIMITE_4TA)}. Te aviso en cuanto haya algo que hacer.`;
}

// Copy de la vista Declaración (estado + detalle + caja del asistente).
function declaracionCopy(client, d) {
  if (d.declaraMes && d.sobreLimite) {
    return {
      estado: `Junio: te toca declarar y pagar ${money(d.saldoMes)}.`,
      detalle: `Superaste el límite anual de 4ta categoría (${money(LIMITE_4TA)}). Desde ahora haces pagos a cuenta. Esto es lo que llevas acumulado:`,
      asisTag: 'Tu pago de este mes',
      asisMsg: `El impuesto del mes es ${money(d.impuestoMes)} (8 % de ${money(d.ingresoMes)}); ya te retuvieron ${money(d.retencionMes)}. Pagas <strong>${money(d.saldoMes)}</strong> con el Formulario Virtual 616 y el NPS. Tu RUC termina en ${client.rucTermina}: vence el ${client.venceJulio}.`,
    };
  }
  return {
    estado: 'Junio: no declaras este mes.',
    detalle: 'Aún estás lejos del límite anual de 4ta categoría. Esto es lo que llevas acumulado de tu tope:',
    asisTag: 'Proyección a diciembre',
    asisMsg: `A tu ritmo actual cerrarías el año cerca de <strong>${money(d.proyeccionAnio)}</strong>, por debajo del límite. Si se mantiene así, no te tocará declarar este año${d.sugerirSuspension ? ' y te conviene la suspensión (Formulario 1609)' : ''}. Si tus ingresos suben, te avisaré a tiempo y generaré tu NPS.`,
  };
}

// Constancia de declaración (Formulario Virtual 616). Documento autocontenido
// (lleva su propio <style>) para previsualizar en el modal y descargar/imprimir.
function constanciaMarkup(c) {
  const seed = (c.ruc + c.periodo).split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const orden = '760-' + String(10000 + (seed % 89999));
  const nps = String(seed).padStart(12, '0').slice(0, 12);
  const fecha = '13/06/2026 10:42';
  return `
  <div class="cst">
    <style>
      .cst{font-family:Arial,Helvetica,sans-serif;color:#0a0a0a;background:#fff;max-width:640px;margin:0 auto;border:1px solid #d6dae2;border-radius:8px;overflow:hidden}
      .cst-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:18px 22px;border-bottom:3px solid #0a0a0a}
      .cst-brand{font-weight:800;letter-spacing:.04em;font-size:18px}
      .cst-brand em{font-style:normal;font-weight:300}
      .cst-meta{text-align:right;font-size:11px;color:#555;line-height:1.5}
      .cst-title{padding:16px 22px 2px;font-size:15px;font-weight:700}
      .cst-sub{padding:0 22px 12px;font-size:12px;color:#555}
      .cst-grid{padding:6px 22px;display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;font-size:12.5px}
      .cst-grid span{color:#555}
      .cst-table{margin:14px 22px;border:1px solid #e2e5ea;border-radius:6px;border-collapse:separate;font-size:12.5px;width:calc(100% - 44px)}
      .cst-table td{padding:9px 12px;border-bottom:1px solid #eef0f3}
      .cst-table tr:last-child td{border-bottom:none}
      .cst-table td:last-child{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
      .cst-total td{background:#f5f7fa;font-weight:800}
      .cst-state{margin:0 22px 12px;display:inline-block;background:#0a7d49;color:#fff;font-size:11px;font-weight:700;letter-spacing:.05em;padding:5px 12px;border-radius:999px;text-transform:uppercase}
      .cst-foot{padding:12px 22px 18px;font-size:10.5px;color:#777;border-top:1px solid #eef0f3;line-height:1.5}
    </style>
    <div class="cst-h">
      <div>
        <div class="cst-brand">SUM<em>TIME</em></div>
        <div style="font-size:11px;color:#555;margin-top:2px">Constancia de presentación</div>
      </div>
      <div class="cst-meta">N.º de orden<br><strong>${orden}</strong><br>${fecha}</div>
    </div>
    <div class="cst-title">Formulario Virtual N.º 616 — Trabajadores Independientes</div>
    <div class="cst-sub">Pago a cuenta del Impuesto a la Renta de Cuarta Categoría</div>
    <div class="cst-grid">
      <div><span>Contribuyente</span><br><strong>${c.nombre}</strong></div>
      <div><span>RUC</span><br><strong>${c.ruc}</strong></div>
      <div><span>Periodo tributario</span><br><strong>${c.periodo}</strong></div>
      <div><span>N.º de Pago SUNAT (NPS)</span><br><strong>${nps}</strong></div>
    </div>
    <table class="cst-table">
      <tr><td>Base imponible (ingresos del periodo)</td><td>${money(c.base)}</td></tr>
      <tr><td>Impuesto (8 %)</td><td>${money(c.impuesto)}</td></tr>
      <tr><td>Retenciones del periodo</td><td>− ${money(c.retenido)}</td></tr>
      <tr class="cst-total"><td>Importe a pagar</td><td>${money(c.pagar)}</td></tr>
    </table>
    <div class="cst-state">Presentado</div>
    <div class="cst-foot">Documento de demostración generado por SumTime. No es un comprobante oficial de la SUNAT; en producción, este PDF lo emite SUNAT Operaciones en Línea tras la presentación del Formulario 616.</div>
  </div>`;
}

// Pinta todas las vistas del panel desde el cliente activo. Devuelve lo derivado
// (para animar contadores y barra). Conserva las clases que usan las animaciones.
function renderPanel(container, client) {
  const d = computeTax(client);
  panelClient = client; // lo usan los formularios (clientes para elegir, retención)
  const one = (sel) => container.querySelector(sel);
  const all = (sel) => container.querySelectorAll(sel);

  // Identidad (cabecera + barra lateral)
  all('.user-name').forEach((el) => (el.textContent = client.nombre));
  const chip = one('.sb-chip');
  if (chip) chip.textContent = client.initial;

  // Píldora de estado en la cabecera
  const status = one('.ws-status');
  status.classList.toggle('is-warn', d.declaraMes);
  status.querySelector('span:last-child').textContent = d.declaraMes ? 'Te toca declarar' : 'Al día';
  status.title = d.declaraMes
    ? 'Este mes te toca declarar ante la SUNAT'
    : 'Estás al día con la SUNAT';

  // ----- Resumen -----
  const sem = semaforoCopy(d);
  const estado = one('.view[data-view="resumen"] .semaforo-estado');
  estado.textContent = sem.label;
  estado.classList.toggle('is-warn', sem.tone === 'warn');
  one('.view[data-view="resumen"] .semaforo-detalle').textContent = sem.detalle;

  // Lado del banner: cifra clave + acción primaria (aprovecha el ancho libre)
  if (d.declaraMes) {
    one('.estado-side').innerHTML = `
      <span class="estado-figure is-warn" data-target="${d.saldoMes}" data-prefix="S/ ">0</span>
      <span class="estado-figure-label">a pagar este mes</span>
      <button class="btn-add estado-cta" type="button" data-goto="declaracion">Declarar ante la SUNAT →</button>`;
  } else if (d.sugerirSuspension) {
    one('.estado-side').innerHTML = `
      <span class="estado-figure is-ok">✓</span>
      <span class="estado-figure-label">al día con la SUNAT</span>
      <button class="cta cta--sm estado-cta" type="button" data-goto="declaracion">Ver mi proyección →</button>`;
  } else {
    one('.estado-side').innerHTML = `
      <span class="estado-figure is-ok">✓</span>
      <span class="estado-figure-label">al día con la SUNAT</span>`;
  }

  const cards = [
    { target: d.ingresoMes, label: 'ingresos del mes' },
    { target: d.acumuladoAnio, label: `acumulado del año (de ${money(LIMITE_4TA)})` },
    d.pagaMes
      ? { target: d.saldoMes, label: 'a pagar este mes' }
      : { target: d.retencionMes, label: 'retenido a tu favor este mes' },
  ];
  one('.cards-3').innerHTML = cards
    .map(
      (c) =>
        `<article class="ccard rise"><span class="ccard-num" data-target="${c.target}" data-prefix="S/ ">0</span><span class="ccard-label">${c.label}</span></article>`
    )
    .join('');

  one('.view[data-view="resumen"] .asistente-msg').textContent = asistenteResumen(client, d);
  one('.pend').innerHTML = client.pendientes
    .map((p) => `<li class="rise is-link" data-goto="${p.goto}" role="button" tabindex="0">${p.text}</li>`)
    .join('');

  // ----- Servicios -----
  one('.view[data-view="servicios"] tbody').innerHTML = client.servicios
    .map(
      (s) =>
        `<tr><td>${s.fecha}</td><td>${s.cliente}</td><td>${s.desc}</td><td>${money(s.monto)}</td><td>${tagHTML(s.estado)}</td></tr>`
    )
    .join('');
  one('.view[data-view="servicios"] tfoot').innerHTML =
    `<tr><td colspan="3">Facturado en junio</td><td colspan="2">${money(d.ingresoMes)}</td></tr>`;

  // ----- Clientes -----
  one('.view[data-view="clientes"] tbody').innerHTML = client.clientes
    .map(
      (c) =>
        `<tr><td>${c.nombre}</td><td>${c.doc}</td><td>${c.tipo === 'empresa' ? 'Empresa · retiene 8 %' : 'Persona · no retiene'}</td><td>${money(c.facturadoAnio)}</td></tr>`
    )
    .join('');
  one('.view[data-view="clientes"] tfoot').innerHTML =
    `<tr><td colspan="3">Acumulado del año</td><td>${money(d.acumuladoAnio)}</td></tr>`;

  // ----- Recibos -----
  one('.view[data-view="recibos"] tbody').innerHTML = client.recibos
    .map((r) => {
      const ret = retencionRecibo(r);
      return `<tr><td>${r.n}</td><td>${r.fecha}</td><td>${r.cliente}</td><td>${money(r.monto)}</td><td>${ret ? money(ret) : '—'}</td><td>${tagHTML(r.estado)}</td></tr>`;
    })
    .join('');

  // ----- Declaraciones (parte derivada; el estado/acciones los pinta initPanel) -----
  const dc = declaracionCopy(client, d);
  one('.decl-detalle').textContent = dc.detalle;
  const pos = [
    'Renta de 4.ª categoría (trabajador independiente).',
    d.sobreLimite
      ? `Superaste el límite anual (${money(LIMITE_4TA)}): haces pago a cuenta del 8 %.`
      : `Por debajo del límite (${money(LIMITE_4TA)}): puedes suspender retenciones (Form. 1609).`,
    `Acumulado del año: ${money(d.acumuladoAnio)} (${Math.round(d.pctLimite)} % del tope).`,
    `Vencimiento: ${client.venceJulio} (RUC termina en ${client.rucTermina}).`,
  ];
  one('.decl-pos').innerHTML = pos.map((p) => `<li>${p}</li>`).join('');
  one('.progress-legend').innerHTML =
    `<span><strong>${money(d.acumuladoAnio)}</strong> acumulado</span><span>límite <strong>${money(LIMITE_4TA)}</strong></span>`;
  const declAsis = one('.view[data-view="declaracion"] .asistente');
  declAsis.querySelector('.asistente-tag').textContent = dc.asisTag;
  declAsis.querySelector('.asistente-msg').innerHTML = dc.asisMsg;

  // ----- Asistente (chat) -----
  one('.chat').innerHTML = client.chat
    .map((m) => `<p class="msg ${m.who} rise">${m.text}</p>`)
    .join('');

  return d;
}

/* ---------- Panel (la app, tras iniciar sesión) ---------- */

function initPanel(container) {
  const session = getSession();
  if (!session) {
    window.location.replace('/login.html');
    return;
  }

  const q = gsap.utils.selector(container);
  const app = container.querySelector('.app');
  const sidebar = container.querySelector('.sb');
  const items = q('.sb-item');
  const views = q('.view');

  // Cliente de muestra activo (persistido para que la demo recuerde el escenario)
  const stored = localStorage.getItem('sumtime:demo');
  const startId = CLIENTES[stored] ? stored : 'uno';
  const state = {
    client: CLIENTES[startId],
    perfil: { ...CLIENTES[startId].perfil },
  };
  let current = 'resumen';
  let derived;
  let decls = []; // historial de declaraciones del cliente activo (en sesión)
  let declarado = false; // ¿se presentó ya la declaración del periodo actual?

  // Modal/formularios + modal de constancia + toast (reutilizables)
  const ui = setupAdders(container);
  pageCleanup = ui.cleanup;

  // Selector de cliente de muestra (modo demo)
  const demoSelect = container.querySelector('.sb-demo-select');
  const demoCap = container.querySelector('.sb-demo-cap');
  if (demoSelect) {
    demoSelect.innerHTML = Object.values(CLIENTES)
      .map((c) => `<option value="${c.id}">${c.nombre}</option>`)
      .join('');
  }

  // Colapsar / expandir la barra lateral (escritorio)
  container.querySelector('.sb-toggle').addEventListener('click', () => {
    sidebar.dataset.collapsed = sidebar.dataset.collapsed === 'true' ? 'false' : 'true';
  });

  // Abrir / cerrar como off-canvas (móvil)
  container.querySelector('.ws-burger').addEventListener('click', () => {
    app.classList.toggle('sb-open');
  });

  // Navegación entre vistas: muestra una, oculta el resto, anima la entrada
  function show(name) {
    current = name;
    items.forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
    let active = null;
    views.forEach((v) => {
      const on = v.dataset.view === name;
      v.hidden = !on;
      if (on) active = v;
    });
    app.classList.remove('sb-open');
    if (active) {
      gsap.fromTo(
        active.querySelectorAll('.rise'),
        { autoAlpha: 0, y: 18 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: 'suma', stagger: 0.06, overwrite: true }
      );
    }
  }
  items.forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

  // Cualquier elemento con data-goto (CTA del banner, pendientes) navega a su vista
  container.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]');
    if (g) show(g.dataset.goto);
  });
  container.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const g = e.target.closest('.pend li[data-goto]');
    if (g) {
      e.preventDefault();
      show(g.dataset.goto);
    }
  });

  // Anima contadores del Resumen y la barra anual con las cifras derivadas
  function animateNumbers() {
    container.querySelectorAll('[data-target]').forEach((el) => countUp(el, { duration: 1.4 }));
    const bar = container.querySelector('.bar-fill');
    if (bar) {
      bar.style.width = Math.min(100, derived.pctLimite) + '%';
      bar.classList.toggle('is-warn', derived.sobreLimite);
      gsap.from(bar, { scaleX: 0, transformOrigin: 'left', duration: 1.2, ease: 'suma', delay: 0.3 });
    }
  }

  // Personalización por rubro / situación (copy en vivo)
  function applyProfile() {
    const p = state.perfil;
    q('.bind-rubro').forEach((el) => (el.textContent = p.rubro));
    q('.bind-situacion').forEach((el) => (el.textContent = SITUACIONES[p.situacion]?.label || ''));
    q('.bind-explica').forEach((el) => (el.textContent = SIT_EXPLICA[p.situacion] || ''));
    q('[data-group="rubro"] .chip').forEach((c) =>
      c.classList.toggle('is-on', c.dataset.value === p.rubro)
    );
    q('[data-group="situacion"] .sit').forEach((c) =>
      c.classList.toggle('is-on', c.dataset.value === p.situacion)
    );
  }

  // ----- Declaraciones: periodo actual, historial (CRUD) y constancia -----
  const DECL_CFG = {
    title: 'Declaración',
    fields: [
      { name: 'periodo', label: 'Periodo', type: 'text', placeholder: 'p. ej. Mayo 2026', required: true },
      { name: 'base', label: 'Base imponible (S/)', type: 'number', required: true },
      { name: 'impuesto', label: 'Impuesto 8 % (S/)', type: 'number' },
      { name: 'pagado', label: 'A pagar (S/)', type: 'number' },
      { name: 'estado', label: 'Estado', type: 'select', options: ['Declarada', 'Por declarar', 'Borrador'] },
    ],
    hint: (v) =>
      v.base
        ? `Impuesto de 4ta = 8 % de ${money(v.base)} = ${money(Math.round((Number(v.base) || 0) * 0.08))}.`
        : 'El impuesto de 4ta categoría es el 8 % de la base imponible.',
  };
  const declFromForm = (v) => ({
    periodo: v.periodo,
    base: Number(v.base) || 0,
    impuesto: Number(v.impuesto) || 0,
    pagado: Number(v.pagado) || 0,
    estado: v.estado,
  });

  // Datos de la constancia: periodo actual (derivado) o una fila del historial
  function constanciaData(dec) {
    if (dec) {
      return {
        nombre: state.client.nombre,
        ruc: state.client.ruc,
        periodo: dec.periodo,
        base: dec.base,
        impuesto: dec.impuesto,
        retenido: Math.max(0, (dec.impuesto || 0) - (dec.pagado || 0)),
        pagar: dec.pagado,
      };
    }
    return {
      nombre: state.client.nombre,
      ruc: state.client.ruc,
      periodo: 'Junio 2026',
      base: derived.ingresoMes,
      impuesto: derived.impuestoMes,
      retenido: derived.retencionMes,
      pagar: derived.saldoMes,
    };
  }

  function openConstancia(dec) {
    const c = constanciaData(dec);
    const markup = constanciaMarkup(c);
    ui.openDoc({
      html: markup,
      fullDoc: `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Constancia 616 · ${c.periodo}</title></head><body style="margin:0;background:#eef0f4;padding:24px">${markup}</body></html>`,
      filename: `Constancia-616-${c.periodo.replace(/\s+/g, '-')}.html`,
    });
  }

  // Periodo actual: badge + texto + acción (enviar / ver constancia)
  function renderDeclState() {
    const badge = container.querySelector('.decl-badge');
    const estadoEl = container.querySelector('.decl-estado');
    const actions = container.querySelector('.decl-actions');
    if (!derived.declaraMes) {
      badge.textContent = 'Sin obligación';
      badge.className = 'decl-badge is-ok';
      estadoEl.textContent = 'Junio: no te toca declarar este mes.';
      estadoEl.classList.remove('is-warn');
      actions.innerHTML = '';
    } else if (declarado) {
      badge.textContent = 'Declarada';
      badge.className = 'decl-badge is-ok';
      estadoEl.textContent = `Junio: declarada y pagada (${money(derived.saldoMes)}).`;
      estadoEl.classList.remove('is-warn');
      actions.innerHTML =
        '<button class="btn-add" type="button" data-ver-constancia>Ver constancia</button>' +
        '<span class="decl-actions-note">Presentada a la SUNAT. Descárgala o imprímela cuando quieras.</span>';
    } else {
      badge.textContent = 'Por declarar';
      badge.className = 'decl-badge is-warn';
      estadoEl.textContent = `Junio: te toca declarar y pagar ${money(derived.saldoMes)}.`;
      estadoEl.classList.add('is-warn');
      actions.innerHTML =
        '<button class="btn-add decl-send" type="button" data-declarar>Declarar ante la SUNAT</button>' +
        '<span class="decl-actions-note">Enviaremos tu Formulario Virtual 616 y generaremos el NPS.</span>';
    }
  }

  function renderHistorial() {
    const tbody = container.querySelector('.view[data-view="declaracion"] tbody');
    if (!decls.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty-row">Aún no tienes declaraciones registradas. Cuando te toque declarar, quedarán aquí con su constancia.</td></tr>';
      return;
    }
    tbody.innerHTML = decls
      .map(
        (dec, i) => `<tr>
          <td>${dec.periodo}</td>
          <td>${money(dec.base)}</td>
          <td>${money(dec.impuesto)}</td>
          <td>${money(dec.pagado)}</td>
          <td>${tagHTML(dec.estado)}</td>
          <td class="row-actions">
            ${dec.estado === 'Declarada' ? `<button class="icon-btn" type="button" data-row-cons="${i}" title="Ver constancia" aria-label="Ver constancia">📄</button>` : ''}
            <button class="icon-btn" type="button" data-row-edit="${i}" title="Editar" aria-label="Editar">✎</button>
            <button class="icon-btn" type="button" data-row-del="${i}" title="Eliminar" aria-label="Eliminar">🗑</button>
          </td>
        </tr>`
      )
      .join('');
  }

  async function doDeclarar(btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="mini-spin" aria-hidden="true"></span> Enviando a la SUNAT…';
    await new Promise((r) => setTimeout(r, 1700));
    declarado = true;
    const c = constanciaData();
    decls = [
      { periodo: c.periodo, base: c.base, impuesto: c.impuesto, pagado: c.pagar, estado: 'Declarada' },
      ...decls,
    ];
    renderHistorial();
    renderDeclState();
    ui.toast('Declaración presentada · constancia lista');
    openConstancia();
  }

  // Acciones de la vista Declaraciones (delegadas)
  container.querySelector('.view[data-view="declaracion"]').addEventListener('click', async (e) => {
    const declararBtn = e.target.closest('[data-declarar]');
    if (declararBtn) return doDeclarar(declararBtn);
    if (e.target.closest('[data-ver-constancia]')) return openConstancia();
    if (e.target.closest('[data-add-decl]')) {
      const v = await ui.openForm(DECL_CFG);
      if (v) {
        decls = [declFromForm(v), ...decls];
        renderHistorial();
        ui.toast('Declaración agregada');
      }
      return;
    }
    const del = e.target.closest('[data-row-del]');
    const edit = e.target.closest('[data-row-edit]');
    const cons = e.target.closest('[data-row-cons]');
    if (del) {
      decls.splice(Number(del.dataset.rowDel), 1);
      renderHistorial();
      ui.toast('Declaración eliminada');
    } else if (edit) {
      const i = Number(edit.dataset.rowEdit);
      const v = await ui.openForm(DECL_CFG, decls[i]);
      if (v) {
        decls[i] = declFromForm(v);
        renderHistorial();
        ui.toast('Declaración actualizada');
      }
    } else if (cons) {
      openConstancia(decls[Number(cons.dataset.rowCons)]);
    }
  });

  // Carga (o recarga) un cliente de muestra y reanima la vista activa
  function loadClient(id, { animateEntry = false } = {}) {
    state.client = CLIENTES[id];
    state.perfil = { ...state.client.perfil };
    localStorage.setItem('sumtime:demo', id);
    if (demoSelect) demoSelect.value = id;
    if (demoCap) demoCap.textContent = state.client.titular;
    derived = renderPanel(container, state.client);
    applyProfile();
    decls = [...(state.client.declaraciones || [])];
    declarado = false;
    renderDeclState();
    renderHistorial();
    if (animateEntry) {
      gsap
        .timeline({ defaults: { ease: 'suma', duration: 0.6 } })
        .from(items, { autoAlpha: 0, x: -16, stagger: 0.05 })
        .from(container.querySelector('.ws-top'), { autoAlpha: 0, y: -12 }, '<');
    }
    show(current);
    animateNumbers();
  }

  demoSelect?.addEventListener('change', () => loadClient(demoSelect.value));

  // Edición del perfil: actualiza el copy del cliente activo (no recalcula el motor;
  // los escenarios de cálculo se demuestran cambiando de cliente de muestra)
  q('[data-group="rubro"] .chip').forEach((c) =>
    c.addEventListener('click', () => {
      state.perfil.rubro = c.dataset.value;
      state.client.perfil.rubro = c.dataset.value;
      applyProfile();
    })
  );
  q('[data-group="situacion"] .sit').forEach((c) =>
    c.addEventListener('click', () => {
      state.perfil.situacion = c.dataset.value;
      state.client.perfil.situacion = c.dataset.value;
      applyProfile();
    })
  );

  container.querySelector('.sb-salir').addEventListener('click', () => {
    signOut();
    refreshNav();
    barba.go('/login.html');
  });

  loadClient(startId, { animateEntry: true });
}

/* ---------- Transición iris (del botón a la página) ---------- */

const iris = document.querySelector('.iris');

function expandIris(fromEl) {
  const r = fromEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const radius = Math.hypot(
    Math.max(cx, window.innerWidth - cx),
    Math.max(cy, window.innerHeight - cy)
  );
  gsap.set(iris, { display: 'block', left: cx, top: cy, scale: 0 });
  return gsap.to(iris, { scale: radius, duration: 0.8, ease: 'suma' });
}

/* ---------- Orquestación de páginas ---------- */

const inits = { home: initHome, nosotros: initNosotros, login: initLogin, panel: initPanel };

function initPage(container) {
  const ns = container.dataset.barbaNamespace;
  document.documentElement.dataset.theme = container.dataset.theme || 'light';
  document.body.classList.toggle('in-app', ns === 'panel');
  refreshNav();
  inits[ns]?.(container);
  ScrollTrigger.refresh();
  syncScroll(); // recalibra en el próximo frame (layout ya asentado)
}

const wipe = document.querySelector('.wipe');

barba.init({
  transitions: [
    {
      name: 'suma-wipe',
      async leave({ current }) {
        runCleanup();
        // La página saliente: matar sus triggers Y sus tweens en vuelo. Si no,
        // al quitar el contenedor quedan animando elementos huérfanos (warnings).
        ScrollTrigger.getAll().forEach((t) => t.kill());
        gsap.killTweensOf(current.container.querySelectorAll('*'));
        await gsap.fromTo(
          wipe,
          { scaleY: 0, transformOrigin: 'bottom' },
          { scaleY: 1, duration: 0.45, ease: 'power3.in' }
        );
      },
      enter({ next }) {
        lenis.scrollTo(0, { immediate: true });
        initPage(next.container);
        return gsap.fromTo(
          wipe,
          { scaleY: 1, transformOrigin: 'top' },
          { scaleY: 0, duration: 0.5, ease: 'power3.out' }
        );
      },
    },
    {
      // Tras el login, el iris ya cubre la pantalla: solo hay que disolverlo
      name: 'iris-reveal',
      from: { namespace: ['login'] },
      to: { namespace: ['panel'] },
      leave({ current }) {
        runCleanup();
        ScrollTrigger.getAll().forEach((t) => t.kill());
        gsap.killTweensOf(current.container.querySelectorAll('*'));
      },
      enter({ next }) {
        lenis.scrollTo(0, { immediate: true });
        initPage(next.container);
        return gsap.to(iris, {
          autoAlpha: 0,
          duration: 0.6,
          ease: 'power2.out',
          onComplete: () => gsap.set(iris, { display: 'none', autoAlpha: 1, scale: 0 }),
        });
      },
    },
  ],
});

initPage(document.querySelector('[data-barba="container"]'));

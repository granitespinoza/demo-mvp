# Instructivo — Stack de animaciones del portafolio

Guía para pegar en una conversación con Claude (o seguir a mano) cuando quieras
trabajar animaciones, transiciones o 3D en este proyecto.

---

## 0. Qué hay instalado

| Herramienta | Paquete npm | Para qué |
|---|---|---|
| GSAP | `gsap` | Animaciones de elementos, timelines, ScrollTrigger |
| Lenis | `lenis` | Smooth scroll |
| Barba.js | `@barba/core` | Transiciones entre páginas sin recarga |
| Lordicon | `@lordicon/element` + `lottie-web` | Iconos animados (Lottie) |
| Spline | `@splinetool/viewer` | Escenas 3D interactivas embebidas |
| GSAP Skills | `.claude/skills/gsap-*` | Conocimiento experto de GSAP para Claude |

Comandos: `npm run dev` (desarrollo), `npm run build` (producción).

---

## 1. Orden correcto de integración

Siempre en este orden, porque cada capa depende de la anterior:

1. **Lenis** primero (es la base del scroll).
2. **GSAP + ScrollTrigger** sincronizado con Lenis.
3. **Barba.js** cuando haya 2+ páginas (re-inicializa GSAP/Lenis en cada transición).
4. **Lordicon** puntualmente en botones/iconos.
5. **Spline** al final, con lazy-loading (es lo más pesado).

---

## 2. Snippets base

### Lenis + GSAP ScrollTrigger (siempre juntos)

```js
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const lenis = new Lenis({ autoRaf: false });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
```

### Barba.js con transición GSAP

```js
import barba from '@barba/core';
import gsap from 'gsap';

barba.init({
  transitions: [{
    name: 'fade',
    async leave({ current }) {
      await gsap.to(current.container, { opacity: 0, duration: 0.4 });
    },
    enter({ next }) {
      gsap.from(next.container, { opacity: 0, duration: 0.4 });
    },
  }],
});

// IMPORTANTE: tras cada transición, re-crear los ScrollTrigger
// de la página nueva y hacer ScrollTrigger.refresh().
barba.hooks.after(() => {
  ScrollTrigger.refresh();
  window.scrollTo(0, 0);
});
```

Reglas de Barba: el `<body>` lleva `data-barba="wrapper"` y cada página un
`<main data-barba="container" data-barba-namespace="nombre">`.

### Lordicon (icono animado)

```js
import { defineElement } from '@lordicon/element';
import lottie from 'lottie-web';
defineElement(lottie.loadAnimation);
```

```html
<lord-icon src="/icons/check.json" trigger="hover" style="width:64px;height:64px"></lord-icon>
```

Descarga el `.json` del icono desde lordicon.com (ej. system/regular/31-check)
y guárdalo en `public/icons/`.

### Spline (escena 3D, lazy)

```js
// Importar solo cuando la escena esté por entrar al viewport
import('@splinetool/viewer');
```

```html
<spline-viewer url="https://prod.spline.design/TU-ESCENA/scene.splinecode" loading="lazy"></spline-viewer>
```

Las escenas se crean/exportan en app.spline.design (Export → Viewer).

---

## 3. Cómo pedirle cosas a Claude (prompts listos para pegar)

- **Plan general:**
  > "Arma un plan en modo plan para [sección X] del portafolio usando el stack
  > Lenis + GSAP + Barba ya instalado. Respeta el orden de integración del
  > INSTRUCTIVO.md."

- **Animación con GSAP (usa las skills instaladas):**
  > "Usando las skills de gsap-scrolltrigger, crea un reveal al scroll para
  > las tarjetas de proyectos."

- **Verificar visualmente:**
  > "/run — levanta el sitio y toma un screenshot de la sección hero."

- **Antes de publicar:**
  > "/code-review" y luego "npm run build"

---

## 4. Problemas típicos

- **ScrollTrigger no dispara tras cambiar de página con Barba** → faltó
  `ScrollTrigger.refresh()` en `barba.hooks.after`, o los triggers viejos no se
  mataron (`ScrollTrigger.getAll().forEach(t => t.kill())` en `leave`).
- **Scroll "doble" o brusco** → Lenis y ScrollTrigger no están sincronizados;
  usa exactamente el snippet de la sección 2.
- **Spline hace lento el sitio** → carga el viewer con `import()` dinámico y
  `loading="lazy"`, y usa una sola escena por página.

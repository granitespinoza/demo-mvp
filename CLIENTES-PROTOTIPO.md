# SumTime — Clientes prototipo para la demo

> **Para qué sirve este archivo.** SumTime no se entiende con un solo usuario: cada
> profesional vive una situación distinta ante la SUNAT. Este documento define un
> conjunto de **clientes de muestra** (prototipos) para que, al presentar la plataforma
> a un posible cliente/inversor, puedas **mostrar en pantalla** cómo se comporta en
> cada escenario y qué capacidad demuestra cada uno.
>
> Contiene: (1) el mapeo de lo que YA funciona con **Cliente Uno**, (2) los clientes
> prototipo que **faltan mapear**, (3) **cómo mapearlos** técnicamente, y (4) una matriz
> de cobertura para no dejar ninguna capacidad sin un caso que la explique.
>
> Cifras tributarias 2026 (RS 000390-2025/SUNAT): UIT S/ 5,500 · límite anual 4ta
> **S/ 48,125** · tope mensual suspensión **S/ 4,010** · retención **8 %** si el recibo
> supera **S/ 1,500** · director/mandatario S/ 3,208 mes / S/ 38,500 año.
> Estado del proyecto: pre-MVP, validación con cliente. Fecha: junio 2026.

---

## 0. Cómo leer este documento en una demo

Para cada cliente prototipo encontrarás:
- **Perfil** (rubro + situación ante la SUNAT, según los grupos del documento fundacional).
- **Escenario** (la historia tributaria que vive ese mes/año).
- **Qué capacidad demuestra** (el motivo por el que existe ese prototipo).
- **Datos clave** (cifras coherentes con las reglas de la SUNAT).
- **Vista a resaltar** + **qué decir** (guion de presentación).

Los **estados** que maneja la plataforma (y sus colores) son transversales a todos:
🟢 **Facturado / Emitido / Al día** · ⚪ **Por facturar** (pendiente) · 🟠 **En proceso**
(en trámite) · 🔴 **No facturado** (vencido o perdido).

---

## 1. Estado actual — lo que YA está mapeado

### Cliente Uno — *independiente de 4ta que va al día* ✅ (implementado)

| Campo | Valor |
|---|---|
| Perfil | Abogado/a (rubro editable) · **Grupo A**: Independiente 4ta puro |
| Escenario | Va por debajo del límite anual; las retenciones cubren su impuesto del mes; le conviene suspender retenciones |
| Estado del mes (semáforo) | 🟢 **No te toca pagar** |
| Ingresos del mes | S/ 3,400 (recibos emitidos) |
| Acumulado del año | S/ 21,600 (de S/ 48,125) → ~45 % del tope |
| Retenido a tu favor (mes) | S/ 272 (= 8 % de S/ 3,400, cubre el impuesto del mes) |
| Proyección a diciembre | ~S/ 43,200 (por debajo del límite) |
| Recomendación del asistente | Tramitar la suspensión (Formulario 1609) |

**Capacidades que este cliente YA demuestra en el panel:**
- **Semáforo "¿cuánto debo este mes?"** (núcleo read-only del MVP).
- **Bitácora de servicios** (mini-Excel) con los 4 estados sembrados + leyenda.
- **Directorio de clientes** (empresa que retiene vs. persona que no).
- **Recibos por Honorarios** con cálculo de retención del 8 % cuando aplica.
- **Proyección anual** vs. el límite de S/ 48,125 (barra de avance).
- **Asistente tributario** (sugerencia contextual: suspensión 1609).
- **Personalización** por rubro y situación (vista "Mi perfil").
- **Registro funcional**: agregar servicio / cliente / recibo (formulario + fila real).

**Lo que este cliente NO alcanza a mostrar** (y por eso necesitamos los demás):
no muestra qué pasa cuando **sí te toca declarar y pagar**, ni el caso de quien **ya
tiene suspensión vigente**, ni el **mixto 4ta + 5ta**, ni el **onboarding desde cero**.

---

## 2. Clientes prototipo que FALTAN mapear

> Cada uno cubre un escenario que Cliente Uno no puede mostrar. Las cifras son
> propuestas coherentes; hay que **validarlas con un contador** antes de usarlas en
> una demo formal.

### Cliente Dos — *la que ya superó el límite y debe declarar* 🟠 ✅ (implementado)

| Campo | Valor (en la demo) |
|---|---|
| Perfil | Psicóloga · **Grupo A**: Independiente 4ta |
| Escenario | Le fue bien: superó el tope anual → obligada a declarar y pagar a cuenta |
| Estado del mes | 🟠 **Te toca declarar y pagar** (ámbar = atención, no rojo de "perdido") |
| Acumulado del año | S/ 52,000 (> S/ 48,125) — suma de lo facturado por cliente |
| Ingreso del mes | S/ 6,000 facturado (1 empresa S/ 2,500 + particulares S/ 3,500) |
| Cálculo del mes | impuesto 8 % de 6,000 = **S/ 480**; retenido **S/ 200** (solo la empresa >1,500); **saldo a pagar S/ 280** |
| Acción de la plataforma | Genera **Formulario Virtual 616** + **NPS** para pagar en el banco; recordatorio del vencimiento (RUC termina en 7 → 22 jul) |

> Cifras **por validar con un contador** antes de una demo formal. Todas se
> calculan en `src/tax.js` a partir de los datos de `src/fixtures.js` (no están
> escritas a mano), así que cambiar un dato recalcula el escenario completo.

- **Capacidad que demuestra:** el flujo de **obligación tributaria** (declarar + pagar),
  generación de NPS y recordatorios. El "otro lado" del semáforo.
- **Vista a resaltar:** Declaración (barra pasada del 100 %) + Asistente ("este mes pagas S/ X, aquí está tu NPS").
- **Qué decir:** *"Cuando al profesional le empieza a ir bien, SumTime no lo deja a la
  deriva: le dice exactamente cuánto pagar, le arma el formulario y le recuerda la fecha."*

### Cliente Tres — *el que ya tiene la suspensión vigente* 🟢 (falta)

| Campo | Valor propuesto |
|---|---|
| Perfil | Consultor · **Grupo B**: con suspensión 1609 vigente |
| Escenario | Tramitó el 1609; las empresas ya **no le retienen**; SumTime vigila que no rebase el límite (si lo rebasa, pierde el beneficio) |
| Retención del mes | S/ 0 (suspensión activa) |
| Alerta del asistente | "Vas al 78 % del límite; si lo superas, deberás reactivar pagos a cuenta" |

- **Capacidad que demuestra:** el **después** de la suspensión y la **vigilancia preventiva**
  del límite (evitar que el beneficio se le caiga sin avisar).
- **Vista a resaltar:** Recibos (retención en S/ 0) + Declaración (vigilancia del tope).
- **Qué decir:** *"A quien ya suspendió, lo cuidamos de que no se pase de la raya sin darse cuenta."*

### Cliente Cuatro — *la que tiene empleo y además factura* 🟠 (falta)

| Campo | Valor propuesto |
|---|---|
| Perfil | Ingeniera · **Grupo C**: Mixto 4ta + 5ta |
| Escenario | Trabaja en planilla (5ta) y además emite recibos (4ta); la 5ta afecta su regularización anual |
| Dato extra | Ingreso de planilla anual (5ta) que se suma al cálculo del cierre |
| Acción de la plataforma | Suma 4ta + 5ta para proyectar la **regularización anual** (deducción 7 UIT + 3 UIT) |

- **Capacidad que demuestra:** el motor que **ramifica el cálculo por situación**
  (no es lo mismo 4ta puro que mixto). Diferenciador real.
- **Vista a resaltar:** "Mi perfil" → situación C, y cómo cambia el mensaje y la proyección.
- **Qué decir:** *"El cálculo no es genérico: si además estás en planilla, lo tomamos en cuenta para tu devolución de fin de año."*

### Cliente Cinco — *el que recién empieza (onboarding)* ⚪ (falta)

| Campo | Valor propuesto |
|---|---|
| Perfil | Diseñador · **Grupo A**, recién activa su RUC |
| Escenario | Cuenta nueva, **sin datos**: estado vacío + diagnóstico inicial |
| Estado del mes | "Aún no registras servicios; empecemos por aquí" |
| Acción de la plataforma | Onboarding guiado: conectar SUNAT, registrar el primer servicio, primer recibo |

- **Capacidad que demuestra:** los **estados vacíos** y el **primer recorrido** (heurística:
  ayuda y prevención de errores). Clave para vender "qué tan fácil es empezar".
- **Vista a resaltar:** Resumen vacío con llamados a la acción + formulario de "Registrar servicio".
- **Qué decir:** *"Así se ve el día uno: sin saber nada de impuestos, la plataforma te lleva de la mano."*

### Cliente Seis — *cobranza en riesgo* 🔴 (falta, opcional)

| Campo | Valor propuesto |
|---|---|
| Perfil | Médico · **Grupo A** |
| Escenario | Varios servicios **No facturados / vencidos**: dinero que se puede perder |
| Acción de la plataforma | Alertas de servicios sin emitir/cobrar y su impacto |

- **Capacidad que demuestra:** la gestión de **estados negativos** (rojo) y alertas de cobranza.
- **Vista a resaltar:** Servicios con varias filas en 🔴 + el impacto en el total facturado.

### Cliente Siete — *negocio formal (visión futura)* 🔵 (fuera del MVP)

| Campo | Valor propuesto |
|---|---|
| Perfil | Estudio jurídico · **Grupo D**: 3ra categoría (emite facturas/boletas) |
| Estado | **Fase 2, fuera del MVP.** Solo para explicar el alcance al que apunta la plataforma |

- **Capacidad que demuestra:** hacia dónde **puede crecer** SumTime (no implementar ahora;
  útil para la conversación de visión/inversión).

---

## 3. Cómo deberíamos mapearlos (técnico)

> **✅ Hecho (junio 2026).** Ya no hay datos hardcodeados en `panel.html`. Se creó
> `src/fixtures.js` (datos de entrada por cliente: servicios, clientes, recibos,
> perfil) y `src/tax.js` (motor que deriva retención, impuesto del mes, si pagas/
> declaras, proyección y el % del límite). El panel se renderiza desde
> `renderPanel()` en `main.js`, y un **selector "cliente de muestra"** en la barra
> lateral conmuta entre fixtures y re-renderiza. Cada login arranca en Cliente Uno.
> Quedan por sembrar C3–C6 (mismo patrón: solo añadir su objeto a `fixtures.js`).

El plan original que se siguió:

1. **Extraer los datos a "fixtures".** Crear `src/fixtures.js` con un objeto por cliente:
   ```
   clienteUno: {
     perfil: { rubro, situacion },
     semaforo: { estado, detalle, ingresosMes, acumuladoAnio, retenidoMes },
     servicios: [ { fecha, cliente, desc, monto, estado } ... ],
     clientes:  [ { nombre, doc, tipo, facturadoAnio } ... ],
     recibos:   [ { n, fecha, cliente, monto, retencion, estado } ... ],
     declaracion: { acumulado, limite, proyeccion, mensaje },
     asistente: "texto contextual",
   }
   ```
2. **Renderizar el panel desde el fixture** (que las vistas se construyan con los datos,
   no fijas en el HTML). Reutiliza los helpers que ya existen (`tagHTML`, `money`,
   `countUp`, la lógica de `setupAdders`).
3. **Selector de cliente de muestra** ("modo demo"): un menú discreto en el panel que
   cambia entre fixtures y re-renderiza. Visible solo en demo (p. ej. detrás de un flag),
   para no confundir en producción.
4. **Coherencia tributaria obligatoria en cada fixture** (validar contra las reglas):
   - retención = 8 % solo de recibos de empresa que **superen S/ 1,500**;
   - impuesto del mes = 8 % del ingreso del mes;
   - "no pagas" solo si retención ≥ impuesto del mes;
   - "declaras" si acumulado anual > S/ 48,125 **o** la retención no cubre el impuesto;
   - la suspensión 1609 solo se sugiere si la **proyección anual < S/ 48,125**.
5. **Aislar las cifras por año** (UIT y topes cambian cada ejercicio) en un solo lugar.

> Nota: esto es para la **demo/landing** (este repo, Vite). El motor real y la conexión
> con la SUNAT viven en el app Next.js/Supabase; los fixtures son material de presentación,
> no el cálculo de producción.

---

## 4. Matriz de cobertura (capacidad × cliente)

Sirve para asegurar que **cada capacidad** tenga al menos un cliente que la explique.

| Capacidad de la plataforma | C1 | C2 | C3 | C4 | C5 | C6 |
|---|:--:|:--:|:--:|:--:|:--:|:--:|
| Semáforo "no te toca pagar" | ✅ | | ✅ | | | |
| Te toca **declarar + pagar** (FV 616 + NPS) | | ✅ | | | | |
| **Suspensión 1609** (sugerir / vigente) | ✅ sugerir | | ✅ vigente | | | |
| Cálculo **mixto 4ta + 5ta** | | | | ✅ | | |
| **Onboarding** / estado vacío | | | | | ✅ | |
| Estados 🔴 / **cobranza** | parcial | | | | | ✅ |
| Recordatorios de vencimiento (RUC) | | ✅ | ✅ | | | |
| Proyección de **regularización anual** | ✅ | ✅ | | ✅ | | |
| Registro de servicio / cliente / recibo | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

**Huecos visibles hoy:** todo lo que no sea Cliente Uno (C2–C6) está **pendiente de
mapear**. Prioridad sugerida para la demo: **C2** (declarar+pagar, es el contraste más
fuerte con C1) → **C5** (onboarding, vende facilidad) → **C4** (mixto, diferenciador) →
**C3** (suspensión vigente) → **C6** (cobranza).

---

## 5. Checklist de lo que falta

- [x] Extraer los datos de Cliente Uno a `src/fixtures.js` (sin cambiar lo que se ve).
- [x] Renderizar las vistas del panel desde el fixture (`renderPanel` + `src/tax.js`).
- [x] Agregar el selector de "cliente de muestra" (modo demo).
- [x] Construir el fixture de **C2** (declarar + pagar). ← más contraste con C1.
- [ ] Validar con un contador las cifras de C2 (y de C3–C6 cuando se siembren).
- [ ] Construir los fixtures de C5, C4, C3, C6 (en ese orden de prioridad).
- [ ] Escribir el guion corto de demo por cliente (2–3 frases, las de la sección 2).
- [ ] (Futuro) Documentar C7 (3ra categoría) solo como visión, no implementar.

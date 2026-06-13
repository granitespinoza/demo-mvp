// Motor tributario de la demo (renta de 4ta categoría, SUNAT — Perú).
//
// POR QUÉ EXISTE ESTE ARCHIVO: en la demo nada se hardcodea. Las cifras que ve
// el usuario (cuánto retiene, cuánto paga, si declara, su proyección) se CALCULAN
// aquí a partir de sus datos de entrada (src/fixtures.js). Así la demo es coherente
// y "conectable": en producción este mismo motor vive en el app Next.js/Supabase y
// recibe los datos reales del usuario en lugar de los fixtures.
//
// Reglas vigentes 2026 (RS 000390-2025/SUNAT). Aisladas aquí porque cambian cada año.

export const UIT = 5500;
export const LIMITE_4TA = 48125; // tope anual de 4ta; por debajo, puede suspender retenciones
export const TASA = 0.08; // 8 % de retención / pago a cuenta
export const RETENCION_DESDE = 1500; // solo se retiene si el recibo de empresa supera este monto

const round = (n) => Math.round(n);

// Retención que corresponde a UN recibo emitido (0 si no aplica).
export function retencionRecibo(r) {
  return r.estado === 'Emitido' && r.tipo === 'empresa' && r.monto > RETENCION_DESDE
    ? round(r.monto * TASA)
    : 0;
}

// Calcula todo el estado tributario del mes/año a partir de los datos del cliente.
export function computeTax(client) {
  // Ingreso del mes = lo efectivamente facturado (base del impuesto del mes).
  const ingresoMes = client.servicios
    .filter((s) => s.estado === 'Facturado')
    .reduce((acc, s) => acc + (s.monto || 0), 0);

  // Lo retenido este mes = suma de retenciones de los recibos ya emitidos.
  const retencionMes = client.recibos.reduce((acc, r) => acc + retencionRecibo(r), 0);

  const impuestoMes = round(ingresoMes * TASA);
  const saldoMes = Math.max(0, impuestoMes - retencionMes); // lo que falta pagar tras la retención
  const pagaMes = saldoMes > 0;

  // Acumulado del año = suma de lo facturado por cliente (fuente única, así el
  // total de la tabla y el del semáforo nunca se contradicen).
  const acumuladoAnio = client.clientes.reduce((acc, c) => acc + (c.facturadoAnio || 0), 0);
  const proyeccionAnio = client.proyeccionAnio;
  const sobreLimite = acumuladoAnio > LIMITE_4TA;

  // Declaras si superaste el límite anual O si la retención no cubre tu impuesto del mes.
  const declaraMes = sobreLimite || pagaMes;

  // La suspensión (Form. 1609) solo conviene a un 4ta puro que proyecta cerrar
  // por debajo del límite y a quien todavía le están reteniendo.
  const sugerirSuspension =
    client.perfil.situacion === 'A' &&
    !sobreLimite &&
    proyeccionAnio < LIMITE_4TA &&
    retencionMes > 0;

  const pctLimite = (acumuladoAnio / LIMITE_4TA) * 100;

  return {
    ingresoMes,
    retencionMes,
    impuestoMes,
    saldoMes,
    pagaMes,
    acumuladoAnio,
    proyeccionAnio,
    sobreLimite,
    declaraMes,
    sugerirSuspension,
    pctLimite,
  };
}

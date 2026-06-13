// Clientes de muestra para la demo ("fixtures").
//
// Cada objeto de CLIENTES son los DATOS DE ENTRADA de un usuario: lo que mañana
// sería su fila real en Supabase. Aquí NO hay cifras tributarias calculadas
// (retención, impuesto, si paga o declara, proyección): esas las deriva el motor
// en src/tax.js. Así, al cambiar de cliente en la demo, la plataforma "reacciona"
// con la misma lógica que tendría en producción.
//
// IMPORTANTE: las cifras de Cliente Dos en adelante son propuestas coherentes con
// las reglas de la SUNAT, pero conviene validarlas con un contador antes de una
// demo formal. Ver CLIENTES-PROTOTIPO.md.

export const MES_ACTUAL = 'Junio 2026';

export const CLIENTES = {
  // ── Cliente Uno: independiente de 4ta puro que va al día (no le toca pagar). ──
  uno: {
    id: 'uno',
    nombre: 'Cliente Uno',
    initial: 'C',
    email: 'cliente1@sumtime.pe',
    titular: 'independiente de 4ta que va al día',
    perfil: { rubro: 'Abogado/a', situacion: 'A' },
    ruc: '10456789124',
    rucTermina: 4,
    venceJulio: '18 de julio',
    proyeccionAnio: 43200,
    clientes: [
      { nombre: 'Estudio Vega SAC', doc: '20512345678', tipo: 'empresa', facturadoAnio: 8400 },
      { nombre: 'Constructora Lima EIRL', doc: '20600112233', tipo: 'empresa', facturadoAnio: 7200 },
      { nombre: 'Clínica Salud+', doc: '20512000111', tipo: 'empresa', facturadoAnio: 3600 },
      { nombre: 'María Quispe', doc: '45678912', tipo: 'persona', facturadoAnio: 2400 },
    ],
    servicios: [
      { fecha: '12/06', cliente: 'Estudio Vega SAC', desc: 'Asesoría legal mensual', monto: 1800, estado: 'Facturado' },
      { fecha: '18/06', cliente: 'Constructora Lima EIRL', desc: 'Informe pericial', monto: 1600, estado: 'Facturado' },
      { fecha: '20/06', cliente: 'Clínica Salud+', desc: 'Taller de bienestar', monto: 1400, estado: 'En proceso' },
      { fecha: '24/06', cliente: 'María Quispe', desc: 'Consultoría (x3 sesiones)', monto: 900, estado: 'Por facturar' },
      { fecha: '02/06', cliente: 'Bufete Ríos', desc: 'Consulta puntual', monto: 700, estado: 'No facturado' },
    ],
    recibos: [
      { n: 'E001-0042', fecha: '12/06', cliente: 'Estudio Vega SAC', monto: 1800, tipo: 'empresa', estado: 'Emitido' },
      { n: 'E001-0043', fecha: '18/06', cliente: 'Constructora Lima EIRL', monto: 1600, tipo: 'empresa', estado: 'Emitido' },
      { n: '—', fecha: '24/06', cliente: 'María Quispe', monto: 900, tipo: 'persona', estado: 'Por emitir' },
    ],
    pendientes: [
      { text: 'Emitir el recibo pendiente a María Quispe (S/ 900).', goto: 'recibos' },
      { text: 'Tramitar la suspensión de retenciones (Formulario 1609).', goto: 'declaracion' },
      { text: 'Declaración mensual: vence el 18 de julio (tu RUC termina en 4).', goto: 'declaracion' },
    ],
    declaraciones: [],
    chat: [
      { who: 'bot', text: 'Hola, Cliente Uno. Pregúntame lo que quieras sobre tu situación de 4ta categoría.' },
      { who: 'user', text: '¿Me conviene suspender las retenciones?' },
      { who: 'bot', text: 'Sí. Proyectas cerrar el año cerca de S/ 43,200, por debajo del límite de S/ 48,125, pero las empresas te retienen el 8 % en cada recibo. Con el Formulario 1609 dejarían de hacerlo y tendrías ese dinero antes. ¿Lo tramitamos?' },
    ],
  },

  // ── Cliente Dos: le fue bien, superó el límite anual → debe declarar y pagar. ──
  dos: {
    id: 'dos',
    nombre: 'Cliente Dos',
    initial: 'D',
    email: 'cliente2@sumtime.pe',
    titular: 'superó el límite: declara y paga este mes',
    perfil: { rubro: 'Psicólogo/a', situacion: 'A' },
    ruc: '10708060451',
    rucTermina: 7,
    venceJulio: '22 de julio',
    proyeccionAnio: 96000,
    clientes: [
      { nombre: 'Clínica San Rafael SAC', doc: '20548899001', tipo: 'empresa', facturadoAnio: 20000 },
      { nombre: 'Colegio Andino SAC', doc: '20556677889', tipo: 'empresa', facturadoAnio: 16000 },
      { nombre: 'Pacientes particulares', doc: 'varios', tipo: 'persona', facturadoAnio: 16000 },
    ],
    servicios: [
      { fecha: '03/06', cliente: 'Clínica San Rafael SAC', desc: 'Evaluaciones psicológicas', monto: 2500, estado: 'Facturado' },
      { fecha: '10/06', cliente: 'Pacientes particulares', desc: 'Terapia individual (paquete)', monto: 1500, estado: 'Facturado' },
      { fecha: '17/06', cliente: 'Pacientes particulares', desc: 'Sesiones de terapia', monto: 1200, estado: 'Facturado' },
      { fecha: '24/06', cliente: 'Pacientes particulares', desc: 'Sesiones de terapia', monto: 800, estado: 'Facturado' },
      { fecha: '26/06', cliente: 'Colegio Andino SAC', desc: 'Taller para docentes', monto: 1800, estado: 'En proceso' },
      { fecha: '28/06', cliente: 'Pacientes particulares', desc: 'Primera consulta', monto: 300, estado: 'Por facturar' },
    ],
    recibos: [
      { n: 'E001-0120', fecha: '03/06', cliente: 'Clínica San Rafael SAC', monto: 2500, tipo: 'empresa', estado: 'Emitido' },
      { n: 'E001-0121', fecha: '10/06', cliente: 'Paciente particular', monto: 1500, tipo: 'persona', estado: 'Emitido' },
      { n: 'E001-0122', fecha: '17/06', cliente: 'Paciente particular', monto: 1200, tipo: 'persona', estado: 'Emitido' },
      { n: 'E001-0123', fecha: '24/06', cliente: 'Paciente particular', monto: 800, tipo: 'persona', estado: 'Emitido' },
    ],
    pendientes: [
      { text: 'Declarar y pagar el saldo del mes (Formulario Virtual 616 + NPS).', goto: 'declaracion' },
      { text: 'Pagar el NPS en tu banco antes del 22 de julio (tu RUC termina en 7).', goto: 'declaracion' },
      { text: 'Emitir el recibo pendiente a un paciente (S/ 300).', goto: 'recibos' },
    ],
    declaraciones: [
      { periodo: 'Mayo 2026', base: 7000, impuesto: 560, pagado: 360, estado: 'Declarada' },
    ],
    chat: [
      { who: 'bot', text: 'Hola, Cliente Dos. Este mes hay novedades en tu situación de 4ta.' },
      { who: 'user', text: '¿Por qué ahora me toca pagar?' },
      { who: 'bot', text: 'Tus ingresos acumulados del año (S/ 52,000) superaron el límite de S/ 48,125, así que pasas a hacer pagos a cuenta. Este mes, de tus S/ 6,000 facturados, el impuesto es S/ 480; ya te retuvieron S/ 200, así que pagas la diferencia: S/ 280. Te dejé listo el Formulario Virtual 616 y el NPS para el banco.' },
    ],
  },
};

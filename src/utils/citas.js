/** Utilidades de fechas para la agenda de citas (todo en la hora local del navegador). */

const dosDigitos = (n) => String(n).padStart(2, '0');

/** Fecha local en formato YYYY-MM-DD (sin desfase por UTC). */
export function fechaIso(fecha = new Date()) {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

export const hoyIso = () => fechaIso(new Date());

export function sumarDias(dias, desde = new Date()) {
  const d = new Date(desde);
  d.setDate(d.getDate() + dias);
  return fechaIso(d);
}

/** Date con la fecha y hora de la cita. */
export function fechaHoraCita({ fecha, hora }) {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, h, min);
}

/** Una solicitud sigue activa si no ha vencido su plazo ni ha pasado la hora de la cita. */
export function esCitaActiva(cita, ahora = new Date()) {
  return new Date(cita.vence) > ahora && fechaHoraCita(cita) > ahora;
}

/**
 * Estado que se muestra al visitante.
 * `revision` viene de volver a consultar la disponibilidad en la API:
 *   'libre' | 'ocupado' | 'sin-medico' | 'no-atiende' | undefined (aún no se revisa)
 */
export function estadoCita(cita, revision) {
  if (!esCitaActiva(cita)) {
    return { texto: 'Vencida', clase: 'vencida', detalle: 'El plazo para confirmarla terminó. Puedes volver a solicitarla.' };
  }
  if (revision === 'sin-medico') {
    return { texto: 'Médico no disponible', clase: 'conflicto', detalle: 'El médico ya no está disponible para agendar.' };
  }
  if (revision === 'ocupado' || revision === 'no-atiende') {
    return { texto: 'Horario ocupado', clase: 'conflicto', detalle: 'Alguien más reservó este horario. Cancela esta solicitud y elige otro.' };
  }
  return { texto: 'Pendiente de confirmar', clase: 'pendiente', detalle: 'Se confirmará cuando inicies sesión como paciente.' };
}

export const formatoFechaLarga = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const formatoFechaHora = (iso) =>
  new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

export const formatoFechaCorta = (iso) =>
  new Date(iso).toLocaleDateString('es-MX', { dateStyle: 'medium' });

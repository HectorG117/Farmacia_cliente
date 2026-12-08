import http from './http';
import { ErrorApi, normalizarError } from './errores';
import { mapearProducto } from './clientePublicoService';

/**
 * Servicios de la Actividad 5.7 (carrito, lista de deseos y agenda de citas).
 * Igual que en la 5.3, ninguna petición lleva Authorization: Bearer.
 */

function extraer(respuesta) {
  if (respuesta.status !== 200) {
    throw new ErrorApi(respuesta.status, `Respuesta inesperada (${respuesta.status})`, 'El servidor respondió con un estado no esperado.');
  }
  return respuesta.data?.data;
}

/**
 * GET /catalogo/lote?ids=1,2,3
 * Recupera los datos ACTUALES de los productos guardados en el carrito o la lista.
 * Devuelve { productos: Map<id, producto>, faltantes: number[] }.
 */
export async function getProductosPorIds(ids) {
  const unicos = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (!unicos.length) return { productos: new Map(), faltantes: [] };

  try {
    const respuesta = await http.get('catalogo/lote', { params: { ids: unicos.join(',') } });
    const data = extraer(respuesta) ?? {};
    const productos = new Map((data.productos ?? []).map((p) => [Number(p.id), mapearProducto(p)]));
    return { productos, faltantes: (data.faltantes ?? []).map(Number) };
  } catch (error) {
    throw normalizarError(error);
  }
}

/** GET /medicos?especialidad= -> médicos activos y horario de atención. */
export async function getMedicos(especialidad = '') {
  try {
    const respuesta = await http.get('medicos', { params: especialidad ? { especialidad } : {} });
    const data = extraer(respuesta) ?? {};
    return {
      medicos: data.medicos ?? [],
      horario: data.horario ?? [],
      minutosPorCita: data.minutos_por_cita ?? 30,
      diasMaximos: data.dias_maximos ?? 60,
    };
  } catch (error) {
    throw normalizarError(error);
  }
}

/** GET /medicos/{id}/disponibilidad?fecha=YYYY-MM-DD -> horarios libres/ocupados. */
export async function getDisponibilidad(medicoId, fecha) {
  if (!/^\d+$/.test(String(medicoId))) {
    throw new ErrorApi(404, 'Médico no encontrado', 'El médico seleccionado no es válido.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha))) {
    throw new ErrorApi(422, 'Fecha no válida', 'Selecciona una fecha válida.');
  }
  try {
    const respuesta = await http.get(`medicos/${medicoId}/disponibilidad`, { params: { fecha } });
    const data = extraer(respuesta) ?? {};
    return {
      medico: data.medico ?? null,
      fecha: data.fecha,
      atiende: Boolean(data.atiende),
      libres: data.libres ?? 0,
      horarios: data.horarios ?? [],
    };
  } catch (error) {
    throw normalizarError(error);
  }
}

/**
 * POST /recetas/consulta { folio, email }
 * Devuelve la receta con los medicamentos que indicó el médico.
 * El correo solo se usa para esta verificación: nunca se guarda en el navegador.
 */
export async function consultarReceta(folio, email) {
  try {
    const respuesta = await http.post('recetas/consulta', { folio: Number(folio), email: email.trim() });
    const data = extraer(respuesta);
    if (!data) throw new ErrorApi(404, 'Receta no encontrada', 'No encontramos una receta con ese folio y correo.');
    return {
      ...data,
      medicamentos: (data.medicamentos ?? []).map((m) => ({
        ...m,
        producto_id: Number(m.producto_id),
        producto: m.producto ? mapearProducto(m.producto) : null,
      })),
    };
  } catch (error) {
    throw normalizarError(error);
  }
}

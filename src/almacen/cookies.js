import { VERSION_DATOS } from './config';

/**
 * Lectura y escritura de cookies con contenido JSON.
 *
 * Formato guardado (codificado con encodeURIComponent):
 *   { "v": 1, "exp": "2026-12-28T...", "items": [ ... ] }
 *
 * - "exp" se guarda también dentro del valor para poder mostrar al usuario
 *   hasta cuándo se conserva su información y para descartarla si ya venció
 *   (por ejemplo, si el reloj del equipo cambió).
 * - Cada escritura renueva la fecha de expiración (expiración deslizante).
 * - Si la cookie no existe, está dañada o tiene otra versión, se regresa una lista vacía.
 */

/** Los navegadores limitan cada cookie a ~4 KB; se deja margen para el nombre y atributos. */
export const TAMANO_MAXIMO_COOKIE = 3800;

export class CookieLlenaError extends Error {
  constructor(nombre) {
    super(`No hay espacio suficiente en la cookie ${nombre}.`);
    this.name = 'CookieLlenaError';
  }
}

function leerCruda(nombre) {
  const prefijo = `${nombre}=`;
  const encontrada = document.cookie.split('; ').find((c) => c.startsWith(prefijo));
  return encontrada ? encontrada.slice(prefijo.length) : null;
}

/** Devuelve { items, expira } o { items: [], expira: null } si no hay datos válidos. */
export function leerCookieJson(nombre) {
  const cruda = leerCruda(nombre);
  if (!cruda) return { items: [], expira: null };

  try {
    const datos = JSON.parse(decodeURIComponent(cruda));
    const vencida = datos?.exp && new Date(datos.exp) < new Date();
    if (datos?.v !== VERSION_DATOS || !Array.isArray(datos.items) || vencida) {
      borrarCookie(nombre);
      return { items: [], expira: null };
    }
    return { items: datos.items, expira: datos.exp ?? null };
  } catch {
    // Contenido dañado o modificado a mano: se limpia para no romper la aplicación
    borrarCookie(nombre);
    return { items: [], expira: null };
  }
}

/** Guarda la lista y renueva la expiración. Lanza CookieLlenaError si excede el tamaño. */
export function guardarCookieJson(nombre, items, dias) {
  if (!items.length) {
    borrarCookie(nombre);
    return null;
  }

  const expira = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  const valor = encodeURIComponent(JSON.stringify({ v: VERSION_DATOS, exp: expira.toISOString(), items }));

  if (valor.length > TAMANO_MAXIMO_COOKIE) {
    throw new CookieLlenaError(nombre);
  }

  document.cookie = `${nombre}=${valor}; expires=${expira.toUTCString()}; path=/; SameSite=Lax`;
  return expira.toISOString();
}

export function borrarCookie(nombre) {
  document.cookie = `${nombre}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

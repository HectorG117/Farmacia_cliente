import { VERSION_DATOS } from './config';

/**
 * Almacenamiento de sesión (sessionStorage) para el carrito.
 *
 * - La información vive mientras la pestaña esté abierta: sobrevive a recargas (F5)
 *   y a la navegación entre vistas, pero se borra al cerrar la pestaña o el navegador.
 * - Formato: { "v": 1, "actualizado": "ISO", "items": [ ... ] }
 * - Si el navegador bloquea el almacenamiento (modo privado estricto), la aplicación
 *   sigue funcionando solo en memoria.
 */

export function leerSesionJson(clave) {
  try {
    const cruda = window.sessionStorage.getItem(clave);
    if (!cruda) return [];
    const datos = JSON.parse(cruda);
    if (datos?.v !== VERSION_DATOS || !Array.isArray(datos.items)) {
      window.sessionStorage.removeItem(clave);
      return [];
    }
    return datos.items;
  } catch {
    try { window.sessionStorage.removeItem(clave); } catch { /* sin acceso al almacenamiento */ }
    return [];
  }
}

export function guardarSesionJson(clave, items) {
  try {
    if (!items.length) {
      window.sessionStorage.removeItem(clave);
      return;
    }
    window.sessionStorage.setItem(
      clave,
      JSON.stringify({ v: VERSION_DATOS, actualizado: new Date().toISOString(), items }),
    );
  } catch {
    /* Sin acceso al almacenamiento: los datos permanecen solo en memoria */
  }
}

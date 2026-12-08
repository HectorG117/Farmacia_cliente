/**
 * Persistencia de la sesión del cliente (proyecto final).
 *
 * | Dato              | Mecanismo     | Clave    | Permanencia                                  |
 * |-------------------|---------------|----------|----------------------------------------------|
 * | Token Sanctum     | localStorage  | fv_auth  | Hasta cerrar sesión o que la API lo rechace  |
 * | Datos del usuario | localStorage  | fv_auth  | Se refrescan con GET /perfil al abrir la app |
 *
 * Solo se guarda el token y los datos públicos del perfil (nunca la contraseña).
 */
const CLAVE = 'fv_auth';
const VERSION = 1;

export function leerSesion() {
  try {
    const cruda = window.localStorage.getItem(CLAVE);
    if (!cruda) return null;
    const datos = JSON.parse(cruda);
    if (datos?.v !== VERSION || typeof datos.token !== 'string' || !datos.token) {
      window.localStorage.removeItem(CLAVE);
      return null;
    }
    return { token: datos.token, usuario: datos.usuario ?? null };
  } catch {
    return null;
  }
}

export function guardarSesion(token, usuario) {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, token, usuario, guardado: new Date().toISOString() }));
  } catch {
    /* Sin acceso al almacenamiento: la sesión dura solo mientras la página siga abierta */
  }
}

export function borrarSesion() {
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    /* nada que borrar */
  }
}

/** Token actual (lo usa el interceptor de Axios en cada petición). */
export function tokenActual() {
  return leerSesion()?.token ?? null;
}

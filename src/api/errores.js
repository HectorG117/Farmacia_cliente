/**
 * Traduce cualquier error de Axios a un objeto uniforme que las vistas
 * pueden mostrar: { status, titulo, mensaje }.
 * Valida explícitamente 404 (no encontrado) y 500 (error del servidor).
 */
export class ErrorApi extends Error {
  constructor(status, titulo, mensaje, errores = null) {
    super(mensaje);
    this.status = status;
    this.titulo = titulo;
    // Errores por campo que regresa Laravel en un 422: { campo: ['mensaje'] }
    this.errores = errores;
  }

  /** Primer mensaje de validación disponible, o el mensaje general. */
  get detalle() {
    const primero = this.errores && Object.values(this.errores).flat()[0];
    return primero || this.message;
  }
}

export function normalizarError(error) {
  if (error instanceof ErrorApi) return error;

  // El servidor respondió con un código de error
  if (error?.response) {
    const { status, data } = error.response;
    const mensajeApi = data?.message;

    if (status === 404) {
      return new ErrorApi(404, 'No encontrado (404)', mensajeApi || 'El recurso que buscas no existe o ya no está disponible.');
    }
    if (status === 401) {
      return new ErrorApi(401, 'Sesión no válida', 'Tu sesión expiró o no has iniciado sesión. Vuelve a entrar para continuar.');
    }
    if (status === 403) {
      return new ErrorApi(403, 'Acceso denegado', mensajeApi || 'No tienes permiso para realizar esta acción.', data?.errors ?? null);
    }
    if (status === 409) {
      return new ErrorApi(409, 'Operación duplicada', mensajeApi || 'Esta operación ya se había realizado.', data?.errors ?? null);
    }
    if (status === 502 || status === 503) {
      // Falla de un servicio externo (Mercado Pago, Cloudinary, Google): Laravel manda el detalle en "errors"
      return new ErrorApi(status, mensajeApi || 'Servicio externo no disponible', 'Un servicio externo no respondió. Intenta de nuevo.', data?.errors ?? null);
    }
    if (status >= 500) {
      return new ErrorApi(status, `Error del servidor (${status})`, 'El servidor tuvo un problema al procesar la solicitud. Intenta de nuevo en unos minutos.');
    }
    if (status === 422) {
      return new ErrorApi(422, 'Datos no válidos', mensajeApi || 'Revisa la información capturada.', data?.errors ?? null);
    }
    if (status === 429) {
      return new ErrorApi(429, 'Demasiados intentos', 'Hiciste demasiadas consultas seguidas. Espera un minuto e inténtalo de nuevo.');
    }
    return new ErrorApi(status, `Error ${status}`, mensajeApi || 'La solicitud no pudo completarse.');
  }

  // La petición salió pero no hubo respuesta (servidor apagado, CORS, sin red)
  if (error?.request) {
    if (error.code === 'ECONNABORTED') {
      return new ErrorApi(0, 'Tiempo de espera agotado', 'El servidor tardó demasiado en responder.');
    }
    return new ErrorApi(0, 'Sin conexión con el servidor', 'No se pudo contactar a la API. Verifica tu conexión o intenta más tarde.');
  }

  return new ErrorApi(0, 'Error inesperado', error?.message || 'Ocurrió un error desconocido.');
}

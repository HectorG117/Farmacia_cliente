/**
 * Configuración del almacenamiento temporal del cliente (Actividad 5.7).
 *
 * | Funcionalidad     | Mecanismo                  | Clave         | Permanencia                              |
 * |-------------------|----------------------------|---------------|------------------------------------------|
 * | Carrito           | Sesión (sessionStorage)    | fv_carrito    | Mientras la pestaña siga abierta         |
 * | Lista de deseos   | Cookie                     | fv_deseos     | 30 días desde la última modificación     |
 * | Recetas guardadas | Cookie                     | fv_recetas    | 30 días desde la última modificación     |
 * | Solicitudes cita  | Cookie                     | fv_citas      | 7 días; cada solicitud vence a las 48 h  |
 *
 * En ningún caso se guarda la información completa del producto o del médico:
 * solo identificadores y los datos que el usuario capturó. Nombre, imagen, precio
 * y existencias se consultan de nuevo a la API cada vez que se muestran.
 */
export const CLAVES = {
  carrito: 'fv_carrito',
  deseos: 'fv_deseos',
  recetas: 'fv_recetas',
  citas: 'fv_citas',
};

export const DIAS_COOKIE_DESEOS = 30;
export const DIAS_COOKIE_CITAS = 7;

/** Horas que tiene el visitante para confirmar su cita (registrándose) antes de que venza. */
export const HORAS_VIGENCIA_CITA = 48;

export const LIMITES = {
  cantidadMaximaPorProducto: 99,
  productosEnCarrito: 50,
  elementosEnLista: 30,
  recetasGuardadas: 5,
  citasActivas: 5,
};

/** Versión del formato; si cambia, los datos guardados con otro formato se descartan. */
export const VERSION_DATOS = 1;

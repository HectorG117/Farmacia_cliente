/**
 * Transformaciones dinámicas de Cloudinary desde el cliente.
 * Cloudinary aplica la transformación al vuelo con solo cambiar la URL:
 *   https://res.cloudinary.com/<nube>/image/upload/<transformación>/<carpeta>/<imagen>
 * Si la URL no es de Cloudinary (p. ej. foto de Google o del servidor), se regresa igual.
 */
export function esCloudinary(url) {
  return typeof url === 'string' && /res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url);
}

export function transformar(url, transformacion) {
  if (!esCloudinary(url) || !transformacion) return url;
  return url.replace('/image/upload/', `/image/upload/${transformacion}/`);
}

export const TRANSFORMACIONES = {
  mini: 'c_thumb,g_face,w_96,h_96,r_max,q_auto,f_auto',
  perfil: 'c_fill,g_face,w_320,h_320,q_auto,f_auto',
  gris: 'c_fill,g_face,w_320,h_320,e_grayscale,q_auto,f_auto',
  sepia: 'c_fill,g_face,w_320,h_320,e_sepia,q_auto,f_auto',
  pixel: 'c_fill,g_face,w_320,h_320,e_pixelate_faces:12,q_auto,f_auto',
};

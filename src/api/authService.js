import http from './http';
import { normalizarError } from './errores';

/**
 * Servicios de cuenta del cliente (Laravel Sanctum).
 *   POST /login            { email, password }
 *   POST /register         { name, email, password, password_confirmation, recaptcha_token }
 *   POST /auth/google      { credential }  -> ID token de Google Sign-In
 *   POST /logout
 *   GET  /perfil · PATCH /perfil
 *   POST /perfil/avatar (multipart) · DELETE /perfil/avatar   -> Cloudinary
 */

async function ejecutar(promesa) {
  try {
    const { data } = await promesa;
    return data;
  } catch (error) {
    throw normalizarError(error);
  }
}

export async function iniciarSesion(email, password) {
  const data = await ejecutar(http.post('login', { email: email.trim(), password }));
  return { token: data.token, usuario: data.user };
}

export async function registrarse(datos, recaptchaToken) {
  const data = await ejecutar(http.post('register', {
    name: datos.name.trim(),
    email: datos.email.trim(),
    password: datos.password,
    password_confirmation: datos.password_confirmation,
    recaptcha_token: recaptchaToken,
  }));
  return { token: data.token, usuario: data.user };
}

export async function iniciarConGoogle(credential) {
  const data = await ejecutar(http.post('auth/google', { credential }));
  return { token: data.token, usuario: data.user, mensaje: data.message };
}

export async function cerrarSesionApi() {
  try {
    await http.post('logout');
  } catch {
    /* Si el token ya no era válido, de todos modos se cierra la sesión local */
  }
}

export async function obtenerPerfil() {
  const data = await ejecutar(http.get('perfil'));
  return data.data;
}

export async function actualizarPerfil(campos) {
  const data = await ejecutar(http.patch('perfil', campos));
  return { usuario: data.data, mensaje: data.message };
}

export async function subirAvatar(archivo, alProgresar) {
  const formulario = new FormData();
  formulario.append('avatar', archivo);
  const data = await ejecutar(http.post('perfil/avatar', formulario, {
    timeout: 60000,
    onUploadProgress: (e) => e.total && alProgresar?.(Math.round((e.loaded / e.total) * 100)),
  }));
  return { usuario: data.data, mensaje: data.message };
}

export async function eliminarAvatar() {
  const data = await ejecutar(http.delete('perfil/avatar'));
  return { usuario: data.data, mensaje: data.message };
}

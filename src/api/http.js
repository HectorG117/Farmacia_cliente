import axios from 'axios';
import { borrarSesion, tokenActual } from '../almacen/auth';

/**
 * Cliente HTTP (Axios) para la API de Laravel.
 *
 * Interceptores (proyecto final):
 *  - Petición: si hay sesión, agrega "Authorization: Bearer <token Sanctum>".
 *    Las rutas públicas (catálogo, médicos…) lo ignoran; las privadas lo exigen.
 *  - Respuesta: si la API contesta 401 a una petición que llevaba token, la sesión
 *    expiró o fue revocada: se borra y se avisa a la app con el evento "fv:sesion-expirada".
 */
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1/client/').replace(/\/?$/, '/');

// Origen del backend (http://localhost:8000), usado para reconstruir las rutas de imágenes
export const API_ORIGIN = new URL(API_URL).origin;

export const EVENTO_SESION_EXPIRADA = 'fv:sesion-expirada';

const http = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = tokenActual();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    const llevabaToken = Boolean(error?.config?.headers?.Authorization);
    if (error?.response?.status === 401 && llevabaToken) {
      borrarSesion();
      window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA));
    }
    return Promise.reject(error);
  },
);

export default http;

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { borrarSesion, guardarSesion, leerSesion } from '../almacen/auth';
import { EVENTO_SESION_EXPIRADA } from '../api/http';
import {
  cerrarSesionApi,
  iniciarConGoogle,
  iniciarSesion,
  obtenerPerfil,
  registrarse,
} from '../api/authService';
import { useTienda } from './TiendaContext';

/**
 * Sesión del cliente con Laravel Sanctum.
 * - Al abrir la app se lee el token de localStorage y se valida con GET /perfil.
 * - "listo" indica que ya se sabe si hay sesión (las rutas privadas esperan a que sea true).
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { notificar } = useTienda();
  const inicial = leerSesion();
  const [token, setToken] = useState(inicial?.token ?? null);
  const [usuario, setUsuario] = useState(inicial?.usuario ?? null);
  const [listo, setListo] = useState(!inicial?.token);

  const aplicar = useCallback((nuevoToken, nuevoUsuario) => {
    setToken(nuevoToken);
    setUsuario(nuevoUsuario);
    guardarSesion(nuevoToken, nuevoUsuario);
  }, []);

  const limpiar = useCallback(() => {
    borrarSesion();
    setToken(null);
    setUsuario(null);
  }, []);

  // Validación del token guardado
  useEffect(() => {
    if (!inicial?.token) return undefined;
    let activo = true;
    obtenerPerfil()
      .then((perfil) => activo && aplicar(inicial.token, perfil))
      .catch((error) => {
        if (activo && error.status === 401) limpiar();
      })
      .finally(() => activo && setListo(true));
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El interceptor de Axios avisa cuando la API rechaza el token
  useEffect(() => {
    const alExpirar = () => {
      setToken(null);
      setUsuario(null);
      notificar('error', 'Tu sesión expiró. Inicia sesión de nuevo.');
    };
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  }, [notificar]);

  const entrar = useCallback(async (email, password) => {
    const { token: t, usuario: u } = await iniciarSesion(email, password);
    aplicar(t, u);
    notificar('exito', `¡Hola, ${u?.name?.split(' ')[0] ?? 'de nuevo'}!`);
    return u;
  }, [aplicar, notificar]);

  const registrar = useCallback(async (datos, recaptchaToken) => {
    const { token: t, usuario: u } = await registrarse(datos, recaptchaToken);
    aplicar(t, u);
    notificar('exito', 'Cuenta creada. ¡Bienvenido a Farmacia Vital!');
    return u;
  }, [aplicar, notificar]);

  const entrarConGoogle = useCallback(async (credential) => {
    const { token: t, usuario: u, mensaje } = await iniciarConGoogle(credential);
    aplicar(t, u);
    notificar('exito', mensaje || 'Sesión iniciada con Google.');
    return u;
  }, [aplicar, notificar]);

  const salir = useCallback(async () => {
    await cerrarSesionApi();
    window.google?.accounts?.id?.disableAutoSelect?.();
    limpiar();
    notificar('exito', 'Sesión cerrada.');
  }, [limpiar, notificar]);

  const actualizarUsuario = useCallback((u) => {
    setUsuario(u);
    if (token) guardarSesion(token, u);
  }, [token]);

  const valor = useMemo(() => ({
    usuario, token, listo, autenticado: Boolean(token && usuario),
    entrar, registrar, entrarConGoogle, salir, actualizarUsuario,
  }), [usuario, token, listo, entrar, registrar, entrarConGoogle, salir, actualizarUsuario]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return contexto;
}

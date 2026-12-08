import { useEffect, useRef, useState } from 'react';
import { cargarScript } from '../utils/scripts';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/**
 * Botón oficial de Google Sign-In (Google Identity Services, OAuth 2.0 / OpenID Connect).
 * Google entrega un "ID token" (credential) que se manda a Laravel para validarlo
 * y obtener un token de Sanctum.
 */
export default function BotonGoogle({ onCredencial, texto = 'signin_with', deshabilitado = false }) {
  const contenedor = useRef(null);
  const callback = useRef(onCredencial);
  const [estado, setEstado] = useState(CLIENT_ID ? 'cargando' : 'sin-configurar');

  callback.current = onCredencial;

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let activo = true;

    cargarScript('https://accounts.google.com/gsi/client')
      .then(() => {
        if (!activo || !contenedor.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (respuesta) => respuesta?.credential && callback.current?.(respuesta.credential),
          ux_mode: 'popup',
          cancel_on_tap_outside: true,
        });
        contenedor.current.innerHTML = '';
        window.google.accounts.id.renderButton(contenedor.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: texto,
          locale: 'es',
          width: Math.min(360, contenedor.current.offsetWidth || 320),
        });
        setEstado('listo');
      })
      .catch(() => activo && setEstado('error'));

    return () => {
      activo = false;
    };
  }, [texto]);

  if (estado === 'sin-configurar') {
    return <p className="nota nota-centrada">Inicio con Google no disponible: falta <code>VITE_GOOGLE_CLIENT_ID</code>.</p>;
  }

  return (
    <div className={`google-btn ${deshabilitado ? 'deshabilitado' : ''}`} aria-busy={estado === 'cargando'}>
      <div ref={contenedor} />
      {estado === 'cargando' && <span className="nota">Cargando Google…</span>}
      {estado === 'error' && <span className="campo-error">No se pudo cargar el botón de Google. Revisa tu conexión.</span>}
    </div>
  );
}

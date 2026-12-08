import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { cargarScript } from '../utils/scripts';

const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '';
export const RECAPTCHA_CONFIGURADO = Boolean(SITE_KEY);

/**
 * Casilla Google reCAPTCHA v2 ("No soy un robot").
 * - onCambio(token): recibe el token cuando el usuario lo resuelve y '' cuando expira.
 * - ref.reiniciar(): limpia la casilla (cada token solo sirve una vez en el servidor).
 * Sin VITE_RECAPTCHA_SITE_KEY muestra un aviso; Laravel solo lo omite en APP_ENV=local.
 */
const Recaptcha = forwardRef(function Recaptcha({ onCambio }, ref) {
  const contenedor = useRef(null);
  const widget = useRef(null);
  const callback = useRef(onCambio);
  const [estado, setEstado] = useState(SITE_KEY ? 'cargando' : 'sin-configurar');

  callback.current = onCambio;

  useImperativeHandle(ref, () => ({
    reiniciar() {
      if (widget.current !== null && window.grecaptcha) window.grecaptcha.reset(widget.current);
      callback.current?.('');
    },
  }));

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let activo = true;

    cargarScript('https://www.google.com/recaptcha/api.js?render=explicit&hl=es')
      .then(() => new Promise((resolve) => window.grecaptcha.ready(resolve)))
      .then(() => {
        if (!activo || !contenedor.current || widget.current !== null) return;
        widget.current = window.grecaptcha.render(contenedor.current, {
          sitekey: SITE_KEY,
          callback: (token) => callback.current?.(token),
          'expired-callback': () => callback.current?.(''),
          'error-callback': () => callback.current?.(''),
        });
        setEstado('listo');
      })
      .catch(() => activo && setEstado('error'));

    return () => {
      activo = false;
    };
  }, []);

  if (estado === 'sin-configurar') {
    return (
      <div className="recaptcha recaptcha-aviso">
        reCAPTCHA no configurado (falta <code>VITE_RECAPTCHA_SITE_KEY</code>). En producción esta casilla es obligatoria.
      </div>
    );
  }

  return (
    <div className="recaptcha">
      <div ref={contenedor} />
      {estado === 'cargando' && <span className="nota">Cargando verificación de seguridad…</span>}
      {estado === 'error' && <span className="campo-error">No se pudo cargar reCAPTCHA. Revisa tu conexión y recarga la página.</span>}
    </div>
  );
});

export default Recaptcha;

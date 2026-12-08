import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BotonGoogle from '../components/BotonGoogle';
import Recaptcha, { RECAPTCHA_CONFIGURADO } from '../components/Recaptcha';

const VACIO = { name: '', email: '', password: '', password_confirmation: '' };

function validar(f) {
  const errores = {};
  if (f.name.trim().length < 3) errores.name = 'Escribe tu nombre completo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errores.email = 'Escribe un correo válido.';
  if (f.password.length < 8) errores.password = 'La contraseña debe tener al menos 8 caracteres.';
  if (f.password !== f.password_confirmation) errores.password_confirmation = 'Las contraseñas no coinciden.';
  return errores;
}

export default function RegistroView() {
  const { registrar, entrarConGoogle } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const destino = state?.desde || '/mi-cuenta';
  const captcha = useRef(null);

  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [token, setToken] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrores((er) => ({ ...er, [name]: undefined }));
  };

  async function enviar(e) {
    e.preventDefault();
    const locales = validar(form);
    if (RECAPTCHA_CONFIGURADO && !token) locales.recaptcha_token = 'Marca la casilla "No soy un robot".';
    setErrores(locales);
    if (Object.keys(locales).length) return;

    setEnviando(true);
    setError(null);
    try {
      await registrar(form, token);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err);
      setErrores(Object.fromEntries(Object.entries(err.errores ?? {}).map(([k, v]) => [k, [].concat(v)[0]])));
      captcha.current?.reiniciar(); // el token de reCAPTCHA solo sirve una vez
      setEnviando(false);
    }
  }

  async function conGoogle(credential) {
    setEnviando(true);
    setError(null);
    try {
      await entrarConGoogle(credential);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err);
      setEnviando(false);
    }
  }

  const campo = (nombre, etiqueta, tipo = 'text', autocompletar) => (
    <label className="campo">
      <span>{etiqueta}</span>
      <input
        type={tipo}
        name={nombre}
        autoComplete={autocompletar}
        value={form[nombre]}
        onChange={cambiar}
        aria-invalid={Boolean(errores[nombre])}
      />
      {errores[nombre] && <small className="campo-error">{errores[nombre]}</small>}
    </label>
  );

  return (
    <div className="contenedor seccion auth">
      <div className="panel auth-panel">
        <span className="eyebrow">Mi cuenta</span>
        <h1>Crea tu cuenta</h1>
        <p className="nota">Regístrate con Google en un clic o con tu correo.</p>

        {error && <div className="alerta alerta-error" role="alert">{error.detalle ?? error.message}</div>}

        <BotonGoogle onCredencial={conGoogle} texto="signup_with" deshabilitado={enviando} />

        <div className="separador-o"><span>o con tu correo</span></div>

        <form onSubmit={enviar} noValidate>
          {campo('name', 'Nombre completo', 'text', 'name')}
          {campo('email', 'Correo electrónico', 'email', 'email')}
          <div className="campos-fila">
            {campo('password', 'Contraseña', 'password', 'new-password')}
            {campo('password_confirmation', 'Confirmar contraseña', 'password', 'new-password')}
          </div>

          <Recaptcha ref={captcha} onCambio={(t) => { setToken(t); setErrores((er) => ({ ...er, recaptcha_token: undefined })); }} />
          {errores.recaptcha_token && <small className="campo-error">{errores.recaptcha_token}</small>}

          <button className="btn btn-primario btn-bloque" disabled={enviando}>
            {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>

        <p className="auth-pie">¿Ya tienes cuenta? <Link to="/login" state={state} className="enlace">Inicia sesión</Link></p>
      </div>
    </div>
  );
}

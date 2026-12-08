import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BotonGoogle from '../components/BotonGoogle';

export default function LoginView() {
  const { entrar, entrarConGoogle } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const destino = state?.desde || '/mi-cuenta';

  const [form, setForm] = useState({ email: '', password: '' });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError({ detalle: 'Escribe tu correo y tu contraseña.' });
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await entrar(form.email, form.password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err);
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

  return (
    <div className="contenedor seccion auth">
      <div className="panel auth-panel">
        <span className="eyebrow">Mi cuenta</span>
        <h1>Inicia sesión</h1>
        <p className="nota">Entra para confirmar tu pedido, pagar con Mercado Pago y consultar tus compras.</p>

        {state?.desde && <div className="alerta alerta-advertencia">Necesitas iniciar sesión para continuar.</div>}
        {error && <div className="alerta alerta-error" role="alert">{error.detalle ?? error.message}</div>}

        <BotonGoogle onCredencial={conGoogle} texto="signin_with" deshabilitado={enviando} />

        <div className="separador-o"><span>o con tu correo</span></div>

        <form onSubmit={enviar} noValidate>
          <label className="campo">
            <span>Correo electrónico</span>
            <input type="email" name="email" autoComplete="email" value={form.email} onChange={cambiar} required />
          </label>
          <label className="campo">
            <span>Contraseña</span>
            <input type="password" name="password" autoComplete="current-password" value={form.password} onChange={cambiar} required />
          </label>
          <button className="btn btn-primario btn-bloque" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Iniciar sesión'}
          </button>
        </form>

        <p className="auth-pie">¿No tienes cuenta? <Link to="/registro" state={state} className="enlace">Regístrate</Link></p>
      </div>
    </div>
  );
}

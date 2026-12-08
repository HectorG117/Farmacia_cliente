import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';

/**
 * Guardia de navegación (Route Guard) para las vistas privadas.
 * Sin sesión redirige a /login y recuerda la ruta para regresar después.
 */
export function RutaPrivada() {
  const { autenticado, listo } = useAuth();
  const ubicacion = useLocation();

  if (!listo) return <div className="contenedor seccion"><Spinner texto="Verificando tu sesión…" /></div>;
  if (!autenticado) {
    return <Navigate to="/login" replace state={{ desde: `${ubicacion.pathname}${ubicacion.search}` }} />;
  }
  return <Outlet />;
}

/** Login y registro: si ya hay sesión no tiene sentido mostrarlos. */
export function SoloInvitados() {
  const { autenticado, listo } = useAuth();
  const ubicacion = useLocation();

  if (!listo) return <div className="contenedor seccion"><Spinner texto="Verificando tu sesión…" /></div>;
  if (autenticado) return <Navigate to={ubicacion.state?.desde || '/mi-cuenta'} replace />;
  return <Outlet />;
}

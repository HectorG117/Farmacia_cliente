import { useTienda } from '../context/TiendaContext';

/** Avisos flotantes con el resultado de cada acción (agregar, quitar, validaciones). */
export default function Avisos() {
  const { avisos, quitarAviso } = useTienda();
  if (!avisos.length) return null;

  return (
    <div className="avisos-flotantes" role="status" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className={`toast toast-${a.tipo}`}>
          <span className="toast-icono" aria-hidden="true">{a.tipo === 'exito' ? '✓' : '!'}</span>
          <span>{a.texto}</span>
          <button onClick={() => quitarAviso(a.id)} aria-label="Cerrar aviso">×</button>
        </div>
      ))}
    </div>
  );
}

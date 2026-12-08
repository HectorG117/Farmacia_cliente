import { useTienda } from '../context/TiendaContext';

/** Corazón para guardar o quitar un producto de la lista de deseos. */
export default function BotonDeseo({ producto, conTexto = false, className = '' }) {
  const { estaEnDeseos, agregarDeseo, quitarDeseo } = useTienda();
  const guardado = estaEnDeseos(producto.id);

  const alternar = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (guardado) quitarDeseo(producto.id, producto.nombre);
    else agregarDeseo(producto);
  };

  return (
    <button
      type="button"
      className={`btn-deseo ${guardado ? 'activo' : ''} ${conTexto ? 'con-texto' : ''} ${className}`}
      onClick={alternar}
      aria-pressed={guardado}
      aria-label={guardado ? 'Quitar de mi lista de deseos' : 'Guardar en mi lista de deseos'}
      title={guardado ? 'Quitar de mi lista de deseos' : 'Guardar en mi lista de deseos'}
    >
      <span aria-hidden="true">{guardado ? '♥' : '♡'}</span>
      {conTexto && <span>{guardado ? 'En tu lista de deseos' : 'Guardar en lista de deseos'}</span>}
    </button>
  );
}

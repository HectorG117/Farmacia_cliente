import { Link } from 'react-router-dom';
import ImagenSegura from './ImagenSegura';
import BotonDeseo from './BotonDeseo';
import { useTienda } from '../context/TiendaContext';
import { etiquetaStock, formatoPrecio, sintesis } from '../utils/formato';

/**
 * Tarjeta del catálogo. El enlace al detalle y los botones de acción van separados
 * (un <button> no puede ir dentro de un <a>).
 */
export default function ProductCard({ producto, indice = 0 }) {
  const { agregarAlCarrito, carrito } = useTienda();
  const stock = etiquetaStock(producto.stock);
  const enCarrito = carrito.find((i) => i.id === producto.id)?.cantidad ?? 0;

  return (
    <article
      className={`card ${producto.disponible ? '' : 'card-agotada'}`}
      style={{ '--retraso': `${Math.min(indice, 12) * 45}ms` }}
    >
      <Link to={`/producto/${producto.id}`} className="card-enlace">
        <div className="card-media">
          <ImagenSegura src={producto.imagenUrl} alt={producto.nombre} />
          <span className={`chip-stock ${stock.clase}`}>{stock.texto}</span>
        </div>
        <div className="card-body">
          <span className="card-categoria">{producto.categoria}</span>
          <h3 className="card-titulo">{producto.nombre}</h3>
          <p className="card-sintesis">{sintesis(producto)}</p>
          <div className="card-pie">
            <span className="precio">{formatoPrecio(producto.precio)}</span>
            <span className="card-ver">Ver detalle →</span>
          </div>
        </div>
      </Link>

      <BotonDeseo producto={producto} className="card-deseo" />

      <div className="card-acciones">
        <button
          type="button"
          className="btn btn-primario btn-chico"
          disabled={!producto.disponible || enCarrito >= producto.stock}
          onClick={() => agregarAlCarrito(producto, 1)}
        >
          {!producto.disponible ? 'Agotado' : enCarrito >= producto.stock ? 'Sin más piezas' : 'Agregar al carrito'}
        </button>
        {enCarrito > 0 && <span className="card-en-carrito">{enCarrito} en carrito</span>}
      </div>
    </article>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTienda } from '../context/TiendaContext';
import useProductosGuardados from '../hooks/useProductosGuardados';
import ImagenSegura from '../components/ImagenSegura';
import SelectorCantidad from '../components/SelectorCantidad';
import Spinner from '../components/Spinner';
import { EstadoError, EstadoVacio } from '../components/Estados';
import { formatoPrecio } from '../utils/formato';

const IVA_INCLUIDO = 0.16;

/**
 * Vista del carrito.
 * En sesión solo hay { id, cantidad, precio de referencia }: nombre, imagen,
 * precio y existencias se consultan a la API (GET /catalogo/lote) cada vez.
 */
export default function CarritoView() {
  const { carrito, actualizarCantidad, quitarDelCarrito, vaciarCarrito, agregarDeseo, estaEnDeseos } = useTienda();
  const { productos, faltantes, cargando, error, recargar } = useProductosGuardados(carrito.map((i) => i.id));
  const { autenticado } = useAuth();
  const navigate = useNavigate();

  if (!carrito.length) {
    return (
      <div className="contenedor seccion">
        <Cabecera />
        <EstadoVacio titulo="Tu carrito está vacío" mensaje="Agrega productos desde el catálogo o desde tu lista de deseos.">
          <div className="estado-acciones">
            <Link className="btn btn-primario" to="/catalogo">Ir al catálogo</Link>
            <Link className="btn btn-secundario" to="/lista-deseos">Ver lista de deseos</Link>
          </div>
        </EstadoVacio>
      </div>
    );
  }

  if (cargando) return <div className="contenedor seccion"><Cabecera /><Spinner texto="Actualizando precios y existencias…" /></div>;
  if (error) return <div className="contenedor seccion"><Cabecera /><EstadoError error={error} onReintentar={recargar} /></div>;

  // Se combinan los datos guardados con los datos actuales de la API
  const lineas = carrito.map((item) => {
    const producto = productos.get(item.id);
    if (!producto || faltantes.includes(item.id)) return { item, producto: null, problema: 'inexistente' };

    const importe = producto.precio * item.cantidad;
    let problema = null;
    if (producto.stock <= 0) problema = 'agotado';
    else if (item.cantidad > producto.stock) problema = 'excede';
    const cambioPrecio = item.precio != null && Math.abs(item.precio - producto.precio) > 0.009;

    return { item, producto, importe, problema, cambioPrecio };
  });

  const validas = lineas.filter((l) => l.producto && !l.problema);
  const subtotal = validas.reduce((s, l) => s + l.importe, 0);
  const piezas = validas.reduce((s, l) => s + l.item.cantidad, 0);
  const iva = subtotal - subtotal / (1 + IVA_INCLUIDO);
  const conProblemas = lineas.filter((l) => l.problema).length;

  return (
    <div className="contenedor seccion">
      <Cabecera>
        <p className="nota">{carrito.length} producto{carrito.length === 1 ? '' : 's'} · datos actualizados desde la API</p>
      </Cabecera>

      {conProblemas > 0 && (
        <div className="alerta alerta-advertencia">
          {conProblemas === 1 ? 'Un producto necesita' : `${conProblemas} productos necesitan`} tu atención: revisa los avisos marcados abajo.
          Los productos con problema no se suman al total.
        </div>
      )}

      <div className="carrito">
        <div className="carrito-lineas">
          <div className="carrito-encabezado" aria-hidden="true">
            <span>Producto</span><span>Precio</span><span>Cantidad</span><span>Importe</span><span />
          </div>

          {lineas.map(({ item, producto, importe, problema, cambioPrecio }) => (
            <div key={item.id} className={`linea ${problema ? 'con-problema' : ''}`}>
              {producto ? (
                <>
                  <Link to={`/producto/${producto.id}`} className="linea-producto">
                    <ImagenSegura src={producto.imagenUrl} alt={producto.nombre} className="linea-img" />
                    <div>
                      <span className="card-categoria">{producto.categoria}</span>
                      <strong>{producto.nombre}</strong>
                      <small className="nota">Clave #{String(producto.id).padStart(5, '0')} · {producto.stock} en existencia</small>
                    </div>
                  </Link>
                  <div className="linea-precio" data-etiqueta="Precio">
                    {formatoPrecio(producto.precio)}
                    {cambioPrecio && <small className="aviso-precio">Antes {formatoPrecio(item.precio)}</small>}
                  </div>
                  <div data-etiqueta="Cantidad">
                    {producto.stock > 0 ? (
                      <SelectorCantidad
                        compacto
                        valor={item.cantidad}
                        maximo={producto.stock}
                        onCambiar={(n) => actualizarCantidad(item.id, n, producto.stock)}
                      />
                    ) : <span className="nota">—</span>}
                  </div>
                  <div className="linea-importe" data-etiqueta="Importe">{problema ? '—' : formatoPrecio(importe)}</div>
                  <div className="linea-acciones">
                    {!estaEnDeseos(producto.id) && (
                      <button className="btn-texto" onClick={() => agregarDeseo(producto)}>Guardar para después</button>
                    )}
                    <button className="btn-texto peligro" onClick={() => quitarDelCarrito(item.id, producto.nombre)}>Eliminar</button>
                  </div>
                  {problema && (
                    <div className="linea-problema">
                      {problema === 'agotado' && 'Este producto se agotó. Elimínalo o guárdalo en tu lista de deseos.'}
                      {problema === 'excede' && (
                        <>
                          Solo quedan {producto.stock} piezas y tienes {item.cantidad}.{' '}
                          <button className="btn-texto" onClick={() => actualizarCantidad(item.id, producto.stock, producto.stock)}>
                            Ajustar a {producto.stock}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="linea-problema linea-completa">
                  El producto #{item.id} ya no existe en el catálogo.{' '}
                  <button className="btn-texto peligro" onClick={() => quitarDelCarrito(item.id, `El producto #${item.id}`)}>Quitar</button>
                </div>
              )}
            </div>
          ))}

          <div className="carrito-pie-acciones">
            <Link to="/catalogo" className="btn btn-fantasma">← Seguir comprando</Link>
            <button className="btn btn-secundario peligro" onClick={() => window.confirm('¿Vaciar todo el carrito?') && vaciarCarrito()}>
              Vaciar carrito
            </button>
          </div>
        </div>

        <aside className="resumen">
          <h2>Resumen</h2>
          <dl>
            <div><dt>Piezas</dt><dd>{piezas}</dd></div>
            <div><dt>Subtotal</dt><dd>{formatoPrecio(subtotal - iva)}</dd></div>
            <div><dt>IVA (16 %, incluido)</dt><dd>{formatoPrecio(iva)}</dd></div>
            <div className="resumen-total"><dt>Total</dt><dd>{formatoPrecio(subtotal)}</dd></div>
          </dl>
          <button
            className="btn btn-primario btn-bloque"
            disabled={!validas.length || conProblemas > 0}
            onClick={() => navigate('/checkout')}
          >
            {autenticado ? 'Continuar con la compra' : 'Inicia sesión para comprar'}
          </button>
          <p className="nota">
            {conProblemas > 0
              ? 'Corrige los productos marcados para poder continuar.'
              : autenticado
                ? 'En el siguiente paso confirmas tu pedido y pagas con Mercado Pago.'
                : 'Te pediremos iniciar sesión (o entrar con Google) antes de confirmar el pedido. Tu carrito se conserva.'}
          </p>
        </aside>
      </div>
    </div>
  );
}

function Cabecera({ children }) {
  return (
    <header className="pagina-cabecera">
      <span className="eyebrow">Carrito de compras</span>
      <h1>Tu carrito</h1>
      {children}
    </header>
  );
}

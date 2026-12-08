import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTienda } from '../context/TiendaContext';
import { useAuth } from '../context/AuthContext';
import useProductosGuardados from '../hooks/useProductosGuardados';
import { crearPedido } from '../api/pedidosService';
import ImagenSegura from '../components/ImagenSegura';
import Spinner from '../components/Spinner';
import { EstadoError } from '../components/Estados';
import { formatoPrecio } from '../utils/formato';

/**
 * Paso 1 de la compra: confirmar el pedido.
 * Se envían solo { producto_id, cantidad }; Laravel vuelve a validar existencias,
 * toma los precios de la base de datos, descuenta inventario y registra el pedido.
 */
export default function CheckoutView() {
  const { carrito, vaciarCarrito, notificar } = useTienda();
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { productos, faltantes, cargando, error, recargar } = useProductosGuardados(carrito.map((i) => i.id));

  const [observaciones, setObservaciones] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(null);

  if (!carrito.length && !enviando) return <Navigate to="/carrito" replace />;

  if (cargando) return <div className="contenedor seccion"><Cabecera /><Spinner texto="Revisando existencias y precios…" /></div>;
  if (error) return <div className="contenedor seccion"><Cabecera /><EstadoError error={error} onReintentar={recargar} /></div>;

  const lineas = carrito.map((item) => {
    const producto = productos.get(item.id);
    const valido = producto && !faltantes.includes(item.id) && producto.stock >= item.cantidad && producto.stock > 0;
    return { item, producto, valido, importe: producto ? producto.precio * item.cantidad : 0 };
  });
  const conProblemas = lineas.filter((l) => !l.valido);
  const total = lineas.reduce((s, l) => s + (l.valido ? l.importe : 0), 0);

  async function confirmar() {
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const pedido = await crearPedido(carrito, observaciones);
      vaciarCarrito(true);
      notificar('exito', `Pedido #${pedido.id} registrado. Ahora realiza el pago.`);
      navigate(`/pagar/${pedido.id}`, { replace: true });
    } catch (err) {
      setErrorEnvio(err);
      setEnviando(false);
      if (err.status === 422) recargar();
    }
  }

  return (
    <div className="contenedor seccion">
      <Cabecera />
      <ol className="pasos" aria-label="Pasos de la compra">
        <li className="hecho">Carrito</li>
        <li className="actual">Confirmar pedido</li>
        <li>Pago con Mercado Pago</li>
      </ol>

      {conProblemas.length > 0 && (
        <div className="alerta alerta-advertencia">
          Hay productos agotados o sin existencias suficientes. <Link className="enlace" to="/carrito">Corrígelos en el carrito</Link> antes de continuar.
        </div>
      )}
      {errorEnvio && <div className="alerta alerta-error" role="alert">{errorEnvio.detalle ?? errorEnvio.message}</div>}

      <div className="carrito">
        <div className="carrito-lineas checkout-lineas">
          {lineas.map(({ item, producto, valido, importe }) => (
            <div key={item.id} className={`checkout-linea ${valido ? '' : 'con-problema'}`}>
              <ImagenSegura src={producto?.imagenUrl} alt={producto?.nombre ?? `Producto ${item.id}`} className="linea-img" />
              <div>
                <strong>{producto?.nombre ?? `Producto #${item.id}`}</strong>
                <small className="nota">{item.cantidad} × {producto ? formatoPrecio(producto.precio) : '—'}</small>
                {!valido && <small className="campo-error">No disponible en esa cantidad</small>}
              </div>
              <span className="linea-importe">{valido ? formatoPrecio(importe) : '—'}</span>
            </div>
          ))}

          <label className="campo checkout-notas">
            <span>Indicaciones para tu pedido (opcional)</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Recogeré en sucursal por la tarde."
            />
          </label>
        </div>

        <aside className="resumen">
          <h2>Resumen</h2>
          <dl>
            <div><dt>Cliente</dt><dd>{usuario?.name}</dd></div>
            <div><dt>Correo</dt><dd className="texto-corto">{usuario?.email}</dd></div>
            <div className="resumen-total"><dt>Total</dt><dd>{formatoPrecio(total)}</dd></div>
          </dl>
          <button
            className="btn btn-primario btn-bloque"
            onClick={confirmar}
            disabled={enviando || conProblemas.length > 0}
          >
            {enviando ? 'Registrando pedido…' : 'Confirmar pedido'}
          </button>
          <p className="nota">
            Al confirmar, apartamos los productos y registramos tu pedido. En el siguiente paso pagas con
            Mercado Pago (modo de prueba).
          </p>
          <Link to="/carrito" className="btn btn-fantasma btn-bloque">← Volver al carrito</Link>
        </aside>
      </div>
    </div>
  );
}

function Cabecera() {
  return (
    <header className="pagina-cabecera">
      <span className="eyebrow">Compra</span>
      <h1>Confirma tu pedido</h1>
    </header>
  );
}

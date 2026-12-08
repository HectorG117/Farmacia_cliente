import { useState } from 'react';
import { Link } from 'react-router-dom';
import usePeticion from '../hooks/usePeticion';
import { cancelarPedido, misPedidos } from '../api/pedidosService';
import { useTienda } from '../context/TiendaContext';
import Spinner from '../components/Spinner';
import { EstadoError, EstadoVacio } from '../components/Estados';
import EstadoPedido from '../components/EstadoPedido';
import { formatoPrecio } from '../utils/formato';

const fecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

/** Historial de pedidos del cliente (solo los suyos: la API filtra por el usuario del token). */
export default function MisPedidosView() {
  const { notificar } = useTienda();
  const { datos: pedidos, cargando, error, recargar } = usePeticion(misPedidos, []);
  const [cancelando, setCancelando] = useState(null);

  async function cancelar(pedido) {
    if (!window.confirm(`¿Cancelar el pedido #${pedido.id}? Los productos regresarán al inventario.`)) return;
    setCancelando(pedido.id);
    try {
      notificar('exito', await cancelarPedido(pedido.id));
      recargar();
    } catch (err) {
      notificar('error', err.detalle ?? err.message);
    } finally {
      setCancelando(null);
    }
  }

  return (
    <div className="contenedor seccion">
      <header className="pagina-cabecera">
        <span className="eyebrow">Mi cuenta</span>
        <h1>Mis pedidos</h1>
      </header>

      {cargando && <Spinner texto="Cargando tus pedidos…" />}
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {!cargando && !error && !pedidos?.length && (
        <EstadoVacio titulo="Aún no tienes pedidos" mensaje="Cuando confirmes una compra aparecerá aquí.">
          <div className="estado-acciones"><Link className="btn btn-primario" to="/catalogo">Ir al catálogo</Link></div>
        </EstadoVacio>
      )}

      {!cargando && !error && pedidos?.length > 0 && (
        <div className="lista-pedidos">
          {pedidos.map((p) => {
            const pendiente = p.estado !== 'cancelado' && p.estado_pago !== 'pagado';
            return (
              <article key={p.id} className="pedido-card">
                <div className="pedido-encabezado">
                  <div>
                    <strong>Pedido #{p.id}</strong>
                    <small className="nota">{p.created_at ? fecha.format(new Date(p.created_at)) : ''} · {p.piezas} pieza{p.piezas === 1 ? '' : 's'}</small>
                  </div>
                  <EstadoPedido pedido={p} />
                </div>
                <ul className="pedido-productos">
                  {p.detalles.map((d) => (
                    <li key={d.id}><span>{d.cantidad} × {d.producto}</span><span>{formatoPrecio(d.importe)}</span></li>
                  ))}
                </ul>
                <div className="pedido-pie">
                  <span className="precio">{formatoPrecio(p.monto)}</span>
                  <div className="estado-acciones">
                    {pendiente && <Link className="btn btn-primario btn-chico" to={`/pagar/${p.id}`}>Pagar</Link>}
                    {p.estado === 'pendiente' && p.estado_pago !== 'pagado' && (
                      <button className="btn btn-secundario btn-chico peligro" disabled={cancelando === p.id} onClick={() => cancelar(p)}>
                        {cancelando === p.id ? 'Cancelando…' : 'Cancelar'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

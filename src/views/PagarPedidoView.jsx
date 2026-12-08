import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import usePeticion from '../hooks/usePeticion';
import { iniciarPagoMercadoPago, obtenerPedido } from '../api/pedidosService';
import Recaptcha, { RECAPTCHA_CONFIGURADO } from '../components/Recaptcha';
import Spinner from '../components/Spinner';
import { EstadoError } from '../components/Estados';
import EstadoPedido from '../components/EstadoPedido';
import { formatoPrecio } from '../utils/formato';

/**
 * Paso 2 de la compra: pago con Mercado Pago Checkout Pro.
 * La confirmación del pago está protegida con reCAPTCHA; Laravel crea la preferencia
 * con el monto guardado en la base de datos y regresa la URL de Mercado Pago.
 */
export default function PagarPedidoView() {
  const { id } = useParams();
  const { datos: pedido, cargando, error, recargar } = usePeticion(() => obtenerPedido(id), [id]);
  const captcha = useRef(null);
  const [token, setToken] = useState('');
  const [redirigiendo, setRedirigiendo] = useState(false);
  const [errorPago, setErrorPago] = useState(null);

  if (cargando) return <div className="contenedor seccion"><Spinner texto="Cargando tu pedido…" /></div>;
  if (error) return <div className="contenedor seccion"><EstadoError error={error} onReintentar={recargar} /></div>;

  const pagado = pedido.estado_pago === 'pagado';
  const cancelado = pedido.estado === 'cancelado';

  async function pagar() {
    if (RECAPTCHA_CONFIGURADO && !token) {
      setErrorPago({ detalle: 'Marca la casilla "No soy un robot" para continuar.' });
      return;
    }
    setRedirigiendo(true);
    setErrorPago(null);
    try {
      const { url_pago: url } = await iniciarPagoMercadoPago(pedido.id, token);
      if (!url) throw new Error('Mercado Pago no devolvió la dirección de pago.');
      window.location.assign(url);
    } catch (err) {
      setErrorPago(err);
      captcha.current?.reiniciar();
      setRedirigiendo(false);
    }
  }

  return (
    <div className="contenedor seccion">
      <header className="pagina-cabecera">
        <span className="eyebrow">Compra · Pedido #{pedido.id}</span>
        <h1>Pago</h1>
      </header>
      <ol className="pasos" aria-label="Pasos de la compra">
        <li className="hecho">Carrito</li>
        <li className="hecho">Confirmar pedido</li>
        <li className={pagado ? 'hecho' : 'actual'}>Pago con Mercado Pago</li>
      </ol>

      <div className="carrito">
        <div className="carrito-lineas checkout-lineas">
          <div className="pedido-encabezado">
            <strong>Pedido #{pedido.id}</strong>
            <EstadoPedido pedido={pedido} />
          </div>
          {pedido.detalles.map((d) => (
            <div key={d.id} className="checkout-linea sin-imagen">
              <div>
                <strong>{d.producto}</strong>
                <small className="nota">{d.cantidad} × {formatoPrecio(d.precio)}</small>
              </div>
              <span className="linea-importe">{formatoPrecio(d.importe)}</span>
            </div>
          ))}
          {pedido.observaciones && <p className="nota">Indicaciones: {pedido.observaciones}</p>}
        </div>

        <aside className="resumen">
          <h2>Total a pagar</h2>
          <p className="total-grande">{formatoPrecio(pedido.monto)}</p>

          {pagado && (
            <>
              <div className="alerta alerta-exito">Este pedido ya está pagado. ¡Gracias por tu compra!</div>
              <Link className="btn btn-primario btn-bloque" to="/mis-pedidos">Ver mis pedidos</Link>
            </>
          )}

          {cancelado && <div className="alerta alerta-error">Este pedido fue cancelado y ya no se puede pagar.</div>}

          {!pagado && !cancelado && (
            <>
              {errorPago && <div className="alerta alerta-error" role="alert">{errorPago.detalle ?? errorPago.message}</div>}
              <Recaptcha ref={captcha} onCambio={setToken} />
              <button className="btn btn-mercadopago btn-bloque" onClick={pagar} disabled={redirigiendo}>
                {redirigiendo ? 'Conectando con Mercado Pago…' : 'Pagar con Mercado Pago'}
              </button>
              <p className="nota">
                Serás redirigido al sitio seguro de Mercado Pago. Es un entorno de <strong>prueba</strong>: usa
                las tarjetas de prueba de Mercado Pago, no una tarjeta real.
              </p>
            </>
          )}
          <Link to="/mis-pedidos" className="btn btn-fantasma btn-bloque">Mis pedidos</Link>
        </aside>
      </div>
    </div>
  );
}

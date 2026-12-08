import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { confirmarPagoMercadoPago } from '../api/pedidosService';
import Spinner from '../components/Spinner';
import { formatoPrecio } from '../utils/formato';

/**
 * Regreso desde Mercado Pago (back_urls).
 * Mercado Pago agrega ?payment_id=...&status=...&external_reference=<id del pedido>.
 * El "status" de la URL NO se toma como verdad: Laravel consulta el pago a Mercado Pago.
 */
export default function PagoResultadoView() {
  const [params] = useSearchParams();
  const paymentId = params.get('payment_id') || params.get('collection_id');
  const pedidoId = params.get('external_reference');
  const estadoUrl = params.get('status') || params.get('collection_status');

  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(Boolean(paymentId && paymentId !== 'null'));
  const consultado = useRef(false);

  useEffect(() => {
    if (!paymentId || paymentId === 'null' || consultado.current) return;
    consultado.current = true;
    confirmarPagoMercadoPago(paymentId)
      .then(setResultado)
      .catch(setError)
      .finally(() => setCargando(false));
  }, [paymentId]);

  if (cargando) {
    return <div className="contenedor seccion"><Spinner texto="Verificando tu pago con Mercado Pago…" /></div>;
  }

  // El usuario regresó sin pagar (botón "volver" o pago cancelado)
  if (!resultado && !error) {
    return (
      <Tarjeta tipo="advertencia" icono="!" titulo="No se completó el pago">
        <p>{estadoUrl === 'null' || !estadoUrl ? 'Regresaste de Mercado Pago sin completar el pago.' : `Estado reportado: ${estadoUrl}.`}</p>
        <Acciones pedidoId={pedidoId} reintentar />
      </Tarjeta>
    );
  }

  if (error) {
    return (
      <Tarjeta tipo="error" icono="!" titulo="No pudimos verificar el pago">
        <p>{error.detalle ?? error.message}</p>
        <p className="nota">Si se hizo el cargo, el pedido se actualizará automáticamente cuando Mercado Pago nos avise.</p>
        <Acciones pedidoId={pedidoId} />
      </Tarjeta>
    );
  }

  const aprobado = resultado.estado === 'APROBADO';
  const enProceso = ['PENDIENTE', 'PROCESANDO'].includes(resultado.estado);

  return (
    <Tarjeta
      tipo={aprobado ? 'exito' : enProceso ? 'advertencia' : 'error'}
      icono={aprobado ? '✓' : enProceso ? '…' : '×'}
      titulo={aprobado ? '¡Pago aprobado!' : enProceso ? 'Pago en proceso' : 'Pago rechazado'}
    >
      <p>{resultado.mensaje}</p>
      <dl className="recibo">
        <div><dt>Pedido</dt><dd>#{resultado.pedido?.id}</dd></div>
        <div><dt>Monto</dt><dd>{formatoPrecio(resultado.pedido?.monto)}</dd></div>
        <div><dt>Folio Mercado Pago</dt><dd>{resultado.pago?.referencia_pasarela}</dd></div>
        <div><dt>Fecha</dt><dd>{String(resultado.pago?.fecha_pago ?? '').slice(0, 10)} {resultado.pago?.hora_pago}</dd></div>
      </dl>
      <Acciones pedidoId={resultado.pedido?.id} reintentar={!aprobado && !enProceso} />
    </Tarjeta>
  );
}

function Tarjeta({ tipo, icono, titulo, children }) {
  return (
    <div className="contenedor seccion">
      <div className={`panel resultado-pago resultado-${tipo}`}>
        <div className="resultado-icono" aria-hidden="true">{icono}</div>
        <h1>{titulo}</h1>
        {children}
      </div>
    </div>
  );
}

function Acciones({ pedidoId, reintentar = false }) {
  return (
    <div className="estado-acciones">
      {reintentar && pedidoId && <Link className="btn btn-primario" to={`/pagar/${pedidoId}`}>Intentar de nuevo</Link>}
      <Link className="btn btn-secundario" to="/mis-pedidos">Ver mis pedidos</Link>
      <Link className="btn btn-fantasma" to="/catalogo">Seguir comprando</Link>
    </div>
  );
}

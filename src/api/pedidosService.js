import http from './http';
import { normalizarError } from './errores';

/**
 * Flujo transaccional (Módulo A: carrito -> pedido -> pago).
 *   POST   /mis-registros                          crea el pedido (la API valida existencias y calcula el total)
 *   GET    /mis-registros · GET /mis-registros/{id}
 *   DELETE /mis-registros/{id}                     cancela un pedido pendiente (regresa existencias)
 *   POST   /pagos/mercadopago/preferencia          { pedido_id, recaptcha_token } -> URL de Mercado Pago
 *   POST   /pagos/mercadopago/confirmar            { payment_id } -> estado verificado por Laravel
 */

async function ejecutar(promesa) {
  try {
    const { data } = await promesa;
    return data;
  } catch (error) {
    throw normalizarError(error);
  }
}

export function normalizarPedido(p) {
  if (!p) return null;
  const detalles = p.detalles_pedido ?? p.detallesPedido ?? [];
  return {
    ...p,
    monto: Number(p.monto ?? 0),
    detalles: detalles.map((d) => ({ ...d, cantidad: Number(d.cantidad), precio: Number(d.precio), importe: Number(d.importe) })),
    piezas: detalles.reduce((s, d) => s + Number(d.cantidad || 0), 0),
  };
}

export async function crearPedido(items, observaciones = '') {
  const data = await ejecutar(http.post('mis-registros', {
    items: items.map((i) => ({ producto_id: Number(i.id), cantidad: Number(i.cantidad) })),
    observaciones: observaciones.trim() || null,
  }));
  return normalizarPedido(data.data);
}

export async function misPedidos() {
  const data = await ejecutar(http.get('mis-registros'));
  return (data.data ?? []).map(normalizarPedido);
}

export async function obtenerPedido(id) {
  const data = await ejecutar(http.get(`mis-registros/${Number(id)}`));
  return normalizarPedido(data.data);
}

export async function cancelarPedido(id) {
  const data = await ejecutar(http.delete(`mis-registros/${Number(id)}`));
  return data.message;
}

export async function iniciarPagoMercadoPago(pedidoId, recaptchaToken) {
  const data = await ejecutar(http.post('pagos/mercadopago/preferencia', {
    pedido_id: Number(pedidoId),
    recaptcha_token: recaptchaToken,
  }));
  return data.data;
}

export async function confirmarPagoMercadoPago(paymentId) {
  const data = await ejecutar(http.post('pagos/mercadopago/confirmar', { payment_id: String(paymentId) }));
  return { ...data.data, mensaje: data.message, pedido: normalizarPedido(data.data?.pedido) };
}

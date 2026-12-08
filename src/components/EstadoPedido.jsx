const ETIQUETAS = {
  pagado: { texto: 'Pagado', clase: 'pagado' },
  cancelado: { texto: 'Cancelado', clase: 'cancelado' },
  pendiente: { texto: 'Pendiente de pago', clase: 'pendiente' },
};

/** Chip con el estado de un pedido (pendiente, pagado o cancelado). */
export default function EstadoPedido({ pedido }) {
  const clave = pedido?.estado === 'cancelado' ? 'cancelado' : pedido?.estado_pago === 'pagado' ? 'pagado' : 'pendiente';
  const { texto, clase } = ETIQUETAS[clave];
  return <span className={`estado-chip ${clase}`}>{texto}</span>;
}

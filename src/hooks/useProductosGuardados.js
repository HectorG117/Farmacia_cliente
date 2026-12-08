import { useMemo } from 'react';
import usePeticion from './usePeticion';
import { getProductosPorIds } from '../api/tiendaService';

/**
 * Recibe los IDs guardados (carrito o lista de deseos) y consulta a la API
 * sus datos ACTUALES: nombre, imagen, precio y existencias.
 * Solo vuelve a consultar cuando cambia el conjunto de IDs (no las cantidades).
 */
export default function useProductosGuardados(ids) {
  const clave = useMemo(() => [...new Set(ids)].sort((a, b) => a - b).join(','), [ids]);

  const { datos, cargando, error, recargar } = usePeticion(
    () => getProductosPorIds(clave ? clave.split(',').map(Number) : []),
    [clave],
  );

  return {
    productos: datos?.productos ?? new Map(),
    faltantes: datos?.faltantes ?? [],
    cargando: cargando && Boolean(clave),
    error,
    recargar,
  };
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CLAVES, DIAS_COOKIE_CITAS, DIAS_COOKIE_DESEOS, HORAS_VIGENCIA_CITA, LIMITES } from '../almacen/config';
import { borrarCookie, CookieLlenaError, guardarCookieJson, leerCookieJson } from '../almacen/cookies';
import { guardarSesionJson, leerSesionJson } from '../almacen/sesion';
import { esCitaActiva, fechaHoraCita, formatoFechaLarga, hoyIso } from '../utils/citas';

/**
 * Estado global del visitante (sin autenticación).
 *
 *  carrito  -> sessionStorage  [{ id, cantidad, precio, agregado }]
 *  deseos   -> cookie          [{ id, f, o }]   f = fecha de agregado, o = 'm' manual | 'r' receta
 *  recetas  -> cookie          [{ folio, medico, esp, fecha, guardada, meds: [{ p, c, d, fr, du, i }] }]
 *  citas    -> cookie          [{ id, m, fecha, hora, motivo, nombre, tel, creada, vence }]
 *
 * Todas las acciones validan antes de escribir y regresan { ok, mensaje }.
 * El resultado también se muestra como aviso flotante.
 */
const TiendaContext = createContext(null);

const NOMBRE_ESTADO = { [CLAVES.deseos]: 'deseos', [CLAVES.recetas]: 'recetas', [CLAVES.citas]: 'citas' };

const entero = (n) => Number.isInteger(Number(n)) && String(n).trim() !== '' ? Number(n) : NaN;
const recortar = (texto, max) => (texto ? String(texto).trim().slice(0, max) : '');

// Descarta registros dañados que pudieran venir del almacenamiento
const itemCarritoValido = (i) => entero(i?.id) > 0 && entero(i?.cantidad) > 0;
const itemDeseoValido = (i) => entero(i?.id) > 0 && typeof i?.f === 'string';
const citaValida = (c) => entero(c?.m) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(c?.fecha ?? '') && /^\d{2}:\d{2}$/.test(c?.hora ?? '');

function leerTodo() {
  const deseos = leerCookieJson(CLAVES.deseos);
  const recetas = leerCookieJson(CLAVES.recetas);
  const citas = leerCookieJson(CLAVES.citas);
  return {
    carrito: leerSesionJson(CLAVES.carrito).filter(itemCarritoValido),
    deseos: { ...deseos, items: deseos.items.filter(itemDeseoValido) },
    recetas: { ...recetas, items: recetas.items.filter((r) => entero(r?.folio) > 0 && Array.isArray(r?.meds)) },
    citas: { ...citas, items: citas.items.filter(citaValida) },
  };
}

export function TiendaProvider({ children }) {
  const inicial = useRef(null);
  if (!inicial.current) inicial.current = leerTodo();

  const [carrito, setCarrito] = useState(inicial.current.carrito);
  const [deseos, setDeseos] = useState(inicial.current.deseos);
  const [recetas, setRecetas] = useState(inicial.current.recetas);
  const [citas, setCitas] = useState(inicial.current.citas);
  const [avisos, setAvisos] = useState([]);

  // Copia síncrona del carrito: permite varias operaciones seguidas en el mismo evento
  // (p. ej. "Agregar todo al carrito") sin leer un estado desactualizado.
  const carritoRef = useRef(carrito);
  // Igual para las listas guardadas en cookies (evita duplicados por doble clic)
  const guardado = useRef({ deseos, recetas, citas });

  // ---------- Avisos flotantes ----------
  const quitarAviso = useCallback((id) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const notificar = useCallback((tipo, texto) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setAvisos((a) => [...a.slice(-3), { id, tipo, texto }]);
    setTimeout(() => quitarAviso(id), 4000);
  }, [quitarAviso]);

  const responder = useCallback((ok, mensaje, silencioso = false) => {
    if (!silencioso && mensaje) notificar(ok ? 'exito' : 'error', mensaje);
    return { ok, mensaje };
  }, [notificar]);

  // ---------- Persistencia ----------
  const escribirCarrito = useCallback((items) => {
    carritoRef.current = items;
    guardarSesionJson(CLAVES.carrito, items);
    setCarrito(items);
  }, []);

  // Guarda en cookie; si no cabe regresa false y NO cambia el estado
  const escribirCookie = useCallback((clave, items, dias, setter) => {
    try {
      const expira = guardarCookieJson(clave, items, dias);
      guardado.current[NOMBRE_ESTADO[clave]] = { items, expira };
      setter({ items, expira });
      return true;
    } catch (error) {
      if (error instanceof CookieLlenaError) return false;
      throw error;
    }
  }, []);

  // Recuperar información al volver a la pestaña (otra pestaña pudo modificar las cookies)
  useEffect(() => {
    const sincronizar = () => {
      if (document.visibilityState !== 'visible') return;
      const datos = leerTodo();
      carritoRef.current = datos.carrito;
      guardado.current = { deseos: datos.deseos, recetas: datos.recetas, citas: datos.citas };
      setCarrito(datos.carrito);
      setDeseos(datos.deseos);
      setRecetas(datos.recetas);
      setCitas(datos.citas);
    };
    document.addEventListener('visibilitychange', sincronizar);
    return () => document.removeEventListener('visibilitychange', sincronizar);
  }, []);

  // =====================================================================
  // CARRITO (sesión)
  // =====================================================================
  const agregarAlCarrito = useCallback((producto, cantidadSolicitada = 1, opciones = {}) => {
    const cantidad = entero(cantidadSolicitada);
    if (!producto || !(entero(producto.id) > 0)) return responder(false, 'El producto no existe o ya no está disponible.');
    if (!(cantidad > 0)) return responder(false, 'La cantidad debe ser un número entero mayor a cero.');

    const stock = Number(producto.stock ?? 0);
    if (stock <= 0) return responder(false, `${producto.nombre} está agotado por el momento.`);

    const carrito = carritoRef.current;
    const existente = carrito.find((i) => i.id === Number(producto.id));
    const total = (existente?.cantidad ?? 0) + cantidad;

    if (total > stock) {
      return responder(false, existente
        ? `Solo hay ${stock} pieza${stock === 1 ? '' : 's'} de ${producto.nombre} y ya tienes ${existente.cantidad} en tu carrito.`
        : `Solo hay ${stock} pieza${stock === 1 ? '' : 's'} disponibles de ${producto.nombre}.`);
    }
    if (total > LIMITES.cantidadMaximaPorProducto) {
      return responder(false, `El máximo por producto es de ${LIMITES.cantidadMaximaPorProducto} piezas.`);
    }
    if (!existente && carrito.length >= LIMITES.productosEnCarrito) {
      return responder(false, `Tu carrito admite hasta ${LIMITES.productosEnCarrito} productos distintos.`);
    }

    const ahora = new Date().toISOString();
    const items = existente
      ? carrito.map((i) => (i.id === existente.id ? { ...i, cantidad: total, precio: Number(producto.precio) } : i))
      : [...carrito, { id: Number(producto.id), cantidad, precio: Number(producto.precio), agregado: ahora }];

    escribirCarrito(items);
    return responder(true, existente
      ? `${producto.nombre} ya estaba en tu carrito: ahora tienes ${total}.`
      : `${producto.nombre} se agregó al carrito.`, opciones.silencioso);
  }, [escribirCarrito, responder]);

  const actualizarCantidad = useCallback((id, cantidadNueva, stock) => {
    const cantidad = entero(cantidadNueva);
    const carrito = carritoRef.current;
    if (!carrito.some((i) => i.id === Number(id))) return responder(false, 'Ese producto ya no está en tu carrito.');
    if (!(cantidad > 0)) return responder(false, 'La cantidad debe ser mayor a cero. Para quitarlo usa "Eliminar".');
    if (stock != null && cantidad > stock) return responder(false, `Solo hay ${stock} pieza${stock === 1 ? '' : 's'} disponibles.`);
    if (cantidad > LIMITES.cantidadMaximaPorProducto) return responder(false, `El máximo por producto es de ${LIMITES.cantidadMaximaPorProducto} piezas.`);

    escribirCarrito(carrito.map((i) => (i.id === Number(id) ? { ...i, cantidad } : i)));
    return responder(true, null);
  }, [escribirCarrito, responder]);

  const quitarDelCarrito = useCallback((id, nombre = 'El producto') => {
    escribirCarrito(carritoRef.current.filter((i) => i.id !== Number(id)));
    return responder(true, `${nombre} se eliminó del carrito.`);
  }, [escribirCarrito, responder]);

  // silencioso = true al convertir el carrito en pedido (no se muestra el aviso de "carrito vacío")
  const vaciarCarrito = useCallback((silencioso = false) => {
    escribirCarrito([]);
    return responder(true, 'Tu carrito quedó vacío.', silencioso === true);
  }, [escribirCarrito, responder]);

  // =====================================================================
  // LISTA DE DESEOS (cookie)
  // =====================================================================
  const estaEnDeseos = useCallback((id) => guardado.current.deseos.items.some((i) => i.id === Number(id)), [deseos]);

  const agregarDeseo = useCallback((producto) => {
    if (!producto || !(entero(producto.id) > 0)) return responder(false, 'El producto no existe o ya no está disponible.');
    if (estaEnDeseos(producto.id)) return responder(false, `${producto.nombre} ya está en tu lista de deseos.`);
    if (guardado.current.deseos.items.length >= LIMITES.elementosEnLista) return responder(false, `Tu lista admite hasta ${LIMITES.elementosEnLista} productos.`);

    const items = [...guardado.current.deseos.items, { id: Number(producto.id), f: new Date().toISOString(), o: 'm' }];
    if (!escribirCookie(CLAVES.deseos, items, DIAS_COOKIE_DESEOS, setDeseos)) {
      return responder(false, 'Tu lista de deseos está llena. Elimina algún producto para agregar otro.');
    }
    return responder(true, `${producto.nombre} se guardó en tu lista de deseos.`);
  }, [estaEnDeseos, escribirCookie, responder]);

  // Quita un producto; si era de una receta y ya no le quedan medicamentos, la receta también se quita
  const quitarDeseo = useCallback((id, nombre = 'El producto') => {
    const items = guardado.current.deseos.items.filter((i) => i.id !== Number(id));
    escribirCookie(CLAVES.deseos, items, DIAS_COOKIE_DESEOS, setDeseos);

    const ids = new Set(items.map((i) => i.id));
    const recetasRestantes = guardado.current.recetas.items.filter((r) => r.meds.some((m) => ids.has(m.p)));
    if (recetasRestantes.length !== guardado.current.recetas.items.length) {
      escribirCookie(CLAVES.recetas, recetasRestantes, DIAS_COOKIE_DESEOS, setRecetas);
    }
    return responder(true, `${nombre} se quitó de tu lista de deseos.`);
  }, [escribirCookie, responder]);

  /**
   * Guarda los medicamentos de una receta consultada a la API.
   * Solo se guardan ids e indicaciones del médico (dosis, frecuencia, duración):
   * el correo del paciente, el diagnóstico y los datos del producto NO se guardan.
   */
  const guardarReceta = useCallback((receta) => {
    if (!receta?.folio) return responder(false, 'La receta no es válida.');
    if (!receta.vigente) return responder(false, `La receta #${receta.folio} está ${String(receta.estado).toLowerCase()}; solo se pueden guardar recetas vigentes.`);

    const meds = receta.medicamentos
      .filter((m) => m.en_catalogo && m.producto_id > 0)
      .map((m) => ({
        p: m.producto_id,
        c: Number(m.cantidad) || 1,
        d: recortar(m.dosis, 60),
        fr: recortar(m.frecuencia, 40),
        du: recortar(m.duracion, 40),
        i: recortar(m.instrucciones, 80),
      }));
    if (!meds.length) return responder(false, 'Ninguno de los medicamentos de esta receta está disponible en el catálogo.');

    const yaGuardada = guardado.current.recetas.items.some((r) => r.folio === receta.folio);
    if (!yaGuardada && guardado.current.recetas.items.length >= LIMITES.recetasGuardadas) {
      return responder(false, `Puedes guardar hasta ${LIMITES.recetasGuardadas} recetas. Quita alguna para agregar otra.`);
    }

    const nuevaReceta = {
      folio: receta.folio,
      medico: recortar(receta.medico?.nombre, 60),
      esp: recortar(receta.medico?.especialidad, 40),
      fecha: receta.fecha_emision ? receta.fecha_emision.slice(0, 10) : hoyIso(),
      guardada: new Date().toISOString(),
      meds,
    };
    const listaRecetas = [...guardado.current.recetas.items.filter((r) => r.folio !== receta.folio), nuevaReceta];

    // Agrega a la lista los medicamentos que aún no estén (los manuales pasan a "receta")
    const ahora = new Date().toISOString();
    const porId = new Map(guardado.current.deseos.items.map((i) => [i.id, i]));
    meds.forEach((m) => porId.set(m.p, { id: m.p, f: porId.get(m.p)?.f ?? ahora, o: 'r' }));
    const listaDeseos = [...porId.values()];

    if (listaDeseos.length > LIMITES.elementosEnLista) {
      return responder(false, `Tu lista admite hasta ${LIMITES.elementosEnLista} productos. Elimina algunos para guardar esta receta.`);
    }

    // Se guarda primero la receta: si no cabe, no se modifica nada
    const anteriorRecetas = guardado.current.recetas;
    if (!escribirCookie(CLAVES.recetas, listaRecetas, DIAS_COOKIE_DESEOS, setRecetas)) {
      return responder(false, 'No hay espacio para guardar otra receta. Quita una receta guardada e inténtalo de nuevo.');
    }
    if (!escribirCookie(CLAVES.deseos, listaDeseos, DIAS_COOKIE_DESEOS, setDeseos)) {
      escribirCookie(CLAVES.recetas, anteriorRecetas.items, DIAS_COOKIE_DESEOS, setRecetas);
      return responder(false, 'Tu lista de deseos está llena. Elimina algún producto para guardar esta receta.');
    }

    return responder(true, yaGuardada
      ? `La receta #${receta.folio} se actualizó en tu lista de deseos.`
      : `Se guardaron ${meds.length} medicamento${meds.length === 1 ? '' : 's'} de la receta #${receta.folio}.`);
  }, [escribirCookie, responder]);

  const quitarReceta = useCallback((folio) => {
    const restantes = guardado.current.recetas.items.filter((r) => r.folio !== folio);
    const idsReceta = new Set(guardado.current.recetas.items.find((r) => r.folio === folio)?.meds.map((m) => m.p) ?? []);
    const idsOtras = new Set(restantes.flatMap((r) => r.meds.map((m) => m.p)));

    // Se quitan los medicamentos que venían solo de esa receta
    const items = guardado.current.deseos.items.filter((i) => !(i.o === 'r' && idsReceta.has(i.id) && !idsOtras.has(i.id)));
    escribirCookie(CLAVES.recetas, restantes, DIAS_COOKIE_DESEOS, setRecetas);
    escribirCookie(CLAVES.deseos, items, DIAS_COOKIE_DESEOS, setDeseos);
    return responder(true, `La receta #${folio} se quitó de tu lista.`);
  }, [escribirCookie, responder]);

  const vaciarDeseos = useCallback(() => {
    borrarCookie(CLAVES.deseos);
    borrarCookie(CLAVES.recetas);
    guardado.current = { ...guardado.current, deseos: { items: [], expira: null }, recetas: { items: [], expira: null } };
    setDeseos({ items: [], expira: null });
    setRecetas({ items: [], expira: null });
    return responder(true, 'Tu lista de deseos quedó vacía.');
  }, [responder]);

  /** Indicaciones del médico para un producto (si viene de una receta guardada). */
  const indicacionesDe = useCallback((id) => {
    for (const r of guardado.current.recetas.items) {
      const med = r.meds.find((m) => m.p === Number(id));
      if (med) return { ...med, folio: r.folio, medico: r.medico, especialidad: r.esp, fechaReceta: r.fecha };
    }
    return null;
  }, [recetas]);

  // =====================================================================
  // CITAS (cookie)
  // =====================================================================
  /**
   * Guarda una solicitud de cita. La disponibilidad del horario ya debe estar
   * confirmada con la API (la vista la consulta justo antes de llamar aquí).
   */
  const agregarCita = useCallback((datos) => {
    const { medicoId, fecha, hora } = datos;
    const nombre = recortar(datos.nombre, 80);
    const motivo = recortar(datos.motivo, 200);
    const tel = String(datos.telefono ?? '').replace(/\D/g, '');

    const faltantes = [];
    if (!(entero(medicoId) > 0)) faltantes.push('médico');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) faltantes.push('fecha');
    if (!/^\d{2}:\d{2}$/.test(hora ?? '')) faltantes.push('horario');
    if (nombre.length < 3) faltantes.push('nombre completo');
    if (tel.length !== 10) faltantes.push('teléfono a 10 dígitos');
    if (motivo.length < 5) faltantes.push('motivo de la consulta');
    if (faltantes.length) return responder(false, `Falta información obligatoria: ${faltantes.join(', ')}.`);

    const inicio = fechaHoraCita({ fecha, hora });
    if (inicio <= new Date()) return responder(false, 'El horario elegido ya pasó. Selecciona otro.');

    const activas = guardado.current.citas.items.filter((c) => esCitaActiva(c));
    if (activas.some((c) => c.m === Number(medicoId) && c.fecha === fecha && c.hora === hora)) {
      return responder(false, 'Ya tienes una solicitud guardada para ese médico, fecha y horario.');
    }
    if (activas.some((c) => c.m === Number(medicoId) && c.fecha === fecha)) {
      return responder(false, 'Ya tienes una solicitud con ese médico para ese día. Cancélala si quieres cambiar el horario.');
    }
    if (activas.length >= LIMITES.citasActivas) {
      return responder(false, `Puedes tener hasta ${LIMITES.citasActivas} solicitudes pendientes.`);
    }

    const creada = new Date();
    const vence = new Date(Math.min(creada.getTime() + HORAS_VIGENCIA_CITA * 3600 * 1000, inicio.getTime()));
    const cita = {
      id: creada.getTime().toString(36),
      m: Number(medicoId),
      fecha,
      hora,
      motivo,
      nombre,
      tel,
      creada: creada.toISOString(),
      vence: vence.toISOString(),
    };

    // Se descartan las solicitudes vencidas para liberar espacio
    if (!escribirCookie(CLAVES.citas, [...activas, cita], DIAS_COOKIE_CITAS, setCitas)) {
      return responder(false, 'No hay espacio para otra solicitud. Cancela alguna e inténtalo de nuevo.');
    }
    return responder(true, `Tu solicitud de cita para el ${formatoFechaLarga(fecha)} a las ${hora} quedó guardada.`);
  }, [escribirCookie, responder]);

  const cancelarCita = useCallback((id) => {
    escribirCookie(CLAVES.citas, guardado.current.citas.items.filter((c) => c.id !== id), DIAS_COOKIE_CITAS, setCitas);
    return responder(true, 'La solicitud de cita se canceló.');
  }, [escribirCookie, responder]);

  const limpiarCitasVencidas = useCallback(() => {
    const activas = guardado.current.citas.items.filter((c) => esCitaActiva(c));
    escribirCookie(CLAVES.citas, activas, DIAS_COOKIE_CITAS, setCitas);
    return responder(true, 'Se eliminaron las solicitudes vencidas.');
  }, [escribirCookie, responder]);

  // =====================================================================
  const valor = useMemo(() => ({
    // datos
    carrito,
    deseos: deseos.items,
    deseosExpira: deseos.expira,
    recetas: recetas.items,
    citas: citas.items,
    citasExpira: citas.expira,
    // contadores para el menú
    totalPiezasCarrito: carrito.reduce((s, i) => s + i.cantidad, 0),
    totalDeseos: deseos.items.length,
    totalCitasActivas: citas.items.filter((c) => esCitaActiva(c)).length,
    // acciones
    agregarAlCarrito, actualizarCantidad, quitarDelCarrito, vaciarCarrito,
    estaEnDeseos, agregarDeseo, quitarDeseo, guardarReceta, quitarReceta, vaciarDeseos, indicacionesDe,
    agregarCita, cancelarCita, limpiarCitasVencidas,
    // avisos
    avisos, notificar, quitarAviso,
  }), [
    carrito, deseos, recetas, citas, avisos,
    agregarAlCarrito, actualizarCantidad, quitarDelCarrito, vaciarCarrito,
    estaEnDeseos, agregarDeseo, quitarDeseo, guardarReceta, quitarReceta, vaciarDeseos, indicacionesDe,
    agregarCita, cancelarCita, limpiarCitasVencidas, notificar, quitarAviso,
  ]);

  return <TiendaContext.Provider value={valor}>{children}</TiendaContext.Provider>;
}

export function useTienda() {
  const contexto = useContext(TiendaContext);
  if (!contexto) throw new Error('useTienda debe usarse dentro de <TiendaProvider>');
  return contexto;
}

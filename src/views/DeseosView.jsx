import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTienda } from '../context/TiendaContext';
import useProductosGuardados from '../hooks/useProductosGuardados';
import { consultarReceta } from '../api/tiendaService';
import ImagenSegura from '../components/ImagenSegura';
import Spinner from '../components/Spinner';
import { EstadoError, EstadoVacio } from '../components/Estados';
import { etiquetaStock, formatoPrecio } from '../utils/formato';
import { formatoFechaCorta } from '../utils/citas';

/**
 * Lista de deseos.
 *  1. "Recetados por tu médico": medicamentos de una receta emitida en una cita.
 *     El visitante la consulta con folio + correo; se guardan ids e indicaciones.
 *  2. "Guardados por ti": productos marcados con ♡ en el catálogo.
 * Los datos del producto siempre vienen de la API.
 */
export default function DeseosView() {
  const { deseos, recetas, deseosExpira, vaciarDeseos } = useTienda();
  const { productos, faltantes, cargando, error, recargar } = useProductosGuardados(deseos.map((d) => d.id));

  const idsEnLista = new Set(deseos.map((d) => d.id));
  const idsDeRecetas = new Set(recetas.flatMap((r) => r.meds.map((m) => m.p)));
  const manuales = deseos.filter((d) => !idsDeRecetas.has(d.id));
  const fechaDe = (id) => deseos.find((d) => d.id === id)?.f;

  return (
    <div className="contenedor seccion">
      <header className="pagina-cabecera">
        <span className="eyebrow">Lista de deseos</span>
        <h1>Lo que necesitas, <em>a la mano</em></h1>
        <p className="lead">
          Consulta los medicamentos que te recetó tu médico en tu cita y guarda los productos que te interesan.
          No necesitas iniciar sesión.
        </p>
        {deseosExpira && (
          <p className="nota">Tu lista se conserva en este navegador hasta el {formatoFechaCorta(deseosExpira)} (se renueva cada vez que la modificas).</p>
        )}
      </header>

      <ConsultaReceta />

      {deseos.length === 0 ? (
        <EstadoVacio titulo="Tu lista de deseos está vacía" mensaje="Consulta tu receta arriba o toca ♡ en cualquier producto del catálogo.">
          <Link className="btn btn-primario" to="/catalogo">Explorar catálogo</Link>
        </EstadoVacio>
      ) : cargando ? (
        <Spinner texto="Consultando precios y existencias…" />
      ) : error ? (
        <EstadoError error={error} onReintentar={recargar} />
      ) : (
        <>
          {recetas.map((r) => (
            <GrupoReceta
              key={r.folio}
              receta={r}
              meds={r.meds.filter((m) => idsEnLista.has(m.p))}
              productos={productos}
              faltantes={faltantes}
              fechaDe={fechaDe}
            />
          ))}

          {manuales.length > 0 && (
            <section className="seccion-lista">
              <div className="seccion-cabecera">
                <h2>Guardados por ti</h2>
                <span className="nota">{manuales.length} producto{manuales.length === 1 ? '' : 's'}</span>
              </div>
              <div className="lista-deseos">
                {manuales.map((d) => (
                  <ElementoDeseo key={d.id} id={d.id} producto={productos.get(d.id)} faltante={faltantes.includes(d.id)} fecha={d.f} />
                ))}
              </div>
            </section>
          )}

          <div className="carrito-pie-acciones">
            <Link to="/catalogo" className="btn btn-fantasma">← Seguir explorando</Link>
            <button className="btn btn-secundario peligro" onClick={() => window.confirm('¿Vaciar toda tu lista de deseos?') && vaciarDeseos()}>
              Vaciar lista
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Formulario: consultar receta con folio + correo
-------------------------------------------------------------------------- */
function ConsultaReceta() {
  const { guardarReceta, recetas } = useTienda();
  const [folio, setFolio] = useState('');
  const [email, setEmail] = useState('');
  const [errores, setErrores] = useState({});
  const [estado, setEstado] = useState({ cargando: false, error: null, receta: null });

  const validar = () => {
    const e = {};
    if (!folio.trim()) e.folio = 'Escribe el folio de tu receta.';
    else if (!/^\d+$/.test(folio.trim()) || Number(folio) <= 0) e.folio = 'El folio solo contiene números.';
    if (!email.trim()) e.email = 'Escribe el correo con el que te registraste como paciente.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'El correo no tiene un formato válido.';
    setErrores(e);
    return !Object.keys(e).length;
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!validar()) return;
    setEstado({ cargando: true, error: null, receta: null });
    try {
      const receta = await consultarReceta(folio.trim(), email);
      setEstado({ cargando: false, error: null, receta });
    } catch (error) {
      if (error.errores) setErrores(Object.fromEntries(Object.entries(error.errores).map(([k, v]) => [k, v[0]])));
      setEstado({ cargando: false, error, receta: null });
    }
  };

  const guardar = () => {
    if (guardarReceta(estado.receta).ok) {
      setEstado({ cargando: false, error: null, receta: null });
      setFolio('');
      setEmail('');
    }
  };

  const { receta } = estado;
  const yaGuardada = receta && recetas.some((r) => r.folio === receta.folio);
  const disponibles = receta?.medicamentos.filter((m) => m.en_catalogo).length ?? 0;

  return (
    <section className="panel panel-receta">
      <div>
        <h2>Medicamentos de tu receta</h2>
        <p className="nota">
          Escribe el folio que aparece en la receta que te dio el médico en tu cita y tu correo de paciente.
          El correo solo se usa para verificar que la receta es tuya; no se guarda.
        </p>
      </div>

      <form className="form-receta" onSubmit={enviar} noValidate>
        <label className="campo">
          <span>Folio de la receta</span>
          <input
            value={folio}
            inputMode="numeric"
            placeholder="Ej. 12"
            onChange={(e) => setFolio(e.target.value)}
            aria-invalid={Boolean(errores.folio)}
          />
          {errores.folio && <small className="campo-error">{errores.folio}</small>}
        </label>
        <label className="campo">
          <span>Correo del paciente</span>
          <input
            type="email"
            value={email}
            placeholder="paciente@correo.com"
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errores.email)}
          />
          {errores.email && <small className="campo-error">{errores.email}</small>}
        </label>
        <button className="btn btn-primario" disabled={estado.cargando}>
          {estado.cargando ? 'Consultando…' : 'Consultar receta'}
        </button>
      </form>

      {estado.error && !estado.error.errores && (
        <div className="alerta alerta-error">
          <strong>{estado.error.titulo}.</strong> {estado.error.message}
        </div>
      )}

      {receta && (
        <div className="receta-previa">
          <div className="receta-encabezado">
            <div>
              <strong>Receta #{receta.folio}</strong>
              <span className="nota">
                {receta.medico?.nombre}{receta.medico?.especialidad ? ` · ${receta.medico.especialidad}` : ''}
                {receta.fecha_emision ? ` · ${formatoFechaCorta(receta.fecha_emision)}` : ''}
              </span>
            </div>
            <span className={`estado-chip ${receta.vigente ? 'pendiente' : 'vencida'}`}>{receta.estado}</span>
          </div>

          {receta.indicaciones_generales && <p className="nota">Indicaciones: {receta.indicaciones_generales}</p>}

          <ul className="receta-meds">
            {receta.medicamentos.map((m) => (
              <li key={`${m.producto_id}-${m.dosis}`} className={m.en_catalogo ? '' : 'no-disponible'}>
                <ImagenSegura src={m.producto?.imagenUrl} alt={m.producto?.nombre ?? 'Producto'} className="linea-img" />
                <div>
                  <strong>{m.producto?.nombre ?? `Producto #${m.producto_id} (ya no está en el catálogo)`}</strong>
                  <span>{m.dosis} · {m.frecuencia} · {m.duracion}</span>
                  {m.instrucciones && <small className="nota">{m.instrucciones}</small>}
                </div>
                <span className="nota">×{m.cantidad}</span>
              </li>
            ))}
          </ul>

          {receta.vigente ? (
            <div className="estado-acciones">
              <button className="btn btn-primario" onClick={guardar} disabled={!disponibles}>
                {yaGuardada ? 'Actualizar en mi lista' : `Guardar ${disponibles} medicamento${disponibles === 1 ? '' : 's'} en mi lista`}
              </button>
              <button className="btn btn-fantasma" onClick={() => setEstado({ cargando: false, error: null, receta: null })}>Descartar</button>
            </div>
          ) : (
            <div className="alerta alerta-advertencia">Esta receta está {receta.estado.toLowerCase()}: solo las recetas vigentes se pueden guardar.</div>
          )}
        </div>
      )}
    </section>
  );
}

/* --------------------------------------------------------------------------
   Grupo de medicamentos de una receta guardada
-------------------------------------------------------------------------- */
function GrupoReceta({ receta, meds, productos, faltantes, fechaDe }) {
  const { agregarAlCarrito, quitarReceta, notificar } = useTienda();

  const agregarTodo = () => {
    let agregados = 0;
    const omitidos = [];
    meds.forEach((m) => {
      const p = productos.get(m.p);
      if (!p || !p.disponible) { omitidos.push(p?.nombre ?? `#${m.p}`); return; }
      const cantidad = Math.min(m.c, p.stock);
      if (agregarAlCarrito(p, cantidad, { silencioso: true }).ok) agregados += 1;
      else omitidos.push(p.nombre);
    });
    if (agregados) notificar('exito', `Se agregaron ${agregados} medicamento${agregados === 1 ? '' : 's'} de la receta #${receta.folio} al carrito.`);
    if (omitidos.length) notificar('error', `No se pudieron agregar: ${omitidos.join(', ')} (agotado o sin piezas suficientes).`);
  };

  return (
    <section className="seccion-lista grupo-receta">
      <div className="seccion-cabecera">
        <div>
          <span className="eyebrow">Recetado por tu médico</span>
          <h2>Receta #{receta.folio}</h2>
          <p className="nota">
            {receta.medico}{receta.esp ? ` · ${receta.esp}` : ''} · emitida el {formatoFechaCorta(`${receta.fecha}T12:00:00`)}
          </p>
        </div>
        <div className="estado-acciones">
          <button className="btn btn-primario btn-chico" onClick={agregarTodo}>Agregar todo al carrito</button>
          <button className="btn btn-fantasma btn-chico" onClick={() => quitarReceta(receta.folio)}>Quitar receta</button>
        </div>
      </div>
      <div className="lista-deseos">
        {meds.map((m) => (
          <ElementoDeseo
            key={m.p}
            id={m.p}
            producto={productos.get(m.p)}
            faltante={faltantes.includes(m.p)}
            fecha={fechaDe(m.p)}
            indicacion={m}
          />
        ))}
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   Un producto de la lista
-------------------------------------------------------------------------- */
function ElementoDeseo({ id, producto, faltante, fecha, indicacion }) {
  const { agregarAlCarrito, quitarDeseo, carrito } = useTienda();

  if (!producto || faltante) {
    return (
      <article className="deseo no-disponible">
        <div className="deseo-info">
          <strong>Producto #{id}</strong>
          <span className="nota">Ya no existe en el catálogo.</span>
        </div>
        <button className="btn-texto peligro" onClick={() => quitarDeseo(id, `El producto #${id}`)}>Quitar</button>
      </article>
    );
  }

  const stock = etiquetaStock(producto.stock);
  const enCarrito = carrito.find((i) => i.id === producto.id)?.cantidad ?? 0;
  const cantidadSugerida = Math.max(1, Math.min(indicacion?.c ?? 1, producto.stock - enCarrito));

  return (
    <article className={`deseo ${producto.disponible ? '' : 'agotado'}`}>
      <Link to={`/producto/${producto.id}`} className="deseo-img">
        <ImagenSegura src={producto.imagenUrl} alt={producto.nombre} />
      </Link>
      <div className="deseo-info">
        <span className="card-categoria">{producto.categoria}</span>
        <Link to={`/producto/${producto.id}`}><strong>{producto.nombre}</strong></Link>
        <div className="deseo-precio">
          <span className="precio">{formatoPrecio(producto.precio)}</span>
          <span className={`chip-stock ${stock.clase} estatico`}>{stock.texto}</span>
        </div>
        {indicacion && (
          <div className="indicacion">
            <span>{indicacion.d} · {indicacion.fr} · {indicacion.du}</span>
            {indicacion.i && <small>{indicacion.i}</small>}
            <small>Cantidad recetada: {indicacion.c}</small>
          </div>
        )}
        {fecha && <small className="nota">Agregado el {formatoFechaCorta(fecha)}</small>}
      </div>
      <div className="deseo-acciones">
        <button
          className="btn btn-primario btn-chico"
          disabled={!producto.disponible || enCarrito >= producto.stock}
          onClick={() => agregarAlCarrito(producto, cantidadSugerida)}
        >
          {indicacion && cantidadSugerida > 1 ? `Agregar ${cantidadSugerida} al carrito` : 'Agregar al carrito'}
        </button>
        <Link className="btn-texto" to={`/producto/${producto.id}`}>Ver detalle</Link>
        <button className="btn-texto peligro" onClick={() => quitarDeseo(producto.id, producto.nombre)}>Quitar</button>
      </div>
    </article>
  );
}

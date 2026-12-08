import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTienda } from '../context/TiendaContext';
import usePeticion from '../hooks/usePeticion';
import { getDisponibilidad, getMedicos } from '../api/tiendaService';
import Spinner from '../components/Spinner';
import { EstadoError, EstadoVacio } from '../components/Estados';
import {
  esCitaActiva, estadoCita, formatoFechaCorta, formatoFechaHora, formatoFechaLarga, hoyIso, sumarDias,
} from '../utils/citas';

// Evita "Consultorio Consultorio 101" cuando el dato ya trae la palabra
const textoConsultorio = (c) => (/^consultorio/i.test(String(c ?? '').trim()) ? c : `Consultorio ${c}`);

/**
 * Agenda de citas con un médico (reservación temporal).
 * Médicos y horarios libres vienen de la API; la solicitud se guarda en una cookie
 * y queda "Pendiente de confirmar" hasta que el paciente inicie sesión.
 */
export default function CitasView() {
  const { datos, cargando, error, recargar } = usePeticion(() => getMedicos());

  return (
    <div className="contenedor seccion">
      <header className="pagina-cabecera">
        <span className="eyebrow">Agenda de citas</span>
        <h1>Agenda tu consulta con un <em>especialista</em></h1>
        <p className="lead">
          Elige médico, fecha y horario. Guardamos tu solicitud en este navegador y la confirmamos cuando
          inicies sesión como paciente.
        </p>
      </header>

      {cargando && <Spinner texto="Consultando médicos disponibles…" />}
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {!cargando && !error && (
        datos.medicos.length === 0
          ? <EstadoVacio titulo="No hay médicos disponibles" mensaje="Por el momento no hay médicos con agenda abierta." />
          : (
            <div className="agenda">
              <FormularioCita catalogo={datos} />
              <MisSolicitudes medicos={datos.medicos} />
            </div>
          )
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Formulario de nueva solicitud
-------------------------------------------------------------------------- */
function FormularioCita({ catalogo }) {
  const { medicos, horario, diasMaximos, minutosPorCita } = catalogo;
  const { agregarCita } = useTienda();
  const [params] = useSearchParams();

  const especialidades = useMemo(() => {
    const mapa = new Map();
    medicos.forEach((m) => m.especialidad_id && mapa.set(m.especialidad_id, m.especialidad));
    return [...mapa].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [medicos]);

  const [especialidad, setEspecialidad] = useState(params.get('especialidad') ?? '');
  const [medicoId, setMedicoId] = useState(params.get('medico') ?? '');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [form, setForm] = useState({ nombre: '', telefono: '', motivo: '' });
  const [errores, setErrores] = useState({});
  const [disp, setDisp] = useState({ cargando: false, error: null, datos: null });
  const [guardando, setGuardando] = useState(false);

  const minimo = hoyIso();
  const maximo = sumarDias(diasMaximos);
  const medicosFiltrados = medicos.filter((m) => !especialidad || String(m.especialidad_id) === String(especialidad));
  const medico = medicos.find((m) => String(m.id) === String(medicoId));

  // Si el médico elegido no pertenece a la especialidad, se limpia
  useEffect(() => {
    if (medicoId && !medicosFiltrados.some((m) => String(m.id) === String(medicoId))) setMedicoId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [especialidad]);

  // Consulta la disponibilidad cada vez que cambian médico o fecha
  useEffect(() => {
    setHora('');
    if (!medicoId || !fecha) { setDisp({ cargando: false, error: null, datos: null }); return undefined; }
    if (fecha < minimo || fecha > maximo) {
      setDisp({ cargando: false, error: { titulo: 'Fecha fuera de rango', message: `Elige una fecha entre hoy y el ${formatoFechaCorta(`${maximo}T12:00:00`)}.` }, datos: null });
      return undefined;
    }
    let activo = true;
    setDisp({ cargando: true, error: null, datos: null });
    getDisponibilidad(medicoId, fecha)
      .then((datos) => activo && setDisp({ cargando: false, error: null, datos }))
      .catch((error) => activo && setDisp({ cargando: false, error, datos: null }));
    return () => { activo = false; };
  }, [medicoId, fecha, minimo, maximo]);

  const cambiar = (campo) => (e) => {
    setForm((f) => ({ ...f, [campo]: e.target.value }));
    setErrores((x) => ({ ...x, [campo]: undefined }));
  };

  const validar = () => {
    const e = {};
    if (!medicoId) e.medico = 'Selecciona un médico.';
    if (!fecha) e.fecha = 'Selecciona la fecha.';
    else if (fecha < minimo) e.fecha = 'La fecha no puede ser anterior a hoy.';
    else if (fecha > maximo) e.fecha = `Solo se agenda dentro de los próximos ${diasMaximos} días.`;
    if (!hora) e.hora = 'Elige un horario disponible.';
    if (form.nombre.trim().length < 3) e.nombre = 'Escribe tu nombre completo.';
    if (form.telefono.replace(/\D/g, '').length !== 10) e.telefono = 'El teléfono debe tener 10 dígitos.';
    if (form.motivo.trim().length < 5) e.motivo = 'Describe brevemente el motivo (mínimo 5 caracteres).';
    else if (form.motivo.trim().length > 200) e.motivo = 'Máximo 200 caracteres.';
    setErrores(e);
    return !Object.keys(e).length;
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    if (!validar()) return;

    // Se vuelve a consultar la API justo antes de guardar: el horario pudo ocuparse
    setGuardando(true);
    try {
      const actual = await getDisponibilidad(medicoId, fecha);
      const turno = actual.horarios.find((h) => h.hora === hora);
      if (!turno?.disponible) {
        setDisp({ cargando: false, error: null, datos: actual });
        setHora('');
        setErrores({ hora: 'Ese horario acaba de ocuparse. Elige otro.' });
        return;
      }
      const resultado = agregarCita({ medicoId: Number(medicoId), fecha, hora, ...form });
      if (resultado.ok) {
        setHora('');
        setForm({ nombre: form.nombre, telefono: form.telefono, motivo: '' });
      }
    } catch (error) {
      setErrores({ hora: error.detalle ?? error.message });
    } finally {
      setGuardando(false);
    }
  };

  const horarios = disp.datos?.horarios ?? [];

  return (
    <form className="panel form-cita" onSubmit={guardar} noValidate>
      <h2>Nueva solicitud</h2>

      <div className="campos-fila">
        <label className="campo">
          <span>Especialidad</span>
          <select value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
            <option value="">Todas</option>
            {especialidades.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Médico *</span>
          <select value={medicoId} onChange={(e) => { setMedicoId(e.target.value); setErrores((x) => ({ ...x, medico: undefined })); }} aria-invalid={Boolean(errores.medico)}>
            <option value="">Selecciona…</option>
            {medicosFiltrados.map((m) => <option key={m.id} value={m.id}>{m.nombre} · {m.especialidad}</option>)}
          </select>
          {errores.medico && <small className="campo-error">{errores.medico}</small>}
        </label>
      </div>

      {medico && <p className="nota">{textoConsultorio(medico.consultorio)} · consultas de {minutosPorCita} minutos</p>}

      <label className="campo">
        <span>Fecha *</span>
        <input
          type="date"
          value={fecha}
          min={minimo}
          max={maximo}
          onChange={(e) => { setFecha(e.target.value); setErrores((x) => ({ ...x, fecha: undefined })); }}
          aria-invalid={Boolean(errores.fecha)}
        />
        {errores.fecha && <small className="campo-error">{errores.fecha}</small>}
        {fecha && !errores.fecha && <small className="nota">{formatoFechaLarga(fecha)}</small>}
      </label>

      <div className="campo">
        <span>Horario *</span>
        {!medicoId || !fecha ? (
          <p className="nota">Elige médico y fecha para ver los horarios libres.</p>
        ) : disp.cargando ? (
          <p className="nota">Consultando horarios…</p>
        ) : disp.error ? (
          <div className="alerta alerta-error">{disp.error.titulo}: {disp.error.detalle ?? disp.error.message}</div>
        ) : disp.datos && !disp.datos.atiende ? (
          <div className="alerta alerta-advertencia">El médico no atiende ese día. Prueba con otra fecha.</div>
        ) : disp.datos && disp.datos.libres === 0 ? (
          <div className="alerta alerta-advertencia">No quedan horarios libres ese día. Prueba con otra fecha.</div>
        ) : (
          <div className="horarios" role="radiogroup" aria-label="Horarios">
            {horarios.map((h) => (
              <button
                type="button"
                key={h.hora}
                role="radio"
                aria-checked={hora === h.hora}
                disabled={!h.disponible}
                className={`horario ${hora === h.hora ? 'activo' : ''}`}
                title={h.motivo === 'ocupado' ? 'Ocupado' : h.motivo === 'pasado' ? 'Ya pasó' : 'Disponible'}
                onClick={() => { setHora(h.hora); setErrores((x) => ({ ...x, hora: undefined })); }}
              >
                {h.hora}
              </button>
            ))}
          </div>
        )}
        {errores.hora && <small className="campo-error">{errores.hora}</small>}
      </div>

      <div className="campos-fila">
        <label className="campo">
          <span>Nombre completo *</span>
          <input value={form.nombre} onChange={cambiar('nombre')} autoComplete="name" aria-invalid={Boolean(errores.nombre)} />
          {errores.nombre && <small className="campo-error">{errores.nombre}</small>}
        </label>
        <label className="campo">
          <span>Teléfono *</span>
          <input value={form.telefono} onChange={cambiar('telefono')} inputMode="tel" placeholder="10 dígitos" autoComplete="tel" aria-invalid={Boolean(errores.telefono)} />
          {errores.telefono && <small className="campo-error">{errores.telefono}</small>}
        </label>
      </div>

      <label className="campo">
        <span>Motivo de la consulta *</span>
        <textarea rows={3} maxLength={200} value={form.motivo} onChange={cambiar('motivo')} aria-invalid={Boolean(errores.motivo)} />
        <small className="nota">{form.motivo.trim().length}/200</small>
        {errores.motivo && <small className="campo-error">{errores.motivo}</small>}
      </label>

      <button className="btn btn-primario btn-bloque" disabled={guardando}>
        {guardando ? 'Verificando horario…' : 'Guardar solicitud de cita'}
      </button>

      {horario.length > 0 && (
        <details className="horario-atencion">
          <summary>Horario de atención</summary>
          <ul>{horario.map((d) => <li key={d.dia}><strong>{d.dia}:</strong> {d.bloques.join(' y ')}</li>)}</ul>
        </details>
      )}
    </form>
  );
}

/* --------------------------------------------------------------------------
   Solicitudes guardadas (cookie) con revalidación contra la API
-------------------------------------------------------------------------- */
function MisSolicitudes({ medicos }) {
  const { citas, citasExpira, cancelarCita, limpiarCitasVencidas } = useTienda();
  const [revision, setRevision] = useState({});
  const [revisando, setRevisando] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  const activas = citas.filter((c) => esCitaActiva(c)).sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`));
  const vencidas = citas.filter((c) => !esCitaActiva(c));
  const claveActivas = activas.map((c) => c.id).join(',');

  // Comprueba en la API que cada horario siga libre y que el médico siga activo
  useEffect(() => {
    if (!activas.length) { setRevision({}); return undefined; }
    let vigente = true;
    setRevisando(true);
    const grupos = [...new Set(activas.map((c) => `${c.m}|${c.fecha}`))];

    Promise.all(grupos.map(async (g) => {
      const [m, fecha] = g.split('|');
      try {
        return [g, await getDisponibilidad(m, fecha)];
      } catch (error) {
        return [g, { error }];
      }
    })).then((resultados) => {
      if (!vigente) return;
      const porGrupo = Object.fromEntries(resultados);
      const nueva = {};
      activas.forEach((c) => {
        const r = porGrupo[`${c.m}|${c.fecha}`];
        if (r?.error) nueva[c.id] = r.error.status === 404 ? 'sin-medico' : undefined;
        else if (!r.atiende) nueva[c.id] = 'no-atiende';
        else nueva[c.id] = r.horarios.find((h) => h.hora === c.hora)?.disponible ? 'libre' : 'ocupado';
      });
      setRevision(nueva);
      setRevisando(false);
    });
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveActivas, vuelta]);

  const nombreMedico = (id) => medicos.find((m) => m.id === id);

  return (
    <section className="panel mis-citas">
      <div className="seccion-cabecera">
        <h2>Mis solicitudes</h2>
        {activas.length > 0 && (
          <button className="btn-texto" onClick={() => setVuelta((n) => n + 1)} disabled={revisando}>
            {revisando ? 'Revisando…' : 'Revisar disponibilidad'}
          </button>
        )}
      </div>

      {citasExpira && (
        <p className="nota">Se conservan en este navegador hasta el {formatoFechaCorta(citasExpira)}. Cada solicitud tiene 48 h para confirmarse.</p>
      )}

      {activas.length === 0 && vencidas.length === 0 && (
        <EstadoVacio titulo="Sin solicitudes" mensaje="Cuando guardes una solicitud de cita aparecerá aquí." />
      )}

      <ul className="lista-citas">
        {[...activas, ...vencidas].map((c) => {
          const estado = estadoCita(c, revision[c.id]);
          const med = nombreMedico(c.m);
          return (
            <li key={c.id} className={`cita cita-${estado.clase}`}>
              <div className="cita-fecha">
                <strong>{new Date(`${c.fecha}T00:00:00`).getDate()}</strong>
                <span>{new Date(`${c.fecha}T00:00:00`).toLocaleDateString('es-MX', { month: 'short' })}</span>
                <span>{c.hora}</span>
              </div>
              <div className="cita-info">
                <span className={`estado-chip ${estado.clase}`}>{estado.texto}</span>
                <strong>{med ? med.nombre : `Médico #${c.m}`}</strong>
                <span className="nota">{med ? `${med.especialidad} · ${textoConsultorio(med.consultorio)}` : 'Médico no disponible actualmente'}</span>
                <span className="nota">{formatoFechaLarga(c.fecha)} a las {c.hora}</span>
                <span>Motivo: {c.motivo}</span>
                <small className="nota">
                  Solicitada {formatoFechaHora(c.creada)} · {esCitaActiva(c) ? `confirmar antes del ${formatoFechaHora(c.vence)}` : `venció el ${formatoFechaHora(c.vence)}`}
                </small>
                <small className="nota">{estado.detalle}</small>
              </div>
              <button className="btn-texto peligro" onClick={() => cancelarCita(c.id)}>
                {esCitaActiva(c) ? 'Cancelar' : 'Quitar'}
              </button>
            </li>
          );
        })}
      </ul>

      {vencidas.length > 0 && (
        <button className="btn btn-fantasma btn-chico" onClick={limpiarCitasVencidas}>Eliminar solicitudes vencidas</button>
      )}
    </section>
  );
}

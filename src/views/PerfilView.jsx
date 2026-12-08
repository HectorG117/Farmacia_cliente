import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTienda } from '../context/TiendaContext';
import { actualizarPerfil, eliminarAvatar, subirAvatar } from '../api/authService';
import Avatar from '../components/Avatar';
import { TRANSFORMACIONES, esCloudinary, transformar } from '../utils/cloudinary';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_MB = 4;

/** Perfil del cliente: datos de la cuenta y foto de perfil almacenada en Cloudinary. */
export default function PerfilView() {
  const { usuario, actualizarUsuario, salir } = useAuth();
  const { notificar } = useTienda();
  const navigate = useNavigate();
  const entrada = useRef(null);

  const [archivo, setArchivo] = useState(null);
  const [vista, setVista] = useState(null);
  const [progreso, setProgreso] = useState(null);
  const [errorImg, setErrorImg] = useState('');
  const [form, setForm] = useState({ name: usuario?.name ?? '', email: usuario?.email ?? '' });
  const [guardando, setGuardando] = useState(false);
  const [efecto, setEfecto] = useState('perfil');

  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  function elegir(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    setErrorImg('');
    if (!f) return;
    if (!TIPOS.includes(f.type)) return setErrorImg('Solo se aceptan imágenes JPG, PNG o WEBP.');
    if (f.size > MAX_MB * 1024 * 1024) return setErrorImg(`La imagen no debe pesar más de ${MAX_MB} MB.`);
    setArchivo(f);
    setVista(URL.createObjectURL(f));
  }

  async function subir() {
    setProgreso(0);
    setErrorImg('');
    try {
      const { usuario: u, mensaje } = await subirAvatar(archivo, setProgreso);
      actualizarUsuario(u);
      notificar('exito', mensaje);
      setArchivo(null);
      setVista(null);
    } catch (err) {
      setErrorImg(err.detalle ?? err.message);
    } finally {
      setProgreso(null);
    }
  }

  async function quitar() {
    if (!window.confirm('¿Eliminar tu foto de perfil?')) return;
    try {
      const { usuario: u, mensaje } = await eliminarAvatar();
      actualizarUsuario(u);
      notificar('exito', mensaje);
    } catch (err) {
      notificar('error', err.detalle ?? err.message);
    }
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    try {
      const { usuario: u, mensaje } = await actualizarPerfil({ name: form.name.trim(), email: form.email.trim() });
      actualizarUsuario(u);
      notificar('exito', mensaje);
    } catch (err) {
      notificar('error', err.detalle ?? err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function cerrar() {
    await salir();
    navigate('/', { replace: true });
  }

  const enCloudinary = esCloudinary(usuario?.avatar_url);

  return (
    <div className="contenedor seccion">
      <header className="pagina-cabecera">
        <span className="eyebrow">Mi cuenta</span>
        <h1>Hola, <em>{usuario?.name?.split(' ')[0]}</em></h1>
        <p className="nota">{usuario?.email}{usuario?.vinculado_google ? ' · cuenta vinculada con Google' : ''}</p>
      </header>

      <div className="perfil">
        <section className="panel perfil-foto">
          <h2>Foto de perfil</h2>
          {vista && <span className="avatar avatar-perfil"><img src={vista} alt="Vista previa de tu nueva foto" /></span>}
          {!vista && enCloudinary && (
            <span className="avatar avatar-perfil">
              <img src={transformar(usuario.avatar_url, TRANSFORMACIONES[efecto])} alt="Tu foto de perfil" />
            </span>
          )}
          {!vista && !enCloudinary && <Avatar usuario={usuario} tamano="perfil" />}

          {enCloudinary && !vista && (
            <div className="chips efectos" role="group" aria-label="Transformaciones de Cloudinary">
              {[['perfil', 'Original'], ['gris', 'Blanco y negro'], ['sepia', 'Sepia'], ['pixel', 'Pixelar rostro']].map(([clave, texto]) => (
                <button key={clave} type="button" className={`chip ${efecto === clave ? 'activo' : ''}`} onClick={() => setEfecto(clave)}>{texto}</button>
              ))}
            </div>
          )}
          {enCloudinary && !vista && <p className="nota">Imagen servida por Cloudinary con recorte al rostro, calidad y formato automáticos.</p>}

          <input ref={entrada} type="file" accept={TIPOS.join(',')} hidden onChange={elegir} />
          {errorImg && <p className="campo-error">{errorImg}</p>}
          {progreso !== null && (
            <div className="barra-progreso" role="progressbar" aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${progreso}%` }} />
            </div>
          )}

          <div className="estado-acciones">
            {archivo ? (
              <>
                <button className="btn btn-primario" onClick={subir} disabled={progreso !== null}>
                  {progreso !== null ? `Subiendo ${progreso}%…` : 'Guardar foto'}
                </button>
                <button className="btn btn-fantasma" onClick={() => { setArchivo(null); setVista(null); }} disabled={progreso !== null}>Cancelar</button>
              </>
            ) : (
              <>
                <button className="btn btn-secundario" onClick={() => entrada.current?.click()}>
                  {usuario?.avatar_url ? 'Cambiar foto' : 'Subir foto'}
                </button>
                {usuario?.avatar_url && <button className="btn-texto peligro" onClick={quitar}>Eliminar</button>}
              </>
            )}
          </div>
          <p className="nota">JPG, PNG o WEBP de hasta {MAX_MB} MB.</p>
        </section>

        <section className="panel">
          <h2>Mis datos</h2>
          <form onSubmit={guardar}>
            <label className="campo">
              <span>Nombre</span>
              <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required minLength={3} />
            </label>
            <label className="campo">
              <span>Correo</span>
              <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
            </label>
            <button className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
          </form>

          <div className="perfil-enlaces">
            <Link className="btn btn-secundario" to="/mis-pedidos">Mis pedidos</Link>
            <Link className="btn btn-secundario" to="/carrito">Mi carrito</Link>
            <button className="btn btn-fantasma peligro" onClick={cerrar}>Cerrar sesión</button>
          </div>
        </section>
      </div>
    </div>
  );
}

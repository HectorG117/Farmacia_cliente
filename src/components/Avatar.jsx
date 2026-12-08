import { useEffect, useState } from 'react';
import { TRANSFORMACIONES, transformar } from '../utils/cloudinary';

/** Foto de perfil con transformación de Cloudinary y, si falla o no hay, las iniciales. */
export default function Avatar({ usuario, tamano = 'mini', className = '' }) {
  const url = usuario?.avatar_variantes?.[tamano] ?? transformar(usuario?.avatar_url, TRANSFORMACIONES[tamano]);
  const [fallo, setFallo] = useState(false);

  useEffect(() => setFallo(false), [url]);

  const iniciales = (usuario?.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <span className={`avatar avatar-${tamano} ${className}`}>
      {url && !fallo
        ? <img src={url} alt={`Foto de ${usuario?.name ?? 'usuario'}`} referrerPolicy="no-referrer" onError={() => setFallo(true)} />
        : <span aria-hidden="true">{iniciales}</span>}
    </span>
  );
}

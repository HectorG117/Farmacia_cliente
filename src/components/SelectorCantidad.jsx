import { useEffect, useState } from 'react';

/**
 * Control de cantidad con botones − / + y campo editable.
 * Valida del lado del cliente: entero, mayor a cero y sin superar el máximo (existencias).
 * Llama a onCambiar solo con valores válidos; si el usuario escribe algo inválido
 * se muestra el error y al salir del campo se regresa al último valor válido.
 */
export default function SelectorCantidad({ valor, maximo, onCambiar, deshabilitado = false, compacto = false }) {
  const [texto, setTexto] = useState(String(valor));
  const [error, setError] = useState('');

  useEffect(() => {
    setTexto(String(valor));
    setError('');
  }, [valor]);

  const validar = (crudo) => {
    if (!/^\d+$/.test(crudo)) return 'Escribe un número entero.';
    const n = Number(crudo);
    if (n <= 0) return 'La cantidad debe ser mayor a cero.';
    if (maximo != null && n > maximo) return `Máximo ${maximo} pieza${maximo === 1 ? '' : 's'}.`;
    return '';
  };

  const confirmar = (crudo) => {
    const mensaje = validar(crudo);
    setError(mensaje);
    if (!mensaje && Number(crudo) !== valor) onCambiar(Number(crudo));
    return !mensaje;
  };

  const paso = (delta) => {
    const siguiente = valor + delta;
    if (siguiente < 1 || (maximo != null && siguiente > maximo)) {
      setError(siguiente < 1 ? 'La cantidad mínima es 1.' : `Máximo ${maximo} pieza${maximo === 1 ? '' : 's'}.`);
      return;
    }
    setError('');
    onCambiar(siguiente);
  };

  return (
    <div className={`selector-cantidad ${compacto ? 'compacto' : ''}`}>
      <div className="selector-controles">
        <button type="button" onClick={() => paso(-1)} disabled={deshabilitado || valor <= 1} aria-label="Disminuir">−</button>
        <input
          type="text"
          inputMode="numeric"
          value={texto}
          disabled={deshabilitado}
          aria-label="Cantidad"
          aria-invalid={Boolean(error)}
          onChange={(e) => { setTexto(e.target.value); setError(validar(e.target.value)); }}
          onBlur={() => { if (!confirmar(texto)) { setTexto(String(valor)); } }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <button type="button" onClick={() => paso(1)} disabled={deshabilitado || (maximo != null && valor >= maximo)} aria-label="Aumentar">+</button>
      </div>
      {error && <small className="campo-error">{error}</small>}
    </div>
  );
}

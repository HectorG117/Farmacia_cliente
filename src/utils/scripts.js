/**
 * Carga un <script> externo una sola vez (Google Sign-In, reCAPTCHA).
 * Si varios componentes lo piden al mismo tiempo, todos reciben la misma promesa.
 */
const cargas = new Map();

export function cargarScript(src) {
  if (cargas.has(src)) return cargas.get(src);

  const promesa = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      cargas.delete(src);
      script.remove();
      reject(new Error(`No se pudo cargar ${src}`));
    };
    document.head.appendChild(script);
  });

  cargas.set(src, promesa);
  return promesa;
}

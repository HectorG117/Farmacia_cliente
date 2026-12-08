import assert from 'node:assert/strict';
import test from 'node:test';

const apiBaseUrl = process.env.FARMACIA_API_URL;
const skip = apiBaseUrl ? false : 'Define FARMACIA_API_URL para ejecutar las pruebas HTTP.';

function endpoint(path) {
  const base = new URL(apiBaseUrl);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return new URL(path, base);
}

async function get(path) {
  const response = await fetch(endpoint(path), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`La API respondió con contenido no JSON en ${path} (HTTP ${response.status}).`);
  }
  return { response, body };
}

test('el catálogo público devuelve productos en el contrato esperado por el cliente', { skip }, async () => {
  const { response, body } = await get('catalogo');

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.data), 'La respuesta debe incluir data como arreglo.');
  for (const producto of body.data) {
    assert.ok(Number.isInteger(Number(producto.id)));
    assert.equal(typeof producto.nombre, 'string');
    assert.ok(Number.isFinite(Number(producto.precio)));
    assert.ok(Number.isFinite(Number(producto.stock)));
  }
});

test('la información pública contiene las secciones que consume la página inicial', { skip }, async () => {
  const { response, body } = await get('informacion');

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.ok(body.data && typeof body.data === 'object');
  for (const key of ['resumen', 'categorias', 'destacados', 'avisos', 'servicios', 'especialidades']) {
    assert.ok(Object.hasOwn(body.data, key), `Falta data.${key}.`);
  }
  for (const key of ['categorias', 'destacados', 'avisos', 'servicios', 'especialidades']) {
    assert.ok(Array.isArray(body.data[key]), `data.${key} debe ser un arreglo.`);
  }
});

test('médicos públicos incluyen horario y límites de agenda', { skip }, async () => {
  const { response, body } = await get('medicos');

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.data?.medicos));
  assert.ok(Array.isArray(body.data?.horario));
  assert.ok(Number.isFinite(Number(body.data?.minutos_por_cita)));
  assert.ok(Number.isFinite(Number(body.data?.dias_maximos)));
});

test('el detalle de un producto inexistente devuelve 404 sin romper el contrato JSON', { skip }, async () => {
  const { response, body } = await get('catalogo/999999999');

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.equal(body.data, null);
});

test('el perfil requiere un token Sanctum', { skip }, async () => {
  const { response, body } = await get('perfil');

  assert.equal(response.status, 401);
  assert.equal(body.success, false);
});

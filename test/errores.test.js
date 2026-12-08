import assert from 'node:assert/strict';
import test from 'node:test';
import { ErrorApi, normalizarError } from '../src/api/errores.js';

test('normalizarError conserva errores de validación del backend', () => {
  const error = normalizarError({
    response: {
      status: 422,
      data: {
        message: 'Los datos no son válidos.',
        errors: { email: ['El correo ya está registrado.'] },
      },
    },
  });

  assert.ok(error instanceof ErrorApi);
  assert.equal(error.status, 422);
  assert.equal(error.detalle, 'El correo ya está registrado.');
});

test('normalizarError diferencia un timeout de una falla de conexión', () => {
  const timeout = normalizarError({ request: {}, code: 'ECONNABORTED' });
  const desconexion = normalizarError({ request: {} });

  assert.equal(timeout.titulo, 'Tiempo de espera agotado');
  assert.equal(desconexion.titulo, 'Sin conexión con el servidor');
});

test('normalizarError deja intacto un ErrorApi ya normalizado', () => {
  const original = new ErrorApi(404, 'No encontrado', 'No existe.');

  assert.equal(normalizarError(original), original);
});

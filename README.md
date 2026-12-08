# Farmacia Vital · Cliente

Aplicación para clientes creada con **React + Vite**. Consume la API Laravel `Farmacia API`
con Axios e incluye catálogo público y flujos autenticados de compra.

- Catálogo, detalle de productos e información de la farmacia.
- Carrito temporal, lista de deseos, consulta de recetas y solicitudes de citas.
- Registro e inicio de sesión con correo o Google; perfil y pedidos privados.
- Checkout y pagos con Mercado Pago (la API valida el pago).
- reCAPTCHA v2 para registro y creación de preferencias de pago.

## Puesta en marcha

Se requiere **Node.js 20 o posterior**.

1. Backend (carpeta `Farmacia API`):
   ```bash
   php artisan storage:link   # solo la primera vez
   php artisan serve          # http://localhost:8000
   ```
2. Cliente (esta carpeta):
   ```bash
   npm ci
   npm run dev                # http://localhost:5173
   ```

Configura las variables en un archivo `.env` a partir de [`.env.example`](./.env.example):
```
VITE_API_URL=http://localhost:8000/api/v1/client/
VITE_GOOGLE_CLIENT_ID=
VITE_RECAPTCHA_SITE_KEY=
```

Google Sign-In y reCAPTCHA necesitan sus claves públicas para estar disponibles. En producción,
configura también estos valores en el proveedor de despliegue. La clave secreta de reCAPTCHA
pertenece solo al backend. Consulta [GUIA_PROYECTO_FINAL.md](./GUIA_PROYECTO_FINAL.md) para
configurar servicios y despliegue.

## Endpoints consumidos

El contexto de autenticación persiste la sesión localmente. Axios adjunta el token Sanctum a las
rutas privadas y lo limpia si la API devuelve 401 para una petición autenticada.

### Rutas públicas

| Método del servicio            | Endpoint                                         | Uso                                    |
|--------------------------------|--------------------------------------------------|----------------------------------------|
| `getCatalogoPublico()`         | `GET /catalogo`                                  | Cuadrícula del catálogo                |
| `getDetalleRecurso(id)`        | `GET /catalogo/{id}`                             | Detalle, galería y relacionados        |
| `getInformacionSecciones()`    | `GET /informacion`                               | Contadores, categorías, servicios…     |
| `getProductosPorIds(ids)` 5.7  | `GET /catalogo/lote?ids=1,2,3`                   | Datos actuales del carrito y la lista  |
| `getMedicos()` 5.7             | `GET /medicos?especialidad=`                     | Médicos activos para agendar           |
| `getDisponibilidad(id, fecha)` 5.7 | `GET /medicos/{id}/disponibilidad?fecha=`    | Horarios libres y ocupados             |
| `consultarReceta(folio, email)` 5.7 | `POST /recetas/consulta`                    | Medicamentos que recetó el médico      |

### Rutas privadas y de autenticación

| Uso en el cliente | Endpoint |
|---|---|
| Iniciar/cerrar sesión y registrarse | `POST /login`, `POST /logout`, `POST /register` |
| Inicio de sesión con Google | `POST /auth/google` |
| Consultar/actualizar perfil y avatar | `GET/PATCH /perfil`, `POST/DELETE /perfil/avatar` |
| Crear, listar, consultar y cancelar pedidos | `POST/GET /mis-registros`, `GET/DELETE /mis-registros/{id}` |
| Crear preferencia de pago y verificar el resultado | `POST /pagos/mercadopago/preferencia`, `POST /pagos/mercadopago/confirmar` |

Las rutas de catálogo, disponibilidad, recetas, autenticación, perfil y pagos deben existir en la API
Laravel y respetar sus reglas de autenticación y CORS. El cliente no incluye ni despliega el backend.

---

## Actividad 5.7 · Almacenamiento temporal

### Mecanismo seleccionado

| Funcionalidad        | Mecanismo                    | Clave        | Información almacenada                                                                 | Tiempo de permanencia |
|----------------------|------------------------------|--------------|----------------------------------------------------------------------------------------|-----------------------|
| Carrito              | **Sesión** (`sessionStorage`) | `fv_carrito` | `id`, `cantidad`, `precio` de referencia y fecha de agregado                          | Mientras la pestaña esté abierta. Sobrevive a recargas; se borra al cerrar la pestaña o el navegador. |
| Lista de deseos      | **Cookie**                   | `fv_deseos`  | `id`, fecha de agregado y origen (`m` = guardado por el usuario, `r` = de una receta) | 30 días desde la última modificación (expiración deslizante). |
| Recetas guardadas    | **Cookie**                   | `fv_recetas` | Folio, nombre del médico, especialidad, fecha de emisión e indicaciones por medicamento (`p` id, `c` cantidad, `d` dosis, `fr` frecuencia, `du` duración, `i` instrucciones) | 30 días. |
| Solicitudes de cita  | **Cookie**                   | `fv_citas`   | `m` id del médico, fecha, hora, motivo, nombre, teléfono, creación y vencimiento      | Cookie de 7 días; cada solicitud vence a las **48 h** o al llegar la hora de la cita (lo que ocurra primero). |

**¿Por qué así?** El carrito es información de compra de la navegación activa (sesión). La lista de
deseos y las citas deben conservarse aunque el visitante cierre el navegador y vuelva otro día (cookie).

**Qué NO se guarda:** nombre, imagen, precio y existencias del producto, ni datos del médico; se
consultan a la API cada vez. Tampoco se guarda el correo del paciente ni el diagnóstico de la receta.

### Proceso de lectura y actualización

Archivos en `src/almacen/` y `src/context/TiendaContext.jsx`:

1. **Al iniciar** la aplicación, `TiendaProvider` lee `sessionStorage` y las cookies
   (`leerSesionJson`, `leerCookieJson`). Los registros dañados se descartan.
2. **Cada acción** (agregar, cambiar cantidad, quitar, vaciar) valida los datos, calcula la nueva
   lista y la escribe de inmediato en su almacenamiento. Después actualiza el estado de React, así que
   el menú y las vistas cambian al instante.
3. Formato guardado: `{ "v": 1, "exp": "fecha ISO", "items": [...] }`. Si cambia la versión o la
   fecha `exp` ya pasó, los datos se descartan.
4. **Cookies**: `path=/`, `SameSite=Lax` y `expires`. Cada escritura renueva la expiración. Antes de
   escribir se comprueba que no pase de ~3.8 KB (límite del navegador por cookie). Si no cabe, se avisa
   al usuario y no se pierde nada.
5. **Al volver a la pestaña** (`visibilitychange`), se vuelven a leer cookies y sesión por si otra
   pestaña las modificó.
6. Las vistas toman los IDs guardados y piden los datos actuales a la API con `GET /catalogo/lote`
   (hook `useProductosGuardados`).

### Integración con la API

- **Carrito / lista**: solo se guardan IDs. Nombre, imagen, precio, existencias e importe se calculan
  con lo que devuelve `/catalogo/lote`. Si un precio cambió desde que se agregó, se muestra
  "Antes $X". Si un ID ya no existe (`faltantes`), se marca "ya no existe en el catálogo".
- **Receta**: `POST /recetas/consulta` con folio y correo. Se piden los dos datos para que nadie vea
  recetas ajenas probando folios consecutivos. El endpoint tiene límite de 10 intentos por minuto.
- **Citas**: médicos y horarios vienen de `/medicos` y `/disponibilidad`. Justo antes de guardar se
  vuelve a consultar el horario. En "Mis solicitudes" cada solicitud se revalida contra la API.

### Validaciones del lado del cliente

| Caso                               | Cómo se valida                                                                     |
|------------------------------------|------------------------------------------------------------------------------------|
| Cantidades ≤ 0 o no enteras        | `SelectorCantidad` y `agregarAlCarrito`/`actualizarCantidad` rechazan 0, negativos y decimales. |
| Cantidad mayor a existencias       | No se permite superar el `stock` actual; si bajó, el carrito ofrece "Ajustar a N". |
| Productos inexistentes             | Producto `null`/sin ID se rechaza; IDs en `faltantes` se marcan para quitarse.     |
| Productos agotados                 | Botón deshabilitado; en el carrito no suman al total.                              |
| Elementos repetidos                | Carrito: se suma la cantidad y se avisa. Lista: "ya está en tu lista". Citas: misma fecha y hora, o mismo médico el mismo día. |
| Información incompleta             | Receta: folio numérico y correo válido. Cita: médico, fecha, horario, nombre, teléfono a 10 dígitos y motivo (5–200 caracteres). |
| Fuera de disponibilidad            | Fechas pasadas o a más de 60 días; días sin consulta; horarios ocupados o ya pasados; receta no vigente. |
| Límites                            | 50 productos en carrito, 99 piezas por producto, 30 en la lista, 5 recetas, 5 citas pendientes. |

### Escenarios contemplados

| Escenario                 | Resultado                                                                                      |
|---------------------------|-----------------------------------------------------------------------------------------------|
| Recargar la página (F5)   | Se conservan carrito, lista y citas.                                                          |
| Cerrar el navegador       | El carrito se borra (sesión). Lista de deseos y citas se recuperan al volver (cookies).      |
| Abrir otra pestaña        | Nueva sesión: carrito vacío; lista y citas compartidas.                                       |
| Reiniciar sesión          | "Vaciar carrito" / "Vaciar lista" / "Eliminar solicitudes vencidas" limpian cada almacenamiento. |
| Expiración de cookies     | El navegador elimina la cookie y la lista aparece vacía. Las citas pasan a "Vencida".         |
| Información inexistente   | Cookie ausente, dañada o de otra versión: se ignora y se borra sin romper la aplicación. Productos eliminados de la API se marcan para quitarse. |
| Almacenamiento bloqueado  | Si `sessionStorage` no está disponible, el carrito funciona solo en memoria.                  |

### Cuenta, pedidos y pagos

La autenticación y los datos de compra ya están implementados por separado del almacenamiento
temporal de carrito, deseos, recetas consultadas y citas. Las rutas privadas esperan a que se valide
la sesión con la API. Al confirmar el checkout, el backend registra el pedido y es responsable de
revalidar precios y existencias; el estado de pago se verifica en Laravel con Mercado Pago, no con el
parámetro de estado de la URL de regreso.

### Pruebas manuales de funcionamiento

Los siguientes escenarios complementan las pruebas automatizadas:

| # | Prueba                                    | Pasos                                                                 | Resultado esperado |
|---|-------------------------------------------|-----------------------------------------------------------------------|--------------------|
| 1 | Agregar productos                         | Catálogo → "Agregar al carrito" en dos productos                      | Aviso de éxito; el contador del menú sube. |
| 2 | Producto repetido                         | Agregar otra vez el mismo producto                                    | "Ya estaba en tu carrito: ahora tienes 2". |
| 3 | Superar existencias                       | Detalle de un producto con pocas piezas → pedir más de las disponibles | Error "Solo hay N piezas"; botón + deshabilitado. |
| 4 | Modificar cantidades                      | Carrito → − / + o escribir 0, −1, 2.5, letras                          | Solo acepta enteros entre 1 y existencias; importe y total se recalculan. |
| 5 | Eliminar y vaciar                         | "Eliminar" en una línea; luego "Vaciar carrito"                       | La línea desaparece; el carrito queda vacío. |
| 6 | Mantener información temporal             | Recargar con F5                                                       | Carrito, lista y citas siguen igual. |
| 7 | Cerrar navegador                          | Cerrar y volver a abrir                                               | Carrito vacío; lista y citas se conservan. |
| 8 | Favoritos                                 | ♡ en el catálogo → "Lista"                                            | Aparece en "Guardados por ti" con su fecha de agregado. |
| 9 | Consultar receta                          | Lista → folio + correo del paciente → "Consultar receta"              | Medicamentos con dosis, frecuencia y duración. Con correo incorrecto: "No encontramos una receta…". |
| 10 | Guardar receta y comprar                 | "Guardar en mi lista" → "Agregar todo al carrito"                     | Medicamentos en la lista; al carrito con la cantidad recetada (limitada por existencias). |
| 11 | Crear cita                               | Citas → médico → fecha → horario → datos → Guardar                     | Solicitud "Pendiente de confirmar" con fecha límite. |
| 12 | Validar cita                             | Guardar sin datos, fecha pasada, el mismo horario dos veces           | Mensajes de información incompleta o duplicada. |
| 13 | Horario ocupado                          | Elegir un horario tachado                                             | No se puede seleccionar. |
| 14 | Datos desde la API                       | Cambiar el precio de un producto en el panel admin y volver al carrito | Se muestra el precio nuevo y "Antes $X". |
| 15 | Producto eliminado                       | Eliminar (papelera) un producto que está en el carrito                | La línea indica que ya no existe y permite quitarla. |
| 16 | Cookie dañada                            | DevTools → Application → editar `fv_citas` con texto inválido → F5   | La cookie se borra y la vista funciona sin errores. |

Para revisar los datos: DevTools → **Application** → *Session Storage* (`fv_carrito`) y *Cookies*
(`fv_deseos`, `fv_recetas`, `fv_citas`).

## Pruebas y compilación

```bash
npm test       # pruebas unitarias con el runner integrado de Node.js
npm run build  # compilación de producción
npm audit      # revisión de vulnerabilidades conocidas en dependencias
```

Las pruebas HTTP de contrato requieren una API Farmacia compatible. Configura
`FARMACIA_API_URL` con una instancia local o de pruebas (nunca producción) y ejecútalas así:

```powershell
$env:FARMACIA_API_URL = "http://127.0.0.1:8000/api/v1/client/"
npm run test:integration
```

Son pruebas de solo lectura: comprueban catálogo, información, médicos, detalle inexistente y que
el perfil rechace peticiones sin token. Si no se configura la URL, se omiten.

## Despliegue

El cliente puede desplegarse en Vercel. [vercel.json](./vercel.json) reescribe las rutas de la SPA a
`index.html`; las variables `VITE_` se deben configurar antes de compilar. Consulta
[GUIA_PROYECTO_FINAL.md](./GUIA_PROYECTO_FINAL.md) para los pasos detallados del backend y el cliente.

---

## Estructura

```
src/
├─ almacen/                       (5.7) Almacenamiento temporal
│  ├─ config.js                   Claves, tiempos de permanencia y límites
│  ├─ cookies.js                  leerCookieJson / guardarCookieJson / borrarCookie
│  └─ sesion.js                   leerSesionJson / guardarSesionJson (sessionStorage)
├─ almacen/auth.js                Persistencia del token y perfil
├─ context/                       Estado global de tienda y autenticación
├─ api/
│  ├─ http.js                     Axios, token Sanctum e interceptor de sesión expirada
│  ├─ clientePublicoService.js    Catálogo, detalle e información (5.3)
│  ├─ tiendaService.js            (5.7) Lote de productos, médicos, disponibilidad, receta
│  ├─ authService.js              Cuenta, autenticación y perfil
│  └─ pedidosService.js           Pedidos y pagos
├─ components/                     UI compartida, guards, Google Sign-In y reCAPTCHA
├─ views/                          Catálogo, tienda, cuenta, pedidos y pagos
└─ test/                           Pruebas automatizadas con node:test
```

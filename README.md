# Farmacia Vital · Cliente público (Actividades 5.3 y 5.7)

Aplicación **React + Vite** independiente para el **cliente final / público general**.
Consume los endpoints públicos del Área del Cliente de `Farmacia API` (Laravel) con **Axios**,
**sin tokens ni inicio de sesión**.

- **5.3**: catálogo, detalle de producto e información pública.
- **5.7**: carrito de compras, lista de deseos con los medicamentos de la receta del médico y
  agenda de citas, guardados temporalmente en el navegador (sesión y cookies).

## Puesta en marcha

1. Backend (carpeta `Farmacia API`):
   ```bash
   php artisan storage:link   # solo la primera vez
   php artisan serve          # http://localhost:8000
   ```
2. Cliente (esta carpeta):
   ```bash
   npm install
   npm run dev                # http://localhost:5173
   ```

La URL base se configura en `.env`:
```
VITE_API_URL=http://localhost:8000/api/v1/client/
```

## Endpoints consumidos (todos sin `Authorization: Bearer`)

| Método del servicio            | Endpoint                                         | Uso                                    |
|--------------------------------|--------------------------------------------------|----------------------------------------|
| `getCatalogoPublico()`         | `GET /catalogo`                                  | Cuadrícula del catálogo                |
| `getDetalleRecurso(id)`        | `GET /catalogo/{id}`                             | Detalle, galería y relacionados        |
| `getInformacionSecciones()`    | `GET /informacion`                               | Contadores, categorías, servicios…     |
| `getProductosPorIds(ids)` 5.7  | `GET /catalogo/lote?ids=1,2,3`                   | Datos actuales del carrito y la lista  |
| `getMedicos()` 5.7             | `GET /medicos?especialidad=`                     | Médicos activos para agendar           |
| `getDisponibilidad(id, fecha)` 5.7 | `GET /medicos/{id}/disponibilidad?fecha=`    | Horarios libres y ocupados             |
| `consultarReceta(folio, email)` 5.7 | `POST /recetas/consulta`                    | Medicamentos que recetó el médico      |

Las rutas nuevas están en `Farmacia API/routes/api.php`, en el bloque público del prefijo `client`
(fuera de `auth:sanctum`). Controladores: `Api/V1/Client/AgendaController.php`,
`Api/V1/Client/RecetaPublicaController.php` y el método `lote` de `CatalogoController.php`.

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

### Preparación para la autenticación

| Información temporal hoy            | Migración a base de datos                                         | Requiere autenticación |
|-------------------------------------|-------------------------------------------------------------------|------------------------|
| Carrito (`fv_carrito`)              | Tablas `carrito` y `carrito_detalle` (ya existen), ligadas a `id_usuario` | Al iniciar sesión se fusiona el carrito temporal con el guardado; pagar y generar el pedido. |
| Lista de deseos (`fv_deseos`)       | Nueva tabla `lista_deseos (id_usuario, producto_id, origen, fecha)` | Sincronizar entre dispositivos. |
| Recetas guardadas (`fv_recetas`)    | No se copia: con sesión iniciada se leen directo de `recetas`/`receta_detalle` del paciente (`/api/paciente/recetas`). | Ver todas las recetas sin folio ni correo; marcar productos a comprar. |
| Solicitudes de cita (`fv_citas`)    | Se insertan en `citas` con estado `Pendiente` y `paciente_id` del usuario | Confirmar la cita, ver su estado real y cancelarla. |

Flujo previsto: **login → leer cookies/sesión → enviarlas a la API → borrar los datos temporales**.
Como todas las acciones están centralizadas en `TiendaContext`, bastará con cambiar ahí la
persistencia (de cookie/sesión a llamadas autenticadas) sin modificar las vistas.

### Pruebas de funcionamiento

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

---

## Estructura

```
src/
├─ almacen/                       (5.7) Almacenamiento temporal
│  ├─ config.js                   Claves, tiempos de permanencia y límites
│  ├─ cookies.js                  leerCookieJson / guardarCookieJson / borrarCookie
│  └─ sesion.js                   leerSesionJson / guardarSesionJson (sessionStorage)
├─ context/TiendaContext.jsx      (5.7) Estado global + validaciones + avisos
├─ api/
│  ├─ http.js                     Instancia de Axios (baseURL desde .env, sin token)
│  ├─ clientePublicoService.js    Catálogo, detalle e información (5.3)
│  ├─ tiendaService.js            (5.7) Lote de productos, médicos, disponibilidad, receta
│  ├─ imagenes.js                 Mapeo de rutas de imagen de Laravel -> URL real del backend
│  └─ errores.js                  Normaliza 404 / 422 / 429 / 500 / sin conexión
├─ hooks/
│  ├─ usePeticion.js              Estado { datos, cargando, error, recargar }
│  └─ useProductosGuardados.js    (5.7) Datos actuales de los IDs guardados
├─ components/                    Layout (menú con contadores), ProductCard, BotonDeseo,
│                                 SelectorCantidad, Avisos, ImagenSegura, Skeletons, Spinner, Estados
├─ views/
│  ├─ HomeView · CatalogView · ProductDetailView · AboutView · NotFoundView
│  ├─ CarritoView.jsx             (5.7) /carrito
│  ├─ DeseosView.jsx              (5.7) /lista-deseos
│  └─ CitasView.jsx               (5.7) /citas
└─ utils/ formato.js · citas.js
```

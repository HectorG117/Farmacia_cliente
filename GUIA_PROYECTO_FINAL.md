# Proyecto final · Farmacia Vital

Guía para obtener las claves, configurar los `.env` y desplegar:

- **Cliente React (farmacia-cliente):** Vercel
- **API Laravel (Farmacia API):** Railway, con MySQL también en Railway

## 1. Qué se agregó

| Requisito | Dónde está |
|---|---|
| Flujo de compra (Módulo A) | Carrito → `/checkout` (crea el pedido con `POST /mis-registros`) → `/pagar/:id` → Mercado Pago → `/pago/resultado` |
| Interceptores Axios + Sanctum | `src/api/http.js`: agrega `Authorization: Bearer` y maneja las respuestas 401 |
| Sesión persistente | `src/almacen/auth.js` (localStorage `fv_auth`) y `src/context/AuthContext.jsx` |
| Route Guards | `src/components/RutaPrivada.jsx`: protege `/mi-cuenta`, `/mis-pedidos`, `/checkout`, `/pagar/:id` y `/pago/resultado` |
| Google Sign-In (OAuth 2.0) | Cliente: `BotonGoogle.jsx`. API: `POST /auth/google`, que valida el ID token con Google y emite un token de Sanctum |
| reCAPTCHA v2 | Cliente: `Recaptcha.jsx`. API: middleware `recaptcha` en `/register` y en `/pagos/mercadopago/preferencia` |
| Cloudinary | API: `CloudinaryService` (subida firmada, borrado y transformaciones). Rutas `POST/DELETE /perfil/avatar`. El cliente aplica efectos en `/mi-cuenta` |
| Mercado Pago (sandbox) | API: `MercadoPagoService` y `MercadoPagoController` (preferencia, confirmación y webhook). El monto se toma de la base de datos y el pago se verifica directamente con Mercado Pago |

No se instalaron paquetes nuevos: Laravel se comunica con los cuatro servicios con su cliente `Http`, y React carga los scripts de Google directamente.

## 2. Obtener las claves

Ninguna de estas cuentas tiene costo.

### Google Sign-In (Client ID)

1. Entra a <https://console.cloud.google.com/> y crea el proyecto **Farmacia Vital**.
2. Ve a **APIs y servicios → Pantalla de consentimiento de OAuth**. Elige tipo **Externo**, escribe el nombre de la app y tu correo, y agrega tu correo como usuario de prueba.
3. Ve a **Credenciales → Crear credenciales → ID de cliente de OAuth** y elige **Aplicación web**.
4. En **Orígenes autorizados de JavaScript** agrega:
   - `http://localhost:5173`
   - `http://localhost`
   - la URL de Vercel, por ejemplo `https://farmacia-cliente.vercel.app`
5. Copia el **Client ID**. Va en dos lugares con el mismo valor: `VITE_GOOGLE_CLIENT_ID` en el cliente y `GOOGLE_CLIENT_ID` en Laravel.

### reCAPTCHA v2

1. Entra a <https://www.google.com/recaptcha/admin/create>.
2. Elige el tipo **Desafío (v2) → casilla "No soy un robot"**.
3. En dominios agrega `localhost` y `farmacia-cliente.vercel.app`, o el dominio que te asigne Vercel.
4. Te da dos claves:
   - **Clave de sitio** → `VITE_RECAPTCHA_SITE_KEY` en el cliente.
   - **Clave secreta** → `RECAPTCHA_SECRET_KEY` en Laravel.

### Cloudinary

1. Crea una cuenta en <https://cloudinary.com/>.
2. En **Dashboard → API Keys** copia Cloud name, API Key y API Secret.
3. Pégalos en Laravel como `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`.

### Mercado Pago (modo prueba)

1. Entra a <https://www.mercadopago.com.mx/developers/panel/app> y crea una aplicación de tipo **Pagos online → CheckoutPro**.
2. En **Cuentas de prueba** crea dos usuarios de México: un **vendedor** y un **comprador**. Guarda el usuario y la contraseña de cada uno.
3. Cierra sesión, entra con el **vendedor de prueba** a <https://www.mercadopago.com.mx/developers/panel/app>, crea ahí una aplicación y copia sus **Credenciales de producción**. Las credenciales de un usuario de prueba solo procesan pagos de prueba.
   - **Access Token** → `MERCADOPAGO_ACCESS_TOKEN` en Laravel.
   - **Public Key** → `MERCADOPAGO_PUBLIC_KEY` en Laravel.
4. Para la demo, abre el enlace de pago en una ventana de incógnito e inicia sesión con el **comprador de prueba**.
5. Usa las tarjetas de prueba de la documentación de Mercado Pago. El nombre del titular decide el resultado:
   - `APRO` → aprobado
   - `OTHE` → rechazado
   - `CONT` → pendiente
6. Opcional: en **Webhooks** configura la URL `https://<tu-api>.up.railway.app/api/v1/client/pagos/mercadopago/webhook` con el evento **Pagos**, y copia la clave secreta en `MERCADOPAGO_WEBHOOK_SECRET`.

## 3. Probar en local

```bash
# Farmacia API
composer install
php artisan migrate        # crea las columnas google_id, avatar_url y avatar_public_id
php artisan serve          # http://localhost:8000

# farmacia-cliente
npm install
cp .env.example .env       # pega las claves VITE_
npm run dev                # http://localhost:5173
```

Si `RECAPTCHA_SECRET_KEY` está vacío y `APP_ENV=local`, Laravel omite la validación de reCAPTCHA para que puedas probar sin claves. En producción la validación es obligatoria.

En local, Mercado Pago no regresa solo a la página, porque `auto_return` exige una URL https. Después de pagar, haz clic en **"Volver al sitio"**.

## 4. Despliegue

### API en Railway

1. En <https://railway.com> elige **New Project → Deploy from GitHub repo** y selecciona `HectorG117/Farmacia_API`. Railway lee `railway.json` y usa el `dockerfile`.
2. En el mismo proyecto elige **+ New → Database → MySQL**.
3. En el servicio de la API abre **Variables** y agrega lo siguiente. Railway completa `${{MySQL.*}}` automáticamente.

```
APP_NAME="Farmacia API"
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...                 # genera la tuya con: php artisan key:generate --show
APP_URL=https://<tu-api>.up.railway.app
DB_CONNECTION=mysql
DB_HOST=${{MySQL.MYSQLHOST}}
DB_PORT=${{MySQL.MYSQLPORT}}
DB_DATABASE=${{MySQL.MYSQLDATABASE}}
DB_USERNAME=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
SESSION_DRIVER=file
CACHE_STORE=file
QUEUE_CONNECTION=sync
LOG_CHANNEL=stderr
PHP_CLI_SERVER_WORKERS=4
FRONTEND_URL=https://<tu-cliente>.vercel.app
CORS_ALLOWED_ORIGINS=https://<tu-cliente>.vercel.app,http://localhost:5173
GOOGLE_CLIENT_ID=...
RECAPTCHA_SECRET_KEY=...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
MERCADOPAGO_ACCESS_TOKEN=...
MERCADOPAGO_PUBLIC_KEY=...
```

4. En **Settings → Networking → Generate Domain** obtienes la URL pública. Ponla en `APP_URL`.
5. Las migraciones corren solas al arrancar (`deploy/start.sh`). Para cargar los datos de prueba, ejecuta los seeders una vez:

```bash
railway run php artisan db:seed --force
```

6. Para comprobar que la API funciona, abre `https://<tu-api>.up.railway.app/api/v1/client/catalogo`. Debe responder JSON.

### Cliente en Vercel

1. Sube `farmacia-cliente` a su propio repositorio de GitHub.
2. En <https://vercel.com/new> importa ese repositorio. Vercel detecta Vite y `vercel.json` hace que las rutas de React funcionen al recargar la página.
3. En **Environment Variables** agrega:
   - `VITE_API_URL=https://<tu-api>.up.railway.app/api/v1/client/`
   - `VITE_GOOGLE_CLIENT_ID=...`
   - `VITE_RECAPTCHA_SITE_KEY=...`
4. Elige **Deploy**. Si después cambias alguna variable `VITE_`, vuelve a desplegar, porque esas variables se incluyen al compilar.
5. Agrega el dominio final de Vercel en tres lugares:
   - en Google (orígenes autorizados),
   - en reCAPTCHA (dominios),
   - y en Railway, en `FRONTEND_URL` y `CORS_ALLOWED_ORIGINS`.

## 5. Guion para la demo en vivo

1. Abre la URL de Vercel. El catálogo carga desde Railway, con skeletons mientras llega la información e imágenes de respaldo si alguna falla.
2. Registra una cuenta con reCAPTCHA, o entra con Google.
3. En **Mi cuenta**, sube una foto. Se guarda en Cloudinary y puedes aplicarle los efectos (blanco y negro, sepia, pixelar).
4. Agrega productos al carrito y elige **Continuar con la compra**. Confirma el pedido y la API descuenta las existencias.
5. Marca el reCAPTCHA y elige **Pagar con Mercado Pago**. Inicia sesión como comprador de prueba y paga con una tarjeta `APRO`.
6. Al regresar, la página muestra **Pago aprobado** con el folio. En **Mis pedidos** el pedido aparece como *Pagado*.
7. Para mostrar el Route Guard, cierra sesión y abre `/mis-pedidos`. La app te redirige a `/login`.

# Mueblería Hermanos Jota — Sprint 7 y 8 (entrega final)

E-commerce de mobiliario artesanal argentino, desarrollado con el stack MERN (MongoDB, Express, React y Node.js) como proyecto del curso de Desarrollador Full Stack.

En esta entrega final la aplicación pasa a ser una plataforma de e-commerce completa, segura y desplegada en la nube: los clientes pueden crear una cuenta, iniciar sesión, comprar a su nombre y consultar su historial de pedidos, mientras que el alta, edición y baja de productos queda reservada a los administradores.

## Índice

1. [Integrantes](#integrantes)
2. [Sitio en producción](#sitio-en-producción)
3. [Funcionalidades](#funcionalidades)
4. [Arquitectura](#arquitectura)
5. [Requisitos previos](#requisitos-previos)
6. [Variables de entorno](#variables-de-entorno)
7. [Instalación y ejecución](#instalación-y-ejecución)
8. [Seed y usuarios de prueba](#seed-y-usuarios-de-prueba)
9. [Modelos de datos](#modelos-de-datos)
10. [API REST](#api-rest)
11. [Rutas del frontend](#rutas-del-frontend)
12. [Autenticación y seguridad](#autenticación-y-seguridad)
13. [Pruebas automáticas](#pruebas-automáticas)
14. [Despliegue](#despliegue)
15. [Decisiones técnicas](#decisiones-técnicas)
16. [Problemas frecuentes](#problemas-frecuentes)
17. [Entregas anteriores](#entregas-anteriores)

---

## Integrantes

| Apellido y Nombre |
|---|
| Luciano Joaquin Maciel |
| Imanol Perez |
| Algañaraz Narella |

---

## Sitio en producción

🔗 **Frontend (Vercel):** [https://muebleria-hermanos-jota-peach.vercel.app](https://muebleria-hermanos-jota-peach.vercel.app)

🔗 **Backend / API (Render):** [https://muebleria-hermanos-jota-backend.onrender.com](https://muebleria-hermanos-jota-backend.onrender.com)

🗄️ **Base de datos:** MongoDB Atlas

> Si el backend está en un plan gratuito de Render, puede suspenderse por inactividad: la primera petición después de un rato sin uso puede demorar unos segundos en responder.

### Cuentas de prueba

Para poder probar los dos roles sin necesidad de registrarse, ya hay dos cuentas cargadas en la base de datos de producción (se crearon con `npm run seed`, ver [Seed y usuarios de prueba](#seed-y-usuarios-de-prueba)). **La contraseña de ambas cuentas es `1`.**

| Rol | Email | Contraseña |
|---|---|---|
| Administrador | `admin@hermanosjota.com` | `1` |
| Cliente | `cliente@hermanosjota.com` | `1` |

- **Administrador:** además de comprar, puede crear, editar y eliminar productos.
- **Cliente:** puede comprar y consultar su perfil y su historial de pedidos.

Son cuentas de prueba con una contraseña simple a propósito, pensadas solo para la evaluación del proyecto. También se puede crear una cuenta nueva desde `/registro`: toda cuenta registrada desde la web tiene rol `cliente`.

---

## Funcionalidades

**Visitante (sin sesión)**
- Ver el inicio, el catálogo (con filtro por categoría y búsqueda) y el detalle de cada producto.
- Armar un carrito de compras (se conserva al recargar la página).
- Registrarse e iniciar sesión.

**Cliente (con sesión)**
- Todo lo anterior, más **finalizar la compra**: el pedido queda registrado a su nombre.
- Consultar su **perfil** (`/perfil`) y su **historial de pedidos** (`/mis-pedidos`).
- Cerrar sesión desde el navbar.

**Administrador**
- Todo lo del cliente, más **crear, editar y eliminar productos**. Los botones de administración solo se muestran a este rol y, además, la API rechaza estas operaciones a cualquier otro usuario.

### Flujo de compra

1. El usuario agrega productos al carrito (sin superar el stock disponible).
2. En `/carrito` toca **Finalizar compra**. Si no hay sesión, se lo envía a `/login` y, al ingresar o registrarse, vuelve al carrito.
3. El frontend envía `POST /api/pedidos` con el token JWT y los productos con su cantidad.
4. El backend valida los datos, toma **nombre y precio desde la base de datos** (nunca del cliente), verifica el stock, **descuenta el stock** y crea el pedido a nombre del usuario del token, todo dentro de una transacción: si algo falla, no se guarda nada.
5. Si la operación fue exitosa, el carrito se vacía, el catálogo se actualiza con el stock nuevo y el usuario pasa a `/mis-pedidos`.

El resumen del pedido muestra subtotal, **IVA (21 %)** y total.

---

## Arquitectura

```
┌─────────────────────────┐   HTTPS / JSON    ┌──────────────────────────┐   Mongoose   ┌───────────────┐
│  Frontend               │ ────────────────► │  Backend                 │ ───────────► │ MongoDB Atlas │
│  React + Vite           │   Authorization:  │  Node.js + Express 5     │              │               │
│  (Vercel)               │   Bearer <JWT>    │  (Render)                │              │               │
└─────────────────────────┘                   └──────────────────────────┘              └───────────────┘
```

### Frontend

El estado global se gestiona con la **Context API de React**. Los proveedores se anidan en `main.jsx`:

```
BrowserRouter
└── AuthProvider        → sesión del usuario (usuario, token, registro, login, logout)
    └── CartProvider    → carrito (carrito, agregarAlCarrito, cantidadCarrito, setCarrito)
        └── App         → rutas y filtros del catálogo
```

- **`AuthContext` / `AuthProvider`:** guardan el usuario y el JWT. La sesión se persiste en `localStorage` (clave `sesion`) para sobrevivir a una recarga. `logout()` limpia el almacenamiento y el estado global. Se consume con el hook `useAuth()`.
- **`CartContext` / `CartProvider`:** el carrito sale de `App` y vive en su propio contexto. Si el producto ya estaba en el carrito, se suma la cantidad (sin superar el stock) y se persiste en `localStorage` (clave `carrito`). Se consume con el hook `useCart()`.
- **`ProtectedRoute`:** componente de React Router que envuelve las rutas privadas. Sin sesión redirige a `/login` (recordando la página de origen para volver después de ingresar). Con la prop `soloAdmin`, un usuario que no es administrador ve una pantalla de "Acceso denegado".
- **Token vencido:** el token dura 1 hora. Ante una respuesta `401`, el frontend cierra la sesión y redirige al login.

### Backend

API REST en capas: el router recibe la petición, los middlewares validan el acceso y los modelos de Mongoose persisten los datos. Los errores pasan por un manejador centralizado.

### Estructura del repositorio

```
/
├── backend/                         # API REST: Node.js + Express + Mongoose
│   ├── server.js                    # Punto de entrada: CORS, middlewares, rutas y conexión a la base
│   ├── .env.example                 # Plantilla de variables de entorno
│   ├── docs/                        # Especificaciones de la API (autenticación y categorías)
│   ├── tests/
│   │   ├── auth.test.cjs            # Contrato de autenticación y roles (Sprint 7)
│   │   └── contrato.test.js         # Contrato de categorías (Sprint 5 y 6)
│   └── src/
│       ├── config/db.js             # Conexión a MongoDB Atlas
│       ├── data/productos.js        # Productos iniciales (los usa el seed)
│       ├── middleware/
│       │   ├── auth.js              # verificarToken (JWT) y soloAdmin (rol)
│       │   ├── error404.js          # Ruta no encontrada y manejador central de errores
│       │   └── loggs.js             # Registro de cada petición
│       ├── models/                  # Usuario, Producto, Categoria, Pedido
│       ├── routes/                  # usuarios, productos, categorias, pedidos
│       └── seed.js                  # Carga de productos, categorías y usuarios de prueba
│
├── client/                          # Aplicación React + Vite
│   ├── .env.example                 # Plantilla de variables de entorno
│   ├── vercel.json                  # Redirige todo a index.html para que las rutas funcionen al recargar
│   ├── vite.config.js               # Proxy de /api hacia el backend en desarrollo
│   └── src/
│       ├── main.jsx                 # Proveedores: Router, Auth y Cart
│       ├── App.jsx                  # Definición de rutas y filtros del catálogo
│       ├── context/                 # AuthContext, AuthProvider, CartContext, CartProvider
│       ├── hooks/                   # useProductos, useCategorias
│       ├── components/              # Navbar, Footer, ProtectedRoute, Skeletons, Home/, catalogo/
│       └── pages/                   # Inicio, Catalogo, ProductDetail, ProductForm, Carrito,
│                                    # Login, Registro, Perfil, MisPedidos, ContactForm, NotFound
│
├── sprint1y2/                       # Entrega del Sprint 1 y 2 (sitio estático)
└── Ejercicios/                      # Ejercicios del curso
```

---

## Requisitos previos

- Node.js v20.19 o superior y npm v9 o superior.
- Una base de datos en [MongoDB Atlas](https://www.mongodb.com/atlas) (un cluster con un usuario de base de datos y tu IP habilitada en *Network Access*).

> ⚠️ **Se necesita Atlas (o cualquier MongoDB como *replica set*).** Al crear un pedido, el descuento de stock y el registro del pedido se ejecutan en una **transacción**, y MongoDB solo permite transacciones en replica sets. Con un MongoDB local de instancia única (*standalone*), `POST /api/pedidos` falla con error 500.

---

## Variables de entorno

Los secretos y las URLs de cada entorno se configuran con variables de entorno: **nunca están escritos en el código**. Cada carpeta incluye un `.env.example` que se puede copiar a `.env`.

### Backend (`backend/.env`)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `MONGO_URI` | Sí | Cadena de conexión a MongoDB Atlas |
| `JWT_SECRET` | Sí | Secreto con el que se firman los tokens JWT. Debe ser una frase larga y aleatoria |
| `PORT` | No | Puerto del servidor. Por defecto `3000` (Render lo asigna solo) |
| `SEED_ADMIN_EMAIL` | No | Email del admin que crea el seed. Por defecto `admin@hermanosjota.com` |
| `SEED_ADMIN_PASSWORD` | Solo para el seed | Contraseña del admin de prueba. Si falta, el seed omite ese usuario |
| `SEED_CLIENTE_EMAIL` | No | Email del cliente que crea el seed. Por defecto `cliente@hermanosjota.com` |
| `SEED_CLIENTE_PASSWORD` | Solo para el seed | Contraseña del cliente de prueba. Si falta, el seed omite ese usuario |

Ejemplo de `backend/.env`:

```env
MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/<nombre_bd>?retryWrites=true&w=majority
JWT_SECRET=una_frase_larga_y_aleatoria
PORT=3000

SEED_ADMIN_EMAIL=admin@hermanosjota.com
SEED_ADMIN_PASSWORD=<elegir>
SEED_CLIENTE_EMAIL=cliente@hermanosjota.com
SEED_CLIENTE_PASSWORD=<elegir>
```

### Frontend (`client/.env`)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `VITE_API_URL` | Solo en producción | URL base del backend, **sin barra final y sin `/api`** (por ejemplo `https://muebleria-hermanos-jota-backend.onrender.com`) |

En desarrollo no hace falta definirla: Vite redirige las peticiones a `/api` hacia `http://localhost:3000` mediante el proxy de `vite.config.js`.

### Variables en producción

| Plataforma | Variables |
|---|---|
| **Render** (backend) | `MONGO_URI` y `JWT_SECRET`, en *Environment*. `PORT` lo asigna Render |
| **Vercel** (frontend) | `VITE_API_URL` con la URL del backend desplegado |

Las variables `SEED_*` **no** se cargan en Render: el seed es un script que se ejecuta a mano desde una computadora, no forma parte del servidor.

---

## Instalación y ejecución

El proyecto tiene dos aplicaciones independientes que deben correr al mismo tiempo.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # completar MONGO_URI, JWT_SECRET y las variables SEED_*
npm run seed              # carga productos, categorías y usuarios de prueba
npm run dev
```

El servidor queda escuchando en `http://localhost:3000`.

| Script | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor con nodemon y carga el `.env` |
| `npm start` | Inicia el servidor con `node server.js` (las variables deben estar definidas en el entorno, como en Render) |
| `npm run seed` | Carga los datos iniciales (ver más abajo) |
| `npm run test:auth` | Pruebas de contrato de autenticación y roles |
| `npm test` | Pruebas de contrato de categorías (ver [Pruebas automáticas](#pruebas-automáticas)) |

### 2. Frontend

```bash
cd client
npm install
npm run dev
```

El frontend queda disponible en `http://localhost:5173`. El backend debe estar corriendo antes de abrirlo, ya que consume la API.

| Script | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | Genera la versión de producción en `dist/` |
| `npm run lint` | Ejecuta ESLint |

---

## Seed y usuarios de prueba

`npm run seed` (desde `backend/`) hace lo siguiente:

1. **Elimina todos los productos y categorías** existentes y los vuelve a crear desde `src/data/productos.js`.
2. **Crea un usuario administrador y uno cliente** de prueba, con los emails y contraseñas definidos en las variables `SEED_*`. Si un usuario ya existe (por email), lo deja como está; si falta la contraseña en el `.env`, lo omite y lo avisa por consola.

Lo que **no** hace: no borra usuarios ni pedidos, y las contraseñas se guardan hasheadas (bcrypt), nunca en texto plano.

> ⚠️ El seed se ejecuta contra la base a la que apunte el `MONGO_URI` del `.env` local. Si apunta a la base de producción, además de crear los usuarios **restablece los productos y su stock** y los productos reciben nuevos `_id` (los carritos guardados en otros navegadores dejarían de coincidir). Conviene correrlo una sola vez, antes de poner el sitio en uso.

Para convertir manualmente a otro usuario en administrador: registrarlo desde la web, cambiar su campo `rol` a `"admin"` desde MongoDB Atlas / Compass y volver a iniciar sesión (el rol viaja dentro del token).

---

## Modelos de datos

### Usuario

| Campo | Tipo | Observaciones |
|---|---|---|
| `nombre` | String | Obligatorio |
| `email` | String | Obligatorio, **único**, se guarda en minúsculas y sin espacios |
| `password` | String | Obligatorio. Se guarda el **hash** (bcrypt), nunca el texto plano |
| `rol` | String | `cliente` (por defecto) o `admin` |

### Producto

| Campo | Tipo | Observaciones |
|---|---|---|
| `nombre` | String | Obligatorio |
| `descripcion` | String | Obligatorio |
| `precio` | Number | Obligatorio, mínimo 0 |
| `stock` | Number | Por defecto `0`, mínimo 0 |
| `categoria` | ObjectId | Referencia a `Categoria` (opcional) |
| `imagenUrl` | String | URL de la imagen |
| `alt` | String | Texto alternativo de la imagen |
| `caracteristicas` | [String] | Lista de características |

### Categoria

| Campo | Tipo | Observaciones |
|---|---|---|
| `nombre` | String | Obligatorio, único, entre 3 y 50 caracteres |

### Pedido

| Campo | Tipo | Observaciones |
|---|---|---|
| `usuario` | ObjectId | Referencia a `Usuario`. Sale del token, no del cuerpo de la petición |
| `items` | [Objeto] | Al menos uno. Cada ítem guarda `producto` (referencia), `nombre`, `precio` y `cantidad` (≥ 1) |
| `subtotal` | Number | Suma de `precio × cantidad` |
| `iva` | Number | 21 % del subtotal |
| `total` | Number | `subtotal + iva` |

Los ítems guardan una **copia del nombre y el precio** al momento de la compra, de modo que el historial no cambia si el producto se modifica después.

Todos los modelos incluyen `_id`, `createdAt` y `updatedAt`.

---

## API REST

Las rutas están bajo `/api`. La columna **Acceso** indica qué se necesita:

- **Público:** no requiere sesión.
- **Token:** requiere el header `Authorization: Bearer <token>`.
- **Admin:** requiere token de un usuario con rol `admin`.

### Usuarios

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/api/usuarios/registro` | Público | Crea un usuario (rol `cliente`). Cuerpo: `nombre`, `email`, `password`. Responde `201` con `{ _id, nombre, email, rol }` |
| POST | `/api/usuarios/login` | Público | Valida credenciales. Responde `200` con `{ token, usuario }` |
| GET | `/api/usuarios/perfil` | Token | Devuelve `{ _id, nombre, email, rol }` del usuario del token |

### Productos

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/productos` | Público | Lista los productos con su categoría poblada |
| GET | `/api/productos?categoria=<id>` | Público | Filtra por categoría (`_id` de la categoría) |
| GET | `/api/productos?busqueda=<texto>` | Público | Filtra por nombre o descripción (sin distinguir mayúsculas ni tildes) |
| GET | `/api/productos/:id` | Público | Detalle de un producto. `404` si no existe |
| POST | `/api/productos` | Admin | Crea un producto. `201` con el producto creado |
| PUT | `/api/productos/:id` | Admin | Actualiza un producto y devuelve el actualizado |
| DELETE | `/api/productos/:id` | Admin | Elimina un producto |

### Categorías

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/categorias` | Público | Lista las categorías ordenadas por nombre |
| POST | `/api/categorias` | Admin | Crea una categoría. `201`; `400` sin nombre; `409` si ya existe; `401` sin token; `403` si no es admin |

### Pedidos

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/api/pedidos` | Token | Crea un pedido a nombre del usuario del token |
| GET | `/api/pedidos/mis-pedidos` | Token | Lista los pedidos del usuario logueado, del más reciente al más antiguo |

Cuerpo de `POST /api/pedidos`:

```json
{ "items": [{ "producto": "<_id del producto>", "cantidad": 2 }] }
```

Reglas del backend al crear un pedido:

- El carrito no puede estar vacío; cada `producto` debe ser un id válido y la `cantidad` un entero ≥ 1.
- **Los precios y nombres se toman de la base de datos**, no de lo que envía el cliente.
- Si el mismo producto llega repetido, las cantidades se **suman en un solo ítem** y el stock se valida contra el total.
- Si el stock es insuficiente responde `400` indicando el producto, y si un producto no existe, `404`.
- El descuento de stock (condicionado a que haya suficiente) y la creación del pedido se hacen en una **transacción**: o se guarda todo, o nada.

### Códigos y formato de errores

Los errores tienen el formato `{ "error": { "mensaje": "..." }, "mensaje": "..." }` (los errores de validación incluyen además `error.detalles` con el campo y el mensaje de cada problema).

| Código | Significado |
|---|---|
| `400` | Datos inválidos, id mal formado, carrito vacío o stock insuficiente |
| `401` | No se sabe quién es el usuario: sin token, token inválido o vencido, o credenciales incorrectas |
| `403` | El usuario está identificado pero no tiene permiso (cliente intentando una acción de admin) |
| `404` | Recurso o ruta no encontrada |
| `409` | Ya existe un recurso con esos datos (por ejemplo, email repetido) |

---

## Rutas del frontend

| Ruta | Acceso | Página |
|---|---|---|
| `/` | Público | Inicio |
| `/productos` | Público | Catálogo con filtros (el botón para crear productos solo se muestra a admins) |
| `/productos/:id` | Público | Detalle del producto (los botones Editar y Eliminar solo se muestran a admins) |
| `/contacto` | Público | Formulario de contacto |
| `/login` | Público | Inicio de sesión |
| `/registro` | Público | Registro de usuario |
| `/carrito` | Público | Carrito (para finalizar la compra se requiere sesión) |
| `/perfil` | Sesión iniciada | Datos del usuario |
| `/mis-pedidos` | Sesión iniciada | Historial de pedidos |
| `/admin/crear-producto` | Admin | Alta de producto |
| `/admin/editar-producto/:id` | Admin | Edición de producto |
| `*` | Público | Página 404 |

Una ruta protegida visitada sin sesión redirige a `/login`; al ingresar, se vuelve a la página que se quería abrir.

---

## Autenticación y seguridad

- **Contraseñas:** se hashean con **bcrypt** en el backend antes de guardarse (en el modelo, con un hook `pre("save")`). La contraseña nunca sale de la base: no se devuelve en el registro, el login, el perfil ni va dentro del token.
- **JWT:** el login devuelve un token firmado con `JWT_SECRET`, con vencimiento de 1 hora y payload `{ id, rol }`. Viaja en el header `Authorization: Bearer <token>`.
- **Middleware `verificarToken`:** lee y valida el token, y deja el payload en `req.usuario`. Un token ausente, mal formado, inválido o vencido responde `401`, nunca `500`.
- **Middleware `soloAdmin`:** se encadena después de `verificarToken` en `POST`, `PUT` y `DELETE` de productos y en `POST` de categorías. Un cliente recibe `403`.
- **Login sin filtrar información:** si el email no existe o la contraseña no coincide, la respuesta es la misma (`401` "Credenciales inválidas"), para que nadie pueda averiguar qué emails están registrados.
- **Entradas validadas:** el email y la contraseña deben llegar como texto, lo que evita inyecciones de operadores en las consultas.
- **El cliente no decide el precio ni el usuario:** al comprar, el backend toma los precios de la base y el usuario del token.
- **Rol protegido:** el registro desde la web no permite elegir el rol; siempre es `cliente`.
- **Secretos fuera del código:** `JWT_SECRET` y `MONGO_URI` se leen de variables de entorno, y el `.env` no se versiona.
- **CORS:** el backend solo acepta peticiones del frontend desplegado en Vercel (ver [Despliegue](#despliegue)).

---

## Pruebas automáticas

Las pruebas son de **contrato**: se ejecutan contra un backend en funcionamiento. Antes de correrlas:

1. Tener el archivo `backend/.env` con `MONGO_URI` y `JWT_SECRET`.
2. Levantar el servidor en una terminal (`npm run dev`).
3. Ejecutar las pruebas desde otra terminal, dentro de `backend/`.

### `npm run test:auth` — autenticación y roles (Sprint 7)

Verifica el registro, el login, el perfil protegido y los roles sobre `POST /api/productos`: pasa por todos los casos de `401` y `403` y comprueba que un admin sí puede crear. Crea un usuario y un producto de prueba y los **borra al terminar**. **Resultado esperado: 12 de 12 pruebas aprobadas.**

### `npm test` — categorías (Sprint 5 y 6): 4 de 8, y es lo esperado

`npm test` ejecuta `tests/contrato.test.js`, un contrato que fue **diseñado para la entrega del Sprint 5 y 6**, cuando las rutas de escritura de productos y categorías eran públicas. Da **4 pruebas aprobadas y 4 que fallan, y no es un error del backend**.

Las cuatro que fallan son:

| Prueba | Resultado obtenido | Resultado que esperaba |
|---|---|---|
| `POST /categorias` → 201; repetida → 409; sin nombre → 400 | `401` | `201` |
| `POST /productos` con una categoría que no existe → 400 | `401` | `400` |
| `POST /productos` con categoría `"abc"` → 400 (no 500) | `401` | `400` |
| `POST /productos` con una categoría válida → 201 y guarda la referencia | `401` | `201` |

**Por qué fallan:** las cuatro envían la petición **sin token**. En el Sprint 7 se protegieron estas rutas de escritura para que solo las use un administrador, por lo que sin token el backend responde `401`. Es el comportamiento que exige la especificación de autenticación y la consigna de esta entrega, y el que comprueba `npm run test:auth` para productos (pruebas 10 y 11: sin token → `401`, token de cliente → `403`). Las dos baterías se contradicen solo en estos casos, y rige la más reciente.

La validación de categorías sigue implementada en el backend (`validarCategoria` en `productos.routes.js`) y se aplica después de verificar los permisos. Las otras 4 pruebas de ese archivo (listar categorías, y populate en el listado, el filtro por categoría y el detalle de productos) siguen aprobando, porque son lecturas públicas.

**Decisión del equipo:** dejar `contrato.test.js` sin modificar, para conservar el contrato original de la entrega anterior, y documentar este resultado. No se quitó la protección de las rutas para "hacer pasar" las pruebas, ya que eso iría en contra de lo pedido en esta entrega.

---

## Despliegue

| Componente | Plataforma |
|---|---|
| Base de datos | MongoDB Atlas |
| Backend | Render |
| Frontend | Vercel |

### 1. Base de datos (Atlas)

- Crear un cluster y un usuario de base de datos.
- En *Network Access*, permitir el acceso desde las IPs del servidor (en Render, habilitar `0.0.0.0/0`).
- Copiar la cadena de conexión: será el `MONGO_URI`.

### 2. Backend (Render)

- Crear un *Web Service* a partir del repositorio, con la carpeta `backend` como directorio raíz.
- Comando de instalación: `npm install`. Comando de inicio: `npm start`.
- Definir `MONGO_URI` y `JWT_SECRET` en *Environment*. Tras cambiar variables, hacer *redeploy*.

### 3. Frontend (Vercel)

- Importar el repositorio con la carpeta `client` como directorio raíz (framework Vite).
- Definir `VITE_API_URL` con la URL del backend en Render y hacer *redeploy*: las variables `VITE_*` se incorporan al compilar, por lo que un cambio requiere volver a desplegar.
- `client/vercel.json` redirige todas las rutas a `index.html`, de modo que React Router funciona al recargar o abrir un enlace directo.

### 4. Datos iniciales

Ejecutar `npm run seed` desde una computadora con el `MONGO_URI` de Atlas (ver [Seed y usuarios de prueba](#seed-y-usuarios-de-prueba)).

### CORS

El backend solo acepta peticiones del origen `https://muebleria-hermanos-jota-peach.vercel.app` (configurado en `backend/server.js`). Si el frontend pasara a otro dominio, hay que actualizar ese valor y volver a desplegar el backend. En desarrollo no hay inconvenientes, porque el proxy de Vite hace las peticiones desde el mismo origen.

### Prueba manual completa (checklist)

1. Registrarse desde `/registro`: debe iniciar sesión automáticamente.
2. Recargar la página: la sesión debe mantenerse.
3. Agregar productos al carrito y finalizar la compra: el carrito se vacía y aparece el pedido en `/mis-pedidos`.
4. Volver al catálogo: el stock de los productos comprados debe haberse descontado.
5. Cerrar sesión e intentar abrir `/perfil` o `/mis-pedidos`: redirige a `/login`.
6. Sin sesión, agregar un producto y tocar *Finalizar compra*: lleva a `/login` y, al ingresar, vuelve al carrito.
7. Como cliente, abrir `/admin/crear-producto`: muestra "Acceso denegado", y en el catálogo y el detalle no hay botones de administración.
8. Como administrador, crear, editar y eliminar un producto.
9. Con Postman o curl, `POST /api/categorias` sin token debe responder `401`, con token de cliente `403` y con token de admin `201`.

---

## Decisiones técnicas

- **Context API para el estado global:** la sesión y el carrito salieron de `App` y viven en `AuthProvider` y `CartProvider`. Cada contexto se separa en dos archivos (el contexto con su hook, y el provider con el estado), lo que además mantiene compatible la recarga en caliente de Vite.
- **El backend es la fuente de verdad de la seguridad:** ocultar botones en el frontend es solo experiencia de usuario; los permisos se hacen cumplir en la API con `verificarToken` y `soloAdmin`.
- **Transacciones para los pedidos:** el descuento de stock usa una actualización condicional (`stock >= cantidad`) con `$inc` dentro de una transacción, lo que evita stock negativo cuando dos clientes compran la última unidad al mismo tiempo y deshace todo si falla algún ítem.
- **Snapshot en los pedidos:** cada ítem guarda nombre y precio al momento de la compra.
- **Catálogo sincronizado:** `useProductos` expone `recargar`, que se ejecuta después de crear, editar o eliminar un producto y después de finalizar una compra.
- **Experiencia de compra:** el modal de confirmación se cierra al iniciar la compra y los botones del carrito se deshabilitan mientras se procesa, para evitar pedidos duplicados por doble clic.
- **Redirección después de ingresar:** las rutas protegidas y el carrito recuerdan la página de origen para volver a ella tras el login o el registro.
- **Filtrado en el backend:** el filtro por categoría y la búsqueda se resuelven en el servidor, normalizando el texto (minúsculas y sin tildes).
- **Manejo centralizado de errores:** un único middleware traduce los errores de validación, de formato de id y de duplicados a respuestas coherentes.

---

## Problemas frecuentes

| Síntoma | Causa probable |
|---|---|
| `POST /api/pedidos` responde 500 en un entorno local | El MongoDB local no es un replica set y no soporta transacciones. Usar Atlas |
| El navegador bloquea las peticiones con un error de CORS | El frontend se abre desde un dominio distinto del configurado en `server.js` |
| Todas las llamadas del frontend desplegado fallan | Falta `VITE_API_URL` en Vercel (o se cambió sin volver a desplegar) |
| El login responde 500 | Falta `JWT_SECRET` en las variables de entorno del backend |
| Se pide iniciar sesión de nuevo al rato | El token vence a la hora: es el comportamiento esperado |
| Un usuario no ve los botones de administración | Su rol sigue siendo `cliente`: cambiarlo en la base y **volver a iniciar sesión** |
| La primera petición del sitio tarda | El backend en plan gratuito se suspende por inactividad y debe despertar |

---

## Entregas anteriores

- `sprint1y2/`: frontend estático (Sprint 1 y 2).
- Las entregas anteriores también están identificadas con tags de git: `sprint-1-2` y `sprint-3-4`.
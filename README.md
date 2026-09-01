# NotApp

NotApp es una aplicación web para organizar hogares compartidos, productos y listas de la compra. Está pensada para que varias personas puedan colaborar en un mismo hogar, preparar compras, marcar productos durante la compra y mantener todo sincronizado de forma sencilla.

Demo pública: [https://notapp.pablovaldazo.es](https://notapp.pablovaldazo.es)

> Este repositorio contiene el frontend de NotApp. La aplicación se comunica con una API externa para autenticación, hogares, listas, productos, miembros, invitaciones y onboarding.

## Qué Problema Resuelve

Organizar la compra en grupo suele acabar en mensajes sueltos, listas duplicadas y productos que alguien olvida marcar. NotApp centraliza esa información en hogares compartidos para que cada miembro pueda ver productos, crear listas, hacer la compra y colaborar sin depender de notas dispersas.

## Funcionalidades Principales

- Autenticación de usuarios.
- Gestión de hogares compartidos.
- Roles dentro del hogar: propietario, administrador y miembro.
- Invitaciones a nuevos miembros y gestión de solicitudes pendientes.
- Límite máximo de 8 miembros por hogar.
- Productos organizados por nombre, descripción, categoría y supermercado.
- Subida de imágenes desde galería o cámara.
- Búsqueda de imágenes de producto en internet mediante backend.
- Creación, edición y eliminación de listas de compra.
- Pantalla específica para hacer la compra.
- Estados de productos en lista: pendiente, encontrado y no encontrado.
- Creación de listas a partir de productos no encontrados.
- Importación de productos desde otros hogares.
- Perfil de usuario editable.
- Tutorial inicial de uso para nuevos usuarios.
- Instrucciones para añadir la app a la pantalla de inicio en móvil.
- Diseño responsive para escritorio y móvil.
- Soporte PWA mediante `manifest.webmanifest`.
- Esqueletos de carga y control de timeout en peticiones API.

## Tecnologías

- React 19
- Vite
- Tailwind CSS
- React Router
- TanStack React Query
- Jotai
- Axios
- React Hook Form
- React Hot Toast
- React Icons
- Socket.IO Client

## Estructura Del Proyecto

```txt
src/
├── api/          # Peticiones al backend
├── components/   # Componentes reutilizables de interfaz
├── constants/    # Categorías, supermercados y límites de negocio
├── hooks/        # Hooks personalizados
├── pages/        # Pantallas principales de la aplicación
├── store/        # Estado global con Jotai
├── utils/        # Funciones auxiliares
├── App.jsx       # Rutas principales
└── main.jsx      # Punto de entrada de React
```

Hay una explicación más completa en [docs/documentacion-carpetas.md](docs/documentacion-carpetas.md).

## Instalación Local

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd NotApp-Cliente
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Crea un archivo `.env` en la raíz del proyecto con las variables necesarias. No subas valores privados al repositorio.

```env
VITE_API_URL=
VITE_SOCKET_URL=
VITE_REGISTER=
VITE_NAME_CLOUDINARY=
```

Descripción rápida:

- `VITE_API_URL`: URL base del backend.
- `VITE_SOCKET_URL`: URL para conexión con Socket.IO si es distinta de la API.
- `VITE_REGISTER`: ruta de registro usada por la aplicación.
- `VITE_NAME_CLOUDINARY`: nombre del cloud usado para construir URLs de imágenes.

### 4. Arrancar en desarrollo

```bash
npm run dev
```

Por defecto, Vite levanta el proyecto en:

```txt
http://localhost:5173
```

## Scripts Disponibles

```bash
npm run dev
```

Arranca el servidor de desarrollo.

```bash
npm run build
```

Genera la versión de producción.

```bash
npm run preview
```

Sirve localmente la build generada.

```bash
npm test
```

Ejecuta los tests automatizados de la lógica offline con el test runner
incluido en Node.js.

```bash
npm run lint
```

Ejecuta ESLint para revisar el código.

## Flujo General De La App

1. `main.jsx` monta React y configura React Query.
2. `App.jsx` define rutas públicas y privadas.
3. Al iniciar, se intenta recuperar el usuario autenticado mediante el token guardado en cookies.
4. Las páginas privadas se renderizan dentro de `Layout.jsx`, que incluye navbar, footer y tutorial.
5. Las pantallas cargan datos mediante funciones de `src/api/`.
6. `src/api/config.js` añade el token a cada petición y aplica un timeout global de 10 segundos.
7. React Query gestiona la carga, cache e invalidación de datos.

## Algunas Decisiones Técnicas

- Las llamadas HTTP están centralizadas en `src/api/` para mantener las páginas más limpias.
- React Query se usa para sincronizar datos remotos y refrescar información después de crear, editar o eliminar.
- Jotai guarda el usuario actual de forma global.
- Los componentes reutilizables están separados por tipo: botones, tarjetas, inputs, modales, skeletons y onboarding.
- La app está preparada como PWA para poder añadirse a la pantalla de inicio.
- Las peticiones tienen timeout para evitar loaders infinitos si la conexión tarda demasiado.
- La caché offline se separa por usuario y se limpia al cerrar sesión.
- La pantalla de compra conserva cambios pendientes y los sincroniza al recuperar la conexión.

## Google Sign-In

El botón de Google se muestra cuando existe `VITE_GOOGLE_WEB_CLIENT_ID` en el
entorno de compilación. La credencial se envía al backend, que la verifica y
devuelve el JWT habitual de NotApp.

El registro normal solicita una sola contraseña y después lleva a una pantalla
para introducir el código de seis cifras enviado por email. El código caduca
según `REGISTRATION_CODE_EXPIRES_MINUTES` del servidor, entre 15 y 30 minutos,
y se puede reenviar si es necesario.

En una invitación, el botón aparece también en `/register-special?token=...`.
El token de invitación se envía junto con la credencial de Google para que el
servidor pueda asociar la invitación aunque el email de Google sea distinto al
email al que se envió el mensaje. Si ya hay una sesión abierta, la página
permite vincular la invitación a esa cuenta.

## Variables De Entorno Para Cada Entorno

Usa `.env.example` como plantilla y crea un `.env` local. Para staging y
producción deben existir archivos de entorno separados en el proveedor de
hosting, sin subir secretos al repositorio.

La web de staging debe apuntar a una API y una base de datos de staging. Nunca
se deben ejecutar pruebas destructivas contra la base de datos de producción.

`VITE_GOOGLE_WEB_CLIENT_ID` se incorpora durante `npm run build`, por lo que
cambiarlo en hosting o cambiar los orígenes autorizados de Google requiere
generar y desplegar una nueva build web. Las aplicaciones iOS y Android que se
añadan más adelante tendrán sus propios client IDs nativos, pero enviarán el
ID token al mismo endpoint del backend.

## Aplicación iOS Y Android Con Capacitor

La aplicación comparte el mismo frontend React, pero se empaqueta como una
aplicación nativa mediante Capacitor. La configuración provisional usa el
identificador `es.pablovaldazo.notapp`; debe mantenerse fijo antes de publicar
en las tiendas.

Para actualizar los proyectos nativos después de cambiar el frontend:

```bash
npm run mobile:build
```

Para probar en el emulador contra una API HTTP local, usa temporalmente:

```bash
npm run mobile:build:local
```

Este modo permite tráfico HTTP sin cifrar únicamente para la build local. En
staging y producción la API debe usar HTTPS y se debe utilizar
`npm run mobile:build`.

Para abrir cada plataforma:

```bash
npm run mobile:ios
npm run mobile:android
```

El proyecto Android ya está generado en `android/`. El proyecto iOS requiere
tener Xcode completo y CocoaPods instalados en el equipo antes de ejecutar
`npx cap add ios`.

## Estado Del Proyecto

NotApp está en desarrollo activo. La versión pública enlazada desde este README está pensada como demo funcional para portfolio y evolución del producto.

Algunas partes dependen del backend, por lo que para ejecutar el proyecto localmente necesitas una API compatible con los endpoints usados en `src/api/`.

## Autor

Desarrollado por Pablo Valdazo.

Portfolio: [https://notapp.pablovaldazo.es](https://notapp.pablovaldazo.es)

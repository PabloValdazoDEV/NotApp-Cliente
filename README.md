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

## Estado Del Proyecto

NotApp está en desarrollo activo. La versión pública enlazada desde este README está pensada como demo funcional para portfolio y evolución del producto.

Algunas partes dependen del backend, por lo que para ejecutar el proyecto localmente necesitas una API compatible con los endpoints usados en `src/api/`.

## Autor

Desarrollado por Pablo Valdazo.

Portfolio: [https://notapp.pablovaldazo.es](https://notapp.pablovaldazo.es)

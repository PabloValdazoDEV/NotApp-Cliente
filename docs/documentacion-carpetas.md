# Documentación carpeta por carpeta

## 1. Introducción

Este proyecto es el frontend de NotApp, una aplicación web creada con React y Vite. Su función principal es ofrecer una interfaz para gestionar hogares compartidos, productos, listas de la compra, miembros, invitaciones, perfil de usuario y un tutorial inicial de uso.

La aplicación se comunica con una API externa mediante Axios. También usa React Query para cargar y actualizar datos, Jotai para guardar el usuario autenticado en estado global, React Router para las rutas, Tailwind CSS para estilos y cookies para conservar el token de sesión.

Dentro del repositorio encontrarás principalmente pantallas, componentes reutilizables, funciones para llamar al backend, constantes de negocio y utilidades pequeñas.

## 2. Cómo leer esta documentación

Esta documentación está organizada por carpetas. En cada apartado se explica qué contiene cada carpeta, para qué sirve y cómo se relaciona con el resto del proyecto.

No hace falta leerla de principio a fin. Si quieres cambiar una pantalla, puedes ir a `src/pages/`. Si quieres tocar una llamada al backend, revisa `src/api/`. Si quieres modificar botones, tarjetas o modales reutilizables, empieza por `src/components/`.

## 3. Resumen rápido de la estructura

```txt
NotApp-Cliente/
├── public/
├── src/
│   ├── api/
│   ├── assets/
│   ├── components/
│   │   ├── Buttons/
│   │   ├── Cards/
│   │   ├── Input/
│   │   ├── Modal/
│   │   ├── Onboarding/
│   │   ├── Pagination/
│   │   ├── Pill/
│   │   └── Skeleton/
│   ├── constants/
│   ├── hooks/
│   ├── pages/
│   ├── store/
│   ├── utils/
│   ├── App.jsx
│   ├── global.css
│   └── main.jsx
├── docs/
├── index.html
├── package.json
├── vite.config.js
└── skill.md
```

## 4. Carpetas principales

### `public/`

**Qué contiene:** recursos públicos de la aplicación, como imágenes, iconos y el manifiesto PWA.

**Para qué sirve:** estos archivos se sirven directamente desde la raíz del sitio. Por ejemplo, `FavNotApp.png` se usa como icono y `manifest.webmanifest` permite que la app se pueda añadir a la pantalla de inicio como una aplicación web instalable.

**Archivos importantes:**

- `LogoNotApp.png`: logo principal.
- `FavNotApp.png`: favicon e icono para iOS.
- `manifest.webmanifest`: configuración de instalación PWA.
- `Avatar.png`, `IMG.jpg`, `IMG2.webp`: imágenes públicas usadas por la interfaz.

**Relación con el resto del proyecto:** `index.html` enlaza el manifest y los iconos. Los componentes pueden usar estos archivos como recursos visuales.

### `src/`

**Qué contiene:** todo el código principal del frontend.

**Para qué sirve:** aquí viven las rutas, páginas, componentes, llamadas a la API, estilos globales, estado global y utilidades.

**Relación con el resto del proyecto:** `src/main.jsx` arranca React y monta `src/App.jsx`, que define la estructura de rutas de la aplicación.

### `src/api/`

**Qué contiene:** funciones encargadas de comunicarse con el backend.

**Para qué sirve:** centraliza las peticiones HTTP para que las páginas y componentes no tengan que escribir directamente URLs, headers o configuración de Axios.

**Archivos importantes:**

- `config.js`: crea la instancia principal de Axios, añade el token de sesión desde cookies y configura un timeout global de 10 segundos.
- `auth.js`: login, registro, logout, recuperación de contraseña y validación de token.
- `home.js`: creación, lectura, edición, eliminación y favoritos de hogares.
- `item.js`: creación, edición, eliminación, filtrado, importación y búsqueda de imágenes de productos.
- `list.js`: creación, edición y eliminación de listas; también añade, actualiza y elimina productos dentro de listas.
- `member.js`: invitaciones, miembros pendientes, cancelación de invitaciones, edición y eliminación de miembros.
- `onboarding.js`: endpoints del tutorial inicial y paso de instalación en pantalla de inicio.
- `profile.js`: lectura y edición del perfil.
- `socket.js`: obtiene la URL base para Socket.IO a partir de variables de entorno.

**Relación con el resto del proyecto:** las páginas de `src/pages/` y algunos componentes importan estas funciones para cargar o guardar datos.

### `src/assets/`

**Qué contiene:** recursos internos de la app que forman parte del bundle de Vite.

**Para qué sirve:** se usa para imágenes, iconos u otros assets que se importan desde código.

**Relación con el resto del proyecto:** a diferencia de `public/`, estos archivos pasan por el proceso de empaquetado de Vite cuando se importan en componentes.

### `src/components/`

**Qué contiene:** componentes reutilizables de interfaz.

**Para qué sirve:** evita repetir código visual en varias pantallas. Por ejemplo, botones, tarjetas, inputs, modales, esqueletos de carga, navegación y footer.

**Relación con el resto del proyecto:** las páginas de `src/pages/` suelen construir su interfaz combinando estos componentes.

### `src/components/Buttons/`

**Qué contiene:** botones reutilizables.

**Para qué sirve:** mantiene estilos y comportamiento consistente para acciones comunes.

**Archivos importantes:**

- `ButtonGeneral.jsx`: botón principal.
- `ButtonSecondary.jsx`: botón secundario.

### `src/components/Cards/`

**Qué contiene:** tarjetas visuales para representar entidades de la app.

**Para qué sirve:** muestra hogares, productos, listas, miembros e invitaciones de forma reutilizable.

**Archivos importantes:**

- `CardItem.jsx`: tarjeta de producto.
- `CardItemList.jsx`: tarjeta de producto dentro de una lista de compra.
- `CardList.jsx`: tarjeta de lista.
- `CardMember.jsx`: tarjeta de miembro del hogar.
- `CardInvitation.jsx`: tarjeta para invitaciones pendientes.

**Relación con el resto del proyecto:** se usan sobre todo en `Home.jsx`, `Hogar.jsx`, `ListAdd.jsx`, `ListDo.jsx` y pantallas relacionadas con hogares.

### `src/components/Input/`

**Qué contiene:** campos y selectores reutilizables.

**Para qué sirve:** centraliza controles de formulario para texto, búsqueda, categorías, supermercados e imágenes.

**Archivos importantes:**

- `InputGeneral.jsx`: input genérico.
- `InputFind.jsx`: input de búsqueda.
- `InputSelect.jsx`: selector genérico.
- `SelectCategory.jsx`: selector de categorías.
- `SelectSupermarket.jsx`: selector de supermercados.
- `ImageSourceInputs.jsx`: controles relacionados con imágenes de producto.

### `src/components/Modal/`

**Qué contiene:** ventanas modales para crear, editar o confirmar acciones.

**Para qué sirve:** permite mostrar formularios o confirmaciones sin cambiar de pantalla.

**Archivos importantes:**

- `ModalCreateHogar.jsx`: crear hogar.
- `ModalEditHogar.jsx`: editar hogar.
- `ModalCreateItemV2.jsx`, `ModalItem.jsx`, `ModalItemAdd.jsx`: creación, edición y selección de productos.
- `ModalList.jsx`: acciones relacionadas con listas.
- `ModalMember.jsx`, `ModalEditMember.jsx`: gestión de miembros.
- `ModalEditProfile.jsx`: edición de perfil.
- `ModalImportItems.jsx`: importación de productos.
- `ModalGeneral.jsx`: modal genérico de confirmación o contenido común.

**Relación con el resto del proyecto:** muchas páginas abren estos modales cuando el usuario pulsa botones de crear, editar, invitar o eliminar.

### `src/components/Onboarding/`

**Qué contiene:** componentes del tutorial inicial.

**Para qué sirve:** guía a usuarios nuevos por las funciones principales de la aplicación y muestra instrucciones para añadir la app a la pantalla de inicio.

**Archivo importante:**

- `OnboardingTour.jsx`: controla los pasos del tutorial y se comunica con los endpoints de onboarding.

**Relación con el resto del proyecto:** `Layout.jsx` lo incluye para que el tutorial pueda aparecer sobre las pantallas privadas de la aplicación.

### `src/components/Pagination/`

**Qué contiene:** componente de paginación.

**Para qué sirve:** permite moverse entre páginas de resultados cuando hay listas largas de productos u otros datos.

### `src/components/Pill/`

**Qué contiene:** etiquetas visuales pequeñas.

**Para qué sirve:** muestra información resumida en formato compacto, por ejemplo estados o categorías.

### `src/components/Skeleton/`

**Qué contiene:** esqueletos de carga.

**Para qué sirve:** muestra placeholders mientras se cargan datos, para que la interfaz no parezca bloqueada.

**Archivo importante:**

- `Skeleton.jsx`: agrupa componentes como `PageSkeleton` y `ListSkeleton`.

### `src/constants/`

**Qué contiene:** valores fijos usados por varias partes de la app.

**Para qué sirve:** evita repetir textos, colores o límites de negocio por el código.

**Archivos importantes:**

- `categories.js`: etiquetas y colores de categorías de productos.
- `supermarkets.js`: supermercados disponibles.
- `home.js`: límite máximo de miembros de un hogar, actualmente `MAX_HOME_MEMBERS = 8`.

**Relación con el resto del proyecto:** los formularios y pantallas usan estas constantes para mostrar opciones y validar reglas.

### `src/hooks/`

**Qué contiene:** hooks personalizados de React.

**Para qué sirve:** encapsula lógica reutilizable que no es puramente visual.

**Archivos importantes:**

- `useUserAuth.js`: indica si el usuario está autenticado o si todavía se está cargando su estado.
- `useFilePreview.js`: genera una previsualización local de una imagen subida.
- `useApi.js`: crea una instancia de Axios con token. Pendiente de confirmar si se sigue usando, porque el proyecto tiene una instancia principal en `src/api/config.js`.

### `src/pages/`

**Qué contiene:** pantallas principales de la aplicación.

**Para qué sirve:** cada archivo suele representar una vista completa o una página navegable.

**Archivos importantes:**

- `Home.jsx`: listado de hogares del usuario.
- `CreateHogar.jsx`: pantalla para crear hogar.
- `Hogar.jsx`: pantalla principal de un hogar, con miembros, listas y productos.
- `HogarAntiguo.jsx`: versión antigua de la pantalla de hogar. Pendiente de confirmar si todavía se necesita.
- `HogarMembers.jsx`: vista o sección de miembros del hogar.
- `ListAdd.jsx`: edición o preparación de una lista de compra.
- `ListDo.jsx`: pantalla para hacer la compra.
- `Login.jsx`, `Register.jsx`, `RegisterSpecial.jsx`: autenticación y registro.
- `ResetPassword.jsx`: recuperación de contraseña.
- `Profile.jsx`: perfil de usuario.
- `PrivacyPolicy.jsx`, `CookiesPolicy.jsx`: páginas legales.

**Relación con el resto del proyecto:** `App.jsx` define qué ruta carga cada página. Las páginas usan componentes, llamadas API, hooks y constantes.

### `src/store/`

**Qué contiene:** estado global de la aplicación.

**Para qué sirve:** guarda información que debe estar disponible en varias pantallas.

**Archivo importante:**

- `userAtom.js`: define el usuario actual con Jotai y una acción para cargarlo desde el backend usando el token de cookies.

**Relación con el resto del proyecto:** `App.jsx`, rutas privadas y muchas páginas consultan el usuario para saber si está autenticado o qué permisos tiene.

### `src/utils/`

**Qué contiene:** funciones auxiliares pequeñas.

**Para qué sirve:** evita repetir lógica técnica en varias pantallas.

**Archivo importante:**

- `pagination.js`: normaliza respuestas paginadas del backend y extrae metadatos de paginación.

## 5. Archivos importantes de la raíz

### `index.html`

Es el HTML base de la aplicación. Define el idioma, metadatos móviles, configuración PWA, favicon, icono de iOS y el nodo `root` donde React monta la app.

### `package.json`

Define el nombre del proyecto, scripts y dependencias.

Scripts principales:

- `npm run dev`: arranca el servidor local de Vite.
- `npm run build`: genera la versión de producción.
- `npm run lint`: revisa el código con ESLint.
- `npm run preview`: sirve localmente la build generada.

Dependencias principales:

- React.
- Vite.
- Tailwind CSS.
- React Router.
- React Query.
- Jotai.
- Axios.
- React Hook Form.
- React Hot Toast.
- Socket.IO Client.

### `vite.config.js`

Configura Vite con React y Tailwind CSS. También define el servidor local con `host: true` y puerto `5173`.

### `src/main.jsx`

Es el punto de entrada de React. Monta la aplicación dentro de `#root`, configura `BrowserRouter`, React Query y las herramientas de desarrollo de React Query.

### `src/App.jsx`

Define las rutas principales de la aplicación. También carga el usuario al arrancar, protege rutas privadas y redirige usuarios según su estado de autenticación.

### `src/global.css`

Contiene estilos globales de la aplicación. Pendiente de confirmar con una revisión más profunda de estilos si también define variables de tema, fuentes o clases base.

### `.env`

Contiene variables de entorno locales. No se documentan valores privados. Por el código se usan variables como:

- `VITE_API_URL`
- `VITE_SOCKET_URL`
- `VITE_REGISTER`
- `VITE_NAME_CLOUDINARY`

### `skill.md`

Es un borrador de skill para generar documentación carpeta por carpeta. Para reutilizarlo en otros proyectos, lo recomendable es instalarlo como skill global en Codex, no dejarlo solo en la raíz de este proyecto.

## 6. Flujo general del proyecto

El flujo principal es:

1. `index.html` carga `src/main.jsx`.
2. `src/main.jsx` monta React, React Router y React Query.
3. `src/App.jsx` carga el usuario actual mediante `fetchUserContext()`.
4. Si el usuario no está autenticado, se muestran rutas públicas como login o registro.
5. Si el usuario está autenticado, entra en `Layout.jsx`.
6. `Layout.jsx` muestra `Navbar`, la página activa, `OnboardingTour` y `Footer`.
7. Las páginas consultan datos usando funciones de `src/api/`.
8. `src/api/config.js` añade automáticamente el token a las peticiones.
9. Los componentes de `src/components/` construyen la interfaz.
10. Los cambios importantes suelen invalidar queries de React Query para refrescar datos.

## 7. Dónde tocar según lo que quieras cambiar

- Para cambiar rutas o proteger pantallas: `src/App.jsx`.
- Para cambiar el arranque de la app: `src/main.jsx`.
- Para cambiar el diseño general con navbar/footer: `src/components/Layout.jsx`.
- Para cambiar la pantalla de hogares: `src/pages/Home.jsx`.
- Para cambiar la pantalla de un hogar: `src/pages/Hogar.jsx`.
- Para cambiar miembros de un hogar: `src/pages/HogarMembers.jsx` y componentes de `src/components/Cards/` o `src/components/Modal/`.
- Para cambiar productos: `src/api/item.js`, componentes de producto y modales de item.
- Para cambiar listas de compra: `src/api/list.js`, `src/pages/ListAdd.jsx`, `src/pages/ListDo.jsx` y tarjetas de lista.
- Para cambiar login, registro o contraseña: `src/pages/Login.jsx`, `src/pages/Register.jsx`, `src/pages/RegisterSpecial.jsx`, `src/pages/ResetPassword.jsx` y `src/api/auth.js`.
- Para cambiar perfil: `src/pages/Profile.jsx`, `src/api/profile.js` y `src/components/Modal/ModalEditProfile.jsx`.
- Para cambiar onboarding/tutorial: `src/components/Onboarding/OnboardingTour.jsx` y `src/api/onboarding.js`.
- Para cambiar categorías o supermercados: `src/constants/categories.js` y `src/constants/supermarkets.js`.
- Para cambiar llamadas al backend: `src/api/`.
- Para cambiar esqueletos de carga: `src/components/Skeleton/Skeleton.jsx`.
- Para cambiar el límite de miembros por hogar: `src/constants/home.js`.
- Para cambiar configuración PWA o iconos: `index.html` y `public/manifest.webmanifest`.

## 8. Notas y pendientes

- `README.md` está vacío o no contiene información relevante actualmente.
- `src/pages/HogarAntiguo.jsx` parece una versión anterior de la pantalla de hogar. Pendiente de confirmar si se mantiene por compatibilidad o se puede retirar en el futuro.
- `src/hooks/useApi.js` referencia `tokenAtom`, pero en la estructura revisada no aparece `src/store/tokenAtom.js`. Pendiente de confirmar si este hook está en desuso.
- No se han documentado valores privados de `.env`.
- Esta documentación describe la estructura actual del frontend; no documenta en detalle el backend porque no está dentro de este repositorio.

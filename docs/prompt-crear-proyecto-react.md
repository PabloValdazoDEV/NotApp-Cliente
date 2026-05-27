# Prompt Maestro Para Crear Un Proyecto React Similar A NotApp

Copia y pega este prompt cuando quieras crear un proyecto frontend con una estructura parecida a NotApp: React, Vite, rutas, componentes reutilizables, llamadas API centralizadas, estado global, skeletons, documentación y una base preparada para crecer.

````md
Quiero que crees un proyecto frontend moderno, mantenible y funcional desde cero, con una estructura similar a NotApp.

## Objetivo del proyecto

Crea una aplicación web frontend con React y Vite. La app debe estar preparada para trabajar con un backend externo mediante API REST, tener rutas públicas y privadas, autenticación, estado global de usuario, componentes reutilizables, pantallas principales, carga de datos, manejo de errores, skeletons de carga y una estructura limpia para poder crecer.

El proyecto debe quedar listo para ejecutar en local con:

```bash
npm install
npm run dev
```

Y debe poder compilar con:

```bash
npm run build
```

## Stack obligatorio

Usa estas tecnologías:

- React
- Vite
- Tailwind CSS
- React Router
- TanStack React Query
- Axios
- Jotai
- React Hook Form
- React Hot Toast
- React Icons
- ESLint

Si alguna dependencia no es necesaria para una parte concreta, aun así deja el proyecto preparado para usarla.

## Estructura esperada

Genera una estructura parecida a esta:

```txt
src/
├── api/
│   ├── config.js
│   ├── auth.js
│   ├── profile.js
│   └── exampleResource.js
├── assets/
├── components/
│   ├── Buttons/
│   ├── Cards/
│   ├── Input/
│   ├── Modal/
│   ├── Skeleton/
│   ├── Navbar.jsx
│   ├── Footer.jsx
│   └── Layout.jsx
├── constants/
├── hooks/
├── pages/
│   ├── Home.jsx
│   ├── Login.jsx
│   ├── Register.jsx
│   ├── Profile.jsx
│   └── NotFound.jsx
├── store/
│   └── userAtom.js
├── utils/
├── App.jsx
├── global.css
└── main.jsx
```

También crea estos archivos en la raíz:

```txt
.env.example
README.md
index.html
vite.config.js
package.json
```

## Reglas importantes

1. El proyecto debe funcionar al arrancarlo.
2. No dejes imports rotos.
3. No uses archivos inexistentes.
4. No hardcodees URLs privadas.
5. Usa `.env.example` para documentar variables de entorno.
6. No metas secretos ni tokens reales.
7. Centraliza todas las llamadas HTTP en `src/api/`.
8. Todas las peticiones deben usar la instancia de Axios de `src/api/config.js`.
9. Configura timeout global de 10 segundos en Axios.
10. Si una petición tarda demasiado, debe mostrar un error entendible al usuario.
11. Evita loaders infinitos: siempre limpia estados de carga en `finally` o usando React Query correctamente.
12. Usa skeletons cuando una página esté cargando contenido.
13. Usa componentes reutilizables para botones, inputs, tarjetas y modales.
14. Usa rutas privadas para pantallas que requieren autenticación.
15. Usa rutas públicas para login y registro.
16. Usa Jotai para guardar el usuario autenticado.
17. Usa React Query para obtener y refrescar datos remotos.
18. La app debe tener diseño responsive desde el inicio.
19. La interfaz debe verse profesional, limpia y sencilla.
20. El código debe ser claro y fácil de entender.

## Variables de entorno

Crea `.env.example` con:

```env
VITE_API_URL=
VITE_APP_NAME=
```

El código debe leer `VITE_API_URL` desde `import.meta.env.VITE_API_URL`.

## API base

Crea `src/api/config.js` con:

- Instancia de Axios.
- `baseURL` desde `VITE_API_URL`.
- `timeout: 10000`.
- Interceptor para añadir token si existe.
- Interceptor para normalizar errores.
- Mensaje de timeout:

```txt
La conexión está tardando demasiado. Inténtalo de nuevo.
```

El token puede guardarse en cookies o localStorage. Elige una opción y úsala de forma consistente.

## Autenticación

Crea una base funcional con:

- `Login.jsx`
- `Register.jsx`
- `Profile.jsx`
- `useUserAuth.js`
- `userAtom.js`
- rutas públicas y privadas en `App.jsx`

Si no hay backend real definido, crea funciones API preparadas para conectarse al backend, pero deja claro en el README qué endpoints espera la app.

Ejemplo de endpoints esperados:

```txt
POST /login
POST /register
GET /me
POST /profile
```

## Componentes mínimos

Crea componentes reutilizables:

- `ButtonGeneral`
- `ButtonSecondary`
- `InputGeneral`
- `ModalGeneral`
- `PageSkeleton`
- `CardExample`
- `Navbar`
- `Footer`
- `Layout`

Los componentes deben tener estilos con Tailwind y aceptar props normales como `children`, `onClick`, `disabled`, `type`, etc.

## Páginas mínimas

Crea estas páginas:

- `Home.jsx`: dashboard simple después de login.
- `Login.jsx`: formulario de login.
- `Register.jsx`: formulario de registro.
- `Profile.jsx`: pantalla de perfil.
- `NotFound.jsx`: página 404.

Cada página debe tener estructura clara, estados de carga y mensajes de error cuando aplique.

## Rutas

Configura rutas en `App.jsx`:

```txt
/login
/register
/
/home
/profile
*
```

Las rutas `/`, `/home` y `/profile` deben ser privadas.

Las rutas `/login` y `/register` deben ser públicas.

## Estilos

Configura Tailwind CSS correctamente.

Crea `src/global.css` con:

- Import de Tailwind.
- Variables CSS básicas para color primario, fondo y texto.
- Estilos base del body.

El diseño debe ser responsive y usable en móvil.

## README

Crea un README claro, pensado para GitHub, con:

- Nombre del proyecto.
- Descripción corta.
- Funcionalidades principales.
- Stack tecnológico.
- Estructura de carpetas.
- Instalación local.
- Variables de entorno.
- Scripts disponibles.
- Explicación breve del flujo de la app.

No lo hagas enorme. Debe ser útil sin abrumar.

## Calidad y validación

Al terminar:

1. Ejecuta `npm run lint`.
2. Ejecuta `npm run build`.
3. Corrige cualquier error.
4. Asegúrate de que `npm run dev` podría arrancar sin imports rotos.
5. Indica en la respuesta final qué has creado y si queda algo pendiente de conectar con backend real.

## Importante

No crees una landing vacía. Crea una base real de aplicación.

No llenes el proyecto de lógica falsa innecesaria. Si no hay backend, usa funciones preparadas para backend real y deja endpoints esperados documentados.

La prioridad es que el proyecto sea:

- Fácil de entender.
- Fácil de ampliar.
- Profesional para portfolio.
- Funcional desde el primer arranque.
- Preparado para conectarse a una API real.
````

## Recomendación De Uso

Si quieres que el proyecto salga todavía mejor, acompaña el prompt con esta información:

- Nombre de la app.
- Qué problema resuelve.
- Roles de usuario si existen.
- Entidades principales, por ejemplo hogares, productos, tareas, clientes, reservas, etc.
- Endpoints reales del backend si ya existen.
- Colores o estilo visual preferido.
- Si será portfolio, producto real o prueba técnica.

Ejemplo:

```txt
La app se llama X, sirve para Y, tendrá usuarios con roles A y B, y las entidades principales serán Z. Quiero un estilo limpio, responsive y profesional para portfolio.
```

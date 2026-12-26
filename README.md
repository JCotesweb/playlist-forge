# Playlist Forge

Creación de listas de Spotify.

Aplicación de portfolio, gratuita y no comercial, para preparar listas de canciones.
Estado: 0.1.0, etapa 5.1 (infraestructura base). Sin funciones de importación, autenticación ni llamadas a API todavía.

## Desarrollo

Requisitos: Node.js 24 LTS y npm 11. Desde la raíz:

- `npm ci`: instalación reproducible.
- `npm run dev`: servidor local; abrir http://127.0.0.1:5173/playlist-forge/.
- `npm run check`: lint, formato, tipos, pruebas y compilación.
- `npm run test:coverage`: cobertura de pruebas disponibles.
- `npx playwright install` y `npm run test:e2e`: pruebas de navegador sobre el build.
- `npm run build` genera frontend/dist; `npm run preview` sirve el resultado.

## Alcance y seguridad

La aplicación pública preparará listas de texto/CSV localmente. Spotify Personal solo para usuarios autorizados, tras verificar permisos y seguridad. Setlist.fm permanece bloqueado hasta autorización de los proveedores.
No incluir credenciales, tokens ni claves en Git. No se configura despliegue automático en esta etapa. La licencia del código se decidirá con José.

Ver docs/architecture/overview.md. La estructura crece por funcionalidades según el informe de arquitectura v1.0; los módulos aún no implementados no se crean vacíos.

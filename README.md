# Playlist Forge

Creación de listas de Spotify.

Aplicación de portfolio, gratuita y no comercial, para preparar listas de canciones.
Estado: 0.5.0 en preparación (etapa 5.9). Modo público, OAuth y búsqueda local validados. Creación de playlists públicas validada en prueba real (3 canciones de 3, en orden). Etapa 5.10 en revisión: identidad final y ayuda/privacidad bilingües. En producción no hay llamadas a API.

## Desarrollo

Requisitos: Node.js 24 LTS y npm 11. Desde la raíz:

- `npm ci`: instalación reproducible.
- `npm run dev`: servidor local; abrir http://127.0.0.1:5173/playlist-forge/.
- `npm run check`: lint, formato, tipos, pruebas y compilación.
- `npm run test:coverage`: cobertura de pruebas disponibles.
- `npx playwright install` y `npm run test:e2e`: pruebas de navegador sobre el build.
- `npm run build` genera frontend/dist; `npm run preview` sirve el resultado.

## Alcance y seguridad

La aplicación pública prepara listas de texto y CSV localmente. CSV: cabecera title obligatoria, artist/album/version opcionales, coma, punto y coma o tabulación; máximo 1 MB y 1.000 canciones. Plantilla en frontend/public/plantilla.csv. Exportación a CSV con los cuatro campos, TXT y portapapeles con artista y título; enlaces de búsqueda manual en Spotify, sin crear playlists ni consultar su API. Idioma automático según navegador (ES/EN, inglés como alternativa), tema automático según sistema y opciones manuales. Solo las preferencias elegidas se guardan en localStorage. Los borradores solo viven en memoria y se pierden al cerrar o recargar. Spotify Personal solo para usuarios autorizados, tras verificar permisos y seguridad. Setlist.fm permanece bloqueado hasta autorización de los proveedores.
No incluir credenciales, tokens ni claves en Git. No se configura despliegue automático en esta etapa. La licencia del código se decidirá con José.

Ver docs/architecture/overview.md. La estructura crece por funcionalidades según el informe de arquitectura v1.0; los módulos aún no implementados no se crean vacíos.

## Prueba local de Spotify (etapa 5.7)

En el Dashboard verifica el nivel Personal y registra exactamente http://127.0.0.1:5173/playlist-forge/. Copia frontend/.env.example como frontend/.env.local y rellena VITE_SPOTIFY_CLIENT_ID con el identificador público. No añadas ningún Client Secret ni token. Ejecuta npm ci y npm run dev desde la raíz; abre la URI local, importa y revisa una lista pequeña, elige destino y pulsa Conectar con Spotify. La conexión se verifica mediante GET /me, sin crear listas. Desconectar elimina los tokens en memoria. Si quieres revocar el permiso, usa https://www.spotify.com/account/apps/. No subas .env.local. No está habilitado OAuth en Pages. Antes de publicar, exige revisión de seguridad del origen compartido y prueba real. Las pruebas E2E levantan un servidor local con ID ficticio; detén cualquier servidor de desarrollo existente antes de ejecutarlas.

## Búsqueda de coincidencias (etapa 5.8)

Una vez verificada la conexión local, pulsa Buscar siguiente tanda. Se consultan hasta 25 canciones por acción y 10 candidatos por canción, secuencialmente; el límite del borrador sigue en 1.000. Revisa las alternativas, selecciona manualmente si procede o confirma la exclusión de Spotify. La exportación sigue usando exclusivamente las entradas originales. Los resultados se pierden al salir del paso, verificar el acceso de nuevo, desconectar o recargar. No hay escritura mientras se buscan coincidencias. Ver docs/testing/matching-validation.md.

## Creación de playlists públicas (etapa 5.9)

Después de confirmar coincidencias, escribe un nombre y una descripción opcional. Revisa las canciones omitidas y confirma explícitamente. Se solicita una playlist pública no colaborativa, que puede ser accesible a otras personas. Solo se solicita playlist-modify-public; no existe opción privada ni cambio de visibilidad. Se comprueba propietario, contenido vacío, ausencia de colaboración y snapshot estable antes de insertar, y contenido ordenado al finalizar. Una escritura incierta no se repite. Ver docs/testing/playlist-validation.md.

## Identidad y ayuda

El logotipo vectorial se adapta a los temas claro y oscuro; el favicon está en frontend/public/favicon.svg. Barlow Condensed e Inter se sirven localmente, sin CDN, con sus licencias OFL originales en frontend/public/licenses. La ayuda ES/EN se abre sin perder el borrador y explica el tratamiento de datos, límites, Spotify local y enlaces al repositorio. La revisión de los avisos y la identidad para publicación sigue pendiente; no se declara certificación de accesibilidad ni cumplimiento jurídico completo.

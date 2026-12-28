# Playlist Forge

Creación de listas de Spotify.

Aplicación de portfolio, gratuita y no comercial, para preparar listas de canciones.
Estado: 0.5.0 en preparación (etapa 5.9). Modo público, OAuth y búsqueda local validados. Creación de playlists privadas implementada, pendiente de validación remota y real. En producción no hay llamadas a API.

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

## Creación privada (etapa 5.9)

Después de confirmar coincidencias, escribe un nombre y una descripción opcional. Revisa las canciones omitidas y pulsa Revisar creación; solo Confirmar y crear playlist inicia la escritura. La lista se crea privada, no colaborativa, con las canciones confirmadas en orden. Se comprueba la propiedad y visibilidad antes de insertar, y el contenido ordenado y la privacidad al finalizar. Si la respuesta de creación se pierde, comprueba tu biblioteca de Spotify: no se repetirá automáticamente. Al conectar se solicita además playlist-modify-public exclusivamente para corregir la visibilidad de la playlist recién creada si Spotify la devuelve pública: solo tras verificar propiedad, ausencia de colaboración y contenido vacío estable se intenta PUT public=false una única vez, y se verifica de nuevo antes de insertar. Si el permiso no se concede, la operación falla o no se confirma la privacidad, haz privada la lista existente en Spotify y vuelve a comprobarla sin desconectar ni recargar. Solo se ofrecerá añadir las canciones si todavía no se inició la inserción y se verifica que la lista es propia, privada, no colaborativa, vacía y estable. Si una inserción se rechaza, solo se permite reanudar explícitamente tras verificar el prefijo exacto aceptado; una inserción de resultado incierto no se repite. El registro temporal de creación se pierde al desconectar o recargar. Ver docs/testing/playlist-validation.md.

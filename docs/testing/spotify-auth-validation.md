# Etapa 5.7 — OAuth local

## Configuración y bloqueos

- Dashboard creado según confirmación de José. El tier efectivo y el acceso
  todavía no han sido verificados mediante petición real.
- Personal: propietario Premium y hasta cinco usuarios adicionales en
  User Management. El OAuth exitoso no prueba la autorización por la API.
- URI local exacta http://127.0.0.1:5173/playlist-forge/; coincide con
  base de Vite y configuración del Dashboard comunicada. No registrar
  localhost. No activar producción todavía.
- Copiar frontend/.env.example a frontend/.env.local y sustituir únicamente
  VITE_SPOTIFY_CLIENT_ID (público). Nunca Client Secret ni tokens. .env.local
  está ignorado por Git; no enviarlo a ChatGPT ni a GitHub.
- Auditoría preliminar del portfolio: scripts externos y construcción
  dinámica de HTML con datos no confiables requieren revisión. Repositorios
  separados bajo jcotesweb.github.io no aíslan el origen. No se modificó
  el portfolio. Mantener el modo conectado bloqueado en Pages hasta resolver
  y verificar el origen compartido y la CSP o acordar otro origen aislado.
- No se añaden dependencias, backend, costes, búsqueda o escritura.
  Setlist.fm sigue bloqueado. 0.4.0 en preparación, no publicado.

## Controles

- PKCE S256 y state con 32 bytes de Web Crypto, destino HTTPS fijo,
  retorno exacto local. Solo modo DEV y Client ID válido.
- Alcance privado: playlist-modify-private y playlist-read-private.
  Se solicita también playlist-modify-public, aprobado para corregir únicamente la visibilidad de la playlist recién creada; su ausencia no impide usar el modo privado. No solicitar correo, reproducción ni otros permisos.
  Validar permisos devueltos; GET /me confirma acceso a la API sin
  consultar otros datos; solo mostrar nombre público si existe.
- sessionStorage con clave temporal exclusiva (10 minutos, máximo
  2.500.000 caracteres serializados) para state, verifier, configuración
  y borrador revisado; validar esquema, campos, límite y duplicados de ID.
  Consumir antes del intercambio y limpiar URL. Solo recuperar si la
  transacción es válida. Al cancelar con state válido, recuperar el
  borrador. No se restaura texto original de entrada ni previsualización
  CSV, avisado antes de conectar. Limpiar al desconectar o volver;
  si se cierra la pestaña se elimina la sesión de almacenamiento.
  No existe un temporizador mientras el navegador está fuera de la app:
  se verifica caducidad y limpia al regresar.
- Access/refresh token solo en memoria; renovar 60 s antes de expiración
  al verificar, o una única renovación y reintento de GET tras 401 si no
  se renovó ya. Operaciones no concurrentes, cancelación, 20 s de límite,
  sin registros de errores crudos. 403 y permisos insuficientes detienen
  conexión; 429 sin reintentos automáticos, respetar Retry-After; cuota
  QUOTA_EXCEEDED detiene peticiones de la sesión. Al recargar se requiere
  nueva autorización. Desconectar localmente no revoca permisos.
- Meta referrer no-referrer; revisión de CSP y aislamiento de producción
  pendientes. Los destinos de red OAuth y API son fijos.
- No hay Client ID real incorporado al código, ni llamadas reales en CI.

## Pruebas

- npm run check: lint, formato, tipos, 75 pruebas y compilación correctos.
- npm run test:coverage: 99,03 % líneas y 94,60 % ramas medidas;
  oauthReturn 97,11 % ramas, spotifyAuth 90 % ramas.
- npm audit --audit-level=high: 0 vulnerabilidades detectadas.

- Unitarias e integración: PKCE RFC 7636, retorno y repetición, caducidad,
  estado inválido, errores, validación de campos, tokens y permisos,
  cancelación, renovación, 401/403/429/cuota, restauración del borrador y
  estados traducidos. Pruebas reales de API aún no ejecutadas.
- Playwright: servidor dev separado con identificador ficticio y rutas
  Spotify interceptadas, retorno con borrador y desconexión; compilación
  de producción rechaza retorno aun con parámetros. 2 escenarios por
  navegador, pendientes de GitHub Actions (no hay navegador local operativo).
- Prueba manual pendiente: arrancar dev con el ID local, usar propietario
  autorizado, importar dos canciones, conectar, verificar nombre/acceso,
  comprobar que no se crea una playlist, desconectar y observar que
  volver a cargar requiere autorización. Probar cancelación. No enviar
  tokens, secretos, códigos de retorno ni capturas de credenciales.

## Fuentes oficiales

- https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers
- https://developer.spotify.com/personal/documentation/web-api/concepts/user-management
- https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow
- https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri
- https://developer.spotify.com/personal/documentation/web-api/concepts/scopes
- https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens
- https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal
- https://developer.spotify.com/personal/documentation/web-api/reference/get-current-users-profile

## Primera ejecución remota

GitHub Actions 52029739395 (commit 0c2b30c8ed01a38b157acfeb154d7b548654608e): 75 pruebas unitarias/de integración y compilación correctas; 51/52 E2E. La prueba PKCE pasó en Chromium, Firefox y móvil. WebKit rechazó la simulación HTTP 302 en route.fulfill. Se sustituye únicamente la respuesta simulada por una página HTML que vuelve al callback local. Pendiente de nueva ejecución. La plantilla vacía frontend/.env.example no se subió; crearla manualmente sin credenciales.

## Cierre de etapa 5.7

GitHub Actions 52030279395 (commit 5af00311ff9e6876b799fe13f29f4644063ab3f9): 75 pruebas unitarias/de integración y 52/52 E2E correctas. José comunicó que el acceso real local estaba verificado, y confirmó la desconexión y la cancelación conservando el borrador. Son comprobaciones comunicadas por el usuario, no observadas directamente desde este entorno. Se aprobó la etapa 5.7.

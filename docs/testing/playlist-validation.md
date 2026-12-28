# Validación etapa 5.9 — creación pública

Fecha: 28 de diciembre de 2026. Estado: cambio a creación exclusivamente pública aprobado por José; validación automatizada y prueba real superadas (main 39f321665a816b540fca9d37ad2d3c7a51198dbf).

## Contrato de creación

- Solo en desarrollo local, con sesión verificada de Spotify Personal y el permiso playlist-modify-public. No se solicitan permisos privados. No se habilita Spotify en GitHub Pages.
- Nombre obligatorio (máximo provisional 100 caracteres) y descripción opcional (máximo 300). Límites conservadores de interfaz, no cuotas de Spotify. Se congela el plan de canciones confirmadas en orden de borrador, incluidas repeticiones autorizadas. Se muestran las omitidas y se exige revisar y confirmar explícitamente la creación. Cualquier cambio en el plan invalida esa confirmación.
- POST /me/playlists con public=true y collaborative=false. Se confirma que el ID es válido y la playlist pertenece a la cuenta verificada, no es colaborativa y está vacía antes de insertar. No se crea una lista vacía por decisión del usuario: se exige al menos una coincidencia confirmada.
- POST /playlists/{id}/items, JSON con hasta 100 URIs por lote, secuencial, sin reordenar canciones ni repetir automáticamente ningún POST. Se valida el snapshot devuelto. Las peticiones se serializan; se impide doble envío y se desactiva navegación del paso y desconexión durante la escritura.
- GET /playlists/{id} y GET /playlists/{id}/items con campos mínimos y paginación acotada de hasta 100; no se siguen URLs externas. Se comprueba el propietario, no colaboración, snapshot estable antes/después, cantidad, URIs y orden. Se acepta item.uri y el campo histórico track.uri solamente si no son contradictorios. Una respuesta malformada o cambio de snapshot no se considera éxito.
- Tiempo límite de 20 s por operación HTTP. Renovación temprana y una única renovación/repetición de GET tras 401 si no hubo renovación; nunca repetir POST por 401. Cuotas y Retry-After compartidos con búsqueda. Sin reintentos automáticos de escritura. Sin credenciales, IDs externos o registros de creación persistidos en disco, almacenamiento del navegador o logs.

## Resultados y recuperación

- Éxito solo si el contenido ordenado y la propiedad se han comprobado. El usuario puede abrir el enlace a Spotify.
- Creación rechazada inequívocamente: informar; permiten nueva preparación con confirmación. Si la respuesta de creación es incierta y no se conoce ID, bloquear un nuevo intento durante la sesión y pedir revisión manual de la biblioteca. Spotify admite nombres repetidos, por lo que un nombre no es identificador.
- Si se conoce el ID, se intenta leer cuando los permisos y límites lo permiten y se puede solicitar otra comprobación. Si el prefijo es exacto y el fallo fue un rechazo inequívoco, únicamente se ofrece continuar cuando el número comprobado coincide con los lotes aceptados; releer antes de reanudar. Ante incertidumbre de escritura no se vuelve a enviar ese lote (puede llegar tarde); el usuario debe completar manualmente si sigue incompleta. Si se detectan diferencias de orden, propiedad, colaboración o snapshot, no se escribe más. No se cambia ni se exige confirmar la visibilidad; el usuario acepta la creación pública al confirmar. No se afirma que la visibilidad esté verificada.
- La verificación no es una transacción atómica frente a cambios simultáneos externos; no editar la playlist en Spotify mientras Playlist Forge está creando, verificando o reanudando. El resultado informado evita prometer idempotencia.
- El resultado queda en memoria en la sesión, visible aunque un error de acceso o un cambio de paso oculte las coincidencias, hasta desconectar/recargar. El borrador local y su exportación no se alteran. No crear ni borrar listas automáticamente. No se retienen metadatos de Spotify al salir de la sesión.

## Pruebas

Resultados históricos previos al cambio de modalidad (no corresponden al nuevo commit):

- npm run check: lint, formato, tipos, 114 pruebas y compilación correctos.
- npm run test:coverage: 98,60 % de líneas y 94,80 % de ramas medidas, 100 % de ramas de playlistService y playlistApi, 91,90 % de spotifyAuth.
- npm audit --audit-level=high: 0 vulnerabilidades detectadas.
- La prueba de foco de exportación presentó un fallo intermitente al esperar el efecto de selección: se ajustó la espera sin suprimir ninguna aserción. La ejecución completa posterior fue correcta.

- Unitarias e integración: plan, límites, lotes 100/100/1, duplicados, orden, rechazo, incertidumbre, respuestas inválidas, prefijo exacto, volumen y paginación, bloqueo de doble creación, token en memoria y renovación, cuota, desconexión con respuesta tardía, consentimiento y omisiones, enlace y éxito solo verificado.
- Playwright: ampliado escenario OAuth local con creación pública simulada, una canción confirmada y otra excluida, verificación de contenido y comprobación de que la creación no existe en producción. No se han ejecutado localmente por falta de un navegador Playwright utilizable. Pendiente GitHub Actions.
- Prueba real pendiente: José iniciará el servidor local con su Client ID, importará una lista corta propia, confirmará coincidencias y creará una playlist pública de prueba con nombre inequívoco. Comprobará manualmente nombre, cantidad y orden en Spotify. No se borrará la lista automáticamente.
- No se añaden dependencias ni servicios de pago. Setlist.fm sigue bloqueado.

## Fuentes oficiales

- https://developer.spotify.com/personal/documentation/web-api/reference/create-playlist
- https://developer.spotify.com/personal/documentation/web-api/reference/add-items-to-playlist
- https://developer.spotify.com/personal/documentation/web-api/reference/get-playlist
- https://developer.spotify.com/personal/documentation/web-api/reference/get-playlists-items
- https://developer.spotify.com/personal/documentation/web-api/concepts/scopes
- https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal

## Regresión de creación pública

- El caso real anterior: Spotify mantuvo pública la playlist pese a pedir privacidad; la recuperación manual llegó a verificar 3/3, la automática quedó en 0/3. José decide eliminar esa modalidad.
- Pruebas nuevas: public=true en creación; lectura con public true, false o null no bloquea la inserción por sí sola; se mantienen validación de propiedad, colaboración, contenido vacío, snapshot, cantidad y orden. No hay PUT de visibilidad. Se conserva el bloqueo de OAuth en producción.

## Validación de la modalidad pública (28/12/2026)

- GitHub Actions 52335339667: npm ci, npm run check y Playwright E2E completados correctamente para PR #6; 125 pruebas automatizadas locales.
- Prueba real comunicada por José tras actualizar main: playlist creada y canciones verificadas, 3 incluidas, 0 omitidas, 3/3 verificadas en orden. Incidencia #2 cerrada.
- La prueba real acredita este caso, no todos los volúmenes o situaciones de error. No se afirma verificar privacidad; modo privado fuera de alcance.

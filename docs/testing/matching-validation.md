# Validación etapa 5.8 — búsqueda y coincidencias

Fecha: 27 de diciembre de 2026. Estado: implementación local, pendiente de aprobación y validación remota y real.

## Contrato de búsqueda

- Solo en desarrollo local con sesión Personal autorizada. GET fijo a https://api.spotify.com/v1/search, type=track, limit=10 (máximo documentado). No se fijan mercados artificialmente, no se usa best_match ni se pagina.
- Una petición por canción explícitamente solicitada, secuencial; tandas de 25 por decisión conservadora de implementación, no cuota oficial. No reduce el límite de 1.000 canciones por borrador. Consultas largas (>1.000 caracteres) se rechazan con error antes de llamar a la API. Sin búsquedas automáticas al teclear o navegar.
- Renovación temprana o una única renovación/repetición tras 401; 403 detiene la sesión. Tiempo límite de 20 s por operación, cancelación, respuesta tardía descartada, errores de red o formato diferenciados de ausencia. 429 detiene tanda; Retry-After (mínimo 60 s); QUOTA_EXCEEDED bloquea nuevas peticiones de la sesión. No se reintenta automáticamente.
- Se muestran metadatos originales de Spotify, enlace directo validado a cada pista y logotipo oficial local negro/blanco, sin portada ni audio; se indica contenido explícito y restricciones conocidas. Los archivos PNG provienen sin modificar de https://developer.spotify.com/images/guidelines/design/2024-spotify-full-logo.zip (marcas de Spotify sujetas a sus directrices, no a una eventual licencia del código).
- El resultado vive en memoria exclusivamente. Salir del destino, verificar de nuevo, desconectar o recargar descarta coincidencias. Volver a revisar permite cambiar los datos propios y buscar nuevamente. Si se revoca el acceso, se elimina la sesión y sus candidatos. La exportación no incluye datos externos.

## Reglas de puntuación

Se normaliza Unicode, diacríticos, mayúsculas y separadores solo para comparar. Distancia de edición acotada a 256 caracteres no idénticos. Título 50, artista 40, álbum/versión conjuntamente 10 (media si ambos están definidos). Se renormalizan pesos cuando falta información de entrada. Puntuación entera de 0 a 100, orientativa, no probabilidad. El original y los metadatos del proveedor no se alteran.

Una coincidencia automática requiere puntuación >=95, título y conjunto de artistas exactos normalizados, evidencia opcional exacta, ausencia de versiones conflictivas o inesperadas y diferencia >5 puntos con el segundo candidato (si existe). Un resultado expresamente no reproducible no es seleccionable. Los resultados >=70 que no cumplen los requisitos automáticos necesitan revisión; por debajo, o sin candidatos, no hay coincidencia fiable. El usuario puede elegir una alternativa disponible incluso de puntuación baja, excluir con confirmación y restaurar el resultado. No hay reconocimiento de grabación por audio, ni equivalencia garantizada para traducciones, alias, covers, colaboradores o marcas de versión no reconocidas. Los umbrales y términos son provisionales y necesitan observación real.

## Comprobaciones

- npm run check: lint, formato, tipos, 98 pruebas y compilación correctos.
- npm run test:coverage: 98,99 % líneas y 94,88 % ramas medidas; 100 % ramas de matchService y spotifySearch; 91,97 % de spotifyAuth.
- npm audit --audit-level=high: 0 vulnerabilidades detectadas.

- Pruebas automáticas con respuestas simuladas: versión de estudio/directo, remaster, álbum discrepante, colaboraciones, artista ausente, errata, candidato ambiguo, Unicode, datos malformados, restricciones, renovación, 429 y cuota, cancelación, continuación de tandas y selección/exclusión.
- Playwright: ampliado el escenario local OAuth para verificar 2 consultas, revisión manual y exclusión, y el escenario de producción para comprobar que la búsqueda no existe. No ejecutado localmente: el navegador Chromium disponible es un lanzador sin ejecutable; la descarga Playwright devuelve HTTP 403. Pendiente de GitHub Actions.
- Prueba real pendiente: iniciar desarrollo con el Client ID local ya configurado, importar tres canciones (dos con artista y una sin artista), revisar, conectar, buscar y comprobar resultados, resolver una dudosa, excluir y desconectar. Confirmar que no se ha creado ninguna playlist. No enviar credenciales ni tokens.
- No se añaden dependencias ni servicios de pago. Setlist.fm y la activación pública de OAuth siguen bloqueados.

## Documentación oficial consultada

- https://developer.spotify.com/personal/documentation/web-api/reference/search
- https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal
- https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers
- https://developer.spotify.com/personal/documentation/web-api/references/changes/december-2026
- https://developer.spotify.com/personal/documentation/policy
- https://developer.spotify.com/documentation/design

## Cierre de etapa 5.8

GitHub Actions 52259189556 (commit e036d8d1cfd8a359e54e3843ccf910219e6af089): comprobaciones correctas, incluido Playwright. José informó el 28/12/2026 de que la búsqueda real funcionaba correctamente en su instalación y aprobó el cierre de la etapa 5.8 y el inicio de 5.9. La prueba real se basa en su comunicación, no en observación directa del entorno.

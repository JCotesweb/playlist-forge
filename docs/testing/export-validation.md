# Validación de la etapa 5.5 — exportación pública

## Alcance

- CSV local: UTF-8 con BOM, coma, CRLF y cabecera artist,title,album,version.
  Conserva orden, duplicados y metadatos de usuario; omite identificadores
  internos y origen. Se entrecomillan todos los campos y se antepone un
  apóstrofo a posibles iniciadores de fórmulas (también con espacios, BOM
  o variantes de ancho completo). No se altera el borrador. Esta medida
  modifica el valor exportado en esos casos y no es una garantía universal:
  algunas hojas de cálculo pueden retirar la protección al volver a guardar.
  No se deben habilitar fórmulas.
- TXT y portapapeles: artista - título, o solo título sin artista, un registro
  por línea, saltos internos sustituidos por espacios. No incluyen álbum ni
  versión. La reimportación de texto puede ser ambigua; CSV es preferible
  para conservar los campos (salvo la transformación de seguridad anterior).
- Las descargas locales usan Blob y URL temporal; la interfaz confirma la
  solicitud, no la escritura efectiva en disco. La copia usa Clipboard API
  y solo se confirma al resolver la promesa; si falla, ofrece texto seleccionable.
- Enlaces manuales de consulta a open.spotify.com: HTTPS, segmento codificado,
  sin consulta automática ni API. Se omiten consultas vacías, no válidas o
  superiores a 512 puntos de código. Solo abrir un enlace transmite su
  búsqueda; no se ha verificado el resultado efectivo en Spotify.
- El borrador permanece en memoria al retroceder o exportar; reiniciar
  exige confirmación y limpia ambos métodos de importación. Se conserva
  el aviso de salida, ya que el navegador no garantiza la descarga.
- Sin cambios de dependencias, credenciales, despliegue o integraciones.

## Resultado local

- npm run check: lint, formato, tipos, 54 pruebas y build correctos.
- npm run test:coverage: 99,09 % de líneas y 95,29 % de ramas en los
  archivos medidos; módulo exporter: 100 % y 94,52 %, respectivamente.
- npm audit --audit-level=high: 0 vulnerabilidades detectadas.
- Pruebas de orden, duplicados, Unicode, campos CSV, prefijos de fórmulas,
  enlaces codificados, descargas simuladas, copia correcta/denegada,
  navegación y reinicio confirmado.
- Dos escenarios E2E nuevos por navegador: descargas reales y contenido,
  y alternativa de copia con accesibilidad automatizada y reflujo a 320 px.
  Pendientes de GitHub Actions: no hay binario Chromium operativo local.
  No se considera cerrada la etapa hasta la verificación remota.

## Referencias

- https://www.papaparse.com/docs.html
- https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
- https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
- https://owasp.org/www-community/attacks/CSV_Injection

## Validación GitHub posterior

- GitHub Actions 52024316369, sobre main 86ed081540ab752eab4eee2a2e46cfbcdc70d6d5: 54 pruebas unitarias/de integración y 36 E2E superadas. Se comprobaron los 22 archivos del cambio por SHA.
- Etapa 5.5 aprobada antes de iniciar la 5.6.

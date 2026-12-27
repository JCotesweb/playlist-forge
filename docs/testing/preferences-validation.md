# Validación de la etapa 5.6 — idiomas y preferencias

## Alcance

- Se mantiene el hito 0.3.0 del modo público. 0.4.0 queda reservado
  al OAuth según arquitectura aprobada. No se publica una versión nueva.
- i18next 27.2.17 y react-i18next 18.0.5, fijados en package-lock.json.
  Dependencia transitiva html-parse-stringify 4.0.1. Licencias MIT
  incluidas en frontend/public/licenses. Sin servicios de traducción externos,
  plugins de detección ni nuevos costes.
- 139 claves en ES/EN, catálogos JSON incluidos en el bundle. Los componentes
  y mensajes traducen en el momento de render; errores, avisos y resultados
  conservan claves y datos al cambiar idioma. React renderiza texto;
  no se usa HTML sin escapar ni nesting con entradas del usuario.
  El título de marca, cabeceras de CSV, nombres de archivo y datos
  musicales permanecen invariantes; los textos nativos de elección de archivo
  dependen del idioma del navegador/sistema.
- Idioma automático según el primer idioma compatible del navegador,
  alternativa inglés si no hay ninguno. Cambios del navegador se atienden
  en modo automático. Cambio manual sin reiniciar borrador ni formulario;
  atributo lang de HTML actualizado.
- Tema inicial sistema: CSS prefers-color-scheme y color-scheme; las
  preferencias explícitas claro/oscuro prevalecen sobre el sistema.
  Tokens de color del informe de arquitectura. Selectores nativos etiquetados
  en cabecera provisional; identidad visual definitiva en su etapa aprobada.
- localStorage, clave exclusiva playlist-forge.preferences.v1:
  solo language (auto/es/en) y theme (system/light/dark). Sin escritura al
  iniciar; selección ambas automáticas elimina la clave. Lecturas inválidas
  o almacenamiento bloqueado se degradan a valores seguros o a memoria de
  sesión. No se persisten borradores, nombres, archivos ni tokens.

## Resultado local

- npm run check: lint, formato, tipos, 61 pruebas y build correctos.
- npm run test:coverage: 99,19 % líneas, 95,55 % ramas de archivos medidos;
  servicio de preferencias: 100 % líneas, 96,42 % ramas.
- npm audit --audit-level=high: 0 vulnerabilidades detectadas.
- 7 pruebas nuevas de detección de idioma, fallback, persistencia,
  errores de almacenamiento, traducción dinámica, conservación del
  borrador/formulario, paridad de catálogos e interpolación literal.
- Dos escenarios E2E nuevos por navegador: preferencias, sistema y recarga;
  matriz de ambos idiomas y temas, reflujo a 320 px y axe. Pendientes
  de ejecutar en GitHub Actions, no hay binario Chromium operativo local.
- Revisión manual con lector de pantalla y dispositivos reales pendiente.
  Sin conexión Spotify/Setlist.fm ni despliegue.

## Referencias

- https://www.i18next.com/react
- https://www.i18next.com/translation-function/interpolation
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme

## Primera ejecución remota

GitHub Actions 52025450496, commit f298fe4975eaad677220b5ba2a5bb05a4f6ef504: npm run check superado; 40 de 44 E2E superadas, incluidas las comprobaciones axe de ambos idiomas y temas en los cuatro proyectos. Las cuatro pruebas fallidas se detuvieron en una consulta ambigua (la canción «Tema» y la etiqueta «Tema» coincidían). Se limita el selector al listado de canciones, manteniendo la aserción. Pendiente de repetir CI para validar el recorrido completo.

Segunda ejecución remota 52026165868, commit 92a63ed52a6afd9d0c86a049f28e1b4973bec2f8: 40/44 E2E; la aserción de la canción ya supera la prueba. El selector de etiqueta «Tema» coincidía además con los botones de edición por sus nombres accesibles. Se acotan todos los controles de preferencias del escenario a combobox con nombre exacto. Pendiente de nueva ejecución.

Tercera ejecución remota 52027339216, commit 9fbf5254f00ea36c67c206bca5baeb17d3eddbe7: 61/61 unitarias y de integración y 44/44 E2E superadas. Etapa 5.6 aprobada antes de iniciar la 5.7.

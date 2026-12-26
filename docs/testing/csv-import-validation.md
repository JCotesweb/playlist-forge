# Etapa 5.4 — Importación CSV

## Alcance y decisiones

- Papa Parse 5.7.2 y @types/papaparse 5.5.3, fijados en package-lock.json.
  Licencias MIT verificadas en npm; aviso del paquete distribuido en
  frontend/public/licenses/papaparse.txt. No se añaden servicios ni costes.
- Archivo local CSV/TSV; coma, punto y coma o tabulación detectados a partir de
  la cabecera. La primera fila debe ser la cabecera. Nombres admitidos
  artist,title,album,version, sin distinguir mayúsculas y quitando espacios
  exteriores; title obligatorio, campos restantes opcionales y orden libre.
  Se rechazan cabeceras desconocidas o repetidas.
- UTF-8 con o sin BOM y UTF-16 LE/BE con BOM. Decodificación fatal:
  se informa de codificación inválida en lugar de sustituir caracteres.
  No se intenta adivinar Windows-1252 ni otras codificaciones.
- Hasta 1 MB decimal (1.000.000 bytes; comprobado antes de leer) y 1.000
  registros de canciones no vacíos; se aborta al superar el límite sin importar
  parcialmente. Se preserva el orden, la identidad de cada aparición y los
  metadatos de texto, incluidos ceros iniciales. Se ignoran registros realmente
  vacíos; campos explícitos vacíos se validan. Los registros lógicos CSV se
  numeran desde 1, con la cabecera incluida; las comillas pueden contener
  saltos de línea, por lo que un registro puede ocupar varias líneas físicas.
- Previsualización local con canciones válidas y errores por registro.
  Si hay algún error, no se acepta ninguna canción hasta corregir el archivo.
  Confirmación explícita de importación; si existe borrador distinto,
  confirmación adicional antes de reemplazarlo. Reabrir la misma previsualización
  no elimina los cambios del editor. Las selecciones de archivo obsoletas
  no sustituyen una previsualización nueva. El texto y el CSV se conservan
  en memoria al alternar pestañas o regresar desde el editor.
- Plantilla estática descargable en la ruta base de GitHub Pages; no es una
  exportación del borrador. El selector de archivo es la opción accesible;
  arrastre opcional no implementado. No se interpreta contenido ni fórmulas;
  se renderiza texto. La protección de fórmulas al exportar se añade en 5.5.
- Sin almacenamiento persistente, envío a servidores ni llamadas Spotify/Setlist.fm.
  Exportación, idiomas, identidad final y modos conectados siguen pendientes.

## Pruebas y resultado local

- `npm run check`: correcto, 42 pruebas y compilación superadas.
- `npm run test:coverage`: 98,87 % líneas y 95,15 % ramas de módulos medidos.
  Servicio CSV: 100 % de líneas y 98,38 % de ramas.
- `npm audit --audit-level=high`: 0 vulnerabilidades detectadas.
- Pruebas de límites 999/1.000/1.001 registros y 999.999/1.000.000/1.000.001 bytes.
  Comillas, campos multilínea, Unicode, cabeceras, errores, selección asíncrona,
  conservación del borrador, visualización literal de marcado y previsualización.
- Se comprobó que dist/plantilla.csv coincide con el original.
- Pruebas E2E nuevas de archivo válido/inválido, revisión, accesibilidad y 320 px.
  No se ejecutan localmente: el binario interno de Chromium sigue ausente.
  La verificación en GitHub Actions es obligatoria antes de cerrar.

## Referencias

- https://www.papaparse.com/docs.html
- https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/fatal

## Validación GitHub posterior

- GitHub Actions, ejecución 52022118944 sobre main (2c43b1f70f28eb95f07c544df3c32f0fce63d607): superada, 42 pruebas unitarias/de integración y 28 E2E.
- Etapa 5.4 aprobada por José antes de iniciar la 5.5.

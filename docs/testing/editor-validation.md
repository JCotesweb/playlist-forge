# Etapa 5.3 — Editor y duplicados (0.2.0 en preparación)

## Comportamiento

- Alta manual, edición de título/artista/álbum/versión, subida y bajada de una aparición por vez.
- Título obligatorio, campos opcionales, máximo 1.000 apariciones. Identificadores
  y datos originales de procedencia se conservan al editar; el array determina el orden.
- Posibles duplicados: comparar título, artista, álbum y versión con Unicode NFC,
  espacios normalizados e insensibilidad a mayúsculas. Se conservan acentos y
  puntuación; metadatos de álbum/versión diferentes no se agrupan. Dos títulos
  sin artista iguales son potenciales duplicados, no identidad confirmada.
- La primera aparición se distingue de las otras en el orden actual; no se
  preselecciona ni elimina ninguna. Cancelar mantiene todas las canciones.
- Borrado individual, vaciado y eliminación por selección requieren confirmación.
- Atrás conserva los cambios del borrador; revisar el mismo texto conserva los
  IDs y las ediciones. Reimportar texto diferente requiere confirmación. Volver
  al borrador no descarta el nuevo texto. Las revisiones aumentan al modificar
  datos y se descartan avisos de importación de apariciones editadas/eliminadas.
- Se añade aviso de salida/recarga con beforeunload solo si hay datos; el
  navegador puede no mostrarlo (especialmente en móvil). No se promete recuperación.
- No se persiste ni transmite música, metadatos de usuario o credenciales.
- La interfaz sigue en español provisional; CSV, destino/exportación,
  identidad definitiva e integraciones quedan para sus etapas.

## Pruebas

- Unitarias: validación, límite, IDs, edición inmutable, orden, selección y
  agrupación de duplicados, transiciones del borrador y confirmación de reemplazo.
- Integración: alta/edición, restauración de foco, cancelación, confirmación,
  duplicados, navegación y aviso de abandono.
- E2E: flujos de editor y duplicados, orden, selección, foco, axe-core y 320 px.
- La ejecución completa E2E de esta etapa queda pendiente del resultado en GitHub
  Actions: no existe el ejecutable interno de Chromium en el entorno local.
- Sin cambios en dependencias ni workflow; se actualizan las versiones de
  los paquetes y lockfile al hito 0.2.0 previsto en arquitectura.

## Resultado local

- `npm run check`: correcto, 26 pruebas superadas y compilación correcta.
- `npm run test:coverage`: 98,63 % líneas y 93,02 % ramas de módulos medidos.
- Servicios puros de editor y reducer del borrador: cobertura de ramas completa
  en el informe local de Vitest.
- Chromium local no ejecutable; E2E y accesibilidad automatizada de esta versión
  pendientes de CI. No se afirma conformidad integral WCAG.

## Validación en GitHub, 26/12/2026

La etapa 5.3 se verificó en la [ejecución 52020408529](https://github.com/JCotesweb/playlist-forge/actions/runs/52020408529): 26 pruebas unitarias/integración y 20 E2E superadas, incluido axe-core. José aprobó el paso a 5.4.

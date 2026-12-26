# Etapa 5.2 — Importación de texto

- Entrada local; no API ni almacenamiento persistente.
- Una aparición por línea no vacía, máximo 1.000. No truncar ni eliminar duplicados.
- Separador: guion o raya separados por espacios. Se divide solo en el primero;
  más separadores generan aviso. Se admite solo título; título ausente bloquea
  el avance. Se conservan línea original, fila (1-based), orden e ID propio.
- Vista de revisión temporal de solo lectura y regreso al texto original.
  Edición y duplicados corresponden a 5.3; CSV y exportación, más adelante.
- Interfaz provisional en español; traducción y preferencias en su etapa.
- Pruebas unitarias: formatos, Unicode, líneas vacías, duplicados, errores,
  ambigüedad, 999/1000/1001 entradas.
- Integración: aviso, validación, conservación, renderizado seguro.
- E2E: navegación, foco, accesibilidad automatizada y reflujo a 320 px en los
  proyectos definidos de Playwright. Confirmar ejecución en CI tras la subida.

## Resultado local, 26/12/2026

- `npm run check`: correcto (lint, formato, tipos, 11 pruebas y compilación).
- `npm run test:coverage`: 97,18 % líneas; 93,93 % ramas (módulos medidos).
- E2E: intento Chromium/escritorio y móvil bloqueado al arrancar el navegador:
  el ejecutable interno de Chromium no está instalado. No se verificó la app
  en navegador local. GitHub Actions debe ejecutar todos los proyectos.
- No se añaden dependencias ni se cambia el workflow.

## Validación en GitHub, 26/12/2026

La etapa 5.2 se verificó en la [ejecución 52018797664](https://github.com/JCotesweb/playlist-forge/actions/runs/52018797664): 11 pruebas unitarias/integración y 12 E2E superadas, incluido axe-core. José aprobó el paso a 5.3.

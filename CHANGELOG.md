# Cambios

## 0.5.0 (en preparación)

### Etapa 5.10 — identidad y ayuda

- Logotipo vectorial propio adaptado a ambos temas y favicon.
- Inter y Barlow Condensed locales con licencias OFL.
- Ayuda y aviso de tratamiento de datos bilingües, accesibles sin abandonar el borrador.
- Documentación actualizada tras la validación real de Spotify.

### Etapa 5.9 — creación pública local

- Configuración de nombre, descripción opcional y confirmación de canciones omitidas.
- Creación pública no colaborativa, escritura por lotes de hasta 100 y verificación de propiedad, orden y duplicados.
- Resultados comprobados, parciales, conflictivos o inciertos; reanudación explícita de rechazos verificados, sin repetir escrituras dudosas.
- Tras la prueba real fallida de privacidad automática, José aprueba eliminar la opción privada y sus permisos. Solo se solicita playlist-modify-public; se elimina la comprobación de visibilidad como requisito de inserción y todo cambio de visibilidad.
- Sin dependencias nuevas ni integración pública activa.

## 0.4.0

### Etapa 5.8 — búsqueda y coincidencias locales

- Búsqueda explícita, secuencial y cancelable del catálogo de Spotify Personal.
- Ponderación determinista, revisión manual y exclusión confirmada; originales intactos.
- Control de cuotas, validación de respuestas y resultados efímeros sin exportación de metadatos.
- Sin nuevas dependencias y sin escribir playlists.

### Etapa 5.7 — conexión local

- Authorization Code con PKCE S256, state y retorno temporal de borrador.
- Gestión de tokens exclusivamente en memoria, caducidad, renovación y desconexión.
- Comprobación de acceso a /me y tratamiento de permisos, errores y cuotas.
- OAuth bloqueado en compilación de producción. Sin búsqueda ni escritura de playlists.

## 0.3.0 (en preparación)

### Etapa 5.6

- Catálogos de traducción español e inglés con i18next y react-i18next.
- Idioma automático según navegador y tema claro, oscuro o sistema.
- Persistencia exclusiva de las preferencias de idioma y tema, sin almacenar canciones.
- Traducción de errores, confirmaciones, estados y etiquetas de accesibilidad.

### Etapa 5.5

- Selección de destino y exportación local a CSV, TXT y portapapeles.
- Escape de posibles fórmulas CSV y alternativa de copia manual.
- Enlaces de búsqueda manual de canciones en Spotify, sin llamadas a API.
- Confirmación antes de iniciar una nueva lista; conservación del borrador mientras se exporta.

### Etapa 5.4

- Importación CSV/TSV local con Papa Parse, previsualización y validación por registro.
- Soporte UTF-8 y UTF-16 con BOM, límite de 1 MB y 1.000 canciones.
- Plantilla descargable y confirmación de sustitución del borrador existente.

## 0.2.0

- Editor de canciones con altas, cambios, ordenación y borrado confirmado.
- Detección conservadora de duplicados con selección explícita.
- Protección del borrador al reimportar y aviso al salir cuando el navegador lo permita.

### Etapa 5.2

- Importación local de texto, validación por línea, límite de 1.000 canciones.
- Revisión provisional con conservación del borrador y avisos de ambigüedad.
- Pruebas de importación, navegación y accesibilidad automatizada.

## 0.1.0 (en preparación)

- Configuración inicial React, TypeScript, Vite y npm Workspaces.
- Pantalla mínima y tokens CSS; pruebas de arranque y configuración de calidad.
- Sin integraciones activas.

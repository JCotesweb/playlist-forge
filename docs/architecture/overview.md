# Arquitectura base

Monorepo npm Workspaces, frontend React/TypeScript/Vite, estilos CSS propios y GitHub Pages como alojamiento previsto.
El prefijo de producción propuesto es /playlist-forge/. El backend Worker se añadirá exclusivamente si se autoriza Setlist.fm; no se crea ni despliega en 5.1.
Los módulos importer y editor se implementan en las etapas 5.2 y 5.3. El dominio define Track y PlaylistDraft; app/draftReducer coordina las transiciones sin mutar el borrador. El importador y el editor tienen servicios puros y componentes de presentación independientes. Los futuros módulos spotify y help se incorporarán en sus etapas; setlist queda condicionado. El diseño visual definitivo sigue pendiente.

La etapa 5.4 añade el servicio CSV con Papa Parse (versión fijada en el lockfile), decodificación local estricta y previsualización. El reducer registra el identificador de la importación CSV aceptada para conservar ediciones al retroceder; las lecturas asíncronas se descartan si el archivo se sustituye o retira.

La etapa 5.5 incorpora exporter: exportService produce datos puros y enlaces manuales; browserExport encapsula descargas y Clipboard API; Destination y ExportPanel completan el flujo público. El reducer protege cada transición y el reinicio explícito. No se crean playlists, no se realizan peticiones a API y no se añaden dependencias.

La etapa 5.6 incorpora i18n (catálogos ES/EN integrados en el bundle con i18next/react-i18next) y preferences (validación y persistencia de idioma y tema, selectores provisionales en cabecera). El idioma automático sigue las preferencias del navegador con alternativa EN y actualiza document.documentElement.lang. El tema sistema utiliza CSS prefers-color-scheme; los temas explícitos tienen prioridad. Los estados de borrador, errores y confirmaciones mantienen códigos y datos, no traducciones. Solo se almacena el objeto con las dos preferencias, nunca canciones ni credenciales.

La etapa 5.7 añade auth: pkce genera autorización local, oauthReturn valida y consume una transacción de un solo uso, spotifyAuth mantiene tokens en campos privados en memoria, y browserAuth inicia el retorno antes de React. La URI real de desarrollo es http://127.0.0.1:5173/playlist-forge/ por el base de Vite. OAuth solo se permite en modo DEV con esa URI exacta y Client ID local; el origen de producción sigue bloqueado por la revisión de seguridad. La verificación usa GET /me y no escribe listas.

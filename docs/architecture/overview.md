# Arquitectura base

Monorepo npm Workspaces, frontend React/TypeScript/Vite, estilos CSS propios y GitHub Pages como alojamiento previsto.
El prefijo de producción propuesto es /playlist-forge/. El backend Worker se añadirá exclusivamente si se autoriza Setlist.fm; no se crea ni despliega en 5.1.
Los módulos importer y editor se implementan en las etapas 5.2 y 5.3. El dominio define Track y PlaylistDraft; app/draftReducer coordina las transiciones sin mutar el borrador. El importador y el editor tienen servicios puros y componentes de presentación independientes. Los futuros módulos auth, spotify, preferences y help se incorporarán en sus etapas; setlist queda condicionado. El diseño visual definitivo y los idiomas siguen pendientes.

La etapa 5.4 añade el servicio CSV con Papa Parse (versión fijada en el lockfile), decodificación local estricta y previsualización. El reducer registra el identificador de la importación CSV aceptada para conservar ediciones al retroceder; las lecturas asíncronas se descartan si el archivo se sustituye o retira.

La etapa 5.5 incorpora exporter: exportService produce datos puros y enlaces manuales; browserExport encapsula descargas y Clipboard API; Destination y ExportPanel completan el flujo público. El reducer protege cada transición y el reinicio explícito. No se crean playlists, no se realizan peticiones a API y no se añaden dependencias.

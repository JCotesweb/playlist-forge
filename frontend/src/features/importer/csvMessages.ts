import { MAX_TRACKS } from "../../domain/track";
import type { CsvIssue } from "./csvImportService";

export function csvIssueText(issue: CsvIssue): string {
  switch (issue.code) {
    case "empty":
      return "El archivo no contiene canciones.";
    case "too-many":
      return `El archivo supera el límite de ${MAX_TRACKS} canciones.`;
    case "too-large":
      return "El archivo supera el límite de 1 MB.";
    case "encoding":
      return "No se puede leer la codificación. Guarda el archivo como UTF-8 o UTF-16 con BOM.";
    case "read":
      return "No se pudo leer el archivo. Selecciónalo de nuevo.";
    case "missing-header":
      return "El primer registro debe contener las cabeceras.";
    case "missing-title-header":
      return 'Falta la cabecera obligatoria "title".';
    case "unknown-header":
      return `Cabecera, columna ${issue.column}: solo se admiten artist, title, album y version.`;
    case "duplicate-header":
      return `Cabecera, columna ${issue.column}: nombre de columna repetido.`;
    case "missing-title":
      return `Registro ${issue.row}: falta el título de la canción.`;
    case "column-count":
      return `Registro ${issue.row}: el número de campos no coincide con la cabecera.`;
    case "syntax":
      return `Registro ${issue.row}: formato CSV o comillas incorrectas.`;
  }
}

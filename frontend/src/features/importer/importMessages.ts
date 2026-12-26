import { MAX_TRACKS } from "../../domain/track";
import type { ImportIssue } from "./textImportService";

export const issueText = (issue: ImportIssue): string => {
  switch (issue.code) {
    case "empty":
      return "Introduce al menos una canción.";
    case "too-many":
      return `El máximo es de ${MAX_TRACKS} canciones por lista. Reduce el texto antes de continuar.`;
    case "missing-title":
      return `Línea ${issue.row}: falta el título de la canción.`;
    case "missing-artist":
      return `Línea ${issue.row}: no se ha indicado el artista.`;
    case "ambiguous-separator":
      return `Línea ${issue.row}: hay varios separadores. Comprueba el artista y el título.`;
  }
};

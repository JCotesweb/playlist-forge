import { MAX_TRACKS } from "../../domain/track";
import type { CsvIssue } from "./csvImportService";

import type { TFunction } from "i18next";
export function csvIssueText(issue: CsvIssue, t: TFunction): string {
  switch (issue.code) {
    case "empty":
      return t("csvIssue_empty");
    case "too-many":
      return t("csvIssue_too-many", { max: MAX_TRACKS });
    case "too-large":
      return t("csvIssue_too-large");
    case "encoding":
      return t("csvIssue_encoding");
    case "read":
      return t("csvIssue_read");
    case "missing-header":
      return t("csvIssue_missing-header");
    case "missing-title-header":
      return t("csvIssue_missing-title-header");
    case "unknown-header":
      return t("csvIssue_unknown-header", { column: issue.column });
    case "duplicate-header":
      return t("csvIssue_duplicate-header", { column: issue.column });
    case "missing-title":
      return t("csvIssue_missing-title", { row: issue.row });
    case "column-count":
      return t("csvIssue_column-count", { row: issue.row });
    case "syntax":
      return t("csvIssue_syntax", { row: issue.row });
  }
}

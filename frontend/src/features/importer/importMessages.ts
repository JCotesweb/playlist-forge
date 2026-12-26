import { MAX_TRACKS } from "../../domain/track";
import type { ImportIssue } from "./textImportService";

import type { TFunction } from "i18next";
export function issueText(issue: ImportIssue, t: TFunction): string {
  switch (issue.code) {
    case "empty":
      return t("textIssue_empty");
    case "too-many":
      return t("textIssue_too-many", { max: MAX_TRACKS });
    case "missing-title":
      return t("textIssue_missing-title", { row: issue.row });
    case "missing-artist":
      return t("textIssue_missing-artist", { row: issue.row });
    case "ambiguous-separator":
      return t("textIssue_ambiguous-separator", { row: issue.row });
  }
}

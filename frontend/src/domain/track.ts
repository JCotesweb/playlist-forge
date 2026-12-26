/** A user-provided track, never a provider search result. */
export interface Track {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  version?: string;
  source: "text" | "csv" | "manual";
  originalText?: string;
  sourceRow?: number;
}

export const MAX_TRACKS = 1000;

export interface PlaylistDraft {
  id: string;
  name: string;
  description?: string;
  visibility: "private" | "public";
  tracks: Track[];
  currentStep: "import" | "review" | "destination" | "finish";
  revision: number;
}

export interface SnapshotSeasonMeta {
  lastRound: number;
  takenAt: string;
}

export interface SnapshotFile {
  season: number;
  lastRound: number;
  takenAt: string;
  seasons?: Record<string, SnapshotSeasonMeta>;
  entries: Record<string, unknown>;
}

export interface SnapshotUpdate {
  season: number;
  lastRound: number;
  takenAt: string;
  entries: Record<string, unknown>;
}

export function seasonIndex(snapshot: SnapshotFile | null): Record<string, SnapshotSeasonMeta>;
export function mergeSnapshot(
  previous: SnapshotFile | null,
  update: SnapshotUpdate,
): Required<SnapshotFile>;

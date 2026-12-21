import type { ImageMarker, MediaDraft } from "@life-palette/ui";
import { readImageMarkers, sameImageMarkers } from "./image-markers.ts";

type MarkedFile = [uid: string, markers: ImageMarker[]];

interface UploadedMediaDraft {
  fileSecUids: string[];
  imageMarkers: Record<string, ImageMarker[]>;
}

export interface PendingPhotoMarkers {
  conflicts: string[];
  pending: MarkedFile[];
}

export function preparePhotoWallMarkers(
  draft: MediaDraft,
  uploaded: UploadedMediaDraft
): PendingPhotoMarkers {
  const submitted = new Map<string, ImageMarker[]>();
  const conflicts = new Set<string>();
  for (const [index, item] of draft.items.entries()) {
    const uid = uploaded.fileSecUids[index];
    const markers = draft.markers[item.id];
    if (!(uid && markers?.length)) {
      continue;
    }

    const normalized = markers.map((point) => ({
      ...point,
      label: point.label.trim(),
    }));
    const previous = submitted.get(uid);
    if (previous && !sameImageMarkers(previous, normalized)) {
      conflicts.add(uid);
    }
    submitted.set(uid, normalized);
  }
  return {
    conflicts: [...conflicts],
    pending: Object.entries(uploaded.imageMarkers).filter(
      ([uid]) => !conflicts.has(uid)
    ),
  };
}

export async function savePhotoWallMarkers(
  batch: PendingPhotoMarkers,
  read: (uid: string) => Promise<unknown>,
  write: (uid: string, markers: ImageMarker[]) => Promise<unknown>
): Promise<PendingPhotoMarkers> {
  const pending: MarkedFile[] = [];
  const conflicts = [...batch.conflicts];

  // Cap concurrent requests on a large annotation batch.
  for (let index = 0; index < batch.pending.length; index += 4) {
    // biome-ignore lint/performance/noAwaitInLoops: Limit concurrent marker writes to one chunk.
    await Promise.all(
      batch.pending.slice(index, index + 4).map(async (entry) => {
        const [uid, markers] = entry;
        try {
          const rawExisting = await read(uid);
          const existing = readImageMarkers(rawExisting) ?? [];
          // Never overwrite marks on an existing/deduplicated photo.
          if (
            existing.length ||
            (Array.isArray(rawExisting) && rawExisting.length > 0)
          ) {
            if (!sameImageMarkers(existing, markers)) {
              conflicts.push(uid);
            }
            return;
          }
          await write(uid, markers);
        } catch {
          pending.push(entry);
        }
      })
    );
  }

  return { pending, conflicts };
}

import type {
  ComposerMediaItem,
  MediaDraft,
  MediaPreparationStatus,
  PreparedMediaUpload,
} from "@life-palette/ui";
import type { Dispatch, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { http } from "@/services/http";
import { readImageMarkers, sameImageMarkers } from "@/utils/image-markers";
import { readPhotoLocation } from "@/utils/photo-location";

type ExistingItem = Extract<ComposerMediaItem, { type: "existing" }>;
export interface PhotoMatch {
  blurhash?: string | null;
  image_markers?: unknown;
  is_private: boolean;
  lat?: number | null;
  lng?: number | null;
  name: string;
  type: string;
  uid: string;
  url: string;
}

export function existingPhotoItem(id: string, photo: PhotoMatch): ExistingItem {
  const location = readPhotoLocation(photo);
  return {
    id,
    type: "existing",
    data: {
      sec_uid: photo.uid,
      name: photo.name,
      type: photo.type,
      url: photo.url,
      blurhash: photo.blurhash ?? undefined,
      isPrivate: photo.is_private,
      ...(location ? { lat: location.lat, lng: location.lng } : {}),
    },
  };
}

export function existingPhotoDraft(id: string, photo: PhotoMatch): MediaDraft {
  return {
    items: [existingPhotoItem(id, photo)],
    markers: { [id]: readImageMarkers(photo.image_markers) ?? [] },
  };
}

async function lookup(file: File, checksum: string, signal: AbortSignal) {
  const { result } = await http.post<{ existing_file: PhotoMatch | null }>(
    "/uploads",
    { check_only: true, file_name: file.name, size: file.size, checksum },
    { signal, cache: "no-store" }
  );
  if (!(result && "existing_file" in result)) {
    throw new Error("Missing file match result");
  }
  const photo = result.existing_file;
  if (
    photo !== null &&
    (!(photo?.uid && photo.url && photo.type.startsWith("image/")) ||
      typeof photo.is_private !== "boolean")
  ) {
    throw new Error("Invalid photo match result");
  }
  return photo;
}

async function findPhoto(
  file: File,
  prepared: PreparedMediaUpload | undefined,
  signal: AbortSignal
) {
  if (prepared) {
    const match = await lookup(
      prepared.file,
      prepared.metadata.basic.md5,
      signal
    );
    if (match || prepared.file === file) {
      return match;
    }
  }
  signal.throwIfAborted();
  const { hashBlob } = await import("@life-palette/media");
  const checksum = await hashBlob(file);
  signal.throwIfAborted();
  if (
    prepared?.file.size === file.size &&
    prepared.metadata.basic.md5 === checksum
  ) {
    return null;
  }
  return lookup(file, checksum, signal);
}

export function getExistingPhotoPatch(
  item: ExistingItem,
  baseline: PhotoMatch,
  draft: MediaDraft
) {
  const payload: Record<string, unknown> = {};
  if (
    typeof item.data.isPrivate === "boolean" &&
    item.data.isPrivate !== baseline.is_private
  ) {
    payload.is_private = item.data.isPrivate;
  }
  const location = readPhotoLocation(item.data);
  if (
    location &&
    (location.lat !== baseline.lat || location.lng !== baseline.lng)
  ) {
    payload.lat = location.lat;
    payload.lng = location.lng;
    payload.clear_fields = [
      "country",
      "country_code",
      "province",
      "city",
      "district",
      "address",
      "altitude",
    ];
  }
  const next = (draft.markers[item.id] ?? []).map((marker) => ({
    ...marker,
    label: marker.label.trim(),
  }));
  if (!sameImageMarkers(readImageMarkers(baseline.image_markers) ?? [], next)) {
    payload.image_markers = next;
  }
  return payload;
}

export function usePhotoWallExisting(
  open: boolean,
  draft: MediaDraft,
  setDraft: Dispatch<SetStateAction<MediaDraft>>,
  statuses: ReadonlyMap<File, MediaPreparationStatus>,
  getPrepared: (
    file: File
  ) => Promise<PreparedMediaUpload | undefined> | undefined
) {
  const baselines = useRef(new Map<string, PhotoMatch>());
  const started = useRef(new Set<string>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const scope = useRef<AbortController | null>(null);
  const [results, setResults] = useState<
    ReadonlyMap<string, "done" | "failed">
  >(new Map());
  const reset = useCallback(() => {
    scope.current?.abort();
    scope.current = null;
    started.current.clear();
    baselines.current.clear();
    queue.current = Promise.resolve();
    setResults(new Map());
  }, []);
  useEffect(() => () => scope.current?.abort(), []);

  useEffect(() => {
    if (!(open && draft.items.length)) {
      return;
    }
    if (!scope.current || scope.current.signal.aborted) {
      if (scope.current?.signal.aborted) {
        started.current.clear();
      }
      scope.current = new AbortController();
    }
    const { signal } = scope.current;
    for (const item of draft.items) {
      if (item.type !== "new" || !item.data.file.type.startsWith("image/")) {
        continue;
      }
      const {
        id,
        data: { file },
      } = item;
      if (
        started.current.has(id) ||
        results.has(id) ||
        statuses.get(file) !== "settled"
      ) {
        continue;
      }
      started.current.add(id);
      // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Keep cancellation and current-file guards together inside the lookup queue.
      queue.current = queue.current.then(async () => {
        if (signal.aborted) {
          return;
        }
        try {
          const photo = await findPhoto(file, await getPrepared(file), signal);
          if (signal.aborted) {
            return;
          }
          if (photo) {
            baselines.current.set(id, photo);
            setDraft((current) => {
              if (
                !current.items.some(
                  (active) =>
                    active.id === id &&
                    active.type === "new" &&
                    active.data.file === file
                )
              ) {
                return current;
              }
              const old = current.items.some(
                (active) =>
                  active.type === "existing" &&
                  active.data.sec_uid === photo.uid
              );
              if (old) {
                const markers = { ...current.markers };
                delete markers[id];
                return {
                  items: current.items.filter((active) => active.id !== id),
                  markers,
                };
              }
              return {
                items: current.items.map((active) =>
                  active.id === id ? existingPhotoItem(id, photo) : active
                ),
                markers: {
                  ...current.markers,
                  [id]: readImageMarkers(photo.image_markers) ?? [],
                },
              };
            });
          }
          setResults((previous) => new Map(previous).set(id, "done"));
        } catch {
          if (!signal.aborted) {
            setResults((previous) => new Map(previous).set(id, "failed"));
          }
        }
      });
    }
  }, [open, draft.items, setDraft, statuses, results, getPrepared]);

  const { previewStatuses, checking, failed } = useMemo(() => {
    const nextStatuses = new Map(statuses);
    let isChecking = false;
    let hasFailed = false;
    for (const item of draft.items) {
      if (item.type !== "new" || !item.data.file.type.startsWith("image/")) {
        continue;
      }
      const result = results.get(item.id);
      if (result === "failed") {
        hasFailed = true;
      }
      if (!result) {
        isChecking = true;
        if (nextStatuses.get(item.data.file) === "settled") {
          nextStatuses.set(item.data.file, "processing");
        }
      }
    }
    return {
      previewStatuses: nextStatuses,
      checking: isChecking,
      failed: hasFailed,
    };
  }, [draft.items, results, statuses]);

  const retry = useCallback(() => {
    setResults((previous) => {
      const next = new Map(previous);
      for (const [id, status] of previous) {
        if (status === "failed") {
          started.current.delete(id);
          next.delete(id);
        }
      }
      return next;
    });
  }, []);

  return { baselines, checking, failed, previewStatuses, reset, retry };
}

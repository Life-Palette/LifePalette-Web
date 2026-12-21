import type {
  ComposerMediaItem,
  ImageMarker,
  MediaDraft,
  MediaLocation,
} from "@life-palette/ui";
import { getMediaKind, getMediaLocation } from "@life-palette/ui";
import type { Post } from "@/types";
import { sameImageMarkers } from "./image-markers.ts";

export function createTopicMediaDraft(topic: Post): MediaDraft {
  const images = (topic.images ?? []).filter(
    (image) => image.showInTopic !== false
  );
  return {
    items: images.map((image) => ({
      data: image,
      id: image.sec_uid,
      type: "existing",
    })),
    markers: Object.fromEntries(
      images
        .filter((image) => image.imageMarkers?.length)
        .map((image) => [
          image.sec_uid,
          image.imageMarkers?.map((marker) => ({ ...marker })) ?? [],
        ])
    ),
  };
}

export function sameOrder(oldValues: string[], newValues: string[]): boolean {
  return (
    oldValues.length === newValues.length &&
    oldValues.every((value, index) => value === newValues[index])
  );
}

export function mergeTopicFileOrder(
  topic: Post,
  visibleUids: string[]
): string[] {
  const merged: string[] = [];
  let visibleIndex = 0;
  // Editable photos fill the original visible slots. Keep trip-only attachments.
  for (const image of topic.images ?? []) {
    if (image.showInTopic === false) {
      merged.push(image.sec_uid);
    } else if (visibleIndex < visibleUids.length) {
      merged.push(visibleUids[visibleIndex]);
      visibleIndex += 1;
    }
  }
  return merged.concat(visibleUids.slice(visibleIndex));
}

export function getEditedMarkerItems(
  topic: Post | undefined,
  draft: MediaDraft
): ComposerMediaItem[] {
  const existing = new Map(
    topic?.images?.map((image) => [image.sec_uid, image.imageMarkers ?? []])
  );
  return draft.items.filter((item) => {
    const current = draft.markers[item.id] ?? [];
    return item.type === "new"
      ? current.length > 0
      : !sameImageMarkers(existing.get(item.data.sec_uid) ?? [], current);
  });
}

export function getChangedImageMarkers(
  draft: MediaDraft,
  editedItems: ComposerMediaItem[],
  uploadedMarkers: Record<string, ImageMarker[]>
): Record<string, ImageMarker[]> {
  const changes = { ...uploadedMarkers };
  const editedIds = new Set(editedItems.map((item) => item.id));
  for (const item of draft.items) {
    if (item.type !== "existing") {
      continue;
    }
    const uid = item.data.sec_uid;
    if (!editedIds.has(item.id)) {
      delete changes[uid];
    } else if (!changes[uid]) {
      // Removing the final marker must be an explicit empty array, not omission.
      changes[uid] = [];
    }
  }
  return changes;
}

/** Compare against the file's saved coordinates returned by the topic API. */
export function getChangedImageLocations(
  topic: Post,
  draft: MediaDraft
): Record<string, MediaLocation> {
  const previous = new Map(
    topic.images?.map((image) => [image.sec_uid, getMediaLocation(image)])
  );
  const changes = new Map<string, MediaLocation>();

  for (const item of draft.items) {
    // Newly uploaded media already gets the location through the upload flow.
    if (item.type !== "existing" || getMediaKind(item.data.type) !== "image") {
      continue;
    }

    const uid = item.data.sec_uid;
    if (!previous.has(uid)) {
      continue;
    }

    const after = getMediaLocation(item.data);
    const before = previous.get(uid);
    if (after && (after.lat !== before?.lat || after.lng !== before?.lng)) {
      changes.set(uid, after);
    }
  }

  return Object.fromEntries(changes);
}

import type { PreparedMediaUpload } from "@life-palette/ui";
import { prepareMediaUpload } from "@life-palette/ui";
import type {
  UploadedFile as ApiUploadedFile,
  UploadProgress as ApiUploadProgress,
} from "@life-palette/uploader/web";
import {
  createUploader,
  detectLivePhotoPairs,
} from "@life-palette/uploader/web";
import { config } from "@/config/env";
import { filesApi } from "@/services/api";
import type { UploadLocation } from "@/utils/upload/location";
import { isValidUploadLocation } from "@/utils/upload/location";

export { type PreparedMediaUpload, prepareMediaUpload } from "@life-palette/ui";

export const uploader = createUploader({
  apiBaseUrl: config.API_BASE_URL,
  getToken: () => localStorage.getItem("auth_token"),
});

export interface UploadedFile extends ApiUploadedFile {
  blurhash?: string | null;
  height?: number | null;
  width?: number | null;
}

export type UploadStage =
  ApiUploadProgress["stage"] | "compress" | "analyze" | "complete";
export interface UploadProgress {
  percent: number;
  stage: UploadStage;
}

export interface MediaUploadOptions {
  compress?: boolean;
  isPrivate?: boolean;
  location?: UploadLocation;
  maxSizeMB?: number;
  onProgress?: (progress: UploadProgress) => void;
  prepared?: PreparedMediaUpload;
}

export const DEFAULT_UPLOAD_OPTIONS = {
  compress: true,
  isPrivate: false,
  maxSizeMB: 1,
} as const;

export async function uploadMedia(
  file: File,
  options: MediaUploadOptions = {}
): Promise<UploadedFile> {
  const cached = options.prepared;
  const prepared =
    cached?.source === file &&
    cached.compress === !!options.compress &&
    cached.maxSizeMB === options.maxSizeMB
      ? cached
      : await prepareMediaUpload(file, options);
  const processed = prepared.file;
  // Draft coordinates can change after preparation; never mutate the cached analysis.
  const metadata = { ...prepared.metadata };
  if (isValidUploadLocation(options.location)) {
    const location = { lat: options.location.lat, lng: options.location.lng };
    if (metadata.image) {
      metadata.image = {
        ...metadata.image,
        exif: { ...metadata.image.exif, ...location },
      };
    } else if (metadata.video) {
      metadata.video = {
        ...metadata.video,
        exif: { ...metadata.video.exif, ...location },
      };
    }
  }
  const ranges = {
    completing: [90, 10],
    initializing: [30, 10],
    md5: [30, 0],
    uploading: [40, 50],
  } as const;
  return uploader.upload(processed, {
    checksum: metadata.basic.md5,
    isPrivate: options.isPrivate ?? false,
    metadata,
    onProgress: ({ percent, stage }) => {
      const [start, weight] = ranges[stage];
      options.onProgress?.({
        percent: Math.round(start + (percent / 100) * weight),
        stage,
      });
    },
  });
}

export async function linkLivePhotoPairs(files: UploadedFile[]) {
  for (const { image, video } of detectLivePhotoPairs(files)) {
    // biome-ignore lint/performance/noAwaitInLoops: link each pair after both files are persisted
    await filesApi.update(image.uid, { live_photo_video_sec_uid: video.uid });
  }
}

export { detectLivePhotoPairs } from "@life-palette/uploader/web";

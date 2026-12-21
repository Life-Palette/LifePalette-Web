import type { MediaDraft, PreparedMedia } from "@life-palette/ui";
import {
  MediaComposer,
  uploadMediaDraft,
  usePrepareMediaImages,
} from "@life-palette/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { config } from "@/config/env";
import { queryKeys } from "@/constants/query-keys";
import { useFileUpload } from "@/hooks/use-file-upload";
import type { PhotoMatch } from "@/hooks/use-photo-wall-existing";
import {
  existingPhotoDraft,
  getExistingPhotoPatch,
  usePhotoWallExisting,
} from "@/hooks/use-photo-wall-existing";
import { filesApi } from "@/services/api";
import {
  DEFAULT_UPLOAD_OPTIONS,
  detectLivePhotoPairs,
} from "@/services/upload";
import type { PendingPhotoMarkers } from "@/utils/photo-wall-markers";
import {
  preparePhotoWallMarkers,
  savePhotoWallMarkers,
} from "@/utils/photo-wall-markers";
import { extractGPSFromImage } from "@/utils/upload/gps-extractor";

interface PhotoWallUploaderProps {
  editPhotoUid?: string;
  onOpenChange: (open: boolean) => void;
  onUploadSuccess?: () => void;
  open: boolean;
}

const emptyDraft: MediaDraft = { items: [], markers: {} };
const photoWallUploadOptions = { ...DEFAULT_UPLOAD_OPTIONS, isPrivate: true };

function preparePhotoWallFiles(files: File[]): PreparedMedia[] {
  const companions = new Map(
    detectLivePhotoPairs(files).map(({ image, video }) => [image, video])
  );
  const pairedVideos = new Set(companions.values());
  return files
    .filter((file) => !pairedVideos.has(file))
    .map((file) => {
      const videoFile = companions.get(file);
      return videoFile ? { file, videoFile } : { file };
    });
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Keep the upload and edit dialog states in one view.
export default function PhotoWallUploader({
  editPhotoUid,
  open,
  onOpenChange,
  onUploadSuccess,
}: PhotoWallUploaderProps) {
  const [draft, setDraft] = useState<MediaDraft>(emptyDraft);
  const [partialMarkers, setPartialMarkers] =
    useState<PendingPhotoMarkers | null>(null);
  const [saving, setSaving] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const submitLock = useRef(false);
  const queryClient = useQueryClient();
  const { uploadState, uploadMultipleFiles, resetState } = useFileUpload();
  const {
    getPrepared,
    preparationStatuses,
    previewBlurHashes,
    previewThumbnails,
  } = usePrepareMediaImages(draft.items, photoWallUploadOptions);
  const {
    baselines,
    checking,
    failed,
    previewStatuses,
    reset: resetLookup,
    retry,
  } = usePhotoWallExisting(
    open,
    draft,
    setDraft,
    preparationStatuses,
    getPrepared
  );
  const newCount = draft.items.filter((item) => item.type === "new").length;
  const hasExisting = newCount !== draft.items.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: detailAttempt explicitly retries the file lookup.
  useEffect(() => {
    if (!(open && editPhotoUid)) {
      return;
    }
    const controller = new AbortController();
    setDetailError(false);
    void filesApi
      .getBySecUid<PhotoMatch>(editPhotoUid, "all", {
        cache: "no-store",
        signal: controller.signal,
      })
      .then(({ result: file }) => {
        if (controller.signal.aborted) {
          return;
        }
        if (
          !file ||
          file.uid !== editPhotoUid ||
          !file.url ||
          typeof file.is_private !== "boolean"
        ) {
          throw new Error("Missing file details");
        }
        baselines.current.set(editPhotoUid, file);
        setDraft(existingPhotoDraft(editPhotoUid, file));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDetailError(true);
        }
      });
    return () => controller.abort();
  }, [open, editPhotoUid, baselines, detailAttempt]);

  const handleReset = useCallback(() => {
    setDraft(emptyDraft);
    setPartialMarkers(null);
    resetLookup();
    resetState();
  }, [resetLookup, resetState]);

  const handleClose = useCallback(() => {
    // biome-ignore lint/suspicious/noUnnecessaryConditions: The mutable ref is shared by independent event handlers.
    if (submitLock.current || uploadState.isUploading || partialMarkers) {
      return;
    }
    handleReset();
    onOpenChange(false);
  }, [uploadState.isUploading, handleReset, onOpenChange, partialMarkers]);

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Retain the single submission lock and the existing partial-save recovery.
  const handleUpload = useCallback(async () => {
    // biome-ignore lint/suspicious/noUnnecessaryConditions: The mutable ref is shared by independent event handlers.
    if (submitLock.current || draft.items.length === 0 || checking || failed) {
      return;
    }
    if (
      !partialMarkers &&
      draft.items.some((item) =>
        draft.markers[item.id]?.some((marker) => !marker.label.trim())
      )
    ) {
      toast.error("请填写图片标记名称");
      return;
    }
    submitLock.current = true;
    setSaving(true);
    let batch = partialMarkers;
    try {
      if (!batch) {
        for (const item of draft.items) {
          if (item.type !== "existing") {
            continue;
          }
          const baseline = baselines.current.get(item.id);
          if (!baseline) {
            throw new Error("无法确认原照片的资料");
          }
          const patch = getExistingPhotoPatch(item, baseline, draft);
          if (!Object.keys(patch).length) {
            continue;
          }
          // biome-ignore lint/performance/noAwaitInLoops: Persist each edited photo before moving to the next so partial retries are accurate.
          await filesApi.update(item.data.sec_uid, patch);
          baselines.current.set(item.id, { ...baseline, ...patch });
          void queryClient.invalidateQueries({
            queryKey: queryKeys.topics.all,
          });
          void queryClient.invalidateQueries({ queryKey: queryKeys.files.all });
        }
        const newDraft = {
          ...draft,
          items: draft.items.filter((item) => item.type === "new"),
        };
        const uploaded = await uploadMediaDraft(
          newDraft,
          (files, locations, visibility) =>
            uploadMultipleFiles(
              files,
              photoWallUploadOptions,
              locations.size ? new Map(locations) : undefined,
              getPrepared,
              visibility
            )
        );
        batch = preparePhotoWallMarkers(newDraft, uploaded);
      }

      const result = await savePhotoWallMarkers(
        batch,
        async (uid) => {
          const { result: photo } = await filesApi.getBySecUid<{
            image_markers?: unknown;
          }>(uid, "all", { cache: "no-store" });
          if (!photo) {
            throw new Error("无法读取照片标记");
          }
          return photo.image_markers;
        },
        (uid, image_markers) => filesApi.update(uid, { image_markers })
      );
      if (result.pending.length || result.conflicts.length) {
        setPartialMarkers(result);
        toast.error("照片已上传，部分图片标记未保存");
        return;
      }

      toast.success(hasExisting ? "照片资料已保存" : "上传成功");
      handleReset();
      onOpenChange(false);
      onUploadSuccess?.();
    } catch (error) {
      if (batch) {
        setPartialMarkers(batch);
      }
      let failureTitle = editPhotoUid ? "保存失败" : "上传失败";
      if (batch) {
        failureTitle = "照片已上传，但标记保存失败";
      }
      toast.error(failureTitle, {
        description: error instanceof Error ? error.message : "请稍后重试",
      });
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }, [
    baselines,
    checking,
    draft,
    editPhotoUid,
    failed,
    getPrepared,
    hasExisting,
    handleReset,
    onOpenChange,
    onUploadSuccess,
    partialMarkers,
    queryClient,
    uploadMultipleFiles,
  ]);

  const handleDiscardUnsavedMarkers = () => {
    // biome-ignore lint/suspicious/noUnnecessaryConditions: The mutable ref is shared by independent event handlers.
    if (submitLock.current) {
      return;
    }
    handleReset();
    onOpenChange(false);
    onUploadSuccess?.();
  };

  const isBusy = uploadState.isUploading || saving;
  let buttonLabel = `上传 ${newCount} 个`;
  if (hasExisting) {
    buttonLabel = newCount ? "上传并保存" : "保存修改";
  }

  let submitLabel = buttonLabel;
  if (partialMarkers) {
    submitLabel = "重试保存标记";
  }
  if (saving) {
    submitLabel = "正在保存...";
  }
  if (uploadState.isUploading) {
    submitLabel = "上传中...";
  }

  return (
    <Dialog onOpenChange={(next) => !next && handleClose()} open={open}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl"
        showCloseButton={!(isBusy || partialMarkers)}
      >
        <DialogHeader className="pr-10">
          <DialogTitle>
            {editPhotoUid ? "编辑照片" : "上传到照片墙"}
          </DialogTitle>
        </DialogHeader>

        {editPhotoUid && !draft.items.length ? (
          <div className="text-muted-foreground grid min-h-40 place-items-center text-sm">
            {detailError ? (
              <div className="flex items-center gap-3" role="alert">
                <span>照片资料加载失败</span>
                <Button
                  onClick={() => setDetailAttempt((count) => count + 1)}
                  size="sm"
                  variant="outline"
                >
                  重试
                </Button>
              </div>
            ) : (
              <p role="status">正在读取照片资料…</p>
            )}
          </div>
        ) : (
          <MediaComposer
            accept="image/*,video/*"
            addLabel="添加照片或视频"
            canEditVisibility={(item) => item.type === "existing"}
            defaultIsPrivate
            disabled={isBusy || !!partialMarkers}
            mapBaseUrl={config.MAP_BASE_URL}
            mode={editPhotoUid ? "edit-single" : "upload"}
            onChange={setDraft}
            preparationStatuses={previewStatuses}
            prepareFiles={preparePhotoWallFiles}
            previewBlurHashes={previewBlurHashes}
            previewThumbnails={previewThumbnails}
            readLocation={extractGPSFromImage}
            showExistingBadge={!editPhotoUid}
            value={draft}
          />
        )}

        {!!checking && (
          <p className="sr-only" role="status">
            正在核对已上传的照片…
          </p>
        )}
        {!!failed && (
          <div
            className="text-destructive flex items-center justify-between gap-3 text-xs"
            role="alert"
          >
            <span>部分照片未能查重，请重试或移除这些照片。</span>
            <Button onClick={retry} size="sm" type="button" variant="outline">
              重新检查
            </Button>
          </div>
        )}

        {!!uploadState.isUploading && (
          <div className="space-y-2" role="status">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {uploadState.stageText}
              </span>
              <span className="font-medium">{uploadState.progress}%</span>
            </div>
            <Progress className="h-2" value={uploadState.progress} />
          </div>
        )}

        {!!uploadState.error && (
          <p
            className="bg-destructive/10 text-destructive rounded-md p-3 text-sm"
            role="alert"
          >
            {uploadState.error.message}
          </p>
        )}

        {!!partialMarkers && (
          <div
            className="bg-destructive/10 text-destructive space-y-1 rounded-md p-3 text-sm"
            role="alert"
          >
            <p>照片已上传，未保存的标记不会写入照片。</p>
            {!!partialMarkers.pending.length && (
              <p>
                {partialMarkers.pending.length} 张照片的标记保存失败，可以重试。
              </p>
            )}
            {!!partialMarkers.conflicts.length && (
              <p>
                {partialMarkers.conflicts.length}{" "}
                张重复照片存在标记冲突，没有覆盖已有标记。
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button
            disabled={isBusy}
            onClick={partialMarkers ? handleDiscardUnsavedMarkers : handleClose}
            variant="outline"
          >
            {partialMarkers ? "放弃未保存标记" : "取消"}
          </Button>
          {(!partialMarkers || partialMarkers.pending.length > 0) && (
            <Button
              disabled={
                draft.items.length === 0 || isBusy || checking || failed
              }
              onClick={handleUpload}
            >
              <Upload size={16} />
              {submitLabel}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

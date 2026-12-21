import { useCallback, useState } from "react";
import type {
  MediaUploadOptions,
  PreparedMediaUpload,
  UploadedFile,
  UploadProgress,
  UploadStage,
} from "@/services/upload";
import {
  DEFAULT_UPLOAD_OPTIONS,
  linkLivePhotoPairs,
  uploadMedia,
} from "@/services/upload";

interface UploadState {
  error: Error | null;
  isUploading: boolean;
  progress: number;
  stage: UploadStage | "";
  stageText: string;
}

const STAGE_TEXT: Record<UploadStage, string> = {
  analyze: "分析媒体信息...",
  complete: "完成...",
  completing: "保存文件...",
  compress: "压缩图片...",
  initializing: "初始化上传...",
  md5: "计算 MD5...",
  uploading: "上传中...",
};

export function useFileUpload() {
  const [uploadState, setUploadState] = useState<UploadState>({
    error: null,
    isUploading: false,
    progress: 0,
    stage: "",
    stageText: "",
  });

  const resetState = useCallback(() => {
    setUploadState({
      error: null,
      isUploading: false,
      progress: 0,
      stage: "",
      stageText: "",
    });
  }, []);

  const uploadSingleFile = useCallback(
    async (
      file: File,
      options?: MediaUploadOptions
    ): Promise<UploadedFile | null> => {
      try {
        setUploadState({
          error: null,
          isUploading: true,
          progress: 0,
          stage: "",
          stageText: "准备上传...",
        });
        const result = await uploadMedia(file, {
          ...DEFAULT_UPLOAD_OPTIONS,
          ...options,

          onProgress: (p: UploadProgress) => {
            setUploadState({
              error: null,
              isUploading: true,
              progress: p.percent,
              stage: p.stage,
              stageText: STAGE_TEXT[p.stage] || "处理中...",
            });
          },
        });
        setUploadState({
          error: null,
          isUploading: false,
          progress: 100,
          stage: "complete",
          stageText: "上传完成",
        });
        return result;
      } catch (error) {
        const err = error as Error;
        console.error("文件上传失败", err);
        setUploadState({
          error: err,
          isUploading: false,
          progress: 0,
          stage: "",
          stageText: "",
        });
        return null;
      }
    },
    []
  );

  const uploadMultipleFiles = useCallback(
    async (
      files: File[],
      options?: MediaUploadOptions,
      locationMap?: Map<File, { lat: number; lng: number }>,
      getPrepared?: (
        file: File
      ) => Promise<PreparedMediaUpload | undefined> | undefined,
      visibility?: ReadonlyMap<File, boolean>
      // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: One sequential batch owns aggregated progress and privacy verification.
    ): Promise<UploadedFile[]> => {
      if (files.length === 0) {
        return [];
      }
      let currentFileIndex = 0;
      let currentStage = "准备上传";
      let currentProgress = 0;
      try {
        setUploadState({
          error: null,
          isUploading: true,
          progress: 0,
          stage: "",
          stageText: "准备上传...",
        });
        const results: UploadedFile[] = [];
        const total = files.length;

        const reportProgress = (slot: number, p: UploadProgress) => {
          const totalProgress = ((slot + p.percent / 100) / total) * 100;
          currentProgress = Math.round(totalProgress);
          currentStage = STAGE_TEXT[p.stage];
          setUploadState({
            error: null,
            isUploading: true,
            progress: Math.round(totalProgress),
            stage: p.stage,
            stageText: `${STAGE_TEXT[p.stage]} (${slot + 1}/${total})`,
          });
        };

        for (let i = 0; i < files.length; i += 1) {
          const slot = i;
          currentFileIndex = i;
          currentStage = "准备上传";
          const fileLocation = locationMap?.get(files[i]);
          const fileVisibility = visibility?.get(files[i]);
          const pending = getPrepared?.(files[i]);
          // biome-ignore lint/performance/noAwaitInLoops: reuse the selected file's preparation before uploading it in order
          const prepared = pending ? await pending : undefined;
          const result = await uploadMedia(files[i], {
            prepared,
            ...DEFAULT_UPLOAD_OPTIONS,
            ...options,
            isPrivate:
              fileVisibility ??
              options?.isPrivate ??
              DEFAULT_UPLOAD_OPTIONS.isPrivate,
            location: fileLocation,
            onProgress: reportProgress.bind(null, slot),
          });
          // The upload API can reuse an existing file without changing its visibility.
          // Never silently pretend the requested state was applied (or modify it globally).
          if (
            fileVisibility !== undefined &&
            result.is_private !== fileVisibility
          ) {
            throw new Error(
              "\u8fd9\u4e2a\u6587\u4ef6\u7684\u5df2\u6709\u53ef\u89c1\u6027\u4e0e\u672c\u6b21\u8bbe\u7f6e\u4e0d\u540c\uff0c\u8bf7\u5728\u7167\u7247\u5899\u4e2d\u4fee\u6539\u539f\u7167\u7247\u7684\u8bbe\u7f6e"
            );
          }
          results.push(result);
        }

        // 两个文件保存完成后再按当前文件接口关联实况照片。
        currentStage = "关联实况照片";
        await linkLivePhotoPairs(results);
        setUploadState({
          error: null,
          isUploading: false,
          progress: 100,
          stage: "complete",
          stageText: "全部上传完成",
        });
        return results;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        const status =
          error instanceof Error &&
          "status" in error &&
          typeof error.status === "number"
            ? `（HTTP ${error.status}）`
            : "";
        const err = new Error(
          `第 ${currentFileIndex + 1}/${files.length} 个文件「${files[currentFileIndex].name}」在${currentStage}阶段失败${status}：${reason}`,
          { cause: error }
        );
        console.error("批量文件上传失败", err);
        setUploadState({
          error: err,
          isUploading: false,
          progress: currentProgress,
          stage: "",
          stageText: "",
        });
        throw err;
      }
    },
    []
  );

  return { resetState, uploadMultipleFiles, uploadSingleFile, uploadState };
}

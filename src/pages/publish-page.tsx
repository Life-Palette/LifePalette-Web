/* biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: this existing integration requires the current implementation */
/* biome-ignore-all lint/complexity/noForEach: this existing integration requires the current implementation */
/* biome-ignore-all lint/suspicious/noExplicitAny: this existing integration requires the current implementation */
/* biome-ignore-all lint/style/noNestedTernary: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: publishing controls intentionally capture form state */

import type {
  ComposerMediaItem,
  MediaDraft,
  PreparedMedia,
} from "@life-palette/ui";
import {
  getMediaKind,
  MediaComposer,
  uploadMediaDraft,
  usePrepareMediaImages,
} from "@life-palette/ui";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { Eye, Hash, PenLine } from "lucide-react";
import type { Value } from "platejs";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import LoadingSpinner from "@/components/common/loading-spinner";
import { UploadOverlay } from "@/components/common/upload-overlay";
import MarkdownRenderer from "@/components/editor/markdown-renderer";
import { PlateEditor } from "@/components/editor/plate-editor";
import RichTextContent from "@/components/editor/rich-text-content";
import PageLayout from "@/components/layout/page-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TagsInput } from "@/components/ui/tags-input";
import { config } from "@/config/env";
import { useIsAuthenticated } from "@/hooks/use-auth";
import { useFileUpload } from "@/hooks/use-file-upload";
import {
  useCreateTopic,
  useTopicForEdit,
  useUpdateTopic,
} from "@/hooks/use-topics";
import { sanitizeHtml } from "@/lib/sanitize";
import { deserializeHtml, serializeToHtml } from "@/lib/serialize-html";
import type { TopicUpdate } from "@/services/api/content";
import {
  DEFAULT_UPLOAD_OPTIONS,
  detectLivePhotoPairs,
} from "@/services/upload";
import type { Post } from "@/types";
import {
  createTopicMediaDraft,
  getChangedImageLocations,
  getChangedImageMarkers,
  getEditedMarkerItems,
  mergeTopicFileOrder,
  sameOrder,
} from "@/utils/topic-editor-data";
import { extractGPSFromImage } from "@/utils/upload/gps-extractor";

type ContentMode = "richtext" | "markdown";

const initialValue: Value = [{ children: [{ text: "" }], type: "p" }];
const titleSchema = z
  .string()
  .min(1, "标题不能为空")
  .max(100, "标题不能超过100个字符");

function preparePublishFiles(files: File[]): PreparedMedia[] {
  const pairs = detectLivePhotoPairs(files);
  const videos = new Map(pairs.map(({ image, video }) => [image, video]));
  const companions = new Set(videos.values());
  return files
    .filter((file) => !companions.has(file))
    .map((file) => ({ file, videoFile: videos.get(file) }));
}

const canEditLocation = (item: ComposerMediaItem) =>
  item.type === "new" || getMediaKind(item.data.type) === "image";

export default function PublishPage({ editTopicId }: { editTopicId?: string }) {
  const navigate = useNavigate();
  const router = useRouter();
  const { isAuthenticated, isLoading, user } = useIsAuthenticated();
  const editable = useTopicForEdit(editTopicId ?? "", isAuthenticated);

  const closeEditor = () => {
    if (
      router.state.location.state.returnFromTopicEdit &&
      router.history.canGoBack()
    ) {
      router.history.back();
    } else {
      navigate({ to: "/", replace: true });
    }
  };

  useEffect(() => {
    if (!(isLoading || isAuthenticated)) {
      navigate({ to: "/", replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  if (!isAuthenticated) {
    return null;
  }
  if (editTopicId === undefined) {
    return <PublishEditor />;
  }

  if (!editable.isFetchedAfterMount && editable.isFetching) {
    return (
      <PageLayout activeTab="publish">
        <LoadingSpinner />
      </PageLayout>
    );
  }

  const topic = editable.data;
  if (
    !(topic?.author.id && user?.id) ||
    editable.isError ||
    String(topic.author.id) !== String(user.id)
  ) {
    const message = editTopicId
      ? editable.isError
        ? "无法加载这条动态"
        : "你没有权限编辑这条动态"
      : "无效的动态编辑链接";
    return (
      <PageLayout activeTab="publish">
        <div className="mx-auto max-w-[1376px] space-y-3 px-4 py-8">
          <p role="alert">{message}</p>
          <div className="flex gap-2">
            <Button onClick={closeEditor} type="button" variant="outline">
              返回
            </Button>
            {!!editable.isError && (
              <Button onClick={() => editable.refetch()} type="button">
                重试
              </Button>
            )}
          </div>
        </div>
      </PageLayout>
    );
  }
  return <PublishEditor onCloseEdit={closeEditor} topic={topic} />;
}

function PublishEditor({
  topic: loadedTopic,
  onCloseEdit,
}: {
  topic?: Post;
  onCloseEdit?: () => void;
}) {
  // Keep the original editing snapshot even if a background refetch completes.
  const [topic] = useState(loadedTopic);
  const navigate = useNavigate();
  const createTopicMutation = useCreateTopic();
  const updateTopicMutation = useUpdateTopic();
  const { uploadState, uploadMultipleFiles } = useFileUpload();

  const initialMode =
    topic?.contentType === "markdown" ? "markdown" : "richtext";
  const [initialRichContent] = useState<Value>(() =>
    topic?.content && initialMode === "richtext"
      ? deserializeHtml(topic.content)
      : initialValue
  );
  const [title, setTitle] = useState(topic?.title ?? "");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [contentMode, setContentMode] = useState<ContentMode>(initialMode);
  const [richContent, setRichContent] = useState<Value>(initialRichContent);
  const [markdownContent, setMarkdownContent] = useState(
    initialMode === "markdown" ? (topic?.content ?? "") : ""
  );
  const [tags, setTags] = useState(topic?.tags?.join(", ") ?? "");
  const [mediaDraft, setMediaDraft] = useState<MediaDraft>(() =>
    topic ? createTopicMediaDraft(topic) : { items: [], markers: {} }
  );

  const { items: mediaItems, markers } = mediaDraft;
  const hasPreviewOnlyFiles = mediaItems.some(
    (item) =>
      item.type === "new" && getMediaKind(item.data.file.type) === "file"
  );
  const previewOnlyMessage = "普通附件仅供预览，移除后即可发布";
  const {
    getPrepared,
    previewBlurHashes,
    previewThumbnails,
    preparationStatuses,
  } = usePrepareMediaImages(mediaItems, DEFAULT_UPLOAD_OPTIONS);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showUploadComplete, setShowUploadComplete] = useState(false);

  // 上传完成后短暂显示完成状态，再自动消失
  useEffect(() => {
    if (
      !uploadState.isUploading &&
      uploadState.stage === "complete" &&
      uploadState.progress === 100
    ) {
      setShowUploadComplete(true);
      const timer = setTimeout(() => setShowUploadComplete(false), 1200);
      return () => clearTimeout(timer);
    }
  }, [uploadState.isUploading, uploadState.stage, uploadState.progress]);

  const isContentEmpty = useCallback(() => {
    if (contentMode === "markdown") {
      return !markdownContent.trim();
    }
    return richContent.every((node) => {
      if ("children" in node) {
        return node.children.every((child) => {
          if ("text" in child) {
            return typeof child.text === "string" && child.text.trim() === "";
          }
          return false;
        });
      }
      return false;
    });
  }, [contentMode, markdownContent, richContent]);

  const getPreviewHtml = () => serializeToHtml(richContent);
  const isBodyChanged = () =>
    !topic ||
    contentMode !== initialMode ||
    (contentMode === "markdown"
      ? markdownContent !== topic.content
      : getPreviewHtml() !== serializeToHtml(initialRichContent));

  const resetSubmitting = () => {
    submitLock.current = false;
    setIsSubmitting(false);
  };

  const handleSubmit = async () => {
    // biome-ignore lint/suspicious/noUnnecessaryConditions: The mutable ref prevents submissions from overlapping across event handlers.
    if (submitLock.current) {
      return;
    }
    if (hasPreviewOnlyFiles) {
      toast.error(previewOnlyMessage);
      return;
    }

    const titleResult = titleSchema.safeParse(title);
    if ((!topic || title !== topic.title) && !titleResult.success) {
      setTitleError(titleResult.error.issues[0].message);
      return;
    }
    setTitleError(null);

    const bodyChanged = isBodyChanged();
    if (bodyChanged && isContentEmpty()) {
      toast.error("请输入内容");
      return;
    }

    const marked = getEditedMarkerItems(topic, mediaDraft);
    if (
      marked.length > 30 ||
      marked.some((item) =>
        markers[item.id]?.some((point) => !point.label.trim())
      )
    ) {
      toast.error("请填写标记名称，一次最多为 30 张图片添加标记");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      const { fileSecUids, imageMarkers } = await uploadMediaDraft(
        mediaDraft,
        (files, locations) =>
          uploadMultipleFiles(
            files,
            DEFAULT_UPLOAD_OPTIONS,
            locations.size ? new Map(locations) : undefined,
            getPrepared
          )
      );
      const changedMarkers = getChangedImageMarkers(
        mediaDraft,
        marked,
        imageMarkers
      );
      const finalContent =
        contentMode === "markdown"
          ? markdownContent
          : sanitizeHtml(getPreviewHtml());
      const contentType = contentMode === "markdown" ? "markdown" : "html";
      const nextTags = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);

      if (topic) {
        const imageLocations = getChangedImageLocations(topic, mediaDraft);
        const previousUids = (topic.images ?? [])
          .filter((image) => image.showInTopic !== false)
          .map((image) => image.sec_uid);
        const changes: TopicUpdate = {};
        if (title !== topic.title) {
          changes.title = title;
        }
        if (bodyChanged) {
          changes.content = finalContent;
          changes.content_type = contentType;
        }
        if (!sameOrder(topic.tags ?? [], nextTags)) {
          changes.tags = nextTags;
        }
        if (!sameOrder(previousUids, fileSecUids)) {
          changes.file_sec_uids = mergeTopicFileOrder(topic, fileSecUids);
        }
        if (Object.keys(changedMarkers).length) {
          changes.image_markers = changedMarkers;
        }
        if (Object.keys(imageLocations).length) {
          changes.image_locations = imageLocations;
        }
        if (!Object.keys(changes).length) {
          onCloseEdit?.();
          return;
        }
        updateTopicMutation.mutate(
          { ...changes, secUid: topic.id },
          {
            onError: (error) => {
              toast.error("更新失败", { description: error.message });
              resetSubmitting();
            },
            onSuccess: onCloseEdit,
          }
        );
        return;
      }

      createTopicMutation.mutate(
        {
          content: finalContent,
          content_type: contentType,
          file_sec_uids: fileSecUids.length ? fileSecUids : undefined,
          image_markers: Object.keys(changedMarkers).length
            ? changedMarkers
            : undefined,
          tags: nextTags.length ? nextTags : undefined,
          title,
        },
        {
          onError: resetSubmitting,
          onSuccess: () => navigate({ to: "/" }),
        }
      );
    } catch (error) {
      console.error("提交失败:", error);
      toast.error("提交失败", {
        description: error instanceof Error ? error.message : "请稍后重试",
      });
      resetSubmitting();
    }
  };

  return (
    <PageLayout activeTab="publish">
      {/* 全屏上传进度遮罩 */}
      <UploadOverlay
        isComplete={showUploadComplete}
        isUploading={uploadState.isUploading}
        progress={uploadState.progress}
        stageText={uploadState.stageText}
      />
      <div className="mx-auto w-full max-w-[1376px] px-4 py-4 sm:px-7 sm:py-7 lg:px-9">
        <header className="mb-5 flex items-center justify-between gap-3 border-b pb-4 sm:mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">
            {topic ? "编辑动态" : "发布动态"}
          </h1>
          <div className="flex items-center gap-2">
            {!!topic && (
              <Button
                className="cursor-pointer rounded-full"
                disabled={isSubmitting || uploadState.isUploading}
                onClick={onCloseEdit}
                type="button"
                variant="outline"
              >
                取消
              </Button>
            )}
            <Button
              className="cursor-pointer rounded-full px-6"
              disabled={isSubmitting || uploadState.isUploading}
              onClick={handleSubmit}
              type="button"
            >
              {uploadState.isUploading
                ? "上传中…"
                : isSubmitting
                  ? topic
                    ? "保存中…"
                    : "发布中…"
                  : topic
                    ? "保存修改"
                    : "发布"}
            </Button>
          </div>
        </header>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <MediaComposer
            accept="image/*,video/*"
            addLabel="添加图片或视频"
            canEditLocation={canEditLocation}
            disabled={isSubmitting || uploadState.isUploading}
            mapBaseUrl={config.MAP_BASE_URL}
            onChange={setMediaDraft}
            preparationStatuses={preparationStatuses}
            prepareFiles={preparePublishFiles}
            previewBlurHashes={previewBlurHashes}
            previewThumbnails={previewThumbnails}
            readLocation={extractGPSFromImage}
            value={mediaDraft}
          />
          <section
            aria-label="动态内容"
            className="bg-card min-w-0 overflow-hidden rounded-2xl border"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <Tabs
                onValueChange={(v) => setContentMode(v as ContentMode)}
                value={contentMode}
              >
                <TabsList className="h-8">
                  <TabsTrigger
                    className="cursor-pointer gap-1.5 text-xs"
                    value="richtext"
                  >
                    <PenLine size={13} />
                    富文本
                  </TabsTrigger>
                  <TabsTrigger
                    className="cursor-pointer gap-1.5 text-xs"
                    value="markdown"
                  >
                    <span className="font-mono text-xs font-bold">M↓</span>
                    Markdown
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex items-center gap-2">
                <Button
                  className="cursor-pointer gap-1.5"
                  onClick={() => setShowPreview(!showPreview)}
                  size="sm"
                  variant={showPreview ? "default" : "outline"}
                >
                  <Eye size={14} />
                  预览
                </Button>
              </div>
            </div>

            {/* 表单内容 */}
            <div className="space-y-5 p-4 sm:p-5" hidden={showPreview}>
              {/* 标题 */}
              <div className="space-y-1.5">
                <Label htmlFor="publish-title">
                  标题 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="publish-title"
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError) {
                      setTitleError(null);
                    }
                  }}
                  placeholder="给你的动态起个吸引人的标题..."
                  value={title}
                />
                {!!titleError && (
                  <p className="text-destructive text-sm">{titleError}</p>
                )}
              </div>

              {/* 内容编辑器 */}
              <div className="space-y-1.5">
                <div className="text-sm leading-none font-medium select-none">
                  内容 <span className="text-destructive">*</span>
                </div>
                {contentMode === "richtext" ? (
                  <PlateEditor
                    onChange={setRichContent}
                    placeholder="分享你的想法、感受或故事..."
                    value={richContent}
                  />
                ) : (
                  <textarea
                    className="bg-secondary/30 placeholder:text-muted-foreground focus:bg-background focus:ring-ring/20 min-h-75 w-full resize-y rounded-xl border-0 px-4 py-3 font-mono text-sm transition-all focus:ring-2 focus:outline-none"
                    onChange={(e) => setMarkdownContent(e.target.value)}
                    placeholder="使用 Markdown 语法编写内容..."
                    value={markdownContent}
                  />
                )}
              </div>

              {/* 媒体上传 */}
              {!!uploadState.error && (
                <p
                  className="rounded-md bg-red-50 p-3 text-sm text-red-600"
                  role="alert"
                >
                  {uploadState.error.message}
                </p>
              )}

              {/* 标签 */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-sm leading-none font-medium select-none">
                  <Hash size={14} />
                  标签
                </div>
                <TagsInput
                  disabled={uploadState.isUploading}
                  onChange={setTags}
                  value={tags}
                />
              </div>
            </div>
            {!!showPreview && (
              <div>
                <div className="flex items-center gap-2 border-b px-5 py-3">
                  <Eye className="text-muted-foreground" size={16} />
                  <span className="text-muted-foreground text-sm font-medium">
                    实时预览
                  </span>
                </div>
                <div className="max-h-[calc(100vh-220px)] overflow-y-auto p-5">
                  {!!title && (
                    <h2 className="mb-4 text-xl font-bold">{title}</h2>
                  )}

                  <div className="min-h-50">
                    {contentMode === "markdown" ? (
                      markdownContent ? (
                        <MarkdownRenderer content={markdownContent} />
                      ) : (
                        <p className="text-muted-foreground italic">
                          Markdown 内容预览将在这里显示...
                        </p>
                      )
                    ) : (
                      (() => {
                        const html = getPreviewHtml();
                        return html && html !== "<p></p>" ? (
                          <RichTextContent content={html} />
                        ) : (
                          <p className="text-muted-foreground italic">
                            富文本内容预览将在这里显示...
                          </p>
                        );
                      })()
                    )}
                  </div>

                  {!!tags.trim() && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                      {tags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((tag) => (
                          <span
                            className="bg-secondary text-secondary-foreground rounded-full px-3 py-1 text-xs"
                            key={tag}
                          >
                            #{tag}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </PageLayout>
  );
}

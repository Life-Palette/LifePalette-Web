/* biome-ignore-all lint/suspicious/noUnnecessaryConditions: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: this existing integration requires the current implementation */
/* biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: this existing integration requires the current implementation */
/* biome-ignore-all lint/suspicious/useAwait: this existing integration requires the current implementation */
/* biome-ignore-all lint/style/noNestedTernary: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/noStaticElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/noNoninteractiveElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/suspicious/noShadow: this existing integration requires the current implementation */
import { registerComponents } from "@eosjs/ui";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  Edit,
  Heart,
  Share2,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/confirm-dialog";
import { HubAnalyticsPublicPhotoView } from "@/components/common/hub-analytics";
import LoadingSpinner from "@/components/common/loading-spinner";
import MarkdownRenderer from "@/components/editor/markdown-renderer";
import RichTextContent from "@/components/editor/rich-text-content";
import { TripRouteSection } from "@/components/map/trip-route-section";
import ImagePreview from "@/components/media/image-preview";
import type { MediaCarouselRef } from "@/components/media/media-carousel";
import MediaCarousel from "@/components/media/media-carousel";
import CommentSection from "@/components/post/comment-section";
import { Button } from "@/components/ui/button";
import { useIsAuthenticated } from "@/hooks/use-auth";
import { usePostActions } from "@/hooks/use-interactions";
import {
  useComments,
  useCreateComment,
  useDeleteTopic,
  useTopicDetail,
} from "@/hooks/use-topic-detail";
import { isPublicPhotoDetail } from "@/lib/hub-analytics";

// 注册 Eos Web Components
registerComponents();

const TOPIC_MEDIA_COLUMNS =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(22rem,29vw,30rem)] lg:gap-5";
const TOPIC_MEDIA_HEIGHT = "lg:h-[min(74dvh,max(24rem,42vw))]";

const TOPIC_UID = /^[a-zA-Z0-9_-]+$/u;

interface SimpleImageDetailProps {
  initialImageIndex?: number;
  isOpen: boolean;
  onClose: () => void;
  originRect?: DOMRect | null;
  presentation?: "dialog" | "page";
  topicId: string;
}

export default function SimpleImageDetail({
  topicId,
  isOpen,
  onClose,
  originRect,
  presentation = "dialog",
  initialImageIndex = 0,
}: SimpleImageDetailProps) {
  const [_currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showFloatingHearts, setShowFloatingHearts] = useState(false);
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);
  const [previewImageIndex, setPreviewImageIndex] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const isPage = presentation === "page";

  // Carousel ref
  const carouselRef = useRef<MediaCarouselRef>(null);

  const {
    isAuthenticated,
    isLoading: isAuthLoading,
    user,
  } = useIsAuthenticated();
  const viewerId = user?.id ? String(user.id) : null;
  const validTopicId = TOPIC_UID.test(topicId);
  const detail = useTopicDetail(topicId, {
    enabled: isOpen && !isAuthLoading && validTopicId,
    fresh: isPage,
    viewerId,
  });
  const { data: topic, error } = detail;
  const isLoading =
    isAuthLoading ||
    detail.isLoading ||
    (isPage && !detail.isFetchedAfterMount && detail.isFetching);
  const canReadTopic = !!topic && !isLoading && !error;
  const { data: comments, isLoading: commentsLoading } = useComments(topicId, {
    enabled: isOpen && canReadTopic,
    viewerId,
  });
  const createCommentMutation = useCreateComment();
  const deleteTopicMutation = useDeleteTopic();
  const postActions = usePostActions({ debounceMs: 300 });
  const navigate = useNavigate();
  const router = useRouter();

  const handleShare = () => {
    if (!(topic && canReadTopic)) {
      return;
    }
    const destination = {
      to: "/topics/$secUid" as const,
      params: { secUid: topicId },
    };
    const { href } = router.buildLocation(destination);
    const url = new URL(href, window.location.origin).href;
    if (!navigator.clipboard?.writeText) {
      toast.error("复制链接失败，请检查浏览器剪贴板权限");
      return;
    }
    void navigator.clipboard.writeText(url).then(
      () => toast.success("已复制动态链接"),
      () => toast.error("复制链接失败，请检查浏览器剪贴板权限")
    );
  };

  // 键盘快捷键
  useHotkeys("esc", onClose, {
    enabled: !isPage && isOpen && !imagePreviewOpen,
  });
  useHotkeys("left", () => prevImage(), {
    enabled: isOpen && !imagePreviewOpen,
  });
  useHotkeys("right", () => nextImage(), {
    enabled: isOpen && !imagePreviewOpen,
  });

  useEffect(() => {
    if (!isOpen || isPage) {
      return;
    }

    const previousScrollbarGutter =
      document.documentElement.style.scrollbarGutter;

    document.body.classList.add("detail-modal-open");
    document.documentElement.style.scrollbarGutter = "auto";

    return () => {
      document.body.classList.remove("detail-modal-open");
      document.documentElement.style.scrollbarGutter = previousScrollbarGutter;
    };
  }, [isOpen, isPage]);

  // 使用统一的点赞和收藏操作
  const handleLike = useCallback(() => {
    if (!(topic && isAuthenticated)) {
      return;
    }
    setShowFloatingHearts(true);
    postActions.handleLike(topicId, topic.isLiked);

    setTimeout(() => {
      setShowFloatingHearts(false);
    }, 800);
  }, [isAuthenticated, postActions, topic, topicId]);

  const handleSave = useCallback(() => {
    if (!(topic && isAuthenticated)) {
      return;
    }
    postActions.handleSave(topicId, topic.isSaved);
  }, [isAuthenticated, postActions, topic, topicId]);

  const handleSubmitComment = useCallback(
    (content: string) => {
      if (!(content.trim() && isAuthenticated && user)) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve, reject) => {
        createCommentMutation.mutate(
          {
            content: content.trim(),
            topicSecUid: String(topicId),
          },
          {
            onError: (mutationError) => {
              reject(mutationError);
            },
            onSuccess: () => {
              resolve();
            },
          }
        );
      });
    },
    [createCommentMutation, isAuthenticated, topicId, user]
  );

  const handleSubmitReply = useCallback(
    (commentId: number, content: string, _replyToUserId?: number) => {
      if (!(content.trim() && isAuthenticated && user)) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve, reject) => {
        createCommentMutation.mutate(
          {
            content: content.trim(),
            parentSecUid: String(commentId),
            topicSecUid: String(topicId),
          },
          {
            onError: (mutationError) => {
              reject(mutationError);
            },
            onSuccess: () => {
              resolve();
            },
          }
        );
      });
    },
    [createCommentMutation, isAuthenticated, topicId, user]
  );

  const handleDelete = useCallback(async () => {
    try {
      await deleteTopicMutation.mutateAsync(topicId);
      onClose();
      // 可选：导航回首页或显示删除成功提示
    } catch (deleteError) {
      console.error("删除动态失败:", deleteError);
    }
  }, [deleteTopicMutation, onClose, topicId]);

  const nextImage = useCallback(() => {
    carouselRef.current?.next();
  }, []);

  const prevImage = useCallback(() => {
    carouselRef.current?.prev();
  }, []);

  if (!(isOpen || topic)) {
    return null;
  }

  const hasImages = canReadTopic && (topic?.images?.length ?? 0) > 0;

  // 计算动画的初始位置
  const getInitialPosition = () => {
    if (!originRect) {
      return { opacity: 0, scale: 0.9, y: 20 };
    }

    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    const cardCenterX = originRect.left + originRect.width / 2;
    const cardCenterY = originRect.top + originRect.height / 2;

    // 计算缩放比例 - 从卡片大小到对话框大小
    // 根据屏幕宽度选择合适的最大宽度
    let maxDialogWidth = 1400;
    if (isLoading || !topic) {
      maxDialogWidth = 1152; // max-w-6xl
    } else if (!hasImages) {
      maxDialogWidth = 672; // max-w-2xl (42rem)
    } else if (window.innerWidth >= 1536) {
      maxDialogWidth = 1800; // 2xl
    } else if (window.innerWidth >= 1280) {
      maxDialogWidth = 1600; // xl
    } else if (window.innerWidth >= 1024) {
      maxDialogWidth = 1400; // lg
    }

    const dialogWidth = Math.min(window.innerWidth * 0.85, maxDialogWidth);
    const scaleX = originRect.width / dialogWidth;

    // 对于没有图片的纯文本内容，高度是自适应的，很难准确计算 scaleY
    // 使用 scaleX 作为主要缩放比例，或者给一个更合理的估算值
    let scaleY = originRect.height / (window.innerHeight * 0.95);
    if (!hasImages) {
      // 估算纯文本弹窗的大致高度 (比如 600px)
      // 或者直接使用 scaleX 来保持比例，避免过度变形
      scaleY = scaleX;
    }

    const scale = Math.max(scaleX, scaleY, 0.2); // 最小缩放 0.2

    return {
      opacity: 0,
      scale,
      x: cardCenterX - centerX,
      y: cardCenterY - centerY,
    };
  };

  const openAuthor = () => {
    if (!(topic && canReadTopic)) {
      return;
    }
    if (!isPage) {
      onClose();
    }
    navigate({
      search: { tab: undefined, userId: topic.author.id },
      to: "/profile",
    });
  };

  const detailContent = (
    <>
      <span className="sr-only">
        {(canReadTopic && topic?.title) || "话题详情"}
      </span>

      {/* 加载中 / 错误 / 正常内容 */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="space-y-4 text-center">
            <LoadingSpinner size="lg" />
            <p className="text-muted-foreground animate-pulse">
              正在加载精彩内容...
            </p>
          </div>
        </div>
      ) : error || !topic ? (
        <div className="py-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <span className="text-2xl">😕</span>
          </div>
          <p className="text-muted-foreground mb-4" role="alert">
            这条动态不存在、已删除或暂不可查看。
          </p>
          <Button
            disabled={!validTopicId}
            onClick={() => detail.refetch()}
            type="button"
            variant="outline"
          >
            重试
          </Button>
        </div>
      ) : (
        <div
          className={`relative flex w-full flex-col ${
            hasImages
              ? `${TOPIC_MEDIA_COLUMNS} ${isPage ? `gap-4 ${TOPIC_MEDIA_HEIGHT}` : "lg:h-full"}`
              : ""
          }`}
        >
          {/* 左侧：图片区域 */}
          {!!hasImages && (
            <div
              className={`relative flex items-center justify-center overflow-hidden bg-black ${isPage ? "aspect-[4/3] min-h-0 min-w-0 rounded-2xl sm:aspect-[16/10] lg:aspect-auto" : "aspect-[4/3] max-h-[52dvh] min-w-0 shrink-0 sm:aspect-[16/10] lg:aspect-auto lg:max-h-none lg:rounded-2xl"}`}
            >
              <MediaCarousel
                images={topic.images || []}
                initialIndex={initialImageIndex}
                onIndexChange={setCurrentImageIndex}
                onSlideClick={(index) => {
                  setPreviewImageIndex(index);
                  setImagePreviewOpen(true);
                  carouselRef.current?.pause();
                }}
                ref={carouselRef}
                videoPaused={imagePreviewOpen}
              />
            </div>
          )}

          {/* 右侧：信息面板 */}
          <motion.div
            animate={{ opacity: 1, x: 0 }}
            className={`bg-background relative flex w-full min-w-0 shrink-0 flex-col ${
              hasImages
                ? isPage
                  ? "border-border rounded-2xl border lg:min-h-0 lg:overflow-hidden"
                  : "lg:border-border lg:min-h-0 lg:overflow-hidden lg:rounded-2xl lg:border"
                : isPage
                  ? "border-border rounded-2xl border"
                  : "w-full"
            }`}
            initial={isPage ? false : { opacity: 0, x: 100 }}
            transition={{
              damping: 30,
              delay: 0.1,
              duration: 0.4,
              stiffness: 300,
              type: "spring",
            }}
          >
            <div
              className={`border-border relative flex shrink-0 items-center justify-between gap-3 border-b px-4 py-4 sm:px-6 ${isPage ? "" : hasImages ? "lg:pr-16" : "pr-14 sm:pr-16"}`}
            >
              {/* 关闭按钮 - 移到左上角 */}
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  aria-label={topic.author.name}
                  className="bg-muted text-muted-foreground flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full"
                  onClick={openAuthor}
                  type="button"
                >
                  {topic.author.avatar ? (
                    <img
                      alt={topic.author.name}
                      className="h-full w-full object-cover"
                      height={40}
                      src={topic.author.avatar}
                      width={40}
                    />
                  ) : (
                    <User size={16} strokeWidth={1.5} />
                  )}
                </button>
                <div className="min-w-0">
                  <button
                    className="text-foreground block max-w-full cursor-pointer truncate text-left text-sm font-medium underline-offset-4 hover:underline"
                    onClick={openAuthor}
                    type="button"
                  >
                    {topic.author.name}
                  </button>
                  <div className="text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5 text-xs">
                    <time dateTime={topic.createdAt}>
                      {new Date(topic.createdAt).toLocaleDateString("zh-CN")}
                    </time>
                    {!!topic.location && <span>{topic.location}</span>}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  aria-label="复制分享链接"
                  className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 cursor-pointer place-items-center rounded-md"
                  data-topic-share
                  onClick={handleShare}
                  title="复制分享链接"
                  type="button"
                >
                  <Share2 aria-hidden size={14} strokeWidth={1.5} />
                </button>
                {!!user?.id &&
                  !!topic.author.id &&
                  String(user.id) === String(topic.author.id) && (
                    <>
                      <button
                        className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 cursor-pointer place-items-center rounded-md"
                        onClick={() => {
                          if (!isPage) {
                            onClose();
                          }
                          navigate({
                            search: { edit: topicId },
                            state: { returnFromTopicEdit: true },
                            to: "/publish",
                          });
                        }}
                        title="编辑"
                        type="button"
                      >
                        <Edit size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        className="text-muted-foreground hover:bg-muted hover:text-destructive grid size-8 cursor-pointer place-items-center rounded-md"
                        onClick={() => setShowDeleteConfirm(true)}
                        title="删除"
                        type="button"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </>
                  )}
              </div>
            </div>

            <div
              className={
                hasImages
                  ? "min-w-0 lg:min-h-0 lg:flex-1 lg:[scrollbar-gutter:stable] lg:overflow-y-auto lg:overscroll-contain"
                  : "min-w-0"
              }
            >
              <div
                className={`min-w-0 px-4 py-5 sm:px-6 sm:py-6 ${hasImages ? "lg:flex lg:min-h-full lg:flex-col" : ""}`}
              >
                <div
                  className={
                    hasImages
                      ? "lg:flex-auto lg:has-[[data-trip-route]]:flex-none"
                      : ""
                  }
                  data-topic-reading-area
                >
                  <h1 className="text-foreground text-2xl leading-snug font-semibold break-words">
                    {topic.title}
                  </h1>
                  {!!topic.content && (
                    <div className="mt-3 break-words">
                      {topic.contentType === "markdown" ? (
                        <MarkdownRenderer
                          className="text-foreground [&_a]:text-primary leading-relaxed [&_a]:underline [&_a]:underline-offset-2"
                          content={topic.content}
                        />
                      ) : (
                        <RichTextContent
                          className="prose prose-sm text-foreground [&_a]:text-primary max-w-none leading-relaxed [&_a]:underline [&_a]:underline-offset-2"
                          content={topic.content}
                        />
                      )}
                    </div>
                  )}
                  {!!topic.tags?.length && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {topic.tags.map((tag) => (
                        <span
                          className="bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-xs"
                          key={tag}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {canReadTopic && isOpen && topic.hasRouteData ? (
                    <TripRouteSection topicId={topicId} viewerId={viewerId} />
                  ) : null}
                </div>
                <div className="mt-5 mb-6 flex flex-wrap gap-2">
                  <motion.button
                    aria-pressed={topic.isLiked}
                    className={`border-border inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                      topic.isLiked
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    disabled={postActions.isLoading}
                    onClick={handleLike}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <motion.div
                      animate={topic.isLiked ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ duration: 0.3 }}
                    >
                      <Heart
                        className={`transition-all duration-200 ${
                          topic.isLiked ? "fill-current" : ""
                        }`}
                        size={16}
                        strokeWidth={2}
                      />
                    </motion.div>
                    <span className="relative z-10">
                      {topic.isLiked ? "已赞赏" : "赞赏"}
                    </span>
                    <span className="tabular-nums opacity-75">
                      {topic.likes.toLocaleString()}
                    </span>
                  </motion.button>

                  {/* 收藏按钮 */}
                  <motion.button
                    aria-pressed={topic.isSaved}
                    className={`border-border inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                      topic.isSaved
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    disabled={postActions.isLoading}
                    onClick={handleSave}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <motion.div
                      animate={topic.isSaved ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ duration: 0.3 }}
                    >
                      <Bookmark
                        className={`transition-all duration-200 ${
                          topic.isSaved ? "fill-current" : ""
                        }`}
                        size={16}
                        strokeWidth={2}
                      />
                    </motion.div>
                    <span className="relative z-10">
                      {topic.isSaved ? "已收藏" : "收藏"}
                    </span>
                    <span className="tabular-nums opacity-75">
                      {topic.saves.toLocaleString()}
                    </span>
                  </motion.button>
                </div>

                <AnimatePresence>
                  {!!showFloatingHearts && (
                    <motion.div
                      animate={{ opacity: 0, y: -40 }}
                      className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2"
                      exit={{ opacity: 0 }}
                      initial={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.8 }}
                    >
                      <div className="relative">
                        <Heart
                          className="fill-foreground text-foreground"
                          size={24}
                        />
                        <Heart
                          className="text-foreground/20 absolute -top-2 -right-2 fill-black/20"
                          size={16}
                        />
                        <Heart
                          className="text-foreground/10 absolute -bottom-1 -left-2 fill-black/10"
                          size={12}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 评论区域 */}
                <CommentSection
                  comments={comments || []}
                  isLoading={commentsLoading}
                  onCreateComment={handleSubmitComment}
                  onCreateReply={handleSubmitReply}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );

  return (
    <>
      {isPage ? (
        <article
          className={`mx-auto w-full px-3 py-5 sm:px-6 sm:py-7 ${hasImages ? "max-w-[144rem] lg:px-8 2xl:px-12" : "max-w-3xl"}`}
          data-topic-detail-page
        >
          <div className="mb-3">
            <Button
              className="gap-1.5"
              onClick={onClose}
              type="button"
              variant="ghost"
            >
              <ArrowLeft aria-hidden size={16} />
              返回
            </Button>
          </div>
          <HubAnalyticsPublicPhotoView
            enabled={
              isOpen &&
              canReadTopic &&
              isPublicPhotoDetail(topic?.images, {
                anonymous: !isAuthenticated,
              })
            }
            topicId={topicId}
          />
          {detailContent}
        </article>
      ) : (
        <AnimatePresence mode="wait">
          {!!isOpen && (
            <>
              {/* 背景遮罩 */}
              <motion.div
                animate={{ opacity: 1 }}
                className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md"
                exit={{ opacity: 0 }}
                initial={{ opacity: 0 }}
                key="backdrop"
                onClick={onClose}
                transition={{ duration: 0.2 }}
              />

              {/* 对话框内容 */}
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center p-4"
                key="dialog"
              >
                <motion.div
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  className={`bg-background relative w-full overflow-hidden rounded-lg border-0 shadow-2xl ${
                    isLoading || error || !topic
                      ? "max-h-[90vh] max-w-6xl"
                      : hasImages
                        ? `max-h-[calc(100dvh-2rem)] max-w-2xl lg:max-w-[104rem] lg:rounded-none lg:bg-transparent lg:shadow-none ${TOPIC_MEDIA_HEIGHT}`
                        : "max-h-[calc(100dvh-2rem)] max-w-2xl"
                  }`}
                  exit={getInitialPosition()}
                  initial={getInitialPosition()}
                  onClick={(e) => e.stopPropagation()}
                  transition={{
                    damping: 30,
                    opacity: { duration: 0.2 },
                    stiffness: 300,
                    type: "spring",
                  }}
                >
                  {/* 隐藏的标题用于可访问性 */}
                  <button
                    aria-label="关闭"
                    className={`focus-visible:ring-ring absolute top-3 right-3 z-20 grid size-9 cursor-pointer place-items-center rounded-full focus-visible:ring-2 ${
                      hasImages && canReadTopic
                        ? "lg:bg-muted lg:text-foreground lg:hover:bg-muted/70 bg-black/60 text-white hover:bg-black/80"
                        : "bg-muted text-foreground hover:bg-muted/70"
                    }`}
                    onClick={onClose}
                    type="button"
                  >
                    <X aria-hidden size={18} />
                  </button>
                  <div
                    className={`max-h-[inherit] overflow-y-auto overscroll-contain ${hasImages && canReadTopic ? "lg:h-full lg:overflow-hidden" : ""}`}
                    data-topic-dialog-scroll
                  >
                    {detailContent}
                  </div>
                </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>
      )}

      {/* 图片大图预览 */}
      {canReadTopic && !!topic?.images && (
        <ImagePreview
          images={topic.images}
          initialIndex={previewImageIndex}
          isOpen={imagePreviewOpen}
          onClose={() => {
            setImagePreviewOpen(false);
            carouselRef.current?.play();
          }}
        />
      )}

      {/* 删除确认对话框 */}
      <ConfirmDialog
        confirmText="删除"
        description="删除后将无法恢复，所有相关的评论和点赞也会一并删除。"
        onConfirm={handleDelete}
        onOpenChange={setShowDeleteConfirm}
        open={canReadTopic && showDeleteConfirm}
        title="确定要删除这条动态吗？"
        variant="destructive"
      />
    </>
  );
}

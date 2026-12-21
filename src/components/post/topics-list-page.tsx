/* biome-ignore-all lint/suspicious/noExplicitAny: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: topic actions intentionally capture page state */

import { useCallback, useState } from "react";
import LoadingSpinner from "@/components/common/loading-spinner";
import SimpleInfiniteScroll from "@/components/common/simple-infinite-scroll";
import PageLayout from "@/components/layout/page-layout";
import SimpleImageDetail from "@/components/media/simple-image-detail";
import { usePostActions } from "@/hooks/use-interactions";
import { useInfiniteTopics } from "@/hooks/use-topics";

interface TopicsListPageProps {
  activeTab: "home" | "trending" | "likes" | "saved";
  emptyMessage?: string;
  icon?: React.ReactNode;
  sortBy?: string;
  title?: string;
}

export default function TopicsListPage({
  activeTab,
  sortBy,
  title,
  icon,
  emptyMessage = "暂无内容",
}: TopicsListPageProps) {
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [initialImageIndex, setInitialImageIndex] = useState<number>(0);
  const [cardRect, setCardRect] = useState<DOMRect | null>(null);
  const [_isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const {
    data: topicsData,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteTopics({
    size: 8,
    sort: sortBy,
  });

  const posts = topicsData?.pages.flatMap((page: any) => page.items) || [];

  // 使用统一的点赞和收藏操作 Hook，包含防抖功能
  const postActions = usePostActions({
    debounceMs: 300,
    onUnauthorized: () => setIsLoginModalOpen(true),
  });

  const handleLike = useCallback(
    (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post) {
        return;
      }

      postActions.handleLike(postId, post.isLiked);
    },
    [posts, postActions]
  );

  const handleSave = useCallback(
    (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post) {
        return;
      }

      postActions.handleSave(postId, post.isSaved);
    },
    [posts, postActions]
  );

  const handlePostClick = useCallback(
    (postId: string, event?: React.MouseEvent, imageIndex?: number) => {
      // 获取点击的卡片元素位置
      const target = event?.currentTarget as HTMLElement;
      if (target) {
        const rect = target.getBoundingClientRect();
        setCardRect(rect);
      }
      // 保存点击的图片索引，如果没有则默认为 0
      setInitialImageIndex(imageIndex ?? 0);
      setSelectedTopicId(postId);
    },
    []
  );

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading && posts.length === 0) {
    return (
      <PageLayout activeTab={activeTab}>
        <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        </div>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout activeTab={activeTab}>
        <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <p className="mb-4 text-red-600">加载失败</p>
              <button
                className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
                onClick={() => refetch()}
                type="button"
              >
                重试
              </button>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout activeTab={activeTab}>
      <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {!!title && (
          <div className="mb-8 flex items-center gap-3">
            {icon}
            <h1 className="text-foreground text-2xl font-bold">{title}</h1>
          </div>
        )}

        {posts.length === 0 ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <p className="text-muted-foreground">{emptyMessage}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <SimpleInfiniteScroll
              hasMore={hasNextPage}
              isLoading={isFetchingNextPage}
              onLike={handleLike}
              onLoadMore={handleLoadMore}
              onPostClick={handlePostClick}
              onSave={handleSave}
              posts={posts}
            />
          </div>
        )}
      </div>

      {!!selectedTopicId && (
        <SimpleImageDetail
          initialImageIndex={initialImageIndex}
          isOpen={!!selectedTopicId}
          onClose={() => {
            setSelectedTopicId(null);
            setCardRect(null);
            setInitialImageIndex(0);
          }}
          originRect={cardRect}
          topicId={selectedTopicId}
        />
      )}
    </PageLayout>
  );
}

/* biome-ignore-all lint/suspicious/noExplicitAny: this existing integration requires the current implementation */
/* biome-ignore-all lint/style/noNestedTernary: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: search actions intentionally capture page state */

import { Search, TrendingUp, X } from "lucide-react";
import { useCallback, useState } from "react";
import LoadingSpinner from "@/components/common/loading-spinner";
import SimpleInfiniteScroll from "@/components/common/simple-infinite-scroll";
import SimpleImageDetail from "@/components/media/simple-image-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsAuthenticated } from "@/hooks/use-auth";
import { useCollectTopic, useLikeTopic } from "@/hooks/use-interactions";
import { useTags } from "@/hooks/use-tags";
import { useInfiniteTopics } from "@/hooks/use-topics";

export default function SearchPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [selectedTagId, setSelectedTagId] = useState<number | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [cardRect, setCardRect] = useState<DOMRect | null>(null);

  const { isAuthenticated } = useIsAuthenticated();
  const likeMutation = useLikeTopic();
  const collectMutation = useCollectTopic();

  // 获取热门标签数据
  const {
    data: tagsData,
    isLoading: isTagsLoading,
    error: tagsError,
  } = useTags({
    page: 1,
    size: 10,
    sort: "created_at,desc",
  });

  // 获取搜索结果
  const {
    data: searchResultsData,
    isLoading: isSearchLoading,
    error: searchError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteTopics({
    keywords: activeSearchQuery || undefined,
    size: 20,
    sort: "created_at,desc",
    tagId: selectedTagId || undefined,
  });

  const posts =
    searchResultsData?.pages.flatMap((page: any) => page.items) || [];

  // 处理搜索
  const handleSearch = useCallback(() => {
    setActiveSearchQuery(searchQuery);
    setSelectedTagId(null);
  }, [searchQuery]);

  // 处理标签点击
  const handleTagClick = useCallback((tagId: number, tagTitle: string) => {
    setSelectedTagId(tagId);
    setSearchQuery(tagTitle);
    setActiveSearchQuery("");
  }, []);

  // 清除搜索
  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setActiveSearchQuery("");
    setSelectedTagId(null);
  }, []);

  const handleLike = useCallback(
    (postId: string) => {
      if (!isAuthenticated) {
        return;
      }

      const post = posts.find((p) => p.id === postId);
      if (!post) {
        return;
      }

      likeMutation.mutate({
        isLiked: post.isLiked,
        topicId: postId,
      });
    },
    [posts, isAuthenticated, likeMutation]
  );

  const handleSave = useCallback(
    (postId: string) => {
      if (!isAuthenticated) {
        return;
      }

      const post = posts.find((p) => p.id === postId);
      if (!post) {
        return;
      }

      collectMutation.mutate({
        isCollected: post.isSaved,
        topicId: postId,
      });
    },
    [posts, isAuthenticated, collectMutation]
  );

  const handlePostClick = useCallback(
    (postId: string, event?: React.MouseEvent) => {
      const target = event?.currentTarget as HTMLElement;
      if (target) {
        const rect = target.getBoundingClientRect();
        setCardRect(rect);
      }
      setSelectedTopicId(postId);
    },
    []
  );

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // 是否显示搜索结果
  const showSearchResults = activeSearchQuery || selectedTagId;

  return (
    <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* 搜索框 */}
      <div className="relative mb-12">
        <Search
          className="absolute top-1/2 left-6 -translate-y-1/2 transform text-gray-400"
          size={24}
        />
        <Input
          className="w-full rounded-2xl py-6 pr-16 pl-16 text-lg"
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearch();
            }
          }}
          placeholder="搜索感兴趣的内容..."
          value={searchQuery}
        />
        {!!searchQuery && (
          <Button
            className="absolute top-1/2 right-6 -translate-y-1/2 transform"
            onClick={handleClearSearch}
            size="icon"
            variant="ghost"
          >
            <X size={20} />
          </Button>
        )}
      </div>

      {/* 热门标签 */}
      {!showSearchResults && (
        <div className="mb-12">
          <div className="mb-6 flex items-center gap-3">
            <TrendingUp className="text-primary-500" size={24} />
            <h2 className="text-2xl font-semibold text-gray-900">热门标签</h2>
          </div>

          {isTagsLoading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner size="md" />
            </div>
          ) : tagsError ? (
            <div className="py-8 text-center text-red-500">
              加载标签失败，请稍后重试
            </div>
          ) : (
            <div className="flex flex-wrap gap-4">
              {tagsData?.list.map((tag: any) => (
                <Badge
                  className="border-primary-200 from-primary-50 to-secondary-50 text-primary-700 hover:from-primary-100 hover:to-secondary-100 cursor-pointer rounded-full border bg-gradient-to-r px-6 py-3 text-lg transition-all duration-300"
                  key={tag.id}
                  onClick={() => handleTagClick(tag.id, tag.title)}
                  variant="outline"
                >
                  #{tag.title}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 搜索结果 */}
      {!!showSearchResults && (
        <div>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-gray-900">
              {selectedTagId
                ? `标签: #${searchQuery}`
                : `搜索: "${activeSearchQuery}"`}
            </h2>
            <Button onClick={handleClearSearch} size="sm" variant="ghost">
              清除搜索
            </Button>
          </div>

          {isSearchLoading && posts.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <LoadingSpinner className="mb-4" size="lg" />
                <p className="text-gray-600">搜索中...</p>
              </div>
            </div>
          ) : searchError ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <p className="mb-4 text-red-600">搜索失败</p>
                <Button onClick={() => refetch()} variant="default">
                  重试
                </Button>
              </div>
            </div>
          ) : posts.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <p className="text-gray-500">未找到相关内容</p>
              </div>
            </div>
          ) : (
            <SimpleInfiniteScroll
              hasMore={hasNextPage}
              isLoading={isFetchingNextPage}
              onLike={handleLike}
              onLoadMore={handleLoadMore}
              onPostClick={handlePostClick}
              onSave={handleSave}
              posts={posts}
            />
          )}
        </div>
      )}

      {/* 话题详情弹窗 */}
      {!!selectedTopicId && (
        <SimpleImageDetail
          isOpen={!!selectedTopicId}
          onClose={() => {
            setSelectedTopicId(null);
            setCardRect(null);
          }}
          originRect={cardRect}
          topicId={selectedTopicId}
        />
      )}
    </div>
  );
}

/* biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/noNoninteractiveElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/noStaticElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: card actions intentionally capture post state */

import { useNavigate } from "@tanstack/react-router";
import { Bookmark, Heart, MapPin, MessageCircle, Route } from "lucide-react";
import ErrorBoundary from "@/components/common/error-boundary";
import MarkdownRenderer from "@/components/editor/markdown-renderer";
import RichTextContent from "@/components/editor/rich-text-content";
import ImageGallery from "@/components/media/image-gallery";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES } from "@/constants/messages";
import type { Post } from "@/types";
import { formatRelativeTime } from "@/utils/date";

interface PostCardProps {
  onClick: (
    postId: string,
    event?: React.MouseEvent,
    imageIndex?: number
  ) => void;
  onLike: (postId: string) => void;
  onSave: (postId: string) => void;
  post: Post;
  prioritizeImage?: boolean;
}

// 预设的柔和渐变背景组合
const GRADIENT_VARIANTS = [
  "from-primary/5 via-background to-secondary/20 hover:from-primary/10 hover:to-secondary/30",
  "from-blue-500/5 via-background to-cyan-500/10 hover:from-blue-500/10 hover:to-cyan-500/20 dark:from-blue-500/10 dark:to-cyan-500/5",
  "from-rose-500/5 via-background to-orange-500/10 hover:from-rose-500/10 hover:to-orange-500/20 dark:from-rose-500/10 dark:to-orange-500/5",
  "from-violet-500/5 via-background to-fuchsia-500/10 hover:from-violet-500/10 hover:to-fuchsia-500/20 dark:from-violet-500/10 dark:to-fuchsia-500/5",
  "from-emerald-500/5 via-background to-teal-500/10 hover:from-emerald-500/10 hover:to-teal-500/20 dark:from-emerald-500/10 dark:to-teal-500/5",
  "from-amber-500/5 via-background to-yellow-500/10 hover:from-amber-500/10 hover:to-yellow-500/20 dark:from-amber-500/10 dark:to-yellow-500/5",
];

export default function PostCard({
  post,
  onLike,
  onSave,
  onClick,
  prioritizeImage = false,
}: PostCardProps) {
  const navigate = useNavigate();

  const handleImageClick = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    // 跳转到详情页，并传递图片索引
    onClick(post.id, e, index);
  };

  const handleUserClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate({
      search: { userId: post.author.id },
      to: "/profile",
    });
  };

  // 根据 post.id 获取确定的渐变色索引
  const gradientIndex =
    typeof post.id === "string"
      ? post.id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) %
        GRADIENT_VARIANTS.length
      : Number(post.id) % GRADIENT_VARIANTS.length;

  const gradientClass = GRADIENT_VARIANTS[gradientIndex];

  return (
    <Card
      className={`group relative w-full cursor-pointer overflow-hidden rounded-3xl border border-transparent transition-all duration-300 ${
        post.images.length === 0
          ? `bg-gradient-to-br ${gradientClass} shadow-sm hover:shadow-md`
          : "bg-card gap-0 pt-0 shadow-sm ring-0 hover:translate-y-[-2px] hover:shadow-xl dark:border-white/10 dark:shadow-none dark:hover:shadow-white/5"
      }`}
      onClick={(e) => onClick(post.id, e)}
    >
      {/* 图片部分 */}
      {post.images.length > 0 && (
        <div className="relative overflow-hidden">
          <ErrorBoundary
            fallback={
              <div className="bg-muted/50 flex h-48 w-full items-center justify-center">
                <span className="text-muted-foreground text-sm">
                  {MESSAGES.ERROR.IMAGE_LOAD_FAILED}
                </span>
              </div>
            }
          >
            <ImageGallery
              className="transition-all duration-700 group-hover:scale-105"
              images={post.images}
              maxDisplay={9}
              onImageClick={handleImageClick}
              prioritizeFirstImage={prioritizeImage}
            />
          </ErrorBoundary>
          {/* 渐变遮罩，让文字更清晰 */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </div>
      )}

      {/* 纯文本动态的装饰性元素 */}
      {post.images.length === 0 && (
        <>
          {/* 右上角装饰 - 使用 currentColor 实现自适应颜色 */}
          <div className="absolute -top-6 -right-6 opacity-[0.03] transition-all duration-500 group-hover:scale-110 group-hover:rotate-12 group-hover:opacity-[0.08]">
            <div className="border-foreground/50 text-foreground flex h-32 w-32 items-center justify-center rounded-full border-[12px]">
              <div className="bg-foreground/30 h-16 w-16 rounded-full" />
            </div>
          </div>

          {/* 左下角装饰纹理 */}
          <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-gradient-to-tr from-white/10 to-transparent opacity-30 blur-2xl transition-all duration-500 group-hover:scale-125" />

          {/* 引用符号装饰 */}
          <div className="text-foreground/5 group-hover:text-foreground/10 absolute top-6 left-6 font-serif text-6xl leading-none transition-all duration-300 select-none group-hover:translate-y-[-2px]">
            “
          </div>
        </>
      )}

      {/* 内容部分 */}
      <CardContent
        className={`${post.images.length === 0 ? "relative z-10 p-7 pt-12" : "p-5 pb-4"}`}
      >
        {/* 纯文本动态的引用标记 - 已移除，改为背景装饰 */}

        <div className="mb-3 flex items-start justify-between gap-2">
          <h3
            className={`text-foreground group-hover:text-primary/90 line-clamp-3 min-w-0 font-bold tracking-tight transition-colors ${
              post.images.length === 0
                ? "text-xl leading-relaxed"
                : "line-clamp-2 text-lg"
            }`}
          >
            {post.title}
          </h3>
          {post.hasRouteData === true && (
            <Badge
              className="shrink-0 gap-1 font-normal"
              data-route-badge
              variant="secondary"
            >
              <Route aria-hidden size={12} />
              轨迹
            </Badge>
          )}
        </div>
        {post.contentType === "markdown" ? (
          <div
            className={`text-muted-foreground mb-4 leading-relaxed ${
              post.images.length === 0 ? "text-base" : "text-sm"
            } ${post.images.length === 0 ? "line-clamp-5" : "line-clamp-3"}`}
          >
            <MarkdownRenderer content={post.content} />
          </div>
        ) : (
          <RichTextContent
            className={`text-muted-foreground mb-4 leading-relaxed ${
              post.images.length === 0 ? "text-base" : "text-sm"
            }`}
            content={post.content}
            maxLines={post.images.length === 0 ? 5 : 3}
          />
        )}

        {/* 标签 */}
        {post.tags.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((tag) => (
              <Badge
                className="bg-secondary/50 text-secondary-foreground hover:bg-secondary hover:text-primary cursor-pointer rounded-md px-2 py-0.5 text-xs font-normal transition-all"
                key={tag}
                variant="secondary"
              >
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        {/* 位置和时间信息的行 */}
        <div className="text-muted-foreground/80 mb-4 flex items-center justify-between text-xs">
          {!!post.location && (
            <div className="flex max-w-[60%] items-center gap-1 truncate">
              <MapPin className="shrink-0" size={12} />
              <span className="truncate">{post.location}</span>
            </div>
          )}
          <span className={post.location ? "shrink-0" : "w-full text-left"}>
            {formatRelativeTime(post.createdAt)}
          </span>
        </div>

        {/* 用户信息和互动按钮的容器 */}
        <div className="border-border/50 flex items-center justify-between pt-2">
          {/* 用户信息 */}
          <div
            className="group/avatar flex max-w-[40%] min-w-0 cursor-pointer items-center gap-2.5"
            onClick={handleUserClick}
          >
            <Avatar className="ring-background h-7 w-7 ring-2 transition-transform group-hover/avatar:scale-105">
              <AvatarImage alt={post.author.name} src={post.author.avatar} />
              <AvatarFallback className="bg-primary/10 text-primary text-xs">
                {post.author.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="text-foreground group-hover/avatar:text-primary truncate text-sm font-medium transition-colors">
              {post.author.name}
            </div>
          </div>

          {/* 互动按钮 */}
          <div className="flex shrink-0 items-center gap-1">
            <Button
              className={`flex h-8 items-center gap-1 rounded-full px-2 transition-all duration-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 ${
                post.isLiked ? "text-red-500" : "text-muted-foreground"
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onLike(post.id);
              }}
              size="sm"
              variant="ghost"
            >
              <Heart
                className={`transition-transform duration-300 ${post.isLiked ? "scale-110 fill-current" : "group-hover:scale-110"}`}
                size={16}
              />
              <span className="text-xs font-medium tabular-nums">
                {post.likes > 0 ? post.likes : ""}
              </span>
            </Button>

            <Button
              className="text-muted-foreground flex h-8 items-center gap-1 rounded-full px-2 transition-all duration-300 hover:bg-blue-50 hover:text-blue-500 dark:hover:bg-blue-950/30"
              size="sm"
              variant="ghost"
            >
              <MessageCircle
                className="transition-transform duration-300 group-hover:scale-110"
                size={16}
              />
              <span className="text-xs font-medium tabular-nums">
                {post.comments > 0 ? post.comments : ""}
              </span>
            </Button>

            <Button
              className={`flex h-8 items-center gap-1 rounded-full px-2 transition-all duration-300 hover:bg-amber-50 hover:text-amber-500 dark:hover:bg-amber-950/30 ${
                post.isSaved ? "text-amber-500" : "text-muted-foreground"
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onSave(post.id);
              }}
              size="sm"
              variant="ghost"
            >
              <Bookmark
                className={`transition-transform duration-300 ${post.isSaved ? "scale-110 fill-current" : "group-hover:scale-110"}`}
                size={16}
              />
              <span className="text-xs font-medium tabular-nums">
                {post.saves > 0 ? post.saves : ""}
              </span>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

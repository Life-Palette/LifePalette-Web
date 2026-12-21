/* biome-ignore-all lint/suspicious/noAssignInExpressions: this existing integration requires the current implementation */
/* biome-ignore-all lint/suspicious/noUnnecessaryConditions: this existing integration requires the current implementation */
/* biome-ignore-all lint/style/useFilenamingConvention: TanStack Router route params require this filename */
/* biome-ignore-all lint/performance/noJsxPropsBind: route actions intentionally capture route state */

import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  Calendar,
  ChevronLeft,
  ChevronRight,
  List,
  Share2,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import MarkdownPreview from "@/components/changelog/markdown-preview";
import LoadingSpinner from "@/components/common/loading-spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useChangelogByIdentifier, useChangelogs } from "@/hooks/use-changelog";
import { cn } from "@/lib/utils";
import type { ChangelogType } from "@/types";

// 大纲项类型
interface TocItem {
  id: string;
  level: number;
  text: string;
}

// 从 Markdown 内容中提取标题
function extractHeadings(content: string): TocItem[] {
  const headingRegex = /^(?<hashes>#{1,4})\s+(?<heading>.+)$/gmu;
  const headings: TocItem[] = [];
  let match: RegExpExecArray | null;

  while ((match = headingRegex.exec(content)) !== null) {
    const level = match[1].length;
    const text = match[2].trim();
    // 生成 ID：移除 emoji 和特殊字符，转为小写
    const id = text
      .replace(/[\u{1F600}-\u{1F64F}]/gu, "") // 移除 emoji
      .replace(/[^\w\u4e00-\u9fa5\s-]/gu, "") // 保留中文、字母、数字
      .trim()
      .replace(/\s+/gu, "-")
      .toLowerCase();

    if (text && level <= 4) {
      headings.push({ id, level, text });
    }
  }
  return headings;
}

// 大纲组件
function TableOfContents({
  headings,
  activeId,
}: {
  headings: TocItem[];
  activeId: string;
}) {
  const handleClick = (id: string) => {
    const element = document.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      // 更新 URL hash，方便分享
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  if (headings.length === 0) {
    return null;
  }

  return (
    <nav className="space-y-1">
      <div className="text-foreground mb-3 flex items-center gap-2 text-sm font-medium">
        <List className="h-4 w-4" />
        <span>目录</span>
      </div>
      <div className="space-y-1 text-sm">
        {headings.map((heading, index) => {
          const isNewSection = heading.level === 1 && index > 0;
          return (
            <div key={heading.id}>
              {!!isNewSection && (
                <div className="border-border/40 my-4 border-t" />
              )}
              <button
                className={cn(
                  "block w-full rounded px-2 py-1.5 text-left transition-colors",
                  // 层级缩进
                  heading.level === 1 &&
                    "text-foreground mt-3 mb-1 font-semibold",
                  heading.level === 2 && "pl-4 font-medium",
                  heading.level === 3 && "text-muted-foreground pl-7",
                  heading.level === 4 &&
                    "text-muted-foreground/80 pl-10 text-[13px]",
                  // 激活状态
                  activeId === heading.id
                    ? "bg-primary/5 text-primary"
                    : "hover:bg-muted/50 hover:text-foreground"
                )}
                onClick={() => handleClick(heading.id)}
                type="button"
              >
                <span className="line-clamp-1">{heading.text}</span>
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

// 更新类型配置
const typeConfig: Record<
  ChangelogType,
  { label: string; icon: React.ReactNode; className: string; bgClass: string }
> = {
  breaking: {
    bgClass: "from-orange-500/5 to-orange-500/0",
    className:
      "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
    icon: <AlertTriangle className="h-4 w-4" />,
    label: "破坏性变更",
  },
  bugfix: {
    bgClass: "from-red-500/5 to-red-500/0",
    className: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
    icon: <Bug className="h-4 w-4" />,
    label: "Bug 修复",
  },
  feature: {
    bgClass: "from-emerald-500/5 to-emerald-500/0",
    className:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: <Sparkles className="h-4 w-4" />,
    label: "新功能",
  },
  improvement: {
    bgClass: "from-blue-500/5 to-blue-500/0",
    className:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    icon: <Zap className="h-4 w-4" />,
    label: "优化改进",
  },
};

// 格式化日期
function formatDate(dateString: string | null): string {
  if (!dateString) {
    return "";
  }
  const date = new Date(dateString);
  return date.toLocaleDateString("zh-CN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ChangelogDetailPage() {
  const { version } = Route.useParams();
  const {
    data: changelog,
    isLoading,
    error,
  } = useChangelogByIdentifier(version);
  const [activeId, setActiveId] = useState("");
  const hasScrolledToHash = useRef(false);

  // 获取所有日志用于导航
  const { data: allLogs } = useChangelogs({ pageSize: 100 });
  const allChangelogs = allLogs?.pages.flatMap((page) => page.items) || [];

  // 查找当前日志在列表中的索引
  const currentIndex = allChangelogs.findIndex(
    (log) => log.version === version
  );
  const prevLog = currentIndex > 0 ? allChangelogs[currentIndex - 1] : null;
  const nextLog =
    currentIndex < allChangelogs.length - 1
      ? allChangelogs[currentIndex + 1]
      : null;

  // 提取大纲
  const headings = useMemo(() => {
    if (!changelog?.content) {
      return [];
    }
    return extractHeadings(changelog.content);
  }, [changelog?.content]);

  // 页面加载时，根据 URL hash 滚动到对应锚点
  useEffect(() => {
    if (hasScrolledToHash.current || headings.length === 0) {
      return;
    }

    const hash = window.location.hash.slice(1); // 移除 # 前缀
    if (!hash) {
      return;
    }

    // 解码 URL 编码的 hash（如 %E4%B8%AA%E4%BA%BA%E7%A9%BA%E9%97%B4 -> 个人空间）
    const decodedHash = decodeURIComponent(hash);

    // 轮询等待 DOM 元素渲染完成
    let attempts = 0;
    const maxAttempts = 20;
    const checkElement = () => {
      const element = document.querySelector<HTMLElement>(
        `#${CSS.escape(decodedHash)}`
      );
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveId(decodedHash);
        hasScrolledToHash.current = true;
      } else if (attempts < maxAttempts) {
        attempts += 1;
        requestAnimationFrame(checkElement);
      }
    };
    checkElement();
  }, [headings]);

  // 监听滚动，更新当前激活的标题
  useEffect(() => {
    const handleScroll = () => {
      const headingElements = headings
        .map((h) => document.querySelector<HTMLElement>(`#${CSS.escape(h.id)}`))
        .filter(Boolean) as HTMLElement[];

      for (let i = headingElements.length - 1; i >= 0; i -= 1) {
        const el = headingElements[i];
        const rect = el.getBoundingClientRect();
        if (rect.top <= 100) {
          setActiveId(headings[i].id);
          return;
        }
      }
      if (headings.length > 0) {
        setActiveId(headings[0].id);
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [headings]);

  // 分享功能（包含当前锚点）
  const handleShare = async () => {
    const baseUrl = window.location.origin + window.location.pathname;
    const url = activeId ? `${baseUrl}#${activeId}` : baseUrl;
    if (navigator.share) {
      try {
        await navigator.share({
          text: `查看 LifePalette ${changelog?.version} 更新日志`,
          title: `${changelog?.version} - ${changelog?.title}`,
          url,
        });
      } catch {
        // 用户取消分享
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("链接已复制到剪贴板");
    }
  };

  // 加载状态
  if (isLoading) {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" text="加载中..." />
      </div>
    );
  }

  // 错误状态
  if (error || !changelog) {
    return (
      <div className="bg-background flex min-h-screen flex-col items-center justify-center px-4">
        <div className="text-center">
          <h2 className="text-foreground mb-2 text-2xl font-semibold">
            未找到该版本
          </h2>
          <p className="text-muted-foreground mb-6">
            版本 {version} 不存在或已被删除
          </p>
          <Link to="/changelog">
            <Button>
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回更新日志
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const config = typeConfig[changelog.type] || typeConfig.feature;

  return (
    <div className="bg-background min-h-screen">
      {/* 顶部导航 */}
      <header className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/changelog">
            <Button className="gap-2" size="sm" variant="ghost">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">返回列表</span>
            </Button>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              className="gap-2"
              onClick={handleShare}
              size="sm"
              variant="outline"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">分享</span>
            </Button>
          </div>
        </div>
      </header>

      {/* 主体布局：内容 + 侧边大纲 */}
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex gap-8">
          {/* 主内容区域 */}
          <main className="min-w-0 flex-1">
            {/* 版本信息头部 */}
            <div
              className={cn(
                "mb-8 rounded-2xl bg-gradient-to-b p-8",
                config.bgClass
              )}
            >
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <h1 className="text-foreground font-mono text-3xl font-bold sm:text-4xl">
                  {changelog.version}
                </h1>
                <Badge
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1",
                    config.className
                  )}
                  variant="outline"
                >
                  {config.icon}
                  {config.label}
                </Badge>
              </div>

              <h2 className="text-foreground mb-4 text-xl font-medium sm:text-2xl">
                {changelog.title}
              </h2>

              {!!changelog.publishedAt && (
                <div className="text-muted-foreground flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>发布于 {formatDate(changelog.publishedAt)}</span>
                </div>
              )}
            </div>

            {/* Markdown 内容 */}
            <Card className="mb-8">
              <CardContent className="p-6 sm:p-8">
                <MarkdownPreview content={changelog.content} />
              </CardContent>
            </Card>

            {/* 版本导航 */}
            <Separator className="my-8" />

            <div className="grid grid-cols-2 gap-4">
              {prevLog ? (
                <Link
                  className="group"
                  params={{ version: prevLog.version }}
                  to="/changelog/$version"
                >
                  <Card className="hover:bg-muted/50 h-full p-4 transition-colors">
                    <div className="text-muted-foreground mb-1 flex items-center gap-2 text-sm">
                      <ChevronLeft className="h-4 w-4" />
                      <span>上一版本</span>
                    </div>
                    <div className="text-foreground group-hover:text-primary font-mono font-semibold transition-colors">
                      {prevLog.version}
                    </div>
                    <div className="text-muted-foreground mt-1 line-clamp-1 text-sm">
                      {prevLog.title}
                    </div>
                  </Card>
                </Link>
              ) : (
                <div />
              )}

              {nextLog ? (
                <Link
                  className="group"
                  params={{ version: nextLog.version }}
                  to="/changelog/$version"
                >
                  <Card className="hover:bg-muted/50 h-full p-4 text-right transition-colors">
                    <div className="text-muted-foreground mb-1 flex items-center justify-end gap-2 text-sm">
                      <span>下一版本</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                    <div className="text-foreground group-hover:text-primary font-mono font-semibold transition-colors">
                      {nextLog.version}
                    </div>
                    <div className="text-muted-foreground mt-1 line-clamp-1 text-sm">
                      {nextLog.title}
                    </div>
                  </Card>
                </Link>
              ) : (
                <div />
              )}
            </div>
          </main>

          {/* 侧边大纲 - 仅在大屏显示 */}
          {headings.length > 0 && (
            <aside className="hidden w-64 shrink-0 lg:block">
              <div className="sticky top-20">
                <Card className="max-h-[calc(100vh-6rem)] overflow-y-auto p-4">
                  <TableOfContents activeId={activeId} headings={headings} />
                </Card>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/changelog/$version")({
  component: ChangelogDetailPage,
});

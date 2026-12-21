/* biome-ignore-all lint/performance/noJsxPropsBind: route actions intentionally capture route state */

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, History } from "lucide-react";
import { useMemo } from "react";
import ChangelogList from "@/components/changelog/changelog-list";
import KeepAlivePage from "@/components/common/keep-alive-page";
import ScrollRestoreContainer from "@/components/common/scroll-restore-container";
import { Button } from "@/components/ui/button";
import { useChangelogs } from "@/hooks/use-changelog";

function ChangelogPage() {
  const { data, isLoading, hasNextPage, fetchNextPage } = useChangelogs({
    pageSize: 10,
  });

  // 合并所有页面的数据
  const changelogs = useMemo(() => {
    if (!data?.pages) {
      return [];
    }
    return data.pages.flatMap((page) => page.items);
  }, [data]);

  return (
    <div className="bg-background mx-auto min-h-screen max-w-3xl">
      {/* 页面头部 */}
      <div className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 border-b backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-4">
          <Link to="/">
            <Button className="h-8 w-8" size="icon" variant="ghost">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <History className="text-primary h-5 w-5" />
            <h1 className="text-foreground text-xl font-semibold">更新日志</h1>
          </div>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="p-4" id="changelog-scroll-container">
        <ChangelogList
          changelogs={changelogs}
          hasMore={hasNextPage}
          isLoading={isLoading}
          onLoadMore={() => fetchNextPage()}
        />
      </div>
    </div>
  );
}

export const Route = createFileRoute("/changelog")({
  component: () => (
    <KeepAlivePage enableScrollRestore={false} name="changelog">
      <ScrollRestoreContainer
        className="h-screen overflow-auto"
        pageKey="changelog"
      >
        <ChangelogPage />
      </ScrollRestoreContainer>
    </KeepAlivePage>
  ),
});

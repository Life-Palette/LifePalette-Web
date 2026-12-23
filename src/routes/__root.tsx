import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { AliveScope } from "react-activation";
import EmailBindChecker from "@/components/auth/email-bind-checker";
import ErrorBoundary from "@/components/common/error-boundary";
import { HubAnalyticsPageViews } from "@/components/common/hub-analytics";
import { TooltipProvider } from "@/components/ui/tooltip";
import { queryClient } from "@/lib/query-client";

export const Route = createRootRoute({
  component: () => (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ErrorBoundary>
          <AliveScope>
            <div className="bg-background text-foreground min-h-screen">
              <Outlet />
              <HubAnalyticsPageViews />
            </div>
            {/* 邮箱绑定检查弹窗 */}
            <EmailBindChecker />
          </AliveScope>
        </ErrorBoundary>
      </TooltipProvider>
      {/* React Query DevTools - 仅在开发环境显示 */}
      {!!import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  ),
});

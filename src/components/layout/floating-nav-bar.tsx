import { Link, useNavigate } from "@tanstack/react-router";
import { Home, Palette, Plus, Search, User } from "lucide-react";
import { useCallback } from "react";
import { useIsAuthenticated } from "@/hooks/use-auth";

interface FloatingNavBarProps {
  activeTab: string;
  onLogin: () => void;
}

export default function FloatingNavBar({
  activeTab,
  onLogin,
}: FloatingNavBarProps) {
  const { isAuthenticated } = useIsAuthenticated();

  // TODO: 暂时屏蔽聊天功能
  // const { data: roomsData } = useQuery({
  //   queryKey: ["chatRooms"],
  //   queryFn: () => apiService.getChatRooms({ page: 1, size: 50 }),
  //   enabled: isAuthenticated,
  //   refetchInterval: 30000,
  // });
  // const unreadCount =
  //   roomsData?.result?.list?.reduce((sum, room) => sum + (room.unreadCount || 0), 0) || 0;

  const navItems = [
    { icon: Home, id: "home", label: "首页", path: "/", requireAuth: false },
    {
      icon: Search,
      id: "search",
      label: "发现",
      path: "/search",
      requireAuth: false,
    },
    // 中间留给发布按钮
    {
      icon: Palette,
      id: "colors",
      label: "色集",
      path: "/colors",
      requireAuth: true,
    },
    {
      icon: User,
      id: "profile",
      label: "我的",
      path: "/profile",
      requireAuth: true,
    },
  ];

  const navigate = useNavigate();
  const leftItems = navItems.slice(0, 2);
  const rightItems = navItems.slice(2);

  const handlePublishClick = useCallback(() => {
    if (isAuthenticated) {
      navigate({ to: "/publish" });
    } else {
      onLogin();
    }
  }, [isAuthenticated, navigate, onLogin]);

  const renderNavItem = (item: (typeof navItems)[number]) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const isDisabled = item.requireAuth && !isAuthenticated;

    if (isDisabled) {
      return (
        <button
          className="text-muted-foreground/50 hover:text-muted-foreground relative cursor-pointer rounded-full p-3 transition-all duration-300"
          key={item.id}
          onClick={onLogin}
          type="button"
        >
          <Icon size={18} />
          <div className="bg-destructive/50 absolute -top-1 -right-1 h-2 w-2 rounded-full" />
        </button>
      );
    }

    const badge = "badge" in item ? item.badge : undefined;
    const hasBadge = typeof badge === "number" && badge > 0;

    return (
      <Link
        className={`relative rounded-full p-3 transition-all duration-300 ${
          isActive
            ? "bg-primary text-primary-foreground shadow-primary/25 scale-110 shadow-lg"
            : "text-muted-foreground hover:bg-accent hover:text-foreground hover:scale-105"
        }`}
        key={item.id}
        preload="intent"
        search={item.id === "profile" ? { userId: undefined } : undefined}
        title={item.label}
        to={item.path}
      >
        <Icon className={isActive ? "drop-shadow-sm" : ""} size={18} />
        {!!isActive && (
          <div className="absolute -top-1 left-1/2 h-1 w-1 -translate-x-1/2 transform animate-pulse rounded-full bg-current" />
        )}
        {!!hasBadge && (
          <div className="bg-destructive absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1">
            <span className="text-destructive-foreground text-[10px] leading-none font-bold">
              {badge > 99 ? "99+" : String(badge)}
            </span>
          </div>
        )}
      </Link>
    );
  };

  return (
    <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 transform">
      <div className="border-border/50 bg-background/80 dark:bg-background/80 rounded-full border px-4 py-3 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2">
          {leftItems.map(renderNavItem)}

          {/* 中间发布按钮 */}
          <button
            className={`ring-background relative mx-1 -my-1 flex h-10 w-10 items-center justify-center rounded-full ring-4 transition-all duration-300 hover:scale-110 active:scale-95 ${
              activeTab === "publish"
                ? "bg-primary text-primary-foreground shadow-primary/25 scale-110 shadow-lg"
                : "border-border/60 bg-background text-muted-foreground hover:bg-accent hover:text-foreground border"
            }`}
            onClick={handlePublishClick}
            title="发布"
            type="button"
          >
            <Plus size={18} strokeWidth={2.5} />
          </button>

          {rightItems.map(renderNavItem)}
        </div>
      </div>
    </div>
  );
}

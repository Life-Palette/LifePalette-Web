import { useVirtualizer } from "@tanstack/react-virtual";
import { Check, Copy, Image, Loader2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import ImagePreview from "@/components/media/image-preview";
import OptimizedImage from "@/components/media/optimized-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ColorItem, FileItem } from "./types";
import { getLuminance, hexToRgb } from "./types";

interface ColorDetailPanelProps {
  color: ColorItem | null;
  files: FileItem[];
  hasMore: boolean;
  isFetchingMore: boolean;
  isLoading: boolean;
  onClose: () => void;
  onLoadMore: () => void;
}

export default function ColorDetailPanel({
  color,
  files,
  isLoading,
  isFetchingMore,
  hasMore,
  onLoadMore,
  onClose,
}: ColorDetailPanelProps) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const parentRef = useRef<HTMLDivElement>(null);

  // 每行3个，计算行数
  const rowCount = Math.ceil(files.length / 3);

  // 虚拟列表配置
  const virtualizer = useVirtualizer({
    count: rowCount,
    estimateSize: useCallback(() => 120, []),
    getScrollElement: () => parentRef.current,
    overscan: 2,
  });

  // 监听滚动到底部
  const virtualItems = virtualizer.getVirtualItems();
  const lastItem = virtualItems.at(-1);

  useEffect(() => {
    if (!lastItem) {
      return;
    }
    if (lastItem.index >= rowCount - 2 && hasMore && !isFetchingMore) {
      onLoadMore();
    }
  }, [lastItem, rowCount, hasMore, isFetchingMore, onLoadMore]);

  // 打开图片预览
  const handleImageClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const index = Number(event.currentTarget.dataset.index);
      setPreviewIndex(index);
      setPreviewOpen(true);
    },
    []
  );

  const handleCopy = useCallback(() => {
    if (!color) {
      return;
    }
    navigator.clipboard.writeText(color.hex);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [color]);

  const handleDialogOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        onClose();
      }
    },
    [onClose]
  );

  const handlePreviewClose = useCallback(() => setPreviewOpen(false), []);

  if (!color) {
    return null;
  }

  const rgb = hexToRgb(color.hex);
  const luminance = getLuminance(color.hex);
  const textColor = luminance > 0.5 ? "text-black" : "text-white";

  let imageContent: ReactNode;
  if (isLoading) {
    imageContent = (
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton className="aspect-square rounded-lg" key={i} />
        ))}
      </div>
    );
  } else if (files.length > 0) {
    imageContent = (
      <div
        className="min-h-0 flex-1 overflow-auto"
        ref={parentRef}
        style={{ maxHeight: "300px" }}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            position: "relative",
            width: "100%",
          }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const startIndex = virtualRow.index * 3;
            const rowFiles = files.slice(startIndex, startIndex + 3);

            return (
              <div
                className="grid grid-cols-3 gap-3 pb-3"
                data-index={virtualRow.index}
                key={virtualRow.key}
                ref={virtualizer.measureElement}
                style={{
                  left: 0,
                  position: "absolute",
                  top: 0,
                  transform: `translateY(${virtualRow.start}px)`,
                  width: "100%",
                }}
              >
                {rowFiles.map((file, idx) => {
                  const globalIndex = startIndex + idx;
                  return (
                    <button
                      className="group bg-muted relative aspect-square cursor-pointer overflow-hidden rounded-lg border-0 p-0 text-left"
                      data-index={globalIndex}
                      key={file.id}
                      onClick={handleImageClick}
                      type="button"
                    >
                      <OptimizedImage
                        className="h-full w-full transition-transform duration-300 group-hover:scale-110"
                        image={file}
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="text-xs font-medium text-white">
                          点击预览
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {/* 加载更多指示器 */}
        {!!isFetchingMore && (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="text-muted-foreground h-5 w-5 animate-spin" />
            <span className="text-muted-foreground ml-2 text-sm">
              加载中...
            </span>
          </div>
        )}
        {!hasMore && files.length > 0 && (
          <div className="text-muted-foreground py-4 text-center text-sm">
            已加载全部
          </div>
        )}
      </div>
    );
  } else {
    imageContent = (
      <div className="text-muted-foreground flex flex-col items-center justify-center py-8">
        <Image className="h-12 w-12 opacity-50" />
        <p className="mt-2 text-sm">暂无相关图片</p>
      </div>
    );
  }

  return (
    <>
      <Dialog onOpenChange={handleDialogOpenChange} open={!!color}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          {/* 颜色展示区 */}
          <div
            className="relative h-48 w-full flex-shrink-0"
            style={{ backgroundColor: color.hex }}
          >
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={cn(
                  "font-mono text-3xl font-bold tracking-wider",
                  textColor
                )}
              >
                {color.hex.toUpperCase()}
              </span>
              {!!rgb && (
                <span
                  className={cn("mt-2 font-mono text-sm opacity-80", textColor)}
                >
                  RGB({rgb.r}, {rgb.g}, {rgb.b})
                </span>
              )}
              <Button
                className={cn(
                  "mt-4 rounded-full bg-white/20 backdrop-blur-sm hover:bg-white/30",
                  textColor
                )}
                onClick={handleCopy}
                size="sm"
                variant="ghost"
              >
                {copied ? (
                  <>
                    <Check className="mr-2 h-4 w-4" /> 已复制
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" /> 复制色值
                  </>
                )}
              </Button>
            </div>
            <div className="from-background absolute right-0 bottom-0 left-0 h-8 bg-gradient-to-t to-transparent" />
          </div>

          {/* 相关图片区 - 虚拟列表 */}
          <div className="flex min-h-0 flex-1 flex-col p-6">
            <div className="mb-4 flex flex-shrink-0 items-center gap-2">
              <Image className="text-muted-foreground h-5 w-5" />
              <h3 className="font-semibold">包含此颜色的图片</h3>
              <span className="text-muted-foreground text-sm">
                ({color.count})
              </span>
            </div>

            {imageContent}
          </div>
        </DialogContent>
      </Dialog>

      {/* 图片预览 */}
      <ImagePreview
        images={files}
        initialIndex={previewIndex}
        isOpen={previewOpen}
        onClose={handlePreviewClose}
      />
    </>
  );
}

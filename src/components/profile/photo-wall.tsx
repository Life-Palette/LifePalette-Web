/* biome-ignore-all lint/a11y/noNoninteractiveElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/noStaticElementInteractions: this existing integration requires the current implementation */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: photo wall callbacks intentionally capture selection state */

import { useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Copy, EyeOff, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import LoadingSpinner from "@/components/common/loading-spinner";
import LottieAnimation from "@/components/lottie/lottie-animation";
import ImagePreview from "@/components/media/image-preview";
import OptimizedImage from "@/components/media/optimized-image";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { queryKeys } from "@/constants/query-keys";
import type { UserFileImage } from "@/hooks/use-files";
import { useDeleteFile, useInfiniteUserFiles } from "@/hooks/use-files";

import PhotoWallUploader from "./photo-wall-uploader";

// 网格列数配置
const COLUMNS = 6;

interface PhotoWallProps {
  isOwnProfile?: boolean; // 是否是自己的个人中心
  onImageClick?: (image: UserFileImage, index: number) => void;
  userId?: string;
}

export default function PhotoWall({
  userId,
  isOwnProfile = false,
  onImageClick,
}: PhotoWallProps) {
  const [deleteTarget, setDeleteTarget] = useState<UserFileImage | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [editPhotoUid, setEditPhotoUid] = useState<string>();
  const queryClient = useQueryClient();

  const {
    data: filesData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteUserFiles(userId, {
    size: 30,
    sort: "created_at,desc",
  });

  const deleteFileMutation = useDeleteFile();

  const photos = useMemo(
    () => filesData?.pages.flatMap((page) => page.items) ?? [],
    [filesData]
  );
  const parentRef = useRef<HTMLDivElement>(null);

  // 将照片按行分组
  const rows = useMemo(() => {
    const result: UserFileImage[][] = [];
    for (let i = 0; i < photos.length; i += COLUMNS) {
      result.push(photos.slice(i, i + COLUMNS));
    }
    return result;
  }, [photos]);

  // 虚拟列表配置
  const virtualizer = useVirtualizer({
    count: rows.length,
    estimateSize: () => 120, // 估算每行高度
    getScrollElement: () => parentRef.current,
    overscan: 3,
  });

  // 监听滚动到底部，触发加载更多
  const virtualItems = virtualizer.getVirtualItems();
  const [lastItem] = virtualItems.slice(-1);

  useEffect(() => {
    if (!lastItem) {
      return;
    }
    // 当滚动到最后3行时，触发加载更多
    if (
      lastItem.index >= rows.length - 3 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [lastItem, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleImageClick = useCallback(
    (image: UserFileImage, index: number) => {
      if (onImageClick) {
        onImageClick(image, index);
      } else {
        // 打开预览
        setPreviewIndex(index);
        setPreviewOpen(true);
      }
    },
    [onImageClick]
  );

  // 复制图片 URL
  const handleCopyUrl = useCallback(
    async (photo: UserFileImage, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(photo.url);
        toast.success("链接已复制到剪贴板");
      } catch {
        toast.error("复制失败，请重试");
      }
    },
    []
  );

  // 确认删除
  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteFileMutation.mutateAsync(deleteTarget.sec_uid);
      toast.success("删除成功");
      setDeleteTarget(null);
    } catch {
      toast.error("删除失败，请重试");
    }
  }, [deleteTarget, deleteFileMutation]);

  // 上传成功回调
  const handleUploadSuccess = useCallback(() => {
    // 刷新文件列表
    queryClient.invalidateQueries({
      queryKey: queryKeys.files.all,
      refetchType: "all",
    });
    queryClient.invalidateQueries({ queryKey: queryKeys.topics.all });
  }, [queryClient]);

  return (
    <>
      {!!(isLoading && photos.length === 0) && (
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      )}
      {!!(!isLoading && photos.length === 0) && (
        <LottieAnimation
          actionButton={
            isOwnProfile ? (
              <Button
                className="gap-1.5"
                onClick={() => setUploadDialogOpen(true)}
              >
                <Plus size={16} />
                上传图片
              </Button>
            ) : undefined
          }
          emptyDescription={
            isOwnProfile ? "上传你的照片，让它们在这里展示" : "TA还没有上传照片"
          }
          emptyTitle={isOwnProfile ? "还没有照片" : "TA还没有照片"}
          height={200}
          type="empty"
          width={200}
        />
      )}
      {!!photos.length && (
        <div className="space-y-4">
          {/* 照片统计和上传按钮 */}
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground text-sm">
              共{" "}
              <span className="text-foreground font-medium">
                {filesData?.pages[0]?.total || 0}
              </span>{" "}
              张照片
            </p>
            {!!isOwnProfile && (
              <Button
                className="gap-1.5"
                onClick={() => setUploadDialogOpen(true)}
                size="sm"
                variant="outline"
              >
                <Plus size={14} />
                上传图片
              </Button>
            )}
          </div>

          {/* 虚拟列表容器 */}
          <div className="h-[calc(100vh-280px)] overflow-auto" ref={parentRef}>
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                position: "relative",
                width: "100%",
              }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const rowPhotos = rows[virtualRow.index];
                return (
                  <div
                    className="grid grid-cols-3 gap-1 pb-1 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6"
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
                    {rowPhotos.map((photo) => {
                      const globalIndex = photos.findIndex(
                        (p) => p.sec_uid === photo.sec_uid
                      );
                      return (
                        <div
                          className="group bg-muted relative aspect-square cursor-pointer overflow-hidden rounded-md transition-all hover:z-10 hover:shadow-lg"
                          data-photo-wall-tile
                          key={photo.sec_uid}
                          onClick={(event) => {
                            // Portaled action menu clicks bubble through React, not the tile DOM.
                            if (
                              !(
                                event.target instanceof Node &&
                                event.currentTarget.contains(event.target)
                              )
                            ) {
                              return;
                            }
                            handleImageClick(photo, globalIndex);
                          }}
                        >
                          <OptimizedImage
                            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                            image={photo}
                            loading="lazy"
                            objectFit="cover"
                            quality={70}
                          />
                          {/* 私密标识 */}
                          {!!photo.isPrivate && (
                            <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 backdrop-blur-sm">
                              <EyeOff className="text-white/90" size={10} />
                              <span className="text-[10px] text-white/90">
                                仅自己
                              </span>
                            </div>
                          )}
                          {/* 悬停遮罩 */}
                          <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
                          {!!isOwnProfile && (
                            <div className="absolute top-1 right-1 opacity-0 transition-opacity group-hover:opacity-100">
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  aria-label="照片操作"
                                  className="rounded bg-black/60 p-1 hover:bg-black/80"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <MoreVertical
                                    className="text-white"
                                    size={14}
                                  />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={(e) => handleCopyUrl(photo, e)}
                                  >
                                    <Copy className="mr-2" size={14} />
                                    复制链接
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    data-photo-wall-edit
                                    onSelect={(event) => {
                                      event.stopPropagation();
                                      setEditPhotoUid(photo.sec_uid);
                                      setUploadDialogOpen(true);
                                    }}
                                  >
                                    <Pencil className="mr-2" size={14} />
                                    编辑
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeleteTarget(photo);
                                    }}
                                  >
                                    <Trash2 className="mr-2" size={14} />
                                    删除
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* 加载状态 */}
            {!!isFetchingNextPage && (
              <div className="flex items-center justify-center py-4">
                <LoadingSpinner size="sm" />
              </div>
            )}
            {!hasNextPage && photos.length > 0 && (
              <div className="text-muted-foreground py-4 text-center text-sm">
                已加载全部照片
              </div>
            )}
          </div>

          {/* 删除确认对话框 */}
          <AlertDialog
            onOpenChange={(open) => !open && setDeleteTarget(null)}
            open={!!deleteTarget}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认删除</AlertDialogTitle>
                <AlertDialogDescription>
                  {deleteTarget?.hasTopic ? (
                    <span className="text-destructive">
                      ⚠️
                      此照片已被文章引用，删除后相关文章中的图片将无法显示。确定要删除吗？
                    </span>
                  ) : (
                    "确定要删除这张照片吗？此操作无法撤销。"
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleConfirmDelete}
                >
                  {deleteFileMutation.isPending ? "删除中..." : "确认删除"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* 图片预览 */}
          <ImagePreview
            images={photos}
            initialIndex={previewIndex}
            isOpen={previewOpen}
            loadFileMarkers
            onClose={() => setPreviewOpen(false)}
          />
        </div>
      )}
      {!!isOwnProfile && (
        <PhotoWallUploader
          editPhotoUid={editPhotoUid}
          key={editPhotoUid || "upload"}
          onOpenChange={(open) => {
            setUploadDialogOpen(open);
            if (!open) {
              setEditPhotoUid(undefined);
            }
          }}
          onUploadSuccess={handleUploadSuccess}
          open={uploadDialogOpen}
        />
      )}
    </>
  );
}

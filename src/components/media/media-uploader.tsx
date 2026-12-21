import type { DragEndEvent } from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { registerComponents } from "@eosjs/ui";
import { LivePhotoViewer } from "live-photo";
import { GripVertical, Image, MapPin, Video, X } from "lucide-react";
import React, { useCallback, useRef, useState } from "react";
import { LocationPicker } from "@/components/map/location-picker";
import { filesApi } from "@/services/api";
import { detectLivePhotoPairs } from "@/services/upload";
import type { PostImage } from "@/types";
import { extractGPSFromImage } from "@/utils/upload/gps-extractor";
import { isValidUploadLocation } from "@/utils/upload/location";

// 统一的 MediaItem 类型定义
registerComponents();

type MediaItemType = "existing" | "new";

interface BaseMediaItem {
  id: string;
  type: MediaItemType;
}

interface ExistingMediaItem extends BaseMediaItem {
  data: PostImage;
  type: "existing";
}

interface NewMediaItem extends BaseMediaItem {
  data: {
    file: File;
    videoFile?: File;
    hasGPS?: boolean;
    lat?: number;
    lng?: number;
  };
  type: "new";
}

export type UnifiedMediaItem = ExistingMediaItem | NewMediaItem;

// 统一的媒体项组件
interface UnifiedSortableMediaItemProps {
  item: UnifiedMediaItem;
  onLocationAdd?: (
    itemId: string,
    location: { lat: number; lng: number }
  ) => void;
  onRemove: (itemId: string) => void;
}

function UnifiedSortableMediaItem({
  item,
  onRemove,
  onLocationAdd,
}: UnifiedSortableMediaItemProps) {
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
  });

  const style = {
    opacity: isDragging ? 0.5 : 1,
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [preview, setPreview] = useState<string>("");
  const [videoPreview, setVideoPreview] = useState<string>("");
  const livePhotoRef = useRef<HTMLDivElement>(null);
  const livePhotoViewerRef = useRef<LivePhotoViewer | null>(null);
  const openLocationPicker = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      setShowLocationPicker(true);
    },
    []
  );
  const closeLocationPicker = useCallback(() => {
    setShowLocationPicker(false);
  }, []);
  const selectLocation = useCallback(
    (location: { lat: number; lng: number }) => {
      onLocationAdd?.(item.id, location);
      setShowLocationPicker(false);
    },
    [item.id, onLocationAdd]
  );
  const removeItem = useCallback(() => {
    onRemove(item.id);
  }, [item.id, onRemove]);

  // 判断是否有地理位置信息（注意：lat/lng 可能为 0，不能用 !! 判断）
  const hasLocation = isValidUploadLocation(item.data);

  // 获取初始位置（如果有）
  const initialLocation = hasLocation
    ? { lat: item.data.lat ?? 0, lng: item.data.lng ?? 0 }
    : undefined;

  // 为新文件创建预览 URL
  React.useEffect(() => {
    if (item.type === "new") {
      const url = URL.createObjectURL(item.data.file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [item]);

  React.useEffect(() => {
    if (item.type === "new" && item.data.videoFile) {
      const url = URL.createObjectURL(item.data.videoFile);
      setVideoPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [item]);

  // 判断媒体类型
  const isLivePhoto =
    item.type === "existing" ? !!item.data.videoSrc : !!item.data.videoFile;
  const isVideo =
    item.type === "existing"
      ? item.data.type.startsWith("video/")
      : item.data.file.type.startsWith("video/");

  // 获取显示 URL
  let imageUrl = preview;
  if (item.type === "existing") {
    imageUrl = isVideo
      ? `${item.data.url}?x-oss-process=video/snapshot,t_1000,f_jpg,w_0,h_0,m_fast`
      : `${item.data.url}?x-oss-process=image/resize,w_300,h_200,m_lfit/quality,q_10/format,webp`;
  }
  const videoUrl = item.type === "existing" ? item.data.videoSrc : videoPreview;

  // 初始化 Live Photo
  React.useEffect(() => {
    if (isLivePhoto && livePhotoRef.current && imageUrl && videoUrl) {
      try {
        livePhotoViewerRef.current = new LivePhotoViewer({
          container: livePhotoRef.current,
          height: "100%",
          imageCustomization: {
            styles: {
              objectFit: "cover",
            },
          },
          photoSrc: imageUrl,
          videoSrc: videoUrl,
          width: "100%",
        });
      } catch (error) {
        console.error("Live Photo 初始化失败:", error);
      }
    }
  }, [isLivePhoto, imageUrl, videoUrl]);

  let mediaPreview: React.ReactNode = null;
  if (isLivePhoto) {
    mediaPreview = <div className="h-full w-full" ref={livePhotoRef} />;
  } else if (isVideo && imageUrl) {
    mediaPreview = (
      <video className="h-full w-full object-cover" src={imageUrl}>
        <track kind="captions" label="媒体预览" src="data:text/vtt,WEBVTT" />
      </video>
    );
  } else if (imageUrl) {
    mediaPreview = (
      <eos-image
        alt={item.type === "existing" ? item.data.name : item.data.file.name}
        className="block h-full w-full"
        object-fit="cover"
        show-delay={0}
        src={imageUrl}
        style={{ "--eos-image-radius": "0px" } as React.CSSProperties}
      />
    );
  }

  return (
    <div
      className="group relative aspect-square overflow-hidden rounded-lg bg-gray-100"
      ref={setNodeRef}
      style={style}
    >
      {/* 根据类型渲染内容 */}
      {mediaPreview}

      {/* 拖拽手柄 */}
      <div
        {...attributes}
        {...listeners}
        className="absolute top-2 left-2 cursor-grab rounded bg-black/50 p-1 opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="text-white" size={16} />
      </div>

      {/* 删除按钮 */}
      <button
        className="absolute top-2 right-2 rounded-full bg-black/50 p-1 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-black/70"
        onClick={removeItem}
        type="button"
      >
        <X className="text-white" size={16} />
      </button>

      {/* 视频标识 */}
      {isVideo && !isLivePhoto && (
        <div className="absolute right-2 bottom-2 rounded bg-black/50 px-2 py-1">
          <Video className="text-white" size={12} />
        </div>
      )}

      {/* 地理位置标识/添加按钮 */}
      <div className="absolute bottom-2 left-2">
        {hasLocation ? (
          <button
            className="flex cursor-pointer items-center gap-1 rounded bg-black/50 px-2 py-1 backdrop-blur-sm transition-colors hover:bg-black/70"
            onClick={openLocationPicker}
            title="包含地理位置信息，点击修改"
            type="button"
          >
            <MapPin className="text-white" size={12} />
          </button>
        ) : (
          <button
            className="flex items-center gap-1 rounded bg-black/50 px-2 py-1 opacity-0 backdrop-blur-sm transition-colors group-hover:opacity-100 hover:bg-black/70"
            onClick={openLocationPicker}
            title="添加地理位置"
            type="button"
          >
            <MapPin className="text-white/70" size={12} />
            <span className="text-xs text-white/70">添加位置</span>
          </button>
        )}
      </div>

      {/* 位置选择器 */}
      {!!showLocationPicker && (
        <LocationPicker
          initialLocation={initialLocation}
          isOpen={showLocationPicker}
          onClose={closeLocationPicker}
          onLocationSelect={selectLocation}
        />
      )}
    </div>
  );
}

// MediaUploader 组件 Props
interface MediaUploaderProps {
  disabled?: boolean;
  initialImages?: PostImage[];
  onChange?: (items: UnifiedMediaItem[]) => void;
}

export function MediaUploader({
  initialImages = [],
  disabled = false,
  onChange,
}: MediaUploaderProps) {
  const [unifiedMediaItems, setUnifiedMediaItems] = useState<
    UnifiedMediaItem[]
  >([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nextMediaId = useRef(0);

  // 拖拽排序传感器
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 初始化已有图片
  React.useEffect(() => {
    if (initialImages.length > 0) {
      const existingItems: ExistingMediaItem[] = initialImages.map((img) => ({
        data: img,
        id: `existing-${img.sec_uid}`,
        type: "existing",
      }));
      setUnifiedMediaItems(existingItems);
    }
  }, [initialImages]);

  // 通知父组件变化
  React.useEffect(() => {
    onChange?.(unifiedMediaItems);
  }, [unifiedMediaItems, onChange]);

  // 添加新文件到统一列表
  const addFiles = useCallback((files: File[]) => {
    if (files.length === 0) {
      return;
    }

    const validFiles = files;

    // Live Photo 配对
    const livePhotoPairs = detectLivePhotoPairs(validFiles);
    const livePhotoMap = new Map<File, File>();
    const pairedVideoFiles = new Set<File>();
    for (const pair of livePhotoPairs) {
      livePhotoMap.set(pair.image, pair.video);
      pairedVideoFiles.add(pair.video);
    }
    const displayFiles = validFiles.filter(
      (file) => !pairedVideoFiles.has(file)
    );

    // 先生成预览；每项 ID 在排序、删除和追加批次后保持不变。
    const newItems: NewMediaItem[] = displayFiles.map((file) => {
      const id = `new-${nextMediaId.current}`;
      nextMediaId.current += 1;
      return {
        data: { file, videoFile: livePhotoMap.get(file) },
        id,
        type: "new",
      };
    });
    setUnifiedMediaItems((prev) => [...prev, ...newItems]);

    // 按 ID 回填当前仍存在的项，保留解析期间手动选择的位置。
    Promise.all(
      newItems.map(async ({ id, data }) => ({
        gps: await extractGPSFromImage(data.file),
        id,
      }))
    ).then((results) => {
      const gpsById = new Map(results.map(({ id, gps }) => [id, gps]));
      setUnifiedMediaItems((prev) =>
        prev.map((item) => {
          if (item.type !== "new" || !gpsById.has(item.id)) {
            return item;
          }
          const gps = gpsById.get(item.id);
          const location = isValidUploadLocation(item.data) ? item.data : gps;
          return {
            ...item,
            data: {
              ...item.data,
              hasGPS: isValidUploadLocation(gps),
              lat: location?.lat,
              lng: location?.lng,
            },
          };
        })
      );
    });
  }, []);

  // 处理文件选择
  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      addFiles(files);

      // 清空文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [addFiles]
  );

  // 处理拖拽
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files).filter(
        (file) =>
          file.type.startsWith("image/") || file.type.startsWith("video/")
      );

      addFiles(files);
    },
    [addFiles]
  );

  // 统一的拖拽排序处理
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setUnifiedMediaItems((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }, []);

  // 统一的删除媒体项逻辑
  const handleRemoveMediaItem = useCallback((itemId: string) => {
    setUnifiedMediaItems((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  // 处理添加位置
  const handleLocationAdd = useCallback(
    async (itemId: string, location: { lat: number; lng: number }) => {
      // 先找到对应的 item
      const item = unifiedMediaItems.find((i) => i.id === itemId);
      if (!item) {
        return;
      }

      // 如果是已上传的图片，先调用API更新
      if (item.type === "existing") {
        try {
          await filesApi.update(item.data.sec_uid, {
            lat: location.lat,
            lng: location.lng,
          });
        } catch (error) {
          console.error("更新文件位置失败:", error);
          return; // 如果更新失败，不更新本地状态
        }
      }

      // API 更新成功后，再更新本地状态
      setUnifiedMediaItems((prev) =>
        prev.map((i) => {
          if (i.id !== itemId) {
            return i;
          }

          if (i.type === "existing") {
            return {
              ...i,
              data: {
                ...i.data,
                lat: location.lat,
                lng: location.lng,
              },
            } as ExistingMediaItem;
          }

          return {
            ...i,
            data: {
              ...i.data,
              lat: location.lat,
              lng: location.lng,
            },
          } as NewMediaItem;
        })
      );
    },
    [unifiedMediaItems]
  );

  // 重置
  const reset = () => {
    setUnifiedMediaItems([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // 暴露重置方法
  React.useImperativeHandle(React.useRef<{ reset: () => void }>(null), () => ({
    reset,
  }));

  return (
    <div className="space-y-4">
      <div>
        <div className="text-sm font-medium text-gray-700">
          图片/视频（可选）
        </div>
      </div>

      {/* 上传区域 */}
      <div
        className={`rounded-xl border-2 border-dashed p-4 text-center transition-all ${
          isDragging
            ? "border-black bg-gray-100"
            : "border-gray-200 hover:border-gray-300 hover:bg-gray-50/50"
        } ${disabled ? "pointer-events-none opacity-50" : ""}`}
      >
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: drop events are intentionally handled by the file picker label */}
        <label
          className="group block cursor-pointer"
          htmlFor="media-upload"
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 transition-colors group-hover:bg-gray-200">
            <Image className="text-gray-400" size={14} />
          </div>
          <p className="text-xs text-gray-600">点击或拖拽上传图片/视频</p>
        </label>
        <input
          accept="image/*,video/*"
          className="hidden"
          disabled={disabled}
          id="media-upload"
          multiple
          onChange={handleFileChange}
          ref={fileInputRef}
          type="file"
        />
      </div>

      {/* 媒体预览网格 */}
      {unifiedMediaItems.length > 0 && (
        <>
          <div className="max-h-75 overflow-y-auto rounded-lg border border-gray-200 p-2">
            <DndContext
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              sensors={sensors}
            >
              <SortableContext
                items={unifiedMediaItems.map((item) => item.id)}
                strategy={rectSortingStrategy}
              >
                <div className="grid grid-cols-3 gap-2">
                  {unifiedMediaItems.map((item) => (
                    <UnifiedSortableMediaItem
                      item={item}
                      key={item.id}
                      onLocationAdd={handleLocationAdd}
                      onRemove={handleRemoveMediaItem}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>

          {/* 地理位置说明 */}
          <div className="mt-2 flex items-start gap-2 text-xs text-gray-500">
            <p>
              <MapPin className="mx-0.5 -mt-0.5 inline" size={12} />
              表示该图片已添加地理位置信息，点击可进行修改；如果图片没有添加地理位置信息，
              可悬浮到对应图片上，点击“添加位置”进行编辑，相关信息会用于您的轨迹统计。
            </p>
          </div>
        </>
      )}
    </div>
  );
}

import { LivePhotoViewer } from "live-photo";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ViewerProOptions } from "viewer-pro";
import type { ImageObj } from "@/hooks/use-image-viewer";
import { useImageViewer } from "@/hooks/use-image-viewer";
import type { PostImage } from "@/types";

interface ImagePreviewProps {
  images: PostImage[];
  initialIndex: number;
  isOpen: boolean;
  loadFileMarkers?: boolean;
  onClose: () => void;
}

export default function ImagePreview({
  images,
  initialIndex,
  isOpen,
  loadFileMarkers = false,
  onClose,
}: ImagePreviewProps) {
  const latestOnClose = useRef(onClose);
  const liveViewer = useRef<{
    node: HTMLElement;
    instance: LivePhotoViewer;
  } | null>(null);
  const destroyLiveViewer = useCallback(() => {
    const { current } = liveViewer;
    liveViewer.current = null;
    if (current) {
      current.instance.destroy();
      delete current.node.dataset.livePhotoMounted;
    }
  }, []);
  useEffect(() => {
    if (!isOpen) {
      destroyLiveViewer();
    }
    return destroyLiveViewer;
  }, [isOpen, destroyLiveViewer]);
  useEffect(() => {
    latestOnClose.current = onClose;
  }, [onClose]);
  const viewerOptions = useMemo<ViewerProOptions>(
    () => ({
      onClose: () => {
        destroyLiveViewer();
        latestOnClose.current();
      },
      onIndexChange: () => destroyLiveViewer(),
      onImageLoad: (_imgObj: ImageObj, _idx: number) => {
        if (_imgObj.type !== "live-photo") {
          return;
        }

        // 对于 live-photo，创建 LivePhotoViewer 实例
        const { displaySrc } = _imgObj as ImageObj & { displaySrc?: string };
        const demoSource = {
          photoSrc: displaySrc || _imgObj.src || "",
          videoSrc: _imgObj.videoSrc || "",
        };
        const container = document.querySelector(
          `#${CSS.escape(`live-photo-container-${_idx}`)}`
        );

        if (!container) {
          return;
        }

        const { placeholderId } = container.dataset;
        const removePlaceholder = () => {
          if (!placeholderId) {
            return;
          }
          document.querySelector(`#${CSS.escape(placeholderId)}`)?.remove();
        };

        // 等待布局稳定后再获取尺寸并初始化 LivePhotoViewer
        requestAnimationFrame(() => {
          const rect = container.getBoundingClientRect();
          const width = rect.width || undefined;
          const height = rect.height || undefined;

          // 创建 LivePhotoViewer 实例
          if (!container.isConnected || container.dataset.livePhotoMounted) {
            return;
          }
          destroyLiveViewer();
          container.dataset.livePhotoMounted = "true";
          const instance = new LivePhotoViewer({
            container,
            height,
            imageCustomization: {
              attributes: {
                alt: "Live Photo",
                loading: "lazy",
              },
              styles: {
                objectFit: "contain",
              },
            },
            photoSrc: demoSource.photoSrc,
            videoSrc: demoSource.videoSrc,
            width,
          });
          liveViewer.current = { node: container, instance };

          // 等待 live-photo 图片加载完成后移除 blurhash 占位
          requestAnimationFrame(() => {
            const image = container.querySelector("img");
            if (!image) {
              removePlaceholder();
              return;
            }
            if (image.complete) {
              removePlaceholder();
              return;
            }
            image.addEventListener("load", removePlaceholder, { once: true });
          });
        });
      },
    }),
    [destroyLiveViewer]
  );
  const { initWithPostImages, openPreview, closePreview, markerPortals } =
    useImageViewer(viewerOptions, isOpen, loadFileMarkers);

  // 当图片列表变化时更新viewer
  useEffect(() => {
    if (images.length > 0) {
      initWithPostImages(images);
    }
  }, [images, initWithPostImages]);

  // 当打开状态或初始索引变化时控制viewer
  useEffect(() => {
    if (isOpen && images.length > 0) {
      // 延迟一点打开，确保viewer已经初始化
      const timer = setTimeout(() => {
        openPreview(initialIndex);
      }, 100);
      return () => clearTimeout(timer);
    }
    if (!isOpen) {
      closePreview();
    }
  }, [isOpen, initialIndex, images, openPreview, closePreview]);

  return isOpen ? markerPortals : null;
}

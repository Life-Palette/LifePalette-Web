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
    showPoster: () => void;
  } | null>(null);
  const destroyLiveViewer = useCallback(() => {
    const { current } = liveViewer;
    liveViewer.current = null;
    if (current) {
      current.showPoster();
      delete current.node.dataset.livePhotoMounted;
      current.instance.destroy();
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

        const poster = container.parentElement?.querySelector<HTMLElement>(
          ":scope > [data-live-photo-preview-poster]"
        );
        const showPoster = () => {
          poster?.style.removeProperty("visibility");
        };

        requestAnimationFrame(() => {
          if (!container.isConnected || container.dataset.livePhotoMounted) {
            return;
          }
          destroyLiveViewer();
          container.dataset.livePhotoMounted = "true";

          try {
            const instance = new LivePhotoViewer({
              container,
              height: "100%",
              imageCustomization: {
                attributes: {
                  alt: "Live Photo",
                  loading: "eager",
                },
                styles: {
                  objectFit: "contain",
                },
              },
              onError: (error) => {
                if (error.type === "PHOTO_LOAD_ERROR") {
                  showPoster();
                }
              },
              onPhotoLoad: (_event, image) => {
                if (
                  container.dataset.livePhotoMounted &&
                  container.contains(image) &&
                  image.naturalWidth > 0
                ) {
                  // Keep the poster mounted for measurements and marker placement,
                  // but never paint it underneath the decoded player image.
                  poster?.style.setProperty("visibility", "hidden");
                }
              },
              photoSrc: demoSource.photoSrc,
              videoCustomization: { styles: { objectFit: "contain" } },
              videoSrc: demoSource.videoSrc,
              width: "100%",
            });
            liveViewer.current = { node: container, instance, showPoster };
          } catch {
            delete container.dataset.livePhotoMounted;
            showPoster();
          }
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

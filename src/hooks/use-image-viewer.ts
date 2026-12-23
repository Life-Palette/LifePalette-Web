/* biome-ignore-all lint/style/noNestedTernary: this existing integration requires the current implementation */
import { registerComponents } from "@eosjs/ui";
import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import type {
  TransformChangeState,
  ViewerItem,
  ViewerProOptions,
} from "viewer-pro";
import { ViewerPro } from "viewer-pro";
import ImageInfoPanel from "@/components/media/image-info-panel";
import ImageMarkerOverlay from "@/components/media/image-marker-overlay";
import { filesApi } from "@/services/api";
import type { ImageMarker, PostImage } from "@/types";
import { readImageMarkers } from "@/utils/image-markers";
import { generateOssImageParams, isVideo } from "@/utils/media";

export type {
  TransformChangeState,
  ViewerItem,
  ViewerProOptions,
} from "viewer-pro";

registerComponents();

/**
 * @deprecated 使用 ViewerItem 代替，ImageObj 在 viewer-pro 0.2.0 中已被移除
 */
export type ImageObj = ViewerItem;

function updatePreviewScrim(renderNode: HTMLElement, hash?: string) {
  // The dialog owns the scrim; ViewerPro only transforms the inner render node.
  const dialog = renderNode.closest(".image-preview-container");
  if (!dialog) {
    return;
  }
  let scrim = dialog.querySelector<HTMLElement>(
    ":scope > [data-preview-color-scrim]"
  );
  if (!hash) {
    scrim?.remove();
    return;
  }

  if (!scrim) {
    scrim = document.createElement("div");
    scrim.dataset.previewColorScrim = "";
    scrim.setAttribute("aria-hidden", "true");
    const backdrop = document.createElement("eos-image");
    backdrop.setAttribute("src-type", "blurhash");
    backdrop.setAttribute("object-fit", "fill");
    backdrop.setAttribute("loading", "eager");
    backdrop.setAttribute("width", "100%");
    backdrop.setAttribute("height", "100%");
    backdrop.setAttribute("show-delay", "0");
    for (const slot of ["loading", "error"]) {
      const blank = document.createElement("span");
      blank.slot = slot;
      backdrop.append(blank);
    }
    scrim.append(backdrop);
    dialog.prepend(scrim);
  }

  const backdrop = scrim.querySelector("eos-image");
  if (backdrop?.getAttribute("src") !== hash) {
    backdrop?.setAttribute("src", hash);
  }
}

export function useImageViewer(
  initialOptions: ViewerProOptions = {},
  enabled = true,
  loadFileMarkers = false
) {
  const [images, setImages] = useState<ViewerItem[]>(
    initialOptions.images || []
  );
  const [markerFrames, setMarkerFrames] = useState<
    Map<
      number,
      {
        node: HTMLElement;
        markers: ImageMarker[];
        ratio: number;
      }
    >
  >(new Map());
  const viewerRef = useRef<ViewerPro | null>(null);
  const renderedContainers = useRef(new Map<number, HTMLElement>());
  const renderedRoots = useRef(new Map<number, Root>());

  const fileMarkerRequests = useRef(
    new Map<
      string,
      { controller: AbortController; request: Promise<ImageMarker[]> }
    >()
  );

  const loadCanonicalMarkers = useCallback((uid: string) => {
    const current = fileMarkerRequests.current.get(uid);
    if (current) {
      return current.request;
    }
    const controller = new AbortController();
    const request = filesApi
      .getBySecUid<{ image_markers?: unknown }>(uid, "all", {
        cache: "no-store",
        signal: controller.signal,
      })
      .then(({ result }) => readImageMarkers(result?.image_markers) ?? [])
      .catch(() => {
        if (fileMarkerRequests.current.get(uid)?.controller === controller) {
          fileMarkerRequests.current.delete(uid);
        }
        return [];
      });
    fileMarkerRequests.current.set(uid, { controller, request });
    return request;
  }, []);

  // 自定义加载节点
  const createCustomLoadingNode = useCallback(() => {
    const customLoading = document.createElement("div");
    customLoading.innerHTML = `
      <div style="color: #fff; font-size: 18px; display: flex; flex-direction: column; align-items: center;">
        <svg width="32" height="32" viewBox="0 0 50 50">
          <circle 
            cx="25" 
            cy="25" 
            r="20" 
            fill="none" 
            stroke="#3B82F6" 
            stroke-width="5" 
            stroke-linecap="round" 
            stroke-dasharray="31.4 31.4" 
            transform="rotate(-90 25 25)"
          >
            <animateTransform 
              attributeName="transform" 
              type="rotate" 
              from="0 25 25" 
              to="360 25 25" 
              dur="1s" 
              repeatCount="indefinite"
            />
          </circle>
        </svg>
        <span>图片加载中，请稍候...</span>
      </div>
    `;
    return customLoading;
  }, []);

  // 自定义信息渲染节点
  const createCustomInfoNode = useCallback(
    (viewerItem: ViewerItem, idx: number) => {
      // 清理之前的容器（如果存在）
      const oldRoot = renderedRoots.current.get(idx);
      if (oldRoot) {
        oldRoot.unmount();
        renderedRoots.current.delete(idx);
      }

      // 创建一个新的容器元素
      const container = document.createElement("div");
      container.id = `custom-info-${idx}`;
      container.style.width = "100%";
      container.style.height = "100%";

      // 使用 React 18 的 createRoot 渲染组件
      const root = createRoot(container);
      root.render(createElement(ImageInfoPanel, { index: idx, viewerItem }));

      // 保存容器和 root 引用以便后续清理
      renderedContainers.current.set(idx, container);
      renderedRoots.current.set(idx, root);

      return container;
    },
    []
  );

  const createCustomRenderNode = useCallback(
    (imgObj: ViewerItem, idx: number) => {
      const box = document.createElement("div");
      box.id = `custom-render-${idx}`;
      box.style.display = "flex";
      box.style.alignItems = "center";
      box.style.justifyContent = "center";
      box.style.height = "100%";
      box.style.transformOrigin = "center center";
      box.style.willChange = "transform";

      const contentLayer = document.createElement("div");
      contentLayer.id = `custom-render-content-${idx}`;
      contentLayer.style.position = "relative";
      contentLayer.style.zIndex = "1";
      contentLayer.style.display = "flex";
      contentLayer.style.alignItems = "center";
      contentLayer.style.justifyContent = "center";
      contentLayer.style.width = "100%";
      contentLayer.style.height = "100%";
      contentLayer.style.containerType = "size";
      contentLayer.style.transformOrigin = "center center";
      contentLayer.style.willChange = "transform";

      const createEosImage = (src: string) => {
        const image = document.createElement("eos-image");
        const imageWithMetadata = imgObj as ViewerItem & {
          displaySrc?: string;
          title?: string;
        };
        image.setAttribute("alt", imageWithMetadata.title || "");
        image.setAttribute("loading", "eager");
        image.setAttribute("object-fit", "contain");
        image.setAttribute("src", src);
        image.style.position = "absolute";
        image.style.inset = "0";
        image.style.width = "100%";
        image.style.height = "100%";
        image.style.zIndex = "1";
        image.style.background = "transparent";

        return image;
      };

      const setFrameRatio = (
        frame: HTMLElement,
        width: number,
        height: number
      ) => {
        if (
          width > 0 &&
          height > 0 &&
          Number.isFinite(width) &&
          Number.isFinite(height)
        ) {
          frame.style.setProperty(
            "--preview-photo-ratio",
            String(width / height)
          );
        }
      };
      const createImageFrame = () => {
        const imageFrame = document.createElement("div");
        imageFrame.className =
          "[--preview-fit-w:95cqw] [--preview-fit-h:95cqh] md:[--preview-fit-w:90cqw] md:[--preview-fit-h:90cqh]";
        imageFrame.dataset.previewPhotoFrame = "";
        imageFrame.style.position = "relative";
        imageFrame.style.flex = "0 0 auto";
        imageFrame.style.width =
          "min(var(--preview-fit-w), calc(var(--preview-fit-h) * var(--preview-photo-ratio, 1)))";
        imageFrame.style.height =
          "min(var(--preview-fit-h), calc(var(--preview-fit-w) / var(--preview-photo-ratio, 1)))";
        setFrameRatio(imageFrame, Number(imgObj.width), Number(imgObj.height));
        return imageFrame;
      };

      const appendPhoto = (frame: HTMLElement, src: string) => {
        const image = createEosImage(src);
        const markers = (imgObj as ViewerItem & Pick<PostImage, "imageMarkers">)
          .imageMarkers;
        image.addEventListener("load", (event) => {
          const dimensions = (
            event as CustomEvent<{ width?: number; height?: number }>
          ).detail;
          const width = dimensions?.width || Number(imgObj.width);
          const height = dimensions?.height || Number(imgObj.height);
          if (!(width > 0 && height > 0)) {
            return;
          }
          setFrameRatio(frame, width, height);

          const showMarkers = (points: ImageMarker[]) => {
            if (!(points.length && frame.isConnected)) {
              return;
            }
            let layer = frame.querySelector<HTMLElement>(
              "[data-preview-marker-layer]"
            );
            if (!layer) {
              layer = document.createElement("div");
              layer.dataset.previewMarkerLayer = "";
              layer.className = "pointer-events-none absolute inset-0 z-10";
              frame.appendChild(layer);
            }
            setMarkerFrames((previous) =>
              new Map(previous).set(idx, {
                node: layer,
                markers: points,
                ratio: width / height,
              })
            );
          };

          if (markers) {
            showMarkers(markers);
          } else if (loadFileMarkers && imgObj.id && imgObj.type !== "video") {
            void loadCanonicalMarkers(String(imgObj.id)).then(showMarkers);
          }
        });
        frame.appendChild(image);
        return image;
      };

      if (imgObj.type === "live-photo") {
        const imageFrame = createImageFrame();
        const poster = appendPhoto(
          imageFrame,
          (imgObj as ViewerItem & { displaySrc?: string }).displaySrc ||
            imgObj.src
        );
        poster.dataset.livePhotoPreviewPoster = "";
        const livePhotoContainer = document.createElement("div");
        livePhotoContainer.id = `live-photo-container-${idx}`;
        livePhotoContainer.style.position = "absolute";
        livePhotoContainer.style.inset = "0";
        livePhotoContainer.style.width = "100%";
        livePhotoContainer.style.height = "100%";
        livePhotoContainer.style.zIndex = "2";
        livePhotoContainer.style.overflow = "hidden";
        imageFrame.appendChild(livePhotoContainer);
        contentLayer.appendChild(imageFrame);
      } else if (imgObj.type === "video") {
        const imageFrame = createImageFrame();
        appendPhoto(imageFrame, imgObj.thumbnail || imgObj.src);
        const video = document.createElement("video");
        video.src = imgObj.videoSrc || imgObj.src;
        video.poster = imgObj.thumbnail || "";
        video.controls = true;
        video.preload = "metadata";
        video.addEventListener(
          "loadedmetadata",
          () => setFrameRatio(imageFrame, video.videoWidth, video.videoHeight),
          { once: true }
        );
        video.style.width = "100%";
        video.style.height = "100%";
        video.style.objectFit = "contain";
        video.style.position = "absolute";
        video.style.inset = "0";
        video.style.zIndex = "2";
        video.textContent = "您的浏览器不支持视频播放";
        imageFrame.appendChild(video);
        contentLayer.appendChild(imageFrame);
      } else {
        const imageFrame = createImageFrame();
        appendPhoto(
          imageFrame,
          (imgObj as ViewerItem & { displaySrc?: string }).displaySrc ||
            imgObj.src
        );
        contentLayer.appendChild(imageFrame);
      }

      box.appendChild(contentLayer);
      const { blurhash } = imgObj as ViewerItem & Pick<PostImage, "blurhash">;
      queueMicrotask(() => updatePreviewScrim(box, blurhash));
      return box;
    },
    [loadCanonicalMarkers, loadFileMarkers]
  );

  // 处理手势缩放/拖拽/旋转变换（移动端手势缩放必须同步到自定义渲染节点）
  const handleTransformChange = useCallback((state: TransformChangeState) => {
    const { scale, translateX, translateY, rotation, index } = state;
    const contentLayer = document.querySelector<HTMLElement>(
      `#${CSS.escape(`custom-render-content-${index}`)}`
    );
    if (contentLayer) {
      contentLayer.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale}) rotate(${rotation}deg)`;
    }
  }, []);

  // 初始化图片查看器
  const destroyViewer = useCallback(() => {
    viewerRef.current?.destroy();
    viewerRef.current = null;
    for (const { controller } of fileMarkerRequests.current.values()) {
      controller.abort();
    }
    fileMarkerRequests.current.clear();
    // A viewer may be replaced during React's commit, so release nested roots after it.
    const roots = [...renderedRoots.current.values()];
    renderedRoots.current.clear();
    renderedContainers.current.clear();
    if (roots.length) {
      queueMicrotask(() => {
        for (const root of roots) {
          root.unmount();
        }
      });
    }
  }, []);

  const initViewer = useCallback(() => {
    if (images.length === 0) {
      return;
    }

    // 销毁旧的实例
    destroyViewer();

    const viewerOptions: ViewerProOptions = {
      images,
      infoRender: initialOptions.infoRender || createCustomInfoNode,
      loadingNode: initialOptions.loadingNode || createCustomLoadingNode(),
      // 移动端适配配置
      mobileSwipeToNavigate: initialOptions.mobileSwipeToNavigate ?? true,
      mobileToolbar: initialOptions.mobileToolbar ?? [
        "zoomIn",
        "zoomOut",
        "reset",
        "thumbnails",
        "info",
      ],
      onClose: initialOptions.onClose,
      onIndexChange: initialOptions.onIndexChange,
      onImageLoad:
        initialOptions.onImageLoad ||
        ((_imgObj: ViewerItem, _idx: number) => undefined),
      // 自定义渲染节点时必须同步手势变换
      onTransformChange:
        initialOptions.onTransformChange || handleTransformChange,
      // 邻接图已预先转换为适合查看的 AVIF/WebP 尺寸，保留翻页预加载。
      preloadAdjacent: initialOptions.preloadAdjacent ?? true,
      preloadCacheLimit: initialOptions.preloadCacheLimit ?? 3,
      renderNode: initialOptions.renderNode || createCustomRenderNode,
      swipeConfig: initialOptions.swipeConfig ?? {
        axisLockRatio: 1.2,
        maxDistance: 120,
        viewportRatio: 0.25,
      },
    };

    viewerRef.current = new ViewerPro(viewerOptions);
    viewerRef.current.init();
  }, [
    images,
    initialOptions,
    createCustomLoadingNode,
    createCustomRenderNode,
    createCustomInfoNode,
    handleTransformChange,
    destroyViewer,
  ]);

  // 打开图片预览
  const openPreview = useCallback(
    (index: number) => {
      if (viewerRef.current && index >= 0 && index < images.length) {
        setMarkerFrames(new Map());
        viewerRef.current.open(index);
      }
    },
    [images.length]
  );

  // 关闭图片预览
  const closePreview = useCallback(() => {
    if (viewerRef.current) {
      viewerRef.current.close();
    }
  }, []);

  // 添加图片
  const addImages = useCallback((newImages: ViewerItem[]) => {
    setImages((prev) => [...prev, ...newImages]);
    if (viewerRef.current) {
      viewerRef.current.addImages(newImages);
    }
  }, []);

  // 设置图片列表
  const updateImages = useCallback((newImages: ViewerItem[]) => {
    setImages(newImages);
  }, []);

  // 根据图片 URL 查找索引
  const findImageIndex = useCallback(
    (src: string) => images.findIndex((img) => img.src === src),
    [images]
  );

  // 打开指定 URL 的图片
  const openImageBySrc = useCallback(
    (src: string) => {
      const index = findImageIndex(src);
      if (index !== -1) {
        openPreview(index);
      }
    },
    [findImageIndex, openPreview]
  );

  // 从 PostImage 数组转换为 ImageObj 数组
  const convertPostImagesToImageObj = useCallback(
    (postImages: PostImage[]): ViewerItem[] => {
      return postImages.map((file) => {
        // 检测是否为视频文件
        const isVideoFile = isVideo(file);
        const displaySrc = isVideoFile
          ? file.url
          : `${file.url}${generateOssImageParams(file.width, file.height, 1600, 80)}`;

        return {
          ...file,
          displaySrc,
          id: file.sec_uid,
          photoSrc: displaySrc,
          src: file.url,
          thumbnail: isVideoFile
            ? `${file.url}?x-oss-process=video/snapshot,t_1000,f_jpg,w_0,h_0,m_fast`
            : `${file.url}${generateOssImageParams(file.width, file.height, 300, 55)}`,
          title: file.name,
          type: isVideoFile
            ? "video"
            : file.videoSrc
              ? "live-photo"
              : file.type,
          // 如果是视频文件,设置 videoSrc 和 type
          videoSrc: isVideoFile ? file.url : file.videoSrc,
        };
      });
    },
    []
  );

  // 使用 PostImage 初始化查看器
  const initWithPostImages = useCallback(
    (postImages: PostImage[]) => {
      const imageObjs = convertPostImagesToImageObj(postImages);
      updateImages(imageObjs);
    },
    [convertPostImagesToImageObj, updateImages]
  );

  // 初始化和清理
  useEffect(() => {
    if (!(enabled && images.length)) {
      return;
    }
    initViewer();
    return destroyViewer;
  }, [enabled, images.length, initViewer, destroyViewer]);

  useEffect(() => {
    if (!enabled) {
      setMarkerFrames((previous) => (previous.size ? new Map() : previous));
    }
  }, [enabled]);

  return {
    addImages,
    closePreview,
    convertPostImagesToImageObj,
    findImageIndex,
    images,
    initViewer,
    initWithPostImages,
    openImageBySrc,
    openPreview,
    updateImages,
    viewer: viewerRef.current,
    markerPortals: Array.from(markerFrames, ([idx, frame]) =>
      createPortal(
        createElement(ImageMarkerOverlay, {
          markers: frame.markers,
          ratio: frame.ratio,
        }),
        frame.node,
        idx
      )
    ),
  };
}

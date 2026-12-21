import { registerComponents } from "@eosjs/ui";
import type { Ref } from "react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import ErrorBoundary from "@/components/common/error-boundary";
import MediaPlayer from "@/components/media/media-player";
import type { PostImage } from "@/types";
import {
  isLivePhoto as checkIsLivePhoto,
  isVideo as checkIsVideo,
} from "@/utils/media";

registerComponents();

const slideControls = '.live-photo-badge, [role="menu"], [data-detail-marker]';
const livePhotoHoldMs = 2000;
const openLiveMenu = '.live-photo-badge[aria-expanded="true"]';

function findSlideControl(target: EventTarget | null) {
  return target instanceof Element ? target.closest(slideControls) : null;
}

function isVideoStillPlaying(video: HTMLVideoElement | null | undefined) {
  return video && !(video.paused || video.ended || video.error);
}

interface SlideTiming {
  durationMs: number;
  isLivePhoto: boolean;
}

type MediaId = PostImage["sec_uid"];

type CarouselElement = HTMLElement & {
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  play: () => void;
  pause: () => void;
  startSlideProgress: (opts?: {
    duration?: number;
    onComplete?: () => void;
  }) => void;
  stopSlideProgress: () => void;
  pauseSlideProgress: () => void;
  resumeSlideProgress: () => void;
  updateProgress: (progress: number) => void;
};

export interface MediaCarouselRef {
  goTo: (index: number) => void;
  next: () => void;
  pause: () => void;
  play: () => void;
  prev: () => void;
  stopProgress: () => void;
}

interface MediaCarouselProps {
  /** 默认图片展示时长（ms），默认 3000 */
  imageDuration?: number;
  images: PostImage[];
  initialIndex?: number;
  loop?: boolean;
  onIndexChange?: (index: number) => void;
  onSlideClick?: (index: number) => void;
  videoPaused?: boolean;
}

const MediaCarousel = ({
  images,
  imageDuration = 3000,
  initialIndex = 0,
  videoPaused = false,
  loop = true,
  onIndexChange,
  onSlideClick,
  ref,
}: MediaCarouselProps & { ref?: Ref<MediaCarouselRef> }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const carouselRef = useRef<CarouselElement>(null);
  const activeIndexRef = useRef(initialIndex);
  const markerDetailsMediaRef = useRef<string | null>(null);
  const hoveredControlRef = useRef<Element | null>(null);
  const progressHeldRef = useRef(false);
  const waitingForLiveEndRef = useRef<MediaId | null>(null);
  const liveEndedAtRef = useRef<number | null>(null);
  const liveTailRef = useRef<{
    remaining: number;
    startedAt: number;
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const progressRunRef = useRef<{ mediaId: MediaId } | null>(null);
  const pendingMediaIdRef = useRef<MediaId | null>(null);
  const readyTimingRef = useRef(new Map<MediaId, SlideTiming>());

  const clearLiveTail = useCallback(() => {
    clearTimeout(liveTailRef.current?.timer);
    liveTailRef.current = null;
    liveEndedAtRef.current = null;
    waitingForLiveEndRef.current = null;
  }, []);

  const resetSlideTiming = useCallback(() => {
    clearLiveTail();
    progressRunRef.current = null;
    pendingMediaIdRef.current = null;
  }, [clearLiveTail]);

  const syncProgressHold = useCallback(() => {
    const carousel = carouselRef.current;
    const run = progressRunRef.current;
    if (!(carousel && run)) {
      return;
    }
    const { mediaId } = run;
    const slide = carousel.children.item(activeIndexRef.current);
    const held =
      markerDetailsMediaRef.current === mediaId ||
      !!slide?.contains(hoveredControlRef.current) ||
      !!slide?.querySelector(openLiveMenu);
    const tail = liveTailRef.current;
    if (tail) {
      if (held && tail.timer !== undefined) {
        clearTimeout(tail.timer);
        tail.timer = undefined;
        tail.remaining = Math.max(
          0,
          tail.remaining - (performance.now() - tail.startedAt)
        );
      } else if (!held && tail.timer === undefined) {
        tail.startedAt = performance.now();
        tail.timer = setTimeout(() => {
          if (liveTailRef.current === tail && progressRunRef.current === run) {
            clearLiveTail();
            progressRunRef.current = null;
            carousel.next();
          }
        }, tail.remaining);
      }
      return;
    }
    if (held === progressHeldRef.current) {
      return;
    }
    progressHeldRef.current = held;
    if (held) {
      carousel.pauseSlideProgress();
    } else {
      carousel.resumeSlideProgress();
    }
  }, [clearLiveTail]);

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) {
      return;
    }

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        hoveredControlRef.current = findSlideControl(event.target);
        syncProgressHold();
      }
    };
    const onPointerOut = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        hoveredControlRef.current = findSlideControl(event.relatedTarget);
        syncProgressHold();
      }
    };

    // The Live Photo library owns menu visibility, including Escape and outside clicks.
    const menuObserver = new MutationObserver(syncProgressHold);
    menuObserver.observe(carousel, {
      attributeFilter: ["aria-expanded"],
      subtree: true,
    });
    carousel.addEventListener("pointerover", onPointerOver);
    carousel.addEventListener("pointerout", onPointerOut);

    return () => {
      menuObserver.disconnect();
      carousel.removeEventListener("pointerover", onPointerOver);
      carousel.removeEventListener("pointerout", onPointerOut);
      hoveredControlRef.current = null;
      resetSlideTiming();
    };
  }, [resetSlideTiming, syncProgressHold]);

  const holdFinishedProgress = useCallback(
    (remaining: number) => {
      if (liveTailRef.current) {
        return;
      }
      liveTailRef.current = { remaining, startedAt: 0 };
      carouselRef.current?.updateProgress(100);
      syncProgressHold();
    },
    [syncProgressHold]
  );

  const startSlideProgress = useCallback(
    (timing: SlideTiming, mediaId: MediaId) => {
      if (images.length <= 1 || progressRunRef.current?.mediaId === mediaId) {
        return;
      }

      const carousel = carouselRef.current;
      if (!carousel) {
        return;
      }

      const run = { mediaId };
      progressRunRef.current = run;
      progressHeldRef.current = false;
      carousel.startSlideProgress({
        duration: timing.durationMs,
        onComplete: () => {
          if (progressRunRef.current !== run) {
            return;
          }
          if (timing.isLivePhoto) {
            const video = carousel.children
              .item(activeIndexRef.current)
              ?.querySelector("video");
            if (isVideoStillPlaying(video)) {
              waitingForLiveEndRef.current = mediaId;
              return;
            }
            const endedAt = liveEndedAtRef.current;
            if (endedAt !== null) {
              const remaining = livePhotoHoldMs - (performance.now() - endedAt);
              if (remaining > 0) {
                holdFinishedProgress(remaining);
                return;
              }
            }
          }
          progressRunRef.current = null;
          carousel.next();
        },
      });
      syncProgressHold();
    },
    [holdFinishedProgress, images.length, syncProgressHold]
  );

  // 暴露控制方法
  useImperativeHandle(ref, () => ({
    goTo: (i: number) => carouselRef.current?.goTo(i),
    next: () => carouselRef.current?.next(),
    pause: () => {
      resetSlideTiming();
      carouselRef.current?.pause();
      carouselRef.current?.stopSlideProgress();
    },
    play: () => carouselRef.current?.play(),
    prev: () => carouselRef.current?.prev(),
    stopProgress: () => {
      resetSlideTiming();
      carouselRef.current?.stopSlideProgress();
    },
  }));

  const handleChange = useCallback(
    (e: Event) => {
      const idx = (e as CustomEvent).detail?.currentIndex ?? 0;
      resetSlideTiming();
      activeIndexRef.current = idx;
      setCurrentIndex(idx);
      if (markerDetailsMediaRef.current !== images[idx]?.sec_uid) {
        markerDetailsMediaRef.current = null;
      }
      onIndexChange?.(idx);
    },
    [images, onIndexChange, resetSlideTiming]
  );

  const handleSlideActive = useCallback(
    (e: CustomEvent) => {
      const index = e.detail?.index as number | undefined;
      const image = index === undefined ? undefined : images[index];
      const carousel = carouselRef.current;
      if (!(image && carousel)) {
        return;
      }

      resetSlideTiming();
      activeIndexRef.current = index ?? 0;
      setCurrentIndex(index ?? 0);
      carousel.stopSlideProgress();

      const timing = readyTimingRef.current.get(image.sec_uid);
      if (timing) {
        startSlideProgress(timing, image.sec_uid);
      } else {
        pendingMediaIdRef.current = image.sec_uid;
      }
    },
    [images, resetSlideTiming, startSlideProgress]
  );

  const handleMediaReady = useCallback(
    (mediaId: MediaId, timing: SlideTiming) => {
      readyTimingRef.current.set(mediaId, timing);
      if (pendingMediaIdRef.current === mediaId) {
        pendingMediaIdRef.current = null;
        startSlideProgress(timing, mediaId);
      }
    },
    [startSlideProgress]
  );

  const handleMarkerDetailsOpenChange = useCallback(
    (mediaId: string, open: boolean) => {
      if (open) {
        markerDetailsMediaRef.current = mediaId;
      } else if (markerDetailsMediaRef.current === mediaId) {
        markerDetailsMediaRef.current = null;
      }
      syncProgressHold();
    },
    [syncProgressHold]
  );

  const holdAfterLivePlayback = useCallback(
    (mediaId: MediaId) => {
      if (
        images[activeIndexRef.current]?.sec_uid !== mediaId ||
        progressRunRef.current?.mediaId !== mediaId
      ) {
        return;
      }

      liveEndedAtRef.current = performance.now();
      if (waitingForLiveEndRef.current === mediaId) {
        waitingForLiveEndRef.current = null;
        holdFinishedProgress(livePhotoHoldMs);
      }
    },
    [holdFinishedProgress, images]
  );

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) {
      return;
    }

    // If playback was stopped manually or failed after the timer expired,
    // release that wait without treating it as a completed playback.
    const onLiveStopped = (event: Event) => {
      const slide = carousel.children.item(activeIndexRef.current);
      const mediaId = progressRunRef.current?.mediaId ?? null;
      if (
        waitingForLiveEndRef.current === mediaId &&
        mediaId !== null &&
        event.target instanceof HTMLVideoElement &&
        slide?.contains(event.target)
      ) {
        holdAfterLivePlayback(mediaId);
      }
    };
    carousel.addEventListener("pause", onLiveStopped, true);
    carousel.addEventListener("error", onLiveStopped, true);
    return () => {
      carousel.removeEventListener("pause", onLiveStopped, true);
      carousel.removeEventListener("error", onLiveStopped, true);
    };
  }, [holdAfterLivePlayback]);

  const handleSlideClick = useCallback(
    (e: CustomEvent) => {
      const idx = e.detail?.index;
      if (idx !== undefined) {
        onSlideClick?.(idx);
      }
    },
    [onSlideClick]
  );

  const mediaCallbacks = useMemo(
    () =>
      images.map((image) => {
        const { sec_uid: mediaId } = image;
        const isLivePhoto = checkIsLivePhoto(image);
        const isTimedMedia = isLivePhoto || checkIsVideo(image);
        return {
          onDurationChange: (seconds: number) => {
            if (isTimedMedia && Number.isFinite(seconds) && seconds > 0) {
              handleMediaReady(mediaId, {
                durationMs:
                  seconds * 1000 + (isLivePhoto ? livePhotoHoldMs : 0),
                isLivePhoto,
              });
            }
          },
          onEnded: isLivePhoto
            ? () => holdAfterLivePlayback(mediaId)
            : undefined,
          // A Live Photo's cover must never start the still-photo timer.
          onImageLoad: isTimedMedia
            ? undefined
            : () =>
                handleMediaReady(mediaId, {
                  durationMs: imageDuration,
                  isLivePhoto: false,
                }),
          onMarkerDetailsOpenChange: (open: boolean) =>
            handleMarkerDetailsOpenChange(mediaId, open),
        };
      }),
    [
      handleMediaReady,
      handleMarkerDetailsOpenChange,
      holdAfterLivePlayback,
      imageDuration,
      images,
    ]
  );

  // 初始化第一张
  // [暂时禁用] 自动播放
  // useEffect(() => {
  //   if (!images.length) return;
  //   const timer = setTimeout(() => onSlideReadyRef.current(initialIndex), 500);
  //   return () => clearTimeout(timer);
  // }, [images.length, initialIndex]);

  return (
    <ErrorBoundary>
      <eos-carousel
        autoplay={false}
        indicator-position="bottom"
        indicator-style="tiktok"
        initial-index={initialIndex}
        loop={loop}
        onchange={handleChange}
        onslide-active={handleSlideActive}
        onslide-click={onSlideClick ? handleSlideClick : undefined}
        ref={carouselRef}
        show-navigation
        style={
          {
            "--carousel-height": "100%",
            "--carousel-transition": "0.3s ease-in-out",
            "--progress-bar-active-color": "#ffffff",
            "--progress-bar-color": "rgba(255, 255, 255, 0.2)",
            "--progress-bar-gap": "6px",
            "--progress-bar-height": "2px",
            height: "100%",
            width: "100%",
          } as React.CSSProperties
        }
        virtual-threshold={999}
      >
        {images.map((image, index) => {
          const distance = Math.abs(index - currentIndex);
          const shouldMount =
            distance <= 1 || (loop && distance === images.length - 1);
          let mediaType = "image";
          if (checkIsVideo(image)) {
            mediaType = "video";
          } else if (checkIsLivePhoto(image)) {
            mediaType = "live";
          }

          return (
            <div
              data-media-type={mediaType}
              key={image.sec_uid}
              style={{
                alignItems: "center",
                display: "flex",
                height: "100%",
                justifyContent: "center",
                width: "100%",
              }}
            >
              {!!shouldMount && (
                <MediaPlayer
                  className="h-full w-full"
                  isActive={index === currentIndex}
                  isPlaying={
                    index === currentIndex &&
                    !(videoPaused && mediaType === "video")
                  }
                  media={image}
                  onDurationChange={mediaCallbacks[index].onDurationChange}
                  onEnded={mediaCallbacks[index].onEnded}
                  onImageLoad={mediaCallbacks[index]?.onImageLoad}
                  onMarkerDetailsOpenChange={
                    mediaCallbacks[index]?.onMarkerDetailsOpenChange
                  }
                />
              )}
            </div>
          );
        })}
      </eos-carousel>
    </ErrorBoundary>
  );
};

MediaCarousel.displayName = "MediaCarousel";
export default MediaCarousel;

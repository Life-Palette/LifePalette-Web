import { Play, Video as VideoIcon, Volume2, VolumeOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PostImage } from "@/types";
import { isLivePhoto, isVideo } from "@/utils/media";
import ImageMarkerOverlay from "./image-marker-overlay";
import LivePhotoPlayer from "./live-photo-player";
import OptimizedImage from "./optimized-image";

interface MediaPlayerProps {
  className?: string;
  isActive: boolean;
  isPlaying?: boolean;
  media: PostImage;
  onDurationChange?: (duration: number) => void; // 视频时长（秒）
  onEnded?: () => void;
  onImageLoad?: () => void; // 图片加载完成回调
  onMarkerDetailsOpenChange?: (open: boolean) => void;
  onPlayStateChange?: (playing: boolean) => void;
}

export default function MediaPlayer({
  media,
  className = "",
  isActive,
  onEnded,
  isPlaying = true,
  onPlayStateChange,
  onDurationChange,
  onImageLoad,
  onMarkerDetailsOpenChange,
}: MediaPlayerProps) {
  const isVideoFile = isVideo(media);
  const isLivePhotoFile = isLivePhoto(media);
  const [markerRatio, setMarkerRatio] = useState<number>();
  const handleImageDimensions = useCallback((width: number, height: number) => {
    if (width > 0 && height > 0) {
      setMarkerRatio(width / height);
    }
  }, []);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  // 处理视频播放/暂停
  useEffect(() => {
    if (!(isVideoFile && videoRef.current && isActive)) {
      return;
    }

    if (isPlaying) {
      videoRef.current.play().catch(() => {
        // 自动播放可能被浏览器阻止
      });
    } else {
      videoRef.current.pause();
    }
  }, [isPlaying, isVideoFile, isActive]);

  // 当切换到其他媒体时暂停视频
  useEffect(() => {
    if (!isActive && videoRef.current && isVideoFile) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      setVideoPlaying(false);
    }
  }, [isActive, isVideoFile]);

  // 监听视频播放状态和结束事件
  useEffect(() => {
    if (!(isVideoFile && videoRef.current && isActive)) {
      return;
    }

    const video = videoRef.current;

    const handlePlay = () => {
      setVideoPlaying(true);
      onPlayStateChange?.(true);
    };

    const handlePause = () => {
      setVideoPlaying(false);
      onPlayStateChange?.(false);
    };

    const handleEnded = () => {
      setVideoPlaying(false);
      onPlayStateChange?.(false);
      onEnded?.();
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);

    return () => {
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
    };
  }, [isVideoFile, isActive, onEnded, onPlayStateChange]);

  const handleVideoError = useCallback(() => {
    setError(true);
  }, []);

  const handleVideoLoadedData = useCallback(() => {
    setLoaded(true);
  }, []);

  const handleVideoLoadedMetadata = useCallback(
    (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const video = e.currentTarget;
      if (video.duration && Number.isFinite(video.duration)) {
        onDurationChange?.(video.duration);
      }
    },
    [onDurationChange]
  );

  const togglePlayPause = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!videoRef.current) {
        return;
      }

      if (videoPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
    },
    [videoPlaying]
  );

  const bindMuteButton = useCallback((button: HTMLButtonElement | null) => {
    if (!button) {
      return;
    }
    const toggleMute = (event: MouseEvent) => {
      // The carousel handles native clicks before React's delegated handler.
      event.stopPropagation();
      setMuted((previous) => !previous);
    };
    button.addEventListener("click", toggleMute);
    return () => button.removeEventListener("click", toggleMute);
  }, []);

  return (
    <div className={`relative ${className}`}>
      {/* 加载状态 */}
      {!(loaded || error) && (
        <div className="absolute inset-0 flex animate-pulse items-center justify-center bg-black">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </div>
      )}

      {/* 视频播放器 */}
      {!error && isVideoFile && (
        <>
          <video
            className={`h-full w-full object-contain transition-opacity duration-300 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
            muted={muted}
            onError={handleVideoError}
            onLoadedData={handleVideoLoadedData}
            onLoadedMetadata={handleVideoLoadedMetadata}
            playsInline
            ref={videoRef}
            src={media.url}
          />

          {/* 播放按钮 - 仅在视频暂停时显示 */}
          {loaded && !videoPlaying && (
            <button
              className="absolute inset-0 flex cursor-pointer items-center justify-center"
              onClick={togglePlayPause}
              type="button"
            >
              <div className="rounded-full bg-black/50 p-4 backdrop-blur-sm transition-transform hover:scale-110">
                <Play className="text-white" fill="white" size={48} />
              </div>
            </button>
          )}

          {/* 声音开关 - 右上角，始终可见 */}
          {!!loaded && (
            <button
              className="absolute top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm transition-colors hover:bg-black/60"
              ref={bindMuteButton}
              type="button"
            >
              {muted ? (
                <VolumeOff className="text-white/80" size={18} />
              ) : (
                <Volume2 className="text-white/80" size={18} />
              )}
            </button>
          )}
        </>
      )}

      {/* 实况照片显示 */}
      {!(error || isVideoFile) && isLivePhotoFile && (
        <LivePhotoPlayer
          autoplay={isPlaying}
          className="h-full w-full"
          image={media}
          isActive={isActive}
          onDurationChange={onDurationChange}
          onEnded={onEnded}
          onImageDimensions={
            media.imageMarkers?.length ? handleImageDimensions : undefined
          }
          onPhotoLoad={onImageLoad}
        />
      )}

      {/* 普通图片显示 */}
      {!(error || isVideoFile || isLivePhotoFile) && (
        <OptimizedImage
          className="h-full w-full"
          image={media}
          noResize={true}
          objectFit="contain"
          onImageDimensions={
            media.imageMarkers?.length ? handleImageDimensions : undefined
          }
          onLoad={onImageLoad}
          quality={80}
          showDelay={0}
        />
      )}

      {/* 错误状态 */}
      {isActive &&
        !error &&
        !isVideoFile &&
        !!markerRatio &&
        !!media.imageMarkers?.length && (
          <ImageMarkerOverlay
            key={media.sec_uid}
            markers={media.imageMarkers}
            onDetailsOpenChange={onMarkerDetailsOpenChange}
            ratio={markerRatio}
          />
        )}

      {!!error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black">
          {isVideoFile ? (
            <>
              <VideoIcon className="text-white/50" size={32} />
              <div className="text-sm text-white/50">视频加载失败</div>
            </>
          ) : (
            <div className="text-sm text-white/50">图片加载失败</div>
          )}
        </div>
      )}
    </div>
  );
}

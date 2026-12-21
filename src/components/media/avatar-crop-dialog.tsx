import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import type { Area } from "react-easy-crop";
import Cropper from "react-easy-crop";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AvatarCropDialogProps {
  imageSrc: string;
  onClose: () => void;
  onCropComplete: (croppedImage: Blob) => void;
  open: boolean;
}

// 创建裁剪后的图片
const createCroppedImage = async (
  imageSrc: string,
  pixelCrop: Area
): Promise<Blob> => {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("无法获取 canvas context");
  }

  // 设置 canvas 尺寸为裁剪区域的尺寸
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  // 绘制裁剪后的图片
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  // 转换为 Blob
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas 转换失败"));
        }
      },
      "image/jpeg",
      0.95
    );
  });
};

// 创建图片对象
const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.src = url;
  });

export default function AvatarCropDialog({
  open,
  imageSrc,
  onClose,
  onCropComplete,
}: AvatarCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const onCropChange = useCallback((nextCrop: { x: number; y: number }) => {
    setCrop(nextCrop);
  }, []);

  const onZoomChange = useCallback((nextZoom: number) => {
    setZoom(nextZoom);
  }, []);

  const onCropAreaChange = useCallback(
    (_croppedArea: Area, nextCroppedAreaPixels: Area) => {
      setCroppedAreaPixels(nextCroppedAreaPixels);
    },
    []
  );

  const handleZoomInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setZoom(Number(event.target.value));
    },
    []
  );

  const handleConfirm = async () => {
    if (!croppedAreaPixels) {
      return;
    }

    try {
      setIsProcessing(true);
      const croppedImage = await createCroppedImage(
        imageSrc,
        croppedAreaPixels
      );
      onCropComplete(croppedImage);
      onClose();
    } catch (error) {
      console.error("裁剪失败:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog onOpenChange={onClose} open={open}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>裁剪头像</DialogTitle>
        </DialogHeader>

        <div className="relative h-[400px] w-full bg-black">
          <Cropper
            aspect={1}
            crop={crop}
            cropShape="round"
            image={imageSrc}
            onCropChange={onCropChange}
            onCropComplete={onCropAreaChange}
            onZoomChange={onZoomChange}
            showGrid={false}
            zoom={zoom}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="avatar-zoom">
            缩放
          </label>
          <input
            className="w-full"
            id="avatar-zoom"
            max={3}
            min={1}
            onChange={handleZoomInputChange}
            step={0.1}
            type="range"
            value={zoom}
          />
        </div>

        <DialogFooter>
          <Button disabled={isProcessing} onClick={onClose} variant="outline">
            取消
          </Button>
          <Button disabled={isProcessing} onClick={handleConfirm}>
            {isProcessing ? "处理中..." : "确认"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

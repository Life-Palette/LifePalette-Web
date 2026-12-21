import type { MouseEvent } from "react";
import { useCallback } from "react";

import { cn } from "@/lib/utils";
import type { ColorItem } from "./types";
import { getLuminance } from "./types";

interface ColorGradientBarProps {
  colors: ColorItem[];
  onColorClick: (color: ColorItem) => void;
}

export default function ColorGradientBar({
  colors,
  onColorClick,
}: ColorGradientBarProps) {
  const handleColorClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const color = colors.find(
        ({ id }) => id === event.currentTarget.dataset.colorId
      );

      if (color) {
        onColorClick(color);
      }
    },
    [colors, onColorClick]
  );

  if (colors.length === 0) {
    return null;
  }

  return (
    <div className="group mb-10">
      {/* 标题 */}
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-muted-foreground text-sm font-medium">色彩光谱</h3>
        <span className="text-muted-foreground/60 text-xs">点击探索颜色</span>
      </div>

      {/* 渐变条容器 */}
      <div className="relative overflow-hidden rounded-2xl shadow-xl ring-1 shadow-black/10 ring-white/10">
        {/* 主渐变条 */}
        <div className="flex h-20">
          {colors.slice(0, 24).map((color, index) => {
            const luminance = getLuminance(color.hex);
            const textColor =
              luminance > 0.5 ? "text-black/70" : "text-white/70";

            return (
              <button
                className={cn(
                  "group/item relative flex-1 cursor-pointer transition-all duration-500",
                  "hover:z-10 hover:flex-[3]"
                )}
                data-color-id={color.id}
                key={color.id}
                onClick={handleColorClick}
                style={{ backgroundColor: color.hex }}
                type="button"
              >
                {/* 悬浮时显示的信息 */}
                <div
                  className={cn(
                    "absolute inset-0 flex flex-col items-center justify-center opacity-0 transition-all duration-300",
                    "group-hover/item:opacity-100",
                    textColor
                  )}
                >
                  <span className="font-mono text-xs font-bold tracking-wide">
                    {color.hex.toUpperCase()}
                  </span>
                  <span className="mt-0.5 text-[10px] opacity-80">
                    {color.count}张
                  </span>
                </div>

                {/* 分隔线效果 */}
                {index < colors.slice(0, 24).length - 1 && (
                  <div className="absolute top-0 right-0 h-full w-px bg-white/5" />
                )}
              </button>
            );
          })}
        </div>

        {/* 底部反射效果 */}
        <div className="flex h-3 opacity-30 blur-[1px]">
          {colors.slice(0, 24).map((color) => (
            <div
              className="flex-1"
              key={`reflection-${color.id}`}
              style={{
                backgroundColor: color.hex,
                maskImage: "linear-gradient(to bottom, transparent, black)",
                transform: "scaleY(-1)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, transparent, black)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

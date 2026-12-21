import type { PostImage } from "@/types";

const HEX_COLOR_PATTERN =
  /^#?(?<red>[a-f\d]{2})(?<green>[a-f\d]{2})(?<blue>[a-f\d]{2})$/iu;

// 颜色项类型
export interface ColorItem {
  count: number;
  hex: string;
  id: string;
  isPrimary?: boolean;
  percentage?: number;
  // 代表图片（用于卡片背景）
  representativeImage?: {
    url: string;
    blurhash?: string;
  };
  rgb?: { r: number; g: number; b: number };
}

// 文件项类型 - 与 PostImage 兼容
export interface FileItem extends PostImage {
  id: string;
}

// 计算颜色亮度
export function getLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return 0;
  }
  const { r, g, b } = rgb;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

// hex转rgb
export function hexToRgb(
  hex: string
): { r: number; g: number; b: number } | null {
  const result = hex.match(HEX_COLOR_PATTERN);
  if (!result) {
    return null;
  }
  return {
    b: Number.parseInt(result[3], 16),
    g: Number.parseInt(result[2], 16),
    r: Number.parseInt(result[1], 16),
  };
}

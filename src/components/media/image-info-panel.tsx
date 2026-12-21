import {
  Aperture,
  Calendar,
  Camera,
  Expand,
  FileText,
  Focus,
  Gauge,
  MapPin,
  Mountain,
  Ruler,
  Timer,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ViewerItem } from "viewer-pro";
import MapEmbed from "@/components/map/map-embed";
import { filesApi } from "@/services/api";
import {
  formatAperture,
  formatExposureTime,
  formatFocalLength,
} from "@/utils/photo-exif-display";
import { readPhotoLocation } from "@/utils/photo-location";

interface FileDetailsResponse {
  address?: string;
  altitude?: number;
  city?: string;
  colors?: FileDetail["colors"];
  country?: string;
  created_at?: string;
  device_make?: string;
  device_model?: string;
  exposure_time?: string;
  f_number?: string;
  focal_length?: string;
  height?: number;
  iso?: number;
  lat?: number;
  lens_model?: string;
  lng?: number;
  name?: string;
  province?: string;
  size?: number;
  taken_at?: string;
  type?: string;
  uid: string;
  width?: number;
}

interface FileDetail {
  address?: string;
  altitude?: number;
  city?: string;
  colors?: Array<{ color?: { hex: string }; rank: number }>;
  country?: string;
  createdAt: string;
  deviceMake?: string;
  deviceModel?: string;
  exposureTime?: string;
  fNumber?: string;
  focalLength?: string;
  height: number;
  iso?: number;
  lat?: number;
  lensModel?: string;
  lng?: number;
  name: string;
  province?: string;
  secUid: string;
  size: number;
  takenAt?: string;
  type: string;
  width: number;
}

const fmtSize = (b: number) => {
  if (!b) {
    return "--";
  }
  if (b < 1_048_576) {
    return `${(b / 1024).toFixed(1)} KB`;
  }
  return `${(b / 1_048_576).toFixed(1)} MB`;
};
const fmtDate = (s?: string) =>
  s
    ? new Date(s).toLocaleString("zh-CN", {
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "--";

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2">
      <div className="flex shrink-0 items-center gap-2 text-slate-400">
        <span className="opacity-60">{icon}</span>
        <span className="text-xs">{label}</span>
      </div>
      <span className="max-w-[60%] truncate text-right text-xs text-slate-200">
        {value || "--"}
      </span>
    </div>
  );
}

function ParamCell({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 bg-white/[0.03] p-2.5">
      <span className="shrink-0 text-blue-400">{icon}</span>
      <div>
        <div className="text-sm font-semibold break-all text-slate-100 tabular-nums">
          {value}
        </div>
        <div className="text-[10px] text-slate-500 uppercase">{label}</div>
      </div>
    </div>
  );
}

export default function ImageInfoPanel({
  viewerItem,
}: {
  viewerItem: ViewerItem;
  index: number;
}) {
  const fileUid = viewerItem.id;
  const [result, setResult] = useState<{
    fileUid: string | number;
    detail: FileDetail | null;
  }>();
  const detail = result && result.fileUid === fileUid ? result.detail : null;
  const loading =
    // biome-ignore lint/suspicious/noUnnecessaryConditions: React state is undefined until the first response.
    !!fileUid && (result === undefined || result.fileUid !== fileUid);

  useEffect(() => {
    if (!fileUid) {
      return;
    }
    const controller = new AbortController();
    filesApi
      .getBySecUid<FileDetailsResponse>(String(fileUid), "all", {
        cache: "no-store",
        signal: controller.signal,
      })
      .then(({ result: file }) => {
        if (controller.signal.aborted) {
          return;
        }
        setResult({
          fileUid,
          detail: file
            ? {
                address: file.address,
                altitude: file.altitude,
                city: file.city,
                colors: file.colors,
                country: file.country,
                createdAt: file.created_at || "",
                deviceMake: file.device_make,
                deviceModel: file.device_model,
                exposureTime: file.exposure_time,
                fNumber: file.f_number,
                focalLength: file.focal_length,
                height: file.height || 0,
                iso: file.iso,
                lat: file.lat,
                lensModel: file.lens_model,
                lng: file.lng,
                name: file.name || "",
                province: file.province,
                secUid: file.uid,
                size: file.size || 0,
                takenAt: file.taken_at,
                type: file.type || "",
                width: file.width || 0,
              }
            : null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setResult({ fileUid, detail: null });
        console.error("获取文件信息失败:", error);
      });
    return () => controller.abort();
  }, [fileUid]);

  const device = useMemo(() => {
    if (!detail) {
      return null;
    }
    return (
      [detail.deviceMake, detail.deviceModel].filter(Boolean).join(" ") || null
    );
  }, [detail]);

  if (loading) {
    return <div className="p-6 text-sm text-white/50">加载中...</div>;
  }
  if (!detail) {
    return (
      <div className="p-6 text-sm text-white/50">
        {viewerItem.title || "未命名"}
      </div>
    );
  }

  const aperture = formatAperture(detail.fNumber);
  const exposureTime = formatExposureTime(detail.exposureTime);
  const focalLength = formatFocalLength(detail.focalLength);
  const hasParams = aperture || exposureTime || detail.iso || focalLength;
  const location = readPhotoLocation(detail);
  const sortedColors = detail.colors?.slice().sort((a, b) => a.rank - b.rank);

  return (
    <div className="size-full overflow-y-auto text-[13px] leading-relaxed text-slate-200">
      <div className="space-y-5 p-5 pb-6">
        {/* 设备 + 镜头 */}
        {!!device && (
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Camera className="shrink-0 text-blue-400" size={16} />
              <span className="text-[15px] font-semibold text-slate-100">
                {device}
              </span>
            </div>
            {!!detail.lensModel && (
              <div className="pl-6 text-xs text-slate-400">
                {detail.lensModel}
              </div>
            )}
          </div>
        )}

        {/* 拍摄参数 2x2 网格 */}
        {!!hasParams && (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] bg-white/[0.06]">
            {!!aperture && (
              <ParamCell
                icon={<Aperture size={14} />}
                label="光圈"
                value={aperture}
              />
            )}
            {!!exposureTime && (
              <ParamCell
                icon={<Timer size={14} />}
                label="快门"
                value={exposureTime}
              />
            )}
            {!!detail.iso && (
              <ParamCell
                icon={<Gauge size={14} />}
                label="ISO"
                value={String(detail.iso)}
              />
            )}
            {!!focalLength && (
              <ParamCell
                icon={<Focus size={14} />}
                label="焦距"
                value={focalLength}
              />
            )}
          </div>
        )}

        {/* 颜色调色板 */}
        {sortedColors && sortedColors.length > 0 && (
          <div>
            <div className="mb-2 text-[11px] tracking-wider text-slate-500 uppercase">
              色彩
            </div>
            <div className="flex gap-1 overflow-hidden rounded-lg">
              {sortedColors.map((c) => (
                <div
                  className="h-7 flex-1 cursor-default"
                  key={`${c.rank}-${c.color?.hex ?? "unknown"}`}
                  style={{ backgroundColor: c.color?.hex || "#333" }}
                  title={c.color?.hex}
                />
              ))}
            </div>
            <div className="mt-1 flex gap-1">
              {sortedColors.map((c) => (
                <div
                  className="flex-1 text-center font-mono text-[10px] text-slate-500"
                  key={`${c.rank}-${c.color?.hex ?? "unknown"}`}
                >
                  {c.color?.hex}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 文件信息 */}
        <div>
          <div className="mb-2 text-[11px] tracking-wider text-slate-500 uppercase">
            文件信息
          </div>
          <div className="overflow-hidden rounded-[10px] bg-white/[0.04]">
            <InfoRow
              icon={<FileText size={13} />}
              label="文件名"
              value={detail.name}
            />
            <InfoRow
              icon={<Expand size={13} />}
              label="分辨率"
              value={`${detail.width} × ${detail.height}`}
            />
            <InfoRow
              icon={<Ruler size={13} />}
              label="文件大小"
              value={fmtSize(detail.size)}
            />
            <InfoRow
              icon={<Calendar size={13} />}
              label="拍摄时间"
              value={fmtDate(detail.takenAt)}
            />
            {typeof detail.altitude === "number" && detail.altitude > 0 && (
              <InfoRow
                icon={<Mountain size={13} />}
                label="海拔"
                value={`${detail.altitude.toFixed(0)} m`}
              />
            )}
          </div>
        </div>

        {/* 位置 + 地图 */}
        {!!location && (
          <div data-photo-file-location>
            <div className="mb-2 text-[11px] tracking-wider text-slate-500 uppercase">
              拍摄地点
            </div>
            {!!location.address && (
              <div className="mb-2.5 flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                <MapPin className="mt-0.5 shrink-0 text-blue-400" size={14} />
                <span>{location.address}</span>
              </div>
            )}
            <div className="h-40 overflow-hidden rounded-[10px] border border-white/[0.08]">
              <MapEmbed
                interactive={false}
                isDark
                location={location}
                mode="point"
              />
            </div>
            <div className="mt-1.5 flex flex-wrap justify-center gap-x-3 text-[10px] text-slate-400 tabular-nums">
              <span>纬度 {location.lat.toFixed(6)}</span>
              <span>经度 {location.lng.toFixed(6)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

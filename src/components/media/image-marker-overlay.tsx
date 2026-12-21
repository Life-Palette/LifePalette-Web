import type { ImageMarker } from "@life-palette/ui";
import { useState } from "react";

/** Plane matches the pixels displayed by an object-fit: contain image. */
export default function ImageMarkerOverlay({
  markers,
  ratio,
  onDetailsOpenChange,
}: {
  markers: ImageMarker[];
  ratio: number;
  onDetailsOpenChange?: (open: boolean) => void;
}) {
  const [selected, setSelected] = useState<string>();
  return (
    <div className="[container-type:size] pointer-events-none absolute inset-0 z-10 grid place-items-center [--scene-border:var(--border)] [--scene-foreground:var(--popover-foreground)] [--scene-muted:var(--muted-foreground)] [--scene-surface:var(--popover)]">
      <eos-scene
        aria-label="图片标点"
        data-detail-marker-plane
        style={{
          width: `min(100cqw, calc(100cqh * ${ratio}))`,
          height: `min(100cqh, calc(100cqw / ${ratio}))`,
          aspectRatio: "auto",
          border: 0,
          borderRadius: 0,
          background: "transparent",
          overflow: "visible",
        }}
      >
        {markers.map((point) => {
          const expanded = !!point.description && selected === point.id;
          return (
            <eos-scene-item
              key={point.id}
              x={point.x}
              y={point.y}
              z-index={expanded ? 3 : 1}
            >
              <eos-scene-marker
                card-side={point.x > 0.5 ? "left" : "right"}
                data-detail-marker
                description={point.description}
                expanded={expanded}
                label={point.label}
                label-side={point.x > 0.78 ? "left" : "right"}
                onmarker-activate={() => {
                  const nextExpanded = !!point.description && !expanded;
                  setSelected(nextExpanded ? point.id : undefined);
                  onDetailsOpenChange?.(nextExpanded);
                }}
                onPointerDownCapture={(event) => event.stopPropagation()}
                placement={point.y < 0.2 ? "below" : "above"}
              />
            </eos-scene-item>
          );
        })}
      </eos-scene>
    </div>
  );
}

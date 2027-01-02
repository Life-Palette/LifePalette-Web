import { useQuery } from "@tanstack/react-query";
import type { RouteGlyph } from "dousen";
import { createRouteGlyph } from "dousen";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { topicsApi } from "@/services/api";
import type { DisplayRouteSegment } from "@/utils/trip-route";
import { getTripRouteSegments } from "@/utils/trip-route";

function RouteView({ segments }: { segments: DisplayRouteSegment[] }) {
  const host = useRef<HTMLDivElement>(null);
  const glyph = useRef<RouteGlyph | undefined>(undefined);
  const [zoom, setZoom] = useState(1);
  const adjustZoom = (scale: number) => {
    const instance = glyph.current;
    if (!instance) {
      return;
    }
    const next = Math.min(4, Math.max(0.75, scale));
    instance.setZoom(next);
    setZoom(next);
  };

  useEffect(() => {
    const element = host.current;
    if (!element) {
      return;
    }
    let observer: IntersectionObserver | undefined;
    let instance: RouteGlyph | undefined;
    const mount = () => {
      if (instance) {
        return;
      }
      instance = createRouteGlyph(element, segments, {
        ariaLabel: "旅行轨迹",
        width: 560,
        height: 300,
        padding: 28,
        focusPadding: 38,
        labelFontSize: 12,
        stroke: "currentColor",
      });
      glyph.current = instance;
      observer?.disconnect();
    };
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            mount();
          }
        },
        { threshold: 0.12 }
      );
      observer.observe(element);
    } else {
      mount();
    }
    return () => {
      observer?.disconnect();
      instance?.destroy();
      glyph.current = undefined;
    };
  }, [segments]);

  return (
    <figure
      aria-label="旅行轨迹"
      className="relative mt-4 min-w-0 overflow-hidden"
      data-trip-route
    >
      <div
        className="bg-muted/30 text-foreground border-border h-48 w-full overflow-hidden border-y sm:h-52"
        data-trip-route-canvas
        ref={host}
      />
      <div className="bg-background/90 absolute right-2 bottom-2 flex items-center gap-0.5 rounded-lg p-0.5 shadow-sm">
        <Button
          aria-label="缩小轨迹"
          disabled={zoom <= 0.75}
          onClick={() => adjustZoom(zoom / 1.25)}
          size="icon-sm"
          variant="ghost"
        >
          <Minus />
        </Button>
        <Button
          aria-label="恢复原始比例"
          disabled={zoom === 1}
          onClick={() => adjustZoom(1)}
          size="icon-sm"
          variant="ghost"
        >
          <RotateCcw />
        </Button>
        <Button
          aria-label="放大轨迹"
          disabled={zoom >= 4}
          onClick={() => adjustZoom(zoom * 1.25)}
          size="icon-sm"
          variant="ghost"
        >
          <Plus />
        </Button>
      </div>
    </figure>
  );
}

export function TripRouteSection({
  topicId,
  viewerId,
}: {
  topicId: string;
  viewerId: string | null;
}) {
  const trip = useQuery({
    queryFn: async ({ signal }) => {
      const response = await topicsApi.getTrip(topicId, { signal });
      return response.result;
    },
    queryKey: ["topic-trip", topicId, { viewerId }],
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const segments = useMemo(
    () => (trip.data ? getTripRouteSegments(trip.data) : []),
    [trip.data]
  );
  return segments.length ? (
    <RouteView key={topicId} segments={segments} />
  ) : null;
}

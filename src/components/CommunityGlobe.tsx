"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldData from "world-atlas/countries-110m.json";
import { useRouter } from "@/i18n/routing";
import { COMMUNITY_CITIES } from "@/lib/communityCities";
import { detectViewerCity, detectViewerPoint, type GeoPoint } from "@/lib/viewerLocation";

type World = Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
const world = worldData as unknown as World;

// Built once: the map data never changes, only the rotation does.
const land = feature(world, world.objects.land);
const borders = mesh(world, world.objects.countries, (a, b) => a !== b);
const graticule = geoGraticule10();
const sphere = { type: "Sphere" } as const;

const SIZE = 600;
const CENTER = SIZE / 2;
const RADIUS = 268;
// Side room so labels left or right of the globe edge are not clipped.
const PAD = 80;

// d3 rotates the sphere, so the view is centred on [-lambda, -phi]:
// this one looks at the Atlantic and keeps the US and Europe on the near side. It is the
// view for visitors whose location cannot be detected; everyone else starts facing home.
const INITIAL_ROTATION: [number, number] = [42, -36];
const SPIN_MS = 1100;
const MIN_SCALE = 1;
const MAX_SCALE = 4;

type Rotation = [number, number];

type GlobeCity = {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  labelSide: "left" | "right" | "top" | "bottom";
};

/** The rotation that puts a point in the middle of the globe. */
function rotationFor(point: GeoPoint): Rotation {
  return [-point.lng, clamp(-point.lat, -80, 80)];
}

function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export type GlobeCityStat = { groupCount: number; memberCount: number };

/** A member-added city; only those with coordinates can be placed on the globe. */
export type GlobeCustomCity = { slug: string; name: string; lat: number; lng: number };

type Props = {
  stats: Record<string, GlobeCityStat>;
  customCities?: GlobeCustomCity[];
  /** Slug of the visitor's city when that city exists on the globe. */
  selectedSlug?: string | null;
  /** The city the visitor picked themselves. It wins over the timezone guess. */
  viewerName?: string | null;
  /** Where to face when the visitor picked a city; null falls back to the timezone. */
  homePoint?: GeoPoint | null;
  /** Shown next to the city name, e.g. the picker. */
  viewerControl?: ReactNode;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function CommunityGlobe({
  stats,
  customCities = [],
  selectedSlug = null,
  viewerName = null,
  homePoint = null,
  viewerControl,
}: Props) {
  const t = useTranslations("community");
  const router = useRouter();
  const uid = useId().replace(/:/g, "");
  const [rotation, setRotation] = useState<Rotation>(INITIAL_ROTATION);
  // 1 is the whole globe; pinch or the +/- buttons zoom toward the city under the pointer.
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  scaleRef.current = scale;
  // Where "reset" returns to: the visitor's own region once it is detected.
  const [home, setHome] = useState<Rotation>(INITIAL_ROTATION);
  // Filled after mount: the server does not know the visitor's timezone.
  const [viewerCity, setViewerCity] = useState<string | null>(null);
  const rotationRef = useRef<Rotation>(INITIAL_ROTATION);
  rotationRef.current = rotation;
  const spin = useRef<number | null>(null);
  const drag = useRef<{
    x: number;
    y: number;
    lambda: number;
    phi: number;
    pointerId: number;
    active: boolean;
  } | null>(null);
  const dragged = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  // The wheel listener is attached once, so it reads the latest zoom through this ref.
  const zoomByRef = useRef<(factor: number, anchor?: { x: number; y: number }) => void>(() => {});

  const stopSpin = useCallback(() => {
    if (spin.current !== null) cancelAnimationFrame(spin.current);
    spin.current = null;
  }, []);

  // Turns the globe to a rotation the short way round, unless the visitor prefers no motion.
  const spinTo = useCallback(
    (target: Rotation) => {
      stopSpin();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setRotation(target);
        return;
      }
      const from = rotationRef.current;
      const dLambda = ((((target[0] - from[0]) % 360) + 540) % 360) - 180;
      const dPhi = target[1] - from[1];
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / SPIN_MS);
        const e = easeInOut(t);
        setRotation([from[0] + dLambda * e, from[1] + dPhi * e]);
        spin.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      spin.current = requestAnimationFrame(step);
    },
    [stopSpin],
  );

  // Face the visitor's own part of the world. Done after mount because the server cannot
  // know the visitor's timezone, and the page is rendered there first.
  const pickedLat = homePoint?.lat;
  const pickedLng = homePoint?.lng;
  useEffect(() => {
    // A city the visitor picked beats the timezone guess.
    const point =
      pickedLat != null && pickedLng != null
        ? { lat: pickedLat, lng: pickedLng }
        : detectViewerPoint();
    if (point) {
      const target = rotationFor(point);
      setHome(target);
      spinTo(target);
    }
    return stopSpin;
  }, [pickedLat, pickedLng, spinTo, stopSpin]);

  useEffect(() => {
    const city = detectViewerCity();
    if (!city) return;
    setViewerCity(
      city.kind === "community" ? t(`cities.${city.slug}`) : t(`viewerCities.${city.id}`),
    );
  }, [t]);
  const shownCity = viewerName ?? viewerCity;

  const projection = geoOrthographic()
    .scale(RADIUS * scale)
    .translate([CENTER, CENTER])
    .rotate([rotation[0], rotation[1]])
    .clipAngle(90);
  const path = geoPath(projection);
  const viewCenter: [number, number] = [-rotation[0], -rotation[1]];

  const allCities: GlobeCity[] = [
    ...COMMUNITY_CITIES.map((city) => ({ ...city, name: t(`cities.${city.slug}`) })),
    ...customCities.map((city) => ({ ...city, labelSide: "right" as const })),
  ];
  const markers = allCities.flatMap((city) => {
    // Hide cities on the far side of the globe.
    if (geoDistance([city.lng, city.lat], viewCenter) > Math.PI / 2 - 0.04) return [];
    const point = projection([city.lng, city.lat]);
    return point ? [{ city, x: point[0], y: point[1] }] : [];
  });

  function go(slug: string) {
    if (dragged.current) return;
    router.push(`/community/${slug}`);
  }

  // Zoom toward a point given in SVG viewBox coordinates, so that point stays put.
  function zoomBy(factor: number, anchor?: { x: number; y: number }) {
    const current = scaleRef.current;
    const next = clamp(current * factor, MIN_SCALE, MAX_SCALE);
    if (next === current) return;
    const [lambda, phi] = rotationRef.current;
    const ax = anchor?.x ?? CENTER;
    const ay = anchor?.y ?? CENTER;
    const before = projection.invert?.([ax, ay]);
    const zoomed = geoOrthographic()
      .scale(RADIUS * next)
      .translate([CENTER, CENTER])
      .rotate([lambda, phi])
      .clipAngle(90);
    const after = before ? zoomed.invert?.([ax, ay]) : null;
    if (before && after) {
      // Rotating by the difference puts the same place back under the fingers.
      setRotation([
        lambda + (after[0] - before[0]),
        clamp(phi - (after[1] - before[1]), -80, 80),
      ]);
    }
    setScale(next);
  }
  zoomByRef.current = zoomBy;

  function viewPoint(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current;
    if (!svg) return { x: CENTER, y: CENTER };
    const rect = svg.getBoundingClientRect();
    const k = (SIZE + PAD * 2) / rect.width;
    return { x: (e.clientX - rect.left) * k - PAD, y: (e.clientY - rect.top) * k };
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopSpin();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // A second finger starts a pinch; the drag ends so it cannot fight the zoom.
      const [a, b] = Array.from(pointers.current.values());
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), scale: scaleRef.current };
      drag.current = null;
      dragged.current = true;
      return;
    }
    dragged.current = false;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      lambda: rotation[0],
      phi: rotation[1],
      pointerId: e.pointerId,
      active: false,
    };
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const pinching = pinch.current;
    if (pinching && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinching.distance > 0) {
        const target = clamp((pinching.scale * distance) / pinching.distance, MIN_SCALE, MAX_SCALE);
        zoomBy(target / scaleRef.current, viewPoint({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }));
      }
      return;
    }
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      // A small movement is still a tap on a city; only capture once it is a real drag.
      if (Math.hypot(dx, dy) < 5) return;
      d.active = true;
      dragged.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Capture is only a convenience; the drag still works while the pointer stays inside.
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    // Degrees per on-screen pixel, so the surface follows the pointer.
    const k = ((SIZE + PAD * 2) / rect.width) * (180 / Math.PI / RADIUS);
    setRotation([d.lambda + dx * k, clamp(d.phi - dy * k, -80, 80)]);
  }

  function endDrag(e: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    // A plain React onWheel listener is passive, so it cannot stop the page from scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopSpin();
      zoomByRef.current(Math.exp(-e.deltaY * 0.0015), viewPoint(e));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [stopSpin]);

  return (
    <div className="mx-auto w-full max-w-[40rem]">
      <svg
        viewBox={`${-PAD} 0 ${SIZE + PAD * 2} ${SIZE}`}
        role="group"
        aria-label={t("globeLabel")}
        ref={svgRef}
        className="h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <defs>
          {/* Ocean: lit from the upper left, deeper blue toward the edge. */}
          <radialGradient id={`${uid}-ocean`} cx="38%" cy="32%" r="80%">
            <stop offset="0%" stopColor="#3f8fd2" />
            <stop offset="55%" stopColor="#1d5fa3" />
            <stop offset="100%" stopColor="#0b2f5c" />
          </radialGradient>
          <radialGradient id={`${uid}-land`} cx="38%" cy="32%" r="80%">
            <stop offset="0%" stopColor="#9bbf6a" />
            <stop offset="60%" stopColor="#5f8f45" />
            <stop offset="100%" stopColor="#3f6b33" />
          </radialGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="88%" stopColor="#7fb8ff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#7fb8ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={RADIUS + 22} fill={`url(#${uid}-glow)`} />
        <path d={path(sphere) ?? ""} fill={`url(#${uid}-ocean)`} />
        <path
          d={path(graticule) ?? ""}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.07"
          strokeWidth="0.8"
        />
        {/* Land: green lowlands, with the same light direction as the ocean. */}
        <path d={path(land) ?? ""} fill={`url(#${uid}-land)`} />
        <path
          d={path(borders) ?? ""}
          fill="none"
          stroke="#2c4a22"
          strokeOpacity="0.45"
          strokeWidth="0.6"
        />
        <path
          d={path(sphere) ?? ""}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />

        {markers.map(({ city, x, y }) => {
          const stat = stats[city.slug];
          const count = stat?.groupCount ?? 0;
          const selected = city.slug === selectedSlug;
          const name = city.name;
          const side = city.labelSide;
          const label =
            side === "right"
              ? { x: 13, y: 7, anchor: "start" as const }
              : side === "left"
                ? { x: -13, y: 7, anchor: "end" as const }
                : side === "top"
                  ? { x: 0, y: -15, anchor: "middle" as const }
                  : { x: 0, y: 29, anchor: "middle" as const };
          return (
            <g
              key={city.slug}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              role="link"
              tabIndex={0}
              aria-label={`${name}, ${t("groupCount", { count })}`}
              aria-current={selected ? "true" : undefined}
              className="group/marker cursor-pointer outline-none"
              onClick={() => go(city.slug)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(`/community/${city.slug}`);
                }
              }}
            >
              <circle r="20" fill="transparent" />
              {selected && <circle r="16" fill="none" stroke="#ffffff" strokeWidth="2.5" />}
              {count > 0 && (
                <circle r="8" fill="none" stroke="#F4A7B9" strokeWidth="2" className="motion-reduce:hidden">
                  <animate attributeName="r" from="8" to="22" dur="2.2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.9" to="0" dur="2.2s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                r={selected ? 9 : 7}
                fill={selected ? "#ffffff" : "#F4A7B9"}
                stroke={selected ? "#F4A7B9" : "#0e0e0e"}
                strokeWidth="2.5"
                className="transition group-hover/marker:fill-white group-focus-visible/marker:stroke-white"
              />
              <text
                x={label.x}
                y={label.y}
                textAnchor={label.anchor}
                fontSize="22"
                fontWeight="600"
                fill="#ffffff"
                stroke="#0e0e0e"
                strokeWidth="4"
                strokeLinejoin="round"
                paintOrder="stroke"
                className="pointer-events-none"
              >
                {name}
                {count > 0 && (
                  <tspan dx="6" fill="#F4A7B9">
                    {count}
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
      </svg>

      {(shownCity || viewerControl) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center">
          {shownCity && (
            <p className="text-sm font-semibold text-white md:text-base">
              {t("viewerCity", { city: shownCity })}
            </p>
          )}
          {viewerControl}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-white/55">
        <p>{t("globeHint")}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-label={t("globeZoomOut")}
            disabled={scale <= MIN_SCALE}
            onClick={() => zoomBy(1 / 1.6, { x: CENTER, y: CENTER })}
            className="rounded-md border border-white/20 px-2.5 py-1.5 text-base font-medium leading-none text-white/80 transition hover:border-white/40 hover:text-white disabled:opacity-40"
          >
            −
          </button>
          <button
            type="button"
            aria-label={t("globeZoomIn")}
            disabled={scale >= MAX_SCALE}
            onClick={() => zoomBy(1.6, { x: CENTER, y: CENTER })}
            className="rounded-md border border-white/20 px-2.5 py-1.5 text-base font-medium leading-none text-white/80 transition hover:border-white/40 hover:text-white disabled:opacity-40"
          >
            +
          </button>
          <button
          type="button"
          onClick={() => spinTo(home)}
          className="shrink-0 rounded-md border border-white/20 px-2.5 py-1.5 font-medium text-white/80 transition hover:border-white/40 hover:text-white"
        >
          {t("globeReset")}
        </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldData from "world-atlas/countries-110m.json";
import { useRouter } from "@/i18n/routing";
import { COMMUNITY_CITIES } from "@/lib/communityCities";
import { detectViewerPoint, type GeoPoint } from "@/lib/viewerLocation";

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

type Rotation = [number, number];

/** The rotation that puts a point in the middle of the globe. */
function rotationFor(point: GeoPoint): Rotation {
  return [-point.lng, clamp(-point.lat, -80, 80)];
}

function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export type GlobeCityStat = { groupCount: number; memberCount: number };

type Props = {
  stats: Record<string, GlobeCityStat>;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function CommunityGlobe({ stats }: Props) {
  const t = useTranslations("community");
  const router = useRouter();
  const uid = useId().replace(/:/g, "");
  const [rotation, setRotation] = useState<Rotation>(INITIAL_ROTATION);
  // Where "reset" returns to: the visitor's own region once it is detected.
  const [home, setHome] = useState<Rotation>(INITIAL_ROTATION);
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
  useEffect(() => {
    const point = detectViewerPoint();
    if (point) {
      const target = rotationFor(point);
      setHome(target);
      spinTo(target);
    }
    return stopSpin;
  }, [spinTo, stopSpin]);

  const projection = geoOrthographic()
    .scale(RADIUS)
    .translate([CENTER, CENTER])
    .rotate([rotation[0], rotation[1]])
    .clipAngle(90);
  const path = geoPath(projection);
  const viewCenter: [number, number] = [-rotation[0], -rotation[1]];

  const markers = COMMUNITY_CITIES.flatMap((city) => {
    // Hide cities on the far side of the globe.
    if (geoDistance([city.lng, city.lat], viewCenter) > Math.PI / 2 - 0.04) return [];
    const point = projection([city.lng, city.lat]);
    return point ? [{ city, x: point[0], y: point[1] }] : [];
  });

  function go(slug: string) {
    if (dragged.current) return;
    router.push(`/community/${slug}`);
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopSpin();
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
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  return (
    <div className="mx-auto w-full max-w-[40rem]">
      <svg
        viewBox={`${-PAD} 0 ${SIZE + PAD * 2} ${SIZE}`}
        role="group"
        aria-label={t("globeLabel")}
        className="h-auto w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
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
          const name = t(`cities.${city.slug}`);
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
              {count > 0 && (
                <circle r="8" fill="none" stroke="#F4A7B9" strokeWidth="2" className="motion-reduce:hidden">
                  <animate attributeName="r" from="8" to="22" dur="2.2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.9" to="0" dur="2.2s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                r="7"
                fill="#F4A7B9"
                stroke="#0e0e0e"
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

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-white/55">
        <p>{t("globeHint")}</p>
        <button
          type="button"
          onClick={() => spinTo(home)}
          className="shrink-0 rounded-md border border-white/20 px-2.5 py-1.5 font-medium text-white/80 transition hover:border-white/40 hover:text-white"
        >
          {t("globeReset")}
        </button>
      </div>
    </div>
  );
}

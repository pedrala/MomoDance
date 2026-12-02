"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldData from "world-atlas/countries-110m.json";
import { useRouter } from "@/i18n/routing";
import { COMMUNITY_CITIES } from "@/lib/communityCities";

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
// this one looks at the Atlantic and keeps all ten cities on the near side.
const INITIAL_ROTATION: [number, number] = [42, -36];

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
  const [rotation, setRotation] = useState<[number, number]>(INITIAL_ROTATION);
  const drag = useRef<{
    x: number;
    y: number;
    lambda: number;
    phi: number;
    pointerId: number;
    active: boolean;
  } | null>(null);
  const dragged = useRef(false);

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
          <radialGradient id={`${uid}-ocean`} cx="38%" cy="32%" r="80%">
            <stop offset="0%" stopColor="#2b2431" />
            <stop offset="100%" stopColor="#0b0a0d" />
          </radialGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="88%" stopColor="#F4A7B9" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F4A7B9" stopOpacity="0" />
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
        <path d={path(land) ?? ""} fill="#4a4152" />
        <path
          d={path(borders) ?? ""}
          fill="none"
          stroke="#0e0e0e"
          strokeOpacity="0.55"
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
          onClick={() => setRotation(INITIAL_ROTATION)}
          className="shrink-0 rounded-md border border-white/20 px-2.5 py-1.5 font-medium text-white/80 transition hover:border-white/40 hover:text-white"
        >
          {t("globeReset")}
        </button>
      </div>
    </div>
  );
}

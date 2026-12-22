import type { CSSProperties } from "react";
import styles from "@/components/features/GoldWaves.module.scss";

/**
 * Separador decorativo: cintas doradas translúcidas con polvo brillante.
 * Todo se calcula con una semilla fija, así el servidor y el navegador
 * generan exactamente lo mismo (sin errores de hidratación).
 */

const WIDTH = 1440;
const HEIGHT = 220;
const MID = 110;

type Point = [number, number];

interface RibbonSpec {
  phase: number;
  amp: number;
  thick: number;
  length: number;
  offset: number;
  fill: string;
  edge: number;
  sway: string;
}

const RIBBONS: RibbonSpec[] = [
  { phase: 0.2, amp: 34, thick: 52, length: 760, offset: 0, fill: "url(#gw-fill-a)", edge: 1.3, sway: styles.swayUp },
  { phase: 1.1, amp: 30, thick: 38, length: 660, offset: 8, fill: "url(#gw-fill-b)", edge: 0.9, sway: styles.swayDown },
  { phase: 2.0, amp: 40, thick: 28, length: 840, offset: -8, fill: "url(#gw-fill-a)", edge: 1.1, sway: styles.swayMid },
  { phase: 2.9, amp: 26, thick: 20, length: 580, offset: 12, fill: "url(#gw-fill-b)", edge: 0.7, sway: styles.swayUp },
];

const XS = Array.from({ length: 40 }, (_, index) => -60 + index * 40);

const fmt = (value: number) => value.toFixed(1);

function seeded(seed: number) {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function centerY(spec: RibbonSpec, x: number): number {
  const angle = (x / spec.length) * Math.PI * 2 + spec.phase;

  return (
    MID +
    spec.offset +
    spec.amp * Math.sin(angle) +
    spec.amp * 0.35 * Math.sin(angle * 2.13 + spec.phase * 1.7)
  );
}

// La cinta se afina y se ensancha a lo largo del recorrido
function thickness(spec: RibbonSpec, x: number): number {
  const wave = Math.abs(Math.sin((x / (spec.length * 1.3)) * Math.PI + spec.phase));

  return spec.thick * (0.25 + 0.75 * wave);
}

function smooth(points: Point[], move: boolean): string {
  let d = `${move ? "M" : "L"}${fmt(points[0][0])} ${fmt(points[0][1])}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    d += `C${fmt(p1[0] + (p2[0] - p0[0]) / 6)} ${fmt(p1[1] + (p2[1] - p0[1]) / 6)} ${fmt(p2[0] - (p3[0] - p1[0]) / 6)} ${fmt(p2[1] - (p3[1] - p1[1]) / 6)} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }

  return d;
}

const SHAPES = RIBBONS.map((spec) => {
  const top: Point[] = XS.map((x) => [x, centerY(spec, x) - thickness(spec, x) / 2]);
  const bottom: Point[] = XS.map((x) => [x, centerY(spec, x) + thickness(spec, x) / 2]).reverse() as Point[];

  return {
    spec,
    fill: `${smooth(top, true)}${smooth(bottom, false)}Z`,
    edge: smooth(top, true),
  };
});

const SPARKS = (() => {
  const random = seeded(7);

  return Array.from({ length: 96 }, () => {
    const spec = RIBBONS[Math.floor(random() * RIBBONS.length)];
    const x = 40 + random() * (WIDTH - 80);
    const spread = thickness(spec, x) * 1.7 + 8;
    const size = 0.45 + random() ** 3 * 2.1;

    return {
      x,
      y: centerY(spec, x) + (random() - 0.5) * spread,
      r: size,
      o: 0.45 + random() * 0.55,
      delay: random() * 5,
      duration: 2.8 + random() * 3.2,
      glow: size > 1.2,
    };
  });
})();

export function GoldWaves() {
  return (
    <div aria-hidden="true" className={styles.waves}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        className={styles.svg}
      >
        <defs>
          <linearGradient id="gw-fill-a" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#B8730F" stopOpacity="0" />
            <stop offset="0.2" stopColor="#C98A12" stopOpacity="0.34" />
            <stop offset="0.5" stopColor="#F6C945" stopOpacity="0.62" />
            <stop offset="0.8" stopColor="#E0A21E" stopOpacity="0.4" />
            <stop offset="1" stopColor="#B8730F" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gw-fill-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#D4941A" stopOpacity="0" />
            <stop offset="0.3" stopColor="#F8D567" stopOpacity="0.46" />
            <stop offset="0.7" stopColor="#D4941A" stopOpacity="0.42" />
            <stop offset="1" stopColor="#D4941A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gw-edge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F5D76E" stopOpacity="0" />
            <stop offset="0.25" stopColor="#F5D76E" stopOpacity="0.55" />
            <stop offset="0.5" stopColor="#FFF3C4" stopOpacity="1" />
            <stop offset="0.75" stopColor="#F5D76E" stopOpacity="0.6" />
            <stop offset="1" stopColor="#F5D76E" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="gw-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#E0A21E" stopOpacity="0.26" />
            <stop offset="1" stopColor="#E0A21E" stopOpacity="0" />
          </radialGradient>
          <filter id="gw-soft" filterUnits="userSpaceOnUse" x="-100" y="-40" width="1640" height="300">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="gw-glow" filterUnits="userSpaceOnUse" x="-100" y="-40" width="1640" height="300">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <ellipse cx={WIDTH / 2} cy={MID} rx="640" ry="80" fill="url(#gw-halo)" />

        {SHAPES.map(({ spec, fill, edge }, index) => (
          <g key={index} className={spec.sway} style={{ mixBlendMode: "screen" }}>
            <path d={fill} fill={spec.fill} />
            <path d={edge} fill="none" stroke="url(#gw-edge)" strokeWidth={spec.edge} filter="url(#gw-soft)" />
          </g>
        ))}

        {SPARKS.map((spark, index) => (
          <circle
            key={index}
            cx={fmt(spark.x)}
            cy={fmt(spark.y)}
            r={spark.r.toFixed(2)}
            fill="#FFE9A3"
            filter={spark.glow ? "url(#gw-glow)" : undefined}
            className={styles.spark}
            style={
              {
                "--o": spark.o.toFixed(2),
                "--d": `${spark.delay.toFixed(2)}s`,
                "--t": `${spark.duration.toFixed(2)}s`,
              } as CSSProperties
            }
          />
        ))}
      </svg>
    </div>
  );
}
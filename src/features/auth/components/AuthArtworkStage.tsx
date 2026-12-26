"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useColorMode } from "@/components/ds";
import {
  DRUM_CUTLINE,
  PUPPET_PARTS,
  STAGE_ASSETS,
  STAGE_DROP,
  STAGE_HEIGHT,
  STAGE_PAD,
  STAGE_TIMING,
  STAGE_WIDTH,
  decodeTornLines,
  type PuppetPartKey,
  type TornLineKey,
} from "@/features/auth/utils/authStageGeometry";

type LightKey = "indigo" | "amber" | "red" | "star" | "gold";
type Point2D = readonly [number, number];

interface CollagePieceMotion {
  delay: number;
  duration: number;
  pivotX: number;
  pivotY: number;
  dy: number;
  rot: number;
}

interface StagePalette {
  drumRing1: string;
  drumRing2: string;
  drumRing3: string;
  drumRing4: string;
  paperUnder: string;
  castShadow: string;
  seamFill: string;
  seamShadow: string;
  foldDarkA: string;
  foldDarkB: string;
  foldLightA: string;
  foldLightB: string;
  cordOutline: string;
  cordDefault: string;
  cordLantern: string;
  cordControl: string;
  haloCore: string;
  haloEdge: string;
  floorShadow: string;
  puppetShadow: string;
  moonRim: string;
  starFill: string;
  cornerShadow: string;
  holeFiber: string;
}

interface PreparedLayers {
  spine: Path2D;
  shadow: HTMLCanvasElement;
  base: HTMLCanvasElement;
  foot: HTMLCanvasElement;
  blue: HTMLCanvasElement;
  cream: HTMLCanvasElement;
  lip: HTMLCanvasElement;
  cap: HTMLCanvasElement;
  banner: HTMLCanvasElement;
  // 6 mảnh giấy xé riêng biệt của bức tranh mở đầu (landscape.webp) để nhảy vào lắp ghép
  introPhoto: HTMLCanvasElement;
  introBlueRibbon: HTMLCanvasElement;
  introCream: HTMLCanvasElement;
  introRedCorner: HTMLCanvasElement;
}

interface DragState {
  x: number;
  y: number;
  p: number;
  id: number;
  moved: boolean;
}

const SCENE_ARIA_LABELS: readonly [string, string, string] = [
  "Xổ giấy để xem trống đồng",
  "Mở màn sân khấu múa rối",
  "Chạm để trở lại tranh đường hầm. Kéo để điều khiển lân.",
];

const CONTROL_HOLES: readonly Point2D[] = [
  [302, 195],
  [301, 342],
  [561, 340],
  [570, 228],
];

// Nhịp tự động chuyển vòng liên tục cả 3 cảnh (không cần thao tác)
const INTRO_ASSEMBLE_S = 1.42;
const STILL_HOLD_MS = 2100;
const DRUM_HOLD_MS = 2000;
const STAGE_LOOP_START = 4.2;
const STAGE_LOOP_END = 11.4;
const STAGE_AUTO_EXIT_S = 13.6;

// Kịch bản 6 mảnh giấy xé xuất hiện fade + nhô nhẹ theo chiều từ dưới lên (khớp với màn rối trượt lên)
const COLLAGE_ENTRANCES: Record<
  "photo" | "blueRibbon" | "cream" | "foot" | "redCorner" | "topBlue",
  CollagePieceMotion
> = {
  foot: { delay: 0.06, duration: 0.48, pivotX: 430, pivotY: 1000, dy: 34, rot: 0.012 },
  photo: { delay: 0.2, duration: 0.5, pivotX: 740, pivotY: 760, dy: 32, rot: 0.01 },
  blueRibbon: { delay: 0.36, duration: 0.48, pivotX: 740, pivotY: 560, dy: 28, rot: -0.012 },
  cream: { delay: 0.52, duration: 0.52, pivotX: 640, pivotY: 340, dy: 26, rot: -0.009 },
  redCorner: { delay: 0.72, duration: 0.46, pivotX: 260, pivotY: 185, dy: 24, rot: -0.014 },
  topBlue: { delay: 0.88, duration: 0.44, pivotX: 185, pivotY: 80, dy: 20, rot: -0.016 },
};

function clamp(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function ease(n: number): number {
  const u = clamp(n);
  return u * u * (3 - 2 * u);
}

function easeOutCubic(n: number): number {
  const inv = 1 - clamp(n);
  return 1 - inv * inv * inv;
}

function easeOutBack(n: number): number {
  const u = clamp(n) - 1;
  const s = 1.25;
  return 1 + u * u * ((s + 1) * u + s);
}

function stage(x: number, a: number, b: number): number {
  return ease((x - a) / (b - a));
}

function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function mixAlpha(cssColor: string, alpha: number): string {
  const pct = Math.max(0, Math.min(100, alpha * 100));
  return `color-mix(in srgb, ${cssColor} ${pct.toFixed(2)}%, transparent)`;
}

function readStagePalette(element: HTMLElement): StagePalette {
  const styles = window.getComputedStyle(element);
  const read = (token: string): string => styles.getPropertyValue(token).trim();
  return {
    drumRing1: read("--auth-drum-ring-1"),
    drumRing2: read("--auth-drum-ring-2"),
    drumRing3: read("--auth-drum-ring-3"),
    drumRing4: read("--auth-drum-ring-4"),
    paperUnder: read("--auth-paper-under"),
    castShadow: read("--auth-cast-shadow"),
    seamFill: read("--auth-seam-fill"),
    seamShadow: read("--auth-seam-shadow"),
    foldDarkA: read("--auth-fold-dark-a"),
    foldDarkB: read("--auth-fold-dark-b"),
    foldLightA: read("--auth-fold-light-a"),
    foldLightB: read("--auth-fold-light-b"),
    cordOutline: read("--auth-cord-outline"),
    cordDefault: read("--auth-cord-default"),
    cordLantern: read("--auth-cord-lantern"),
    cordControl: read("--auth-cord-control"),
    haloCore: read("--auth-halo-core"),
    haloEdge: read("--auth-halo-edge"),
    floorShadow: read("--auth-floor-shadow"),
    puppetShadow: read("--auth-puppet-shadow"),
    moonRim: read("--auth-moon-rim"),
    starFill: read("--auth-star-fill"),
    cornerShadow: read("--auth-corner-shadow"),
    holeFiber: read("--auth-hole-fiber"),
  };
}

function loadImage(src: string): HTMLImageElement {
  const img = new window.Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

function createSurface(width = STAGE_WIDTH, height = STAGE_HEIGHT): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context.");
  }
  return ctx;
}

function parseCssColorRgb(cssColor: string): readonly [number, number, number] {
  const probe = createSurface(1, 1);
  probe.fillStyle = cssColor;
  probe.fillRect(0, 0, 1, 1);
  const data = probe.getImageData(0, 0, 1, 1).data;
  return [data[0], data[1], data[2]];
}

export function AuthArtworkStage({ className = "" }: { className?: string }) {
  const { resolvedMode } = useColorMode();
  const isDarkRef = useRef(resolvedMode === "dark");
  const repaintForThemeRef = useRef<(() => void) | null>(null);
  const artRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const [fallbackVisible, setFallbackVisible] = useState(false);

  useEffect(() => {
    isDarkRef.current = resolvedMode === "dark";
    repaintForThemeRef.current?.();
  }, [resolvedMode]);

  useEffect(() => {
    const artNode = artRef.current;
    const outputNode = canvasRef.current;
    const toggleNode = toggleRef.current;
    if (!artNode || !outputNode || !toggleNode) return;

    const art: HTMLElement = artNode;
    const output: HTMLCanvasElement = outputNode;
    const toggle: HTMLButtonElement = toggleNode;

    const pen = output.getContext("2d", { alpha: false });
    if (!pen) {
      setFallbackVisible(true);
      return;
    }

    let disposed = false;
    const W = STAGE_WIDTH;
    const H = STAGE_HEIGHT;
    const drop = STAGE_DROP;
    const pad = STAGE_PAD;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const palette = readStagePalette(art);
    const lines = decodeTornLines();

    const photo = loadImage(STAGE_ASSETS.landscape);
    const sheet = loadImage(STAGE_ASSETS.drum);
    const backing = loadImage(STAGE_ASSETS.backing);
    const upperSheet = loadImage(STAGE_ASSETS.upper);
    const atlas = loadImage(STAGE_ASSETS.puppets);
    const village = loadImage(STAGE_ASSETS.village);

    let progress = 0;
    let layers: PreparedLayers | null = null;
    let paperMoon: HTMLCanvasElement | null = null;
    let drumFrame: HTMLCanvasElement | null = null;
    let margin: HTMLCanvasElement | null = null;
    let darkMargin: HTMLCanvasElement | null = null;
    let darkMarginBg = "";
    let shadowParts: HTMLCanvasElement | null = null;
    let haloSprite: HTMLCanvasElement | null = null;
    let floorShadowSprite: HTMLCanvasElement | null = null;
    let curtainShadowSprite: HTMLCanvasElement | null = null;
    let corners: HTMLCanvasElement[] | null = null;

    let steer = { x: 0, y: 0 };
    let grab = { x: 0, y: 0 };
    let scene: 0 | 1 | 2 = 0;
    let moment = 0;
    let timerID = 0;
    let warmTimer = 0;
    let frameID = 0;
    let seen = false;
    let dragState: DragState | null = null;
    let paused = false;
    let lastTime = 0;

    const { PI, sin, cos } = Math;
    const c = pen;

    function border(points: readonly number[], startAtTop = true): Path2D {
      const path = new Path2D();
      const y = startAtTop ? 0 : H;
      path.moveTo(0, y);
      for (let x = 0; x < W; x++) {
        path.lineTo(x, points[x]);
      }
      path.lineTo(W, points[W - 1]);
      path.lineTo(W, y);
      path.closePath();
      return path;
    }

    function bandPath(
      topPoints: readonly number[],
      bottomPoints: readonly number[],
      padTop = 0,
      padBot = 0,
    ): Path2D {
      const path = new Path2D();
      const topAt = (x: number) => Math.min(topPoints[x] - padTop, bottomPoints[x] + padBot);
      path.moveTo(0, topAt(0));
      for (let x = 1; x < W; x++) {
        path.lineTo(x, topAt(x));
      }
      for (let x = W - 1; x >= 0; x--) {
        path.lineTo(x, bottomPoints[x] + padBot);
      }
      path.closePath();
      return path;
    }

    function casting(
      image: CanvasImageSource & { height: number },
      blur: number,
      distance: number,
      opacity: number,
      h = image.height,
    ): HTMLCanvasElement {
      const ctx = createSurface(W, h);
      ctx.shadowColor = mixAlpha(palette.castShadow, opacity);
      ctx.shadowBlur = blur;
      ctx.shadowOffsetY = distance;
      ctx.drawImage(image, 0, 0);
      return ctx.canvas;
    }

    // Căn trục mặt trống theo phần tranh nhìn thấy sau mép xé bên trái.
    function mountDrum(): HTMLCanvasElement {
      const ctx = createSurface(W, backing.height);
      ctx.drawImage(backing, 0, 0);
      ctx.save();
      ctx.clip(border(DRUM_CUTLINE, true));
      ctx.translate(685, pad - drop + 576);
      ctx.rotate(-Math.atan(0.377));
      ctx.scale(0.7, 0.7);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 746, 0, PI * 2);
      ctx.clip();
      ctx.drawImage(sheet, -766, -431);
      ctx.restore();

      const drumRings: readonly (readonly [number, number, string])[] = [
        [746, 4, palette.drumRing1],
        [752, 2, palette.drumRing2],
        [772, 1.8, palette.drumRing3],
        [778, 3, palette.drumRing4],
      ];
      for (const [r, w, color] of drumRings) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return ctx.canvas;
    }

    function prepare(): PreparedLayers {
      if (layers) return layers;
      const material = createSurface();
      material.drawImage(photo, 0, 0);
      const pixels = material.getImageData(0, 0, W, H);
      const bytes = pixels.data;
      for (let y = 0; y < H; y++) {
        const x0 = lines.seam[y] + 3;
        for (let x = 0; x < x0; x++) {
          const dest = (y * W + x) * 4;
          const src = (y * W + x0 + Math.floor((x0 - x) * 0.62)) * 4;
          bytes.copyWithin(dest, src, src + 4);
        }
      }
      material.putImageData(pixels, 0, 0);

      const spine = new Path2D();
      spine.moveTo(W, 0);
      lines.seam.forEach((x, y) => spine.lineTo(x, y));
      spine.lineTo(lines.seam[H - 1], H);
      spine.lineTo(W, H);
      spine.closePath();

      const seamShade = createSurface();
      seamShade.fillStyle = palette.seamFill;
      seamShade.shadowColor = palette.seamShadow;
      seamShade.shadowOffsetX = 5;
      seamShade.shadowBlur = 12;
      const side = new Path2D(spine);
      side.rect(0, 0, W, H);
      seamShade.fill(side, "evenodd");
      seamShade.globalCompositeOperation = "destination-in";
      seamShade.fill(spine);

      function cut(
        name: TornLineKey,
        top: boolean,
        blur: number,
        offset: number,
        strength: number,
        h = H,
      ): HTMLCanvasElement {
        const ctx = createSurface(W, h);
        ctx.clip(border(lines[name], top));
        ctx.drawImage(material.canvas, 0, 0);
        return casting(ctx.canvas, blur, offset, strength, h);
      }

      function cutBand(
        topKey: TornLineKey,
        botKey: TornLineKey,
        padTop: number,
        padBot: number,
        blur: number,
        offset: number,
        strength: number,
      ): HTMLCanvasElement {
        const ctx = createSurface(W, H);
        ctx.clip(bandPath(lines[topKey], lines[botKey], padTop, padBot));
        ctx.drawImage(material.canvas, 0, 0);
        return casting(ctx.canvas, blur, offset, strength, H);
      }

      layers = {
        spine,
        shadow: seamShade.canvas,
        base: material.canvas,
        foot: cut("bottom", false, 11, -3, 0.24),
        blue: cut("photo", true, 9, 5, 0.24, 905),
        cream: cut("blue", true, 12, 6, 0.27, 909),
        lip: cut("top", true, 8, 4, 0.18, 240),
        cap: casting(upperSheet, 13, 8, 0.36, 642),
        banner: casting(mountDrum(), 14, 8, 0.35, 1270),
        introPhoto: cutBand("photo", "bottom", 12, 16, 12, 6, 0.24),
        introBlueRibbon: cutBand("cream", "photo", 10, 2, 11, 6, 0.28),
        introCream: cutBand("edge", "blue", 12, 0, 14, 7, 0.28),
        introRedCorner: cutBand("top", "edge", 12, 0, 10, 5, 0.26),
      };
      return layers;
    }

    // Dựng lề giấy xé bên trái khớp liền mạch với màu nền Sáng (giấy kem) hoặc Tối (đêm chàm)
    function getLeftMargin(): HTMLCanvasElement {
      const prepared = prepare();
      if (!margin) {
        const marginCtx = createSurface(148, H);
        marginCtx.drawImage(photo, 0, 0);
        marginCtx.globalCompositeOperation = "destination-out";
        marginCtx.fill(prepared.spine);
        marginCtx.globalCompositeOperation = "source-over";
        marginCtx.drawImage(prepared.shadow, 0, 0);
        margin = marginCtx.canvas;
      }
      if (!isDarkRef.current) return margin;

      const bgColor = window.getComputedStyle(art).backgroundColor;
      if (darkMargin && darkMarginBg === bgColor) return darkMargin;

      const [br, bg, bb] = parseCssColorRgb(bgColor);
      const darkCtx = createSurface(148, H);
      darkCtx.drawImage(photo, 0, 0);
      darkCtx.globalCompositeOperation = "destination-out";
      darkCtx.fill(prepared.spine);
      const img = darkCtx.getImageData(0, 0, 148, H);
      const bytes = img.data;
      for (let y = 0; y < H; y++) {
        const seamX = lines.seam[y];
        for (let x = 0; x < 148; x++) {
          const idx = (y * 148 + x) * 4;
          if (bytes[idx + 3] === 0) continue;
          const lum = (0.299 * bytes[idx] + 0.587 * bytes[idx + 1] + 0.114 * bytes[idx + 2]) / 239;
          const relief = lum - 1;
          const nearEdge = clamp((x - (seamX - 30)) / 30);
          const boost = nearEdge * nearEdge * 18;
          const shade = relief * (110 + 95 * nearEdge);
          bytes[idx] = Math.max(0, Math.min(255, Math.round(br + shade + boost * 0.7)));
          bytes[idx + 1] = Math.max(0, Math.min(255, Math.round(bg + shade + boost * 0.85)));
          bytes[idx + 2] = Math.max(0, Math.min(255, Math.round(bb + shade + boost * 1.1)));
        }
      }
      darkCtx.putImageData(img, 0, 0);
      darkCtx.globalCompositeOperation = "source-over";
      darkCtx.drawImage(prepared.shadow, 0, 0);
      darkMargin = darkCtx.canvas;
      darkMarginBg = bgColor;
      return darkMargin;
    }

    function applyLeftMargin(): void {
      if (isDarkRef.current) {
        c.drawImage(getLeftMargin(), 0, 0);
      }
    }

    // Vẽ từng mảnh giấy xé hiện dần (fade-in) + bật nhẹ từ dưới lên ngay tại vị trí khớp
    function drawCollagePiece(
      img: HTMLCanvasElement,
      t: number,
      motion: CollagePieceMotion,
    ): void {
      const raw = (t - motion.delay) / motion.duration;
      if (raw <= 0) return;
      if (raw >= 1) {
        c.drawImage(img, 0, 0);
        return;
      }

      const pos = easeOutCubic(raw);
      const pop = easeOutBack(raw);
      const dy = motion.dy * (1 - pos);
      const rot = motion.rot * (1 - pos);
      const scale = 0.94 + 0.06 * pop;
      const alpha = easeOutCubic(clamp(raw / 0.65));

      c.save();
      if (alpha < 1) c.globalAlpha = alpha;
      c.translate(motion.pivotX, motion.pivotY + dy);
      c.rotate(rot);
      c.scale(scale, scale);
      c.drawImage(img, -motion.pivotX, -motion.pivotY);
      c.restore();
    }

    function paintCollageAssemble(
      t: number,
      curtain?: { canvas: HTMLCanvasElement; lift: number },
    ): void {
      const prepared = prepare();
      output.hidden = false;

      // Vẽ lề giấy dó bên trái giữ nguyên mép xé dọc, các mảnh giấy lắp dần ngay dưới màn cuốn
      c.drawImage(photo, 0, 0);
      c.save();
      c.clip(prepared.spine);
      c.fillStyle = palette.paperUnder;
      c.fillRect(0, 0, W, H);

      drawCollagePiece(prepared.introPhoto, t, COLLAGE_ENTRANCES.photo);
      drawCollagePiece(prepared.introBlueRibbon, t, COLLAGE_ENTRANCES.blueRibbon);
      drawCollagePiece(prepared.introCream, t, COLLAGE_ENTRANCES.cream);
      drawCollagePiece(prepared.foot, t, COLLAGE_ENTRANCES.foot);
      drawCollagePiece(prepared.introRedCorner, t, COLLAGE_ENTRANCES.redCorner);
      drawCollagePiece(prepared.lip, t, COLLAGE_ENTRANCES.topBlue);

      // Hòa mượt về đúng bức tranh gốc sắc nét khi 6 mảnh đã lắp khớp hoàn toàn
      const lockIn = stage(t, INTRO_ASSEMBLE_S - 0.22, INTRO_ASSEMBLE_S);
      if (lockIn > 0) {
        c.globalAlpha = lockIn;
        c.drawImage(photo, 0, 0);
        c.globalAlpha = 1;
      }

      // Khi màn rối đang trượt lên, đổ bóng giấy mềm xuống các mảnh đang lộ dần bên dưới
      if (curtain && curtain.lift < 1) {
        const curtainBottomY = Math.round(H * (1 - curtain.lift));
        if (curtainShadowSprite && curtainBottomY > 0) {
          c.save();
          c.globalAlpha = 1 - stage(curtain.lift, 0.82, 1);
          c.drawImage(curtainShadowSprite, 0, curtainBottomY - 2, W, 44);
          c.restore();
        }
        c.drawImage(curtain.canvas, 0, curtainBottomY - H);
      }

      c.drawImage(prepared.shadow, 0, 0);
      c.restore();
      applyLeftMargin();
    }

    function paintStill(): void {
      output.hidden = false;
      c.drawImage(photo, 0, 0);
      applyLeftMargin();
    }

    function unfold(y: number, p: number): void {
      const prepared = prepare();
      const drum = prepared.banner;
      const first = pad - 126;
      const bend = sin(p * PI);
      const lip = Math.round(y - 126);
      c.drawImage(drum, 0, first, W, drum.height - first, 0, lip, W, drum.height - first);

      let lower = lip;
      for (let j = 0; j < 6 && lower > 0; j++) {
        const size = j === 5 ? first - 5 * 119 : 119;
        const sy = first - 119 * j - size;
        const angle = bend * (0.14 + 0.86 * (1 - stage(lower, 10, 450)));
        const upper = lower - Math.round(size * cos(angle));
        const h = lower - upper;
        c.drawImage(drum, 0, sy, W, size, 0, upper, W, h);
        if (angle > 0.0005) {
          const a = sin(angle);
          const gradient = c.createLinearGradient(0, upper, 0, lower);
          const inverse = j % 2 !== 0;
          gradient.addColorStop(0, mixAlpha(palette.foldDarkA, a * (inverse ? 0.29 : 0.035)));
          gradient.addColorStop(0.025, mixAlpha(palette.foldDarkB, a * (inverse ? 0.24 : 0.018)));
          gradient.addColorStop(0.95, mixAlpha(palette.foldLightA, a * (inverse ? 0.045 : 0.16)));
          gradient.addColorStop(1, mixAlpha(palette.foldLightB, a * (inverse ? 0.08 : 0.25)));
          c.fillStyle = gradient;
          c.fillRect(0, upper, W, h);
        }
        lower = upper;
      }
    }

    function paint(x: number): void {
      progress = clamp(x);
      const p = progress;
      output.hidden = false;
      if (!p) {
        c.drawImage(photo, 0, 0);
        applyLeftMargin();
        return;
      }
      const prepared = prepare();

      const rise = stage(p, 0, 0.99);
      const pull = stage(p, 0, 0.945);
      const middle = stage(p, 0.185, 1);
      const blue = stage(p, 0.255, 0.99);
      const road = stage(p, 0.32, 1);
      const settle = sin(PI * stage(p, 0.78, 1));
      const movement = stage(p, 0, 0.08);

      c.drawImage(photo, 0, 0);
      c.save();
      c.clip(prepared.spine);
      c.fillStyle = palette.paperUnder;
      c.fillRect(0, 0, W, H);
      c.drawImage(prepared.base, 0, Math.round(182 * road));
      c.drawImage(prepared.blue, 0, Math.round(265 * blue + 6 * settle));
      c.drawImage(prepared.cream, 0, Math.round(243 * middle + 7 * settle));
      c.drawImage(prepared.foot, 0, Math.round(132 * road));
      unfold(Math.round(drop * pull - 311 * (1 - stage(p, 0, 0.37)) + 8 * settle), p);
      c.drawImage(prepared.lip, 0, 0);
      c.drawImage(
        prepared.cap,
        0,
        -Math.round(372 * (1 - rise) + 226 * (1 - stage(p, 0, 0.38)) - 4 * settle),
      );
      c.drawImage(prepared.shadow, 0, 0);
      if (movement < 1) {
        c.globalAlpha = 1 - movement;
        c.drawImage(photo, 0, 0);
      }
      c.restore();
      applyLeftMargin();
    }

    function point(
      a: number,
      b: number,
      x: number,
      y: number,
      s: number,
      r: number,
      flip = 1,
    ): Point2D {
      return [x + s * (flip * a * cos(r) - b * sin(r)), y + s * (flip * a * sin(r) + b * cos(r))];
    }

    function group(
      x: number,
      y: number,
      s: number,
      r: number,
      f: number,
      fn: () => void,
      alpha = 1,
    ): void {
      if (alpha <= 0.001) return;
      c.save();
      if (alpha < 1) c.globalAlpha = clamp(alpha);
      c.translate(x, y);
      c.rotate(r);
      c.scale(s * f, s);
      fn();
      c.restore();
    }

    function piece(
      key: PuppetPartKey,
      x: number,
      y: number,
      px: number,
      py: number,
      r = 0,
      scale = 1,
    ): void {
      if (!shadowParts) return;
      const [sx, sy, w, h, left, top] = PUPPET_PARTS[key];
      c.save();
      c.translate(x, y);
      c.rotate(r);
      c.scale(scale, scale);
      c.drawImage(shadowParts, sx, sy, w, h, left - px + 5, top - py + 8, w, h);
      c.drawImage(atlas, sx, sy, w, h, left - px, top - py, w, h);
      c.restore();
    }

    function cord(
      a: Point2D,
      b: Point2D,
      bow = 0,
      width = 1.35,
      ink = palette.cordDefault,
    ): void {
      c.save();
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.quadraticCurveTo((a[0] + b[0]) / 2 + bow, (a[1] + b[1]) / 2 + Math.abs(bow), b[0], b[1]);
      c.strokeStyle = palette.cordOutline;
      c.lineWidth = width + 1.65;
      c.stroke();
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.stroke();
      c.restore();
    }

    // Sprite quầng sáng và bóng đổ dựng sẵn 1 lần giúp giữ tốc độ 60fps+ mượt mà
    function halo(x: number, y: number, r: number, power: number): void {
      if (!haloSprite || power <= 0.001) return;
      c.save();
      c.globalAlpha = clamp(power);
      c.drawImage(haloSprite, x - r, y - r, r * 2, r * 2);
      c.restore();
    }

    function floorShadow(x: number, y: number, w: number, alpha: number): void {
      if (!floorShadowSprite || alpha <= 0.001) return;
      c.save();
      c.globalAlpha = clamp(alpha);
      c.drawImage(floorShadowSprite, x - w, y - 13, w * 2, 26);
      c.restore();
    }

    function prepareStage(): void {
      if (paperMoon) return;
      getLeftMargin();

      const shadowCtx = createSurface(atlas.width, atlas.height);
      shadowCtx.drawImage(atlas, 0, 0);
      shadowCtx.globalCompositeOperation = "source-in";
      shadowCtx.fillStyle = palette.puppetShadow;
      shadowCtx.fillRect(0, 0, shadowCtx.canvas.width, shadowCtx.canvas.height);
      shadowParts = shadowCtx.canvas;

      const haloCtx = createSurface(256, 256);
      const haloGrad = haloCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
      haloGrad.addColorStop(0, palette.haloCore);
      haloGrad.addColorStop(1, palette.haloEdge);
      haloCtx.fillStyle = haloGrad;
      haloCtx.fillRect(0, 0, 256, 256);
      haloSprite = haloCtx.canvas;

      const floorCtx = createSurface(128, 64);
      floorCtx.save();
      floorCtx.translate(64, 32);
      floorCtx.scale(64, 32);
      const floorGrad = floorCtx.createRadialGradient(0, 0, 0, 0, 0, 1);
      floorGrad.addColorStop(0, palette.floorShadow);
      floorGrad.addColorStop(1, mixAlpha(palette.floorShadow, 0));
      floorCtx.fillStyle = floorGrad;
      floorCtx.fillRect(-1, -1, 2, 2);
      floorCtx.restore();
      floorShadowSprite = floorCtx.canvas;

      const curtainShadowCtx = createSurface(8, 44);
      const curtainGrad = curtainShadowCtx.createLinearGradient(0, 0, 0, 44);
      curtainGrad.addColorStop(0, mixAlpha(palette.castShadow, 0.36));
      curtainGrad.addColorStop(0.45, mixAlpha(palette.castShadow, 0.14));
      curtainGrad.addColorStop(1, mixAlpha(palette.castShadow, 0));
      curtainShadowCtx.fillStyle = curtainGrad;
      curtainShadowCtx.fillRect(0, 0, 8, 44);
      curtainShadowSprite = curtainShadowCtx.canvas;

      const moonCtx = createSurface(460, 460);
      moonCtx.beginPath();
      moonCtx.arc(230, 230, 224, 0, 2 * PI);
      moonCtx.clip();
      moonCtx.drawImage(village, 390, 2, 464, 460, 0, 0, 460, 460);
      const vals = moonCtx.getImageData(0, 0, 460, 460);
      for (let j = 0; j < vals.data.length; j += 4) {
        const idx = j / 4;
        const off = ((idx % 460) - 230) / 230;
        const up = (Math.floor(idx / 460) - 230) / 230;
        let d = vals.data[j + 1] - 35;
        d = d * 0.65 - 6 * (off * off + up * up) - up * 12;
        vals.data[j] = 255 + d * 0.37;
        vals.data[j + 1] = 230 + d;
        vals.data[j + 2] = 154 + d * 1.25;
      }
      moonCtx.putImageData(vals, 0, 0);
      moonCtx.strokeStyle = palette.moonRim;
      moonCtx.lineWidth = 9;
      moonCtx.stroke();
      moonCtx.save();
      moonCtx.translate(230, 230);
      moonCtx.beginPath();
      moonCtx.arc(0, 0, 218, 0, PI * 2);
      moonCtx.clip();
      moonCtx.globalCompositeOperation = "multiply";
      moonCtx.globalAlpha = 0.105;
      moonCtx.drawImage(sheet, -766 * 0.5, -431 * 0.5, 768, 432);
      moonCtx.restore();
      paperMoon = moonCtx.canvas;
    }

    function light(key: LightKey, x: number, y: number, s: number, a: number): void {
      const partKey = `lights_${key}` as PuppetPartKey;
      const [, , w, h, , top] = PUPPET_PARTS[partKey];
      const mid =
        key === "indigo"
          ? 1038
          : key === "amber"
            ? 819
            : key === "red"
              ? 595
              : key === "star"
                ? 140
                : 374;
      group(x, y, s, a, 1, () => {
        if (y > 0 && key !== "star") {
          cord([0, -850], [0, 1], 0, 3, palette.cordLantern);
        }
        if (key !== "indigo") {
          halo(0, h * 0.45, w * 0.94, 0.34);
        }
        piece(partKey, 0, 0, mid, top);
      });
    }

    function control(
      x: number,
      y: number,
      s: number,
      r: number,
      flip: number,
      targets: readonly Point2D[],
      time: number,
      wireAlpha = 1,
    ): void {
      if (wireAlpha > 0.01) {
        c.save();
        c.globalAlpha = clamp(wireAlpha);
        for (let i = 0; i < 4; i++) {
          const [xx, yy] = CONTROL_HOLES[flip === 1 ? i : 3 - i];
          const pin = point(xx - 439, yy - 272, x, y, s, r, flip);
          cord(pin, targets[i], 2 * sin(time * 2 + i), 1.38, palette.cordControl);
        }
        c.restore();
      }
      group(x, y, s, r, flip, () => piece("hand_grip", 0, 0, 439, 272));
    }

    function cast(t: number): void {
      // Các con rối vào sân khấu nhẹ nhàng theo từng nhân vật (không tách rời từng bộ phận)
      const step = t * 5.235987756;
      const phase = t * 2.617993878;
      const pulse = (a: number, b: number, c1: number) => stage(t, a, b) * (1 - stage(t, b, c1));
      const walk = 1 - stage(t, 2.7, 3.6);
      const sway = 0.23 + 0.62 * walk;
      const lift = pulse(4.25, 5.48, 7.75) + 0.81 * pulse(8.05, 8.95, 10.45);
      const bow =
        pulse(4.6, 5.31, 5.84) + 0.65 * pulse(7.09, 7.62, 8.2) + 0.94 * pulse(9.2, 9.95, 10.69);
      const leap = (a: number, d: number) => {
        const k = clamp((t - a) / d);
        return 4 * k * (1 - k);
      };
      const jump = leap(5.68, 0.98) + 0.55 * leap(6.69, 0.64) + 0.67 * leap(8.27, 0.78);

      const fanIn = stage(t, 0.85, 2.35);
      const girlIn = stage(t, 1.05, 2.55);
      const boyIn = stage(t, 1.25, 2.75);
      const lionIn = stage(t, 1.35, 2.95);

      const fanAlpha = stage(t, 0.85, 1.45);
      const girlAlpha = stage(t, 1.05, 1.65);
      const boyAlpha = stage(t, 1.25, 1.85);
      const lionAlpha = stage(t, 1.35, 1.98);

      const ax = 204 - 180 * (1 - fanIn) + 4 * sin(phase);
      const ay = 1014 + 28 * (1 - fanIn) - 6 * Math.abs(sin(step)) * sway;
      const gx = 407 - 200 * (1 - girlIn) + 5 * sin(phase + 0.62);
      const gy = 1025 + 28 * (1 - girlIn) - 7 * Math.abs(sin(step + 1.8)) * sway;
      const bx = 568 - 220 * (1 - boyIn) + 6 * sin(phase + 0.35);
      const by = 1040 + 28 * (1 - boyIn) - 9 * Math.abs(sin(step + 3.1)) * sway;
      const lx = 987 + 240 * (1 - lionIn) + 9 * sin(phase - 0.6) - 28 * bow + steer.x * 33;
      const ly =
        1044 + 24 * (1 - lionIn) - 5 * Math.abs(sin(step)) * sway - 119 * jump - 59 * Math.max(0, steer.y) + 5 * bow;

      const handIn = stage(t, 0.95, 2.05);
      const otherIn = stage(t, 1.25, 2.35);
      const leftAngle = -0.11 * lift + 0.064 * sin(phase + 0.4);
      const angle = 0.14 * sin(phase + 0.5) + 0.19 * jump - 0.24 * bow + 0.18 * steer.x;
      const frontLean = 0.248 * bow - 0.18 * jump;
      const L = 0.588;
      const angleBody = -0.052 * bow + 0.122 * jump + 0.012 * sin(step) + steer.y * 0.05;
      const LA = (x: number, y: number): Point2D => point(x - 997, y - 600, lx, ly, L, angleBody, -1);

      floorShadow(ax, 1013, 112, 0.49 * fanAlpha);
      floorShadow(gx, 1022, 82, 0.5 * girlAlpha);
      floorShadow(bx, 1039, 91, 0.48 * boyAlpha);
      floorShadow(lx, 1031, 188, (0.54 - 0.27 * jump) * lionAlpha);

      if (handIn > 0) {
        control(
          346 - 140 * (1 - boyIn) + 13 * sin(phase + 0.35),
          133 + 9 * sin(phase) - 23 * lift - 346 * (1 - handIn),
          0.77,
          leftAngle,
          -1,
          [
            [ax - 10, ay - 378],
            [gx - 2, gy - 320],
            [bx - 17, by - 350],
            [bx + 39, by - 206 - 48 * lift],
          ],
          t,
          boyAlpha,
        );
      }
      if (otherIn > 0) {
        control(
          lx - 34 + 12 * sin(phase + 0.5) + steer.x * 30,
          154 - 49 * jump + 12 * sin(phase + 0.25) + 8 * bow - 376 * (1 - otherIn) - steer.y * 27,
          0.858,
          angle,
          1,
          [LA(1220, 202), LA(1110, 356), LA(914, 215), LA(802, 336)],
          t,
          lionAlpha,
        );
      }

      group(
        ax,
        ay,
        0.465,
        0.017 * sin(phase),
        1,
        () => {
          c.translate(-658, -868);
          piece("fan_shoe", 707, 567, 913, 411, 0.2 * sin(step) * sway);
          piece("fan_boot", 616, 563, 412, 411, -0.22 * sin(step) * sway);
          piece("fan_arm", 727, 190, 1044, 356, 0.13 * sway * sin(step + 0.3) + 0.24);
          piece("fan_coat", 0, 0, 0, 0);
          piece("fan_head", 695, 115, 309, 359, 0.065 * sin(phase + 0.6) + 0.05 * bow);
          piece("fan_fan", 634, 184, 844, 172, 0.27 + 0.25 * sin(phase + 0.4) - 0.063 * lift);
        },
        fanAlpha,
      );

      group(
        gx,
        gy,
        0.475,
        0.021 * sin(phase - 0.6),
        1,
        () => {
          c.translate(-510, -773);
          piece("girl_boot", 539, 515, 1015, 424, 0.12 + 0.25 * sin(step + 1.8) * sway);
          piece("girl_shoe", 493, 501, 811, 405, -0.18 - 0.3 * sin(step + 1.8) * sway);
          piece("girl_arm", 553, 194, 1162, 98, -0.18 + 0.21 * sin(phase));
          piece("girl_coat", 0, 0, 0, 0);
          piece("girl_head", 520, 154, 225, 302, 0.053 * sin(phase) + 0.09 * bow - 0.09 * lift);
          piece("girl_reach", 477, 192, 755, 106, 0.22 + 0.18 * sin(phase + 0.5) - 0.49 * lift);
        },
        girlAlpha,
      );

      group(
        bx,
        by,
        0.548,
        0.022 * sin(phase + 0.43),
        1,
        () => {
          c.translate(-563, -609);
          piece("boy_boot", 587, 347, 930, 525, -0.05 + 0.34 * sin(step + 3.1) * sway);
          piece("boy_shoe", 541, 342, 571, 520, 0.03 - 0.34 * sin(step + 3.1) * sway);
          piece("boy_arm", 590, 130, 216, 522, 0.24 + 0.24 * sin(step + 2.9) * sway);
          piece("boy_coat", 0, 0, 0, 0);
          piece("boy_head", 580, 74, 206, 330, -0.12 * lift + 0.052 * sin(phase + 0.7) + 0.06 * bow);
          const wand = 0.16 + 0.12 * sin(phase) - 0.48 * lift;
          piece("boy_wand", 544, 129, 837, 174, wand, 1.13);
          const [tx, ty] = point(218, -63, 544, 129, 1.13, wand);
          light("star", tx, ty, 0.835, 0.105 * sin(phase - 1) + 0.055 * sin(step) - 0.105 * lift);
        },
        boyAlpha,
      );

      group(
        lx,
        ly,
        L,
        angleBody,
        -1,
        () => {
          c.translate(-997, -600);
          const stride = 0.085 + 0.215 * walk + 0.24 * jump;
          const front = sin(step + 0.9) * stride;
          piece("lion_tail", 823, 302, 705, 281, -0.22 + 0.19 * sin(phase - 1.2) - 0.22 * jump, 0.84);
          piece("lion_b", 897, 361, 1118, 491, 0.35 + front);
          piece("lion_d", 1168, 359, 855, 492, -0.28 - front + 0.32 * jump);
          piece("lion_body", 0, 0, 0, 0);
          piece("lion_a", 857, 369, 195, 487, -front - 0.12);
          piece("lion_c", 1119, 374, 513, 495, front + 0.1 - 0.35 * jump);
          piece(
            "lion_head",
            1162,
            218 + 16 * bow,
            195,
            298,
            0.07 + frontLean + 0.12 * sin(phase + 0.2) - 0.16 * steer.y,
            0.947,
          );
        },
        lionAlpha,
      );
    }

    function paperCorners(): HTMLCanvasElement[] {
      if (corners) return corners;
      const prepared = prepare();
      const red = createSurface(800, 424);
      const rim = lines.edge.map((y) => Math.max(-100, y + 2));
      red.clip(border(rim, true));
      red.drawImage(prepared.base, 0, 0);

      function strip(
        source: CanvasImageSource,
        x: number,
        y: number,
        w: number,
        h: number,
        dx: number,
        dy: number,
        sx: number,
        sy: number,
        sh: number,
      ): HTMLCanvasElement {
        const q = createSurface(640, 260);
        q.shadowColor = palette.cornerShadow;
        q.shadowOffsetY = sh;
        q.shadowBlur = 9;
        q.drawImage(source, x, y, w, h, dx, dy, w * sx, h * sy);
        return q.canvas;
      }

      corners = [
        strip(upperSheet, 0, 0, 890, 610, -4, -167, 0.68, 0.58, 5),
        strip(red.canvas, 0, 0, 800, 424, 12, -42, 0.69, 0.52, 5),
        strip(upperSheet, 0, 0, 880, 610, -30, -143, 0.72, 0.525, 5),
        strip(red.canvas, 0, 0, 800, 424, 0, -42, 0.68, 0.48, 4),
      ];
      return corners;
    }

    function drawCorners(t: number, lower: boolean): void {
      const pieces = paperCorners();
      const u = stage(t, 0.28, 1.22);
      const v = stage(t, 0.38, 1.38);
      const lagA = Math.round((1 - u) * 94 - 3 * sin(PI * u));
      const lagB = Math.round((1 - v) * 114 - 4 * sin(PI * v));
      c.save();
      if (lower) {
        c.translate(W, H);
        c.rotate(PI);
        c.drawImage(pieces[2], 0, -lagA);
        c.drawImage(pieces[3], 0, -lagB);
      } else {
        c.drawImage(pieces[0], 0, -lagA);
        c.drawImage(pieces[1], 0, -lagB);
      }
      c.restore();
    }

    function ensureDrumFrame(): HTMLCanvasElement {
      if (drumFrame) return drumFrame;
      const prevProgress = progress;
      paint(1);
      const snap = createSurface();
      snap.drawImage(output, 0, 0);
      drumFrame = snap.canvas;
      if (prevProgress === 0) {
        progress = 0;
      }
      return drumFrame;
    }

    function theatre(t: number): void {
      prepareStage();
      const reveal = stage(t, 0, 1.08);
      const drumSnap = ensureDrumFrame();
      output.hidden = false;
      if (t <= 0) {
        c.drawImage(drumSnap, 0, 0);
        return;
      }

      c.drawImage(village, 0, 0);
      c.save();
      const mx = mix(685, 663, stage(t, 0.26, 1.86));
      const my = mix(576, 315, stage(t, 0.29, 1.87));
      const radius = mix(221, 146, stage(t, 0.3, 1.88));
      halo(mx, my, radius * 1.53, 0.28);
      if (paperMoon) {
        c.drawImage(paperMoon, mx - radius, my - radius, 2 * radius, 2 * radius);
      }

      const twinkle = stage(t, 1.1, 2.65);
      for (let i = 0; i < 23; i++) {
        const x = 112 + ((i * 239) % 1155);
        const y = 34 + ((i * 313) % 498);
        const r = 1.6 + 1.2 * sin(i * 47);
        if (Math.hypot(x - mx, y - my) < radius + 12) continue;
        c.globalAlpha = (0.6 + 0.37 * sin(i + t * 1.745329252)) * twinkle;
        c.fillStyle = palette.starFill;
        c.beginPath();
        c.arc(x, y, r, 0, PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      drawCorners(t, false);
      const lamps = stage(t, 0.64, 1.94);
      light("amber", 160, -18 - 315 * (1 - lamps), 0.569, 0.043 * sin(1.745329252 * t));
      light("red", 518, -29 - 344 * (1 - lamps), 0.47, 0.049 * sin(1.745329252 * t + 0.9));
      light("gold", 1174, 4 - 330 * (1 - lamps), 0.68, 0.056 * sin(1.745329252 * t + 1.24));
      light("indigo", 1262, -32 - 334 * (1 - lamps), 0.455, 0.043 * sin(t * 1.745329252 - 0.53));
      if (t > 0.68) cast(t);
      drawCorners(t, true);

      if (reveal < 1) {
        const hole = new Path2D();
        const size = 220 + 970 * reveal;
        for (let i = 0; i < 256; i++) {
          const a = (2 * PI * i) / 256;
          const r = size + (12 * sin(a * 17) + 4 * sin(a * 57) + 7 * sin(a * 9)) * sin(reveal * PI);
          const x = 685 + r * cos(a);
          const y = 576 + r * sin(a);
          if (i === 0) hole.moveTo(x, y);
          else hole.lineTo(x, y);
        }
        hole.closePath();

        const outer = new Path2D(hole);
        outer.rect(0, 0, W, H);
        c.save();
        c.clip(outer, "evenodd");
        c.drawImage(drumSnap, 0, 0);
        c.restore();

        c.save();
        c.strokeStyle = palette.holeFiber;
        c.lineWidth = 8 * sin(reveal * PI);
        c.stroke(hole);
        c.restore();

        if (t < 0.55) {
          c.save();
          c.globalAlpha = 1 - stage(t, 0, 0.55);
          c.beginPath();
          c.arc(685, 576, 211, 0, PI * 2);
          c.clip();
          c.drawImage(drumSnap, 0, 0);
          c.restore();
        }
      }
      c.restore();
      c.drawImage(getLeftMargin(), 0, 0);
    }

    function stop(): void {
      window.clearTimeout(timerID);
      window.cancelAnimationFrame(frameID);
    }

    function setSceneState(nextScene: 0 | 1 | 2): void {
      scene = nextScene;
      toggle.setAttribute("aria-label", SCENE_ARIA_LABELS[nextScene]);
      toggle.setAttribute("aria-pressed", String(nextScene !== 0));
    }

    function scheduleAutoUnfold(delayMs: number): void {
      if (disposed || reduce.matches || paused) return;
      window.clearTimeout(timerID);
      timerID = window.setTimeout(() => {
        if (!disposed && !reduce.matches && !paused) {
          roll(1, true);
        }
      }, delayMs);
    }

    // Phát hoạt ảnh 6 mảnh giấy xé nhảy vào lắp ghép rồi tự chuyển sang cảnh Trống đồng
    function playCollageIntro(autoContinue = true): void {
      stop();
      setSceneState(0);
      progress = 0;
      if (reduce.matches) {
        paintStill();
        return;
      }

      const startAt = performance.now();
      const tick = (now: number) => {
        if (disposed) return;
        const elapsedS = (now - startAt) / 1000;
        if (elapsedS < INTRO_ASSEMBLE_S) {
          paintCollageAssemble(elapsedS);
          frameID = window.requestAnimationFrame(tick);
        } else {
          paintStill();
          if (autoContinue && !paused) {
            scheduleAutoUnfold(STILL_HOLD_MS);
          }
        }
      };
      tick(startAt);
    }

    function roll(dest: 0 | 1, autoAdvance = false): void {
      stop();
      setSceneState(dest);
      const from = progress;
      const startAt = performance.now();
      const len = (dest ? STAGE_TIMING.pull : STAGE_TIMING.close) * Math.abs(dest - from);
      const tick = (now: number) => {
        if (disposed) return;
        const u = reduce.matches || !len ? 1 : clamp((now - startAt) / len);
        paint(mix(from, dest, u));
        if (u < 1) {
          frameID = window.requestAnimationFrame(tick);
        } else if (autoAdvance && !reduce.matches && !paused) {
          if (dest === 1) {
            timerID = window.setTimeout(() => {
              if (!disposed && !reduce.matches && !paused) playStage(false);
            }, DRUM_HOLD_MS);
          } else {
            scheduleAutoUnfold(STILL_HOLD_MS);
          }
        }
      };
      tick(startAt);
    }

    // Chạy mượt liên tục 60fps+ không giật cục và tự động chuyển vòng sang cảnh mở đầu
    function loop(now: number): void {
      if (disposed || scene !== 2 || paused) return;
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const follow = 1 - Math.exp(-12 * dt);
      steer.x = mix(steer.x, grab.x, follow);
      steer.y = mix(steer.y, grab.y, follow);
      moment += dt;

      if (moment >= STAGE_AUTO_EXIT_S && !dragState && !reduce.matches) {
        reset(true);
        return;
      }

      const displayT =
        moment > STAGE_LOOP_END
          ? STAGE_LOOP_START + ((moment - STAGE_LOOP_END) % (STAGE_LOOP_END - STAGE_LOOP_START))
          : moment;
      theatre(displayT);
      frameID = window.requestAnimationFrame(loop);
    }

    function playStage(skip = false): void {
      stop();
      setSceneState(2);
      lastTime = 0;
      paused = reduce.matches;
      moment = paused ? 6.15 : skip ? STAGE_LOOP_START : 0;
      theatre(moment);
      if (!paused) {
        frameID = window.requestAnimationFrame(loop);
      }
    }

    function reset(autoContinue = true): void {
      stop();
      setSceneState(0);
      paused = false;
      steer = { x: 0, y: 0 };
      grab = { x: 0, y: 0 };
      if (reduce.matches) {
        paintStill();
        return;
      }
      prepareStage();
      const last = createSurface();
      last.drawImage(output, 0, 0);
      const begin = performance.now();
      const exit = (now: number) => {
        if (disposed) return;
        const elapsedS = (now - begin) / 1000;
        const lift = stage(elapsedS, 0, 1.06);
        // Màn rối trượt lên đến đâu, 6 mảnh giấy xé mở đầu lộ và bật khớp ngay phía dưới đến đó
        if (elapsedS < INTRO_ASSEMBLE_S) {
          paintCollageAssemble(elapsedS, { canvas: last.canvas, lift });
          frameID = window.requestAnimationFrame(exit);
        } else {
          progress = 0;
          paintStill();
          if (autoContinue && !paused) {
            scheduleAutoUnfold(STILL_HOLD_MS);
          }
        }
      };
      frameID = window.requestAnimationFrame(exit);
    }

    function next(): void {
      if (scene === 0) roll(1, true);
      else if (scene === 1) playStage(false);
      else reset(true);
    }

    function start(): void {
      if (disposed || seen || document.hidden) return;
      seen = true;
      if (window.location.hash === "#moon") {
        playStage(true);
        return;
      }
      if (window.location.hash === "#drum") {
        roll(1, true);
        return;
      }
      if (reduce.matches || window.location.hash === "#still") {
        paintStill();
        return;
      }
      playCollageIntro(true);
    }

    let observer: IntersectionObserver | null = null;
    let enabled = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      seen = true;
      if (scene !== 2) stop();
      dragState = { x: e.clientX, y: e.clientY, p: progress, id: e.pointerId, moved: false };
      toggle.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragState?.id !== e.pointerId || reduce.matches) return;
      const dx = e.clientX - dragState.x;
      const dy = e.clientY - dragState.y;
      if (Math.hypot(dx, dy) < 6 && !dragState.moved) return;
      dragState.moved = true;
      const box = toggle.getBoundingClientRect();
      if (scene === 2) {
        grab.x = Math.max(-1, Math.min(1, dx / (box.width * 0.14)));
        grab.y = Math.max(-1, Math.min(1, -dy / (box.height * 0.16)));
        if (paused) {
          steer = { ...grab };
          const displayT =
            moment > STAGE_LOOP_END
              ? STAGE_LOOP_START + ((moment - STAGE_LOOP_END) % (STAGE_LOOP_END - STAGE_LOOP_START))
              : moment;
          theatre(displayT);
        }
      } else {
        paint(dragState.p + dy / (box.height * 0.61));
      }
    };

    const onPointerRelease = (e: PointerEvent) => {
      if (e.pointerId !== dragState?.id) return;
      const moved = dragState.moved;
      dragState = null;
      grab = { x: 0, y: 0 };
      if (moved || e.type === "pointercancel") {
        if (scene !== 2) roll(progress > 0.5 ? 1 : 0, true);
      } else {
        next();
      }
    };

    const onClick = (e: MouseEvent) => {
      if (e.detail === 0) {
        seen = true;
        next();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        seen = true;
        if (scene === 2) reset(true);
        else roll(0, true);
      }
      if (e.key.toLowerCase() === "p" && !reduce.matches) {
        paused = !paused;
        stop();
        lastTime = 0;
        if (!paused) {
          if (scene === 2) frameID = window.requestAnimationFrame(loop);
          else if (scene === 1) {
            timerID = window.setTimeout(() => {
              if (!disposed && !reduce.matches && !paused) playStage(false);
            }, DRUM_HOLD_MS);
          } else {
            scheduleAutoUnfold(STILL_HOLD_MS);
          }
        }
      }
    };

    const onReduceChange = () => {
      if (!reduce.matches) return;
      stop();
      if (scene === 2) playStage(true);
      else if (scene === 1) roll(1, false);
      else paintStill();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        lastTime = 0;
        return;
      }
      if (!seen && art.getBoundingClientRect().top < window.innerHeight * 0.75) {
        start();
      }
    };

    function enable(): void {
      if (disposed) return;
      enabled = true;
      toggle.disabled = false;
      setSceneState(0);

      repaintForThemeRef.current = () => {
        if (disposed || !enabled) return;
        if (scene === 2) {
          const displayT =
            moment > STAGE_LOOP_END
              ? STAGE_LOOP_START + ((moment - STAGE_LOOP_END) % (STAGE_LOOP_END - STAGE_LOOP_START))
              : moment;
          theatre(displayT);
        } else if (progress > 0) {
          paint(progress);
        } else {
          paintStill();
        }
      };

      // Dựng trước các lớp ghép giấy, còn bộ đệm sân khấu rối dựng lúc bức tranh đang dừng yên
      prepare();
      warmTimer = window.setTimeout(() => {
        if (!disposed) {
          prepareStage();
          paperCorners();
        }
      }, 1750);

      toggle.addEventListener("pointerdown", onPointerDown);
      toggle.addEventListener("pointermove", onPointerMove);
      toggle.addEventListener("pointerup", onPointerRelease);
      toggle.addEventListener("pointercancel", onPointerRelease);
      toggle.addEventListener("click", onClick);
      toggle.addEventListener("keydown", onKeyDown);
      reduce.addEventListener("change", onReduceChange);
      document.addEventListener("visibilitychange", onVisibilityChange);

      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry && entry.isIntersecting && entry.intersectionRatio > 0.25) {
            start();
            if (seen) observer?.disconnect();
          }
        },
        { threshold: [0, 0.26] },
      );
      observer.observe(art);
    }

    Promise.all([photo, sheet, backing, upperSheet, village, atlas].map((im) => im.decode()))
      .then(enable)
      .catch(() => {
        if (!disposed) {
          output.hidden = true;
          setFallbackVisible(true);
        }
      });

    return () => {
      disposed = true;
      repaintForThemeRef.current = null;
      stop();
      window.clearTimeout(warmTimer);
      observer?.disconnect();
      if (enabled) {
        toggle.removeEventListener("pointerdown", onPointerDown);
        toggle.removeEventListener("pointermove", onPointerMove);
        toggle.removeEventListener("pointerup", onPointerRelease);
        toggle.removeEventListener("pointercancel", onPointerRelease);
        toggle.removeEventListener("click", onClick);
        toggle.removeEventListener("keydown", onKeyDown);
        reduce.removeEventListener("change", onReduceChange);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      toggle.disabled = true;
      output.hidden = true;
    };
  }, []);

  return (
    <figure
      ref={artRef}
      className={`ds-auth-artwork relative isolate m-0 overflow-hidden bg-[var(--auth-paper)] ${className}`}
    >
      <Image
        src={STAGE_ASSETS.landscape}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        alt="Hai cửa hầm và cầu cao tốc giữa núi rừng. Nghĩ khác biệt, tạo cách biệt. Hạ tầng kết nối bền vững tương lai. DEOCA.VN • 12°54′N 109°18′E"
        priority
        unoptimized
        draggable={false}
        className={`ds-auth-artwork-media pointer-events-none block h-full w-full select-none object-cover object-left ${
          fallbackVisible ? "opacity-100" : "opacity-0 motion-reduce:opacity-100 print:opacity-100"
        }`}
      />
      <canvas
        ref={canvasRef}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        hidden
        aria-hidden="true"
        className="ds-auth-artwork-canvas pointer-events-none absolute inset-0 h-full w-full object-cover object-left"
      />
      <button
        ref={toggleRef}
        type="button"
        className="ds-auth-stage-toggle absolute inset-0 h-full w-full border-0 bg-transparent p-0"
        aria-label="Xổ giấy để xem mặt trống đồng"
        aria-pressed="false"
        disabled
      />
    </figure>
  );
}

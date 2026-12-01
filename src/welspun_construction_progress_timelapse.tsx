import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useLayoutEffect,
} from "react";
import { gsap } from "gsap";
import {
  CONSTRUCTION_ENTRIES,
  FRAMES_PER_TRANSITION,
  TRANSITION_SLUGS,
  hyperlapseFrameSrc,
  nearestMonthIndex,
  progressFromTrackPosition,
  trackPositionFromIndex,
} from "./constructionTimeline";
import {
  requestAppFullscreen,
  shouldShowRotatePrompt,
} from "./pwaHelpers";
import { useProject } from "./hooks/useProject";

// Timelapse / hyperlapse tuning
const PLAY_MONTHS_PER_SEC = 0.85; // ~1.18s per month (~20s full 18-month hyperlapse)
const PLAY_FADE_MS = 220;
const MANUAL_FADE_MS = 280;
const DRAG_FADE_MS = 80;

type ScreenState = "intro" | "progress";

// ============================================================================
// 1. PERSISTENT IMAGE PRELOAD & DECODE CACHE
// ============================================================================

const decodedImageCache = new Map<string, HTMLImageElement>();

function preloadAndDecodeImage(src: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const cached = decodedImageCache.get(src);
  if (cached?.complete) return Promise.resolve();

  return new Promise((resolve) => {
    const img = cached ?? new Image();
    img.decoding = "async";
    img.src = src;
    decodedImageCache.set(src, img);

    const finalize = () => {
      if (typeof img.decode === "function") {
        img.decode().catch(() => undefined).finally(resolve);
      } else {
        resolve();
      }
    };

    if (img.complete) {
      finalize();
    } else {
      img.addEventListener("load", finalize, { once: true });
      img.addEventListener("error", () => resolve(), { once: true });
    }
  });
}

const preloadedTransitionSegments = new Set<number>();

function preloadTransitionSegment(segIdx: number) {
  if (
    typeof window === "undefined" ||
    segIdx < 0 ||
    segIdx >= TRANSITION_SLUGS.length ||
    preloadedTransitionSegments.has(segIdx)
  ) {
    return;
  }
  preloadedTransitionSegments.add(segIdx);
  const slug = TRANSITION_SLUGS[segIdx];

  // Prioritize evenly-spaced frames first so fast scrubbing has instant keyframes.
  const order: number[] = [];
  for (let stride = 12; stride >= 1; stride = Math.floor(stride / 2)) {
    for (let f = 1; f <= FRAMES_PER_TRANSITION; f += stride) {
      if (!order.includes(f)) order.push(f);
    }
  }
  for (const frameNum of order) {
    preloadAndDecodeImage(
      `/videos/${slug}/frame_${String(frameNum).padStart(4, "0")}.webp`
    );
  }
}

// ============================================================================
// 2. FLAT FLATICON-MATCHED PLAYBACK & CTA SVG ICONS
// ============================================================================

function RewindIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M11.5 5.25L2.5 12l9 6.75V5.25Zm10 0L12.5 12l9 6.75V5.25Z" />
    </svg>
  );
}

function PlayIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.5 4.25L20 12 6.5 19.75V4.25Z" />
    </svg>
  );
}

function PauseIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <rect x="5.5" y="4.25" width="4.5" height="15.5" rx="0.8" />
      <rect x="14" y="4.25" width="4.5" height="15.5" rx="0.8" />
    </svg>
  );
}

function ForwardIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 5.25L11.5 12l-9 6.75V5.25Zm10 0L21.5 12l-9 6.75V5.25Z" />
    </svg>
  );
}

/**
 * Separated 3-layer 3D isometric Brick + Mason Trowel SVG extracted from Figma Component 1.svg.
 * Layers:
 *  - #trowel-tool : handle + triangular blade (rotates & lifts independently)
 *  - #mortar-rim  : mortar cushion & brick top bevel
 *  - #brick-base  : 3D isometric brick body
 *  - .mortar-sparkle : 3 tiny particles emitted during hover sweep
 */
function TrowelBrickIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="34"
      height="33"
      viewBox="34 12.5 34 33"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <g className="mortar-particles" opacity="0">
        <circle
          className="mortar-sparkle"
          cx="62"
          cy="22"
          r="1.4"
          fill="currentColor"
        />
        <circle
          className="mortar-sparkle"
          cx="66"
          cy="26"
          r="1.1"
          fill="currentColor"
        />
        <circle
          className="mortar-sparkle"
          cx="58"
          cy="18"
          r="1.2"
          fill="currentColor"
        />
      </g>

      <g id="brick-base">
        <path
          d="M44.9826 32.2272C50.9379 34.0591 56.0121 35.6184 56.2588 35.6922L56.7072 35.8263V40.6631V45.5L56.5533 45.4623C56.2714 45.3932 34.6894 38.805 34.4957 38.729C34.3908 38.6878 34.2499 38.5655 34.1825 38.4572L34.0599 38.2604L34.0384 38.9709C34.0265 39.3617 34.0105 37.6066 34.0028 35.0707C33.9895 30.7345 34.0233 28.8743 34.1152 28.8897C34.1369 28.8933 39.0273 30.3952 44.9826 32.2272Z"
          fill="currentColor"
        />
        <path
          d="M68 34.9711V39.8209L67.8505 39.9547C67.7197 40.0718 58.4933 45.2484 58.2589 45.3363L58.1686 45.3701V40.5451V35.72L62.9348 33.0636C65.5563 31.6026 67.7683 30.3429 67.8505 30.2642L68 30.1212V34.9711Z"
          fill="currentColor"
        />
      </g>

      <g id="mortar-rim">
        <path
          d="M36.6126 27.106C36.7587 27.205 37.0223 27.3821 37.1984 27.4995C37.3743 27.6168 37.748 27.7823 38.0287 27.8673C38.3094 27.9522 43.3133 29.1855 49.1485 30.608C55.1936 32.0817 59.7329 33.2187 59.6999 33.2509C59.668 33.2821 59.1272 33.5936 58.498 33.9433L57.3541 34.579L57.0804 34.497C54.4415 33.7057 34.8703 27.6826 34.8316 27.6498C34.7525 27.5827 35.8426 26.9944 36.1144 26.9575L36.3469 26.926L36.6126 27.106Z"
          fill="currentColor"
        />
        <path
          d="M63.5161 28.0754C64.5025 28.3367 65.7879 28.6763 66.3725 28.8302C66.9886 28.9924 67.3632 29.1182 67.2638 29.1295C67.1694 29.1402 66.0036 29.757 64.6731 30.5001C63.3426 31.2432 62.2463 31.8447 62.237 31.8369C62.2278 31.8291 62.254 31.7277 62.2954 31.6119C62.4036 31.3088 62.3347 30.5895 62.1665 30.2682C62.0892 30.1204 61.7686 29.6972 61.4541 29.3278C61.1396 28.9584 60.8526 28.5835 60.8164 28.4946C60.7158 28.2482 60.8061 27.938 61.0324 27.752L61.2345 27.586L61.4785 27.5933C61.6127 27.5972 62.5296 27.8142 63.5161 28.0754Z"
          fill="currentColor"
        />
      </g>

      <g id="trowel-tool">
        <path
          d="M37.4285 12.5427C37.6216 12.5764 37.8987 12.6635 38.0445 12.736C38.4551 12.9405 42.6117 16.2133 42.7601 16.4489C42.8325 16.5638 42.9096 16.7644 42.9315 16.8945L42.9713 17.1312L43.2442 17.2512C43.7394 17.4692 43.8519 17.614 44.2186 18.5061C44.4092 18.9699 44.5894 19.3494 44.6191 19.3494C44.6488 19.3494 45.2069 19.0927 45.8594 18.7788L47.0458 18.2082L47.5201 18.1209C48.5927 17.9233 49.8385 18.2477 50.6592 18.9382C50.822 19.0752 53.2059 21.8244 55.9569 25.0475L60.9586 30.9077V31.1309C60.9586 31.5485 60.67 31.8664 60.2909 31.8664C60.0268 31.8664 38.3526 26.5408 38.0954 26.4127C37.4143 26.0734 36.976 25.3939 36.928 24.6027L36.8985 24.1163L37.0476 23.7304C37.1386 23.4949 37.3158 23.2202 37.5025 23.0253L37.8083 22.7061L39.9246 21.6726C41.0887 21.1041 42.0478 20.648 42.0561 20.659C42.0645 20.67 42.2281 21.0637 42.4196 21.5339C42.809 22.4894 43.0476 22.8972 43.3335 23.096C43.942 23.519 50.7958 27.4751 50.9672 27.5023C51.243 27.5459 51.5532 27.3805 51.6578 27.134C51.7617 26.8893 51.7051 26.4975 51.5445 26.35C51.4794 26.2901 49.8269 25.3061 47.8722 24.1631C45.9175 23.0202 44.2554 22.0168 44.1785 21.9332C44.1015 21.8498 43.7435 21.0564 43.3829 20.1702L42.7273 18.5588L42.4914 18.4415L42.2557 18.324L42.0913 18.4129C42.0009 18.4618 41.7927 18.5027 41.6288 18.504C41.2668 18.5068 35.8498 17.0138 35.3312 16.7683C34.678 16.4591 34.1526 15.7135 34.0758 14.9867C34.0323 14.5744 34.1834 13.9438 34.4094 13.595C34.6601 13.2079 35.129 12.8287 35.544 12.677C35.9887 12.5146 36.8972 12.4498 37.4285 12.5427Z"
          fill="currentColor"
        />
      </g>
    </svg>
  );
}

// ============================================================================
// 3. ARCHITECTURAL BUILDING ARTWORK (SVG CLIP LAYERS FOR INITIAL REVEAL)
// ============================================================================
// shortcut: floors are horizontal clip bands of one raster, not true per-floor
// layers. Upgrade when per-floor exports exist. Ids match the GSAP entrance timeline.
const BUILDING_BANDS: [string, number, number][] = [
  ["layer-foundation", 770, 1024],
  ["layer-floor-1", 685, 776],
  ["layer-floor-2", 595, 691],
  ["layer-floor-3", 505, 601],
  ["layer-floor-4", 420, 511],
  ["layer-floor-5", 340, 426],
  ["layer-floor-6", 255, 346],
  ["layer-roof", 215, 262],
];

function ArchitecturalBuildingSVG({
  svgRef,
  className = "",
}: {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  className?: string;
}) {
  const img = (
    <image href="/images/building.png" width="1024" height="1024" />
  );
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1024 1024"
      className={`select-none ${className}`}
      role="img"
      aria-label="Building under construction with tower crane"
    >
      <defs>
        {BUILDING_BANDS.map(([id, y0, y1]) => (
          <clipPath key={id} id={`clip-${id}`}>
            <rect x="0" y={y0} width="1024" height={y1 - y0} />
          </clipPath>
        ))}
        <clipPath id="clip-layer-crane">
          <rect x="170" y="0" width="854" height="255" />
          <rect x="790" y="0" width="90" height="430" />
        </clipPath>
      </defs>
      {[...BUILDING_BANDS.map(([id]) => id), "layer-crane"].map((id) => (
        <g key={id} id={id} clipPath={`url(#clip-${id})`}>
          {img}
        </g>
      ))}
    </svg>
  );
}

// ============================================================================
// 4. MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const project = useProject();
  const [currentScreen, setCurrentScreen] = useState<ScreenState>("intro");
  const [activeIndex, setActiveIndex] = useState<number>(0); // 0 = JUNE 2025
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [trackWidth, setTrackWidth] = useState<number>(0);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== "undefined"
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1920, h: 1080 }
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () =>
      typeof window !== "undefined"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false
  );

  const activeEntry = CONSTRUCTION_ENTRIES[activeIndex] ?? CONSTRUCTION_ENTRIES[0];
  const selectedYear: 2025 | 2026 = activeEntry.year;

  // Slideshow stack: incoming frame fades in on top, outgoing stays opaque
  // underneath until covered, so there is never a dip to the background.
  const [leaving, setLeaving] = useState<number[]>([]);
  const [zMap, setZMap] = useState<number[]>([]);
  const zCounterRef = useRef<number>(0);
  const prevActiveRef = useRef<number>(0);
  const leaveTimersRef = useRef<Map<number, number>>(new Map());
  const fadeMs = prefersReducedMotion
    ? 0
    : isDragging
      ? DRAG_FADE_MS
      : isPlaying
        ? PLAY_FADE_MS
        : MANUAL_FADE_MS;

  // Refs for direct GSAP manipulation & zero-rerender pointer scrubbing
  const ctaButtonRef = useRef<HTMLButtonElement | null>(null);
  const buildingSvgRef = useRef<SVGSVGElement | null>(null);
  const hasPlayedBuildingIntroRef = useRef<boolean>(false);
  const yearPillBgRef = useRef<HTMLDivElement | null>(null);
  const scrubberTrackRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);

  const activeIndexRef = useRef<number>(activeIndex);
  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);
  const timelinePosRef = useRef<number>(0);
  const trackWidthRef = useRef<number>(0);
  const hyperlapseImgRef = useRef<HTMLImageElement | null>(null);
  const latestHyperlapseSrcRef = useRef<string>("");
  const hyperlapseAnimRef = useRef<{
    rafId: number;
    target: number;
    mode: "all" | "seek";
  } | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const dragRafRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    didDrag: boolean;
    trackLeft: number;
    trackWidth: number;
    latestX: number;
  } | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  // Track viewport size for proportional 1920x1080 Figma stage scaling
  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  // Accessibility: reduced-motion listener
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Preload & decode all Screen 2 assets non-blocking during the initial Home Screen phase
  useEffect(() => {
    let cancelled = false;
    const priorityAssets = [
      "/images/welspun-logo-blue.png",
      CONSTRUCTION_ENTRIES[0].src,
    ];

    Promise.all(priorityAssets.map(preloadAndDecodeImage)).then(() => {
      if (cancelled) return;
      const runIdle =
        window.requestIdleCallback ??
        ((cb: () => void) => window.setTimeout(cb, 60));
      runIdle(() => {
        if (cancelled) return;
        for (let i = 1; i < CONSTRUCTION_ENTRIES.length; i++) {
          preloadAndDecodeImage(CONSTRUCTION_ENTRIES[i].src);
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // ==========================================================================
  // 5. SCREEN 1: ARCHITECTURAL BUILDING INITIAL PHASE ANIMATION (NON-BLOCKING)
  // ==========================================================================

  const isDesktopStage = viewport.w >= 768 && viewport.h >= 540;
  const stageScale = Math.min(viewport.w / 1920, viewport.h / 1080);
  const stageTopOffset = Math.max(0, (viewport.h - 1080 * stageScale) / 2);

  useLayoutEffect(() => {
    if (currentScreen !== "intro") return;
    const svgEl = buildingSvgRef.current;
    if (!svgEl) return;

    const foundation = svgEl.querySelector("#layer-foundation");
    const floors = [1, 2, 3, 4, 5, 6].map((n) =>
      svgEl.querySelector(`#layer-floor-${n}`)
    );
    const roof = svgEl.querySelector("#layer-roof");
    const crane = svgEl.querySelector("#layer-crane");
    const layers = [foundation, ...floors, roof, crane].filter(Boolean);

    gsap.killTweensOf(layers);

    if (prefersReducedMotion || hasPlayedBuildingIntroRef.current) {
      gsap.set(layers, { opacity: 1, y: 0 });
      return;
    }

    hasPlayedBuildingIntroRef.current = true;
    gsap.set(layers, { opacity: 0, y: 32 });

    const tl = gsap.timeline();
    tl.to(foundation, {
      opacity: 1,
      y: 0,
      duration: 0.28,
      ease: "power3.out",
    })
      .to(
        floors,
        {
          opacity: 1,
          y: 0,
          duration: 0.28,
          stagger: 0.09,
          ease: "power3.out",
        },
        0.14
      )
      .to(
        roof,
        {
          opacity: 1,
          y: 0,
          duration: 0.25,
          ease: "power3.out",
        },
        0.74
      )
      .to(
        crane,
        {
          opacity: 1,
          y: 0,
          duration: 0.32,
          ease: "back.out(1.3)",
        },
        0.86
      );

    return () => {
      tl.kill();
    };
  }, [currentScreen, isDesktopStage, prefersReducedMotion]);

  // ==========================================================================
  // 6. SCREEN 1: TROWEL + BRICK CTA HOVER & DIRECT NAVIGATION
  // ==========================================================================

  const handleCtaMouseEnter = useCallback(() => {
    if (prefersReducedMotion || currentScreen !== "intro") return;
    const btn = ctaButtonRef.current;
    if (!btn) return;

    const trowel = btn.querySelector("#trowel-tool");
    const particles = btn.querySelector(".mortar-particles");
    const sparkles = btn.querySelectorAll(".mortar-sparkle");

    gsap.killTweensOf([trowel, particles, sparkles]);

    const tl = gsap.timeline();
    tl.to(trowel, {
      y: -4.5,
      rotation: -12,
      transformOrigin: "82% 82%",
      duration: 0.18,
      ease: "power2.out",
    })
      .to(trowel, {
        x: 3,
        y: -1.5,
        rotation: 6,
        duration: 0.16,
        ease: "power1.inOut",
      })
      .fromTo(
        particles,
        { opacity: 1 },
        { opacity: 0, duration: 0.32, ease: "power2.out" },
        "<"
      )
      .fromTo(
        sparkles,
        { scale: 0.4, x: 0, y: 0 },
        {
          scale: 1.2,
          x: (i: number) => 4 + i * 2.5,
          y: (i: number) => -4 - i * 2,
          duration: 0.3,
          stagger: 0.03,
          ease: "power2.out",
        },
        "<"
      )
      .to(trowel, {
        x: 0,
        y: 0,
        rotation: 0,
        duration: 0.18,
        ease: "power2.out",
      });
  }, [prefersReducedMotion, currentScreen]);

  const handleCtaMouseLeave = useCallback(() => {
    const btn = ctaButtonRef.current;
    if (!btn) return;
    const trowel = btn.querySelector("#trowel-tool");
    if (!trowel) return;
    gsap.killTweensOf(trowel);
    gsap.to(trowel, {
      x: 0,
      y: 0,
      rotation: 0,
      duration: 0.2,
      ease: "power2.out",
    });
  }, []);

  const stopHyperlapseAnim = useCallback(() => {
    if (hyperlapseAnimRef.current) {
      window.cancelAnimationFrame(hyperlapseAnimRef.current.rafId);
      hyperlapseAnimRef.current = null;
    }
  }, []);

  const applyHyperlapseProgress = useCallback(
    (progress: number, movePlayhead = true) => {
      const clamped = Math.max(0, Math.min(CONSTRUCTION_ENTRIES.length - 1, progress));
      timelinePosRef.current = clamped;

      if (movePlayhead && playheadRef.current && trackWidthRef.current > 0) {
        gsap.killTweensOf(playheadRef.current);
        gsap.set(playheadRef.current, {
          x: trackPositionFromIndex(clamped, trackWidthRef.current),
        });
      }

      const nearest = nearestMonthIndex(clamped);
      if (nearest !== activeIndexRef.current) {
        activeIndexRef.current = nearest;
        setActiveIndex(nearest);
      }

      const isKeyframe = Math.abs(clamped - Math.round(clamped)) < 1e-4;
      const imgEl = hyperlapseImgRef.current;
      if (!imgEl) return;

      if (isKeyframe) {
        imgEl.style.opacity = "0";
        latestHyperlapseSrcRef.current = "";
        return;
      }

      const seg = Math.min(TRANSITION_SLUGS.length - 1, Math.floor(clamped));
      preloadTransitionSegment(seg);
      preloadTransitionSegment(seg + 1);
      preloadTransitionSegment(seg - 1);

      const nextSrc = hyperlapseFrameSrc(clamped);
      if (nextSrc !== latestHyperlapseSrcRef.current) {
        latestHyperlapseSrcRef.current = nextSrc;
        const cached = decodedImageCache.get(nextSrc);
        if (cached?.complete) {
          imgEl.src = nextSrc;
          imgEl.style.opacity = "1";
        } else {
          preloadAndDecodeImage(nextSrc).then(() => {
            if (
              latestHyperlapseSrcRef.current === nextSrc &&
              hyperlapseImgRef.current
            ) {
              hyperlapseImgRef.current.src = nextSrc;
              hyperlapseImgRef.current.style.opacity = "1";
            }
          });
        }
      } else {
        imgEl.style.opacity = "1";
      }
    },
    []
  );

  const snapToMonthKeyframe = useCallback(
    (idx: number) => {
      stopHyperlapseAnim();
      const clamped = Math.max(0, Math.min(CONSTRUCTION_ENTRIES.length - 1, idx));
      applyHyperlapseProgress(clamped, true);
    },
    [stopHyperlapseAnim, applyHyperlapseProgress]
  );

  const animateHyperlapseTo = useCallback(
    (
      targetIdx: number,
      mode: "all" | "seek",
      monthsPerSec?: number
    ) => {
      stopHyperlapseAnim();
      const clampedTarget = Math.max(
        0,
        Math.min(CONSTRUCTION_ENTRIES.length - 1, targetIdx)
      );
      const startPos = timelinePosRef.current;
      const dist = Math.abs(clampedTarget - startPos);

      if (dist < 1e-4 || prefersReducedMotion) {
        applyHyperlapseProgress(clampedTarget, true);
        if (mode === "all") setIsPlaying(false);
        return;
      }

      const dir = clampedTarget > startPos ? 1 : -1;
      const startSeg = Math.max(
        0,
        Math.min(TRANSITION_SLUGS.length - 1, Math.floor(startPos))
      );
      preloadTransitionSegment(startSeg);
      preloadTransitionSegment(startSeg + dir);

      const speed =
        monthsPerSec ??
        (mode === "all"
          ? PLAY_MONTHS_PER_SEC
          : dist / Math.min(3.4, Math.max(0.75, 0.8 * Math.pow(dist, 0.55))));

      let lastTime = performance.now();
      const step = (now: number) => {
        const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;

        const nextPos = timelinePosRef.current + dir * speed * dt;
        const reached =
          dir > 0 ? nextPos >= clampedTarget : nextPos <= clampedTarget;

        if (reached) {
          hyperlapseAnimRef.current = null;
          applyHyperlapseProgress(clampedTarget, true);
          if (mode === "all") {
            setIsPlaying(false);
          }
          return;
        }

        applyHyperlapseProgress(nextPos, true);
        hyperlapseAnimRef.current = {
          rafId: window.requestAnimationFrame(step),
          target: clampedTarget,
          mode,
        };
      };

      hyperlapseAnimRef.current = {
        rafId: window.requestAnimationFrame(step),
        target: clampedTarget,
        mode,
      };
    },
    [stopHyperlapseAnim, applyHyperlapseProgress, prefersReducedMotion]
  );

  useEffect(() => {
    return () => stopHyperlapseAnim();
  }, [stopHyperlapseAnim]);

  const handleEnterProgress = useCallback(() => {
    requestAppFullscreen();
    const first2025Idx = CONSTRUCTION_ENTRIES.findIndex((e) => e.year === 2025);
    const startIdx = first2025Idx >= 0 ? first2025Idx : 0;
    setIsPlaying(false);
    snapToMonthKeyframe(startIdx);
    preloadTransitionSegment(0);
    preloadTransitionSegment(1);
    setCurrentScreen("progress");
  }, [snapToMonthKeyframe]);

  // ==========================================================================
  // 7. SCREEN 2: YEAR TOGGLE PILL & DIRECT-SEEK TIMELINE SCRUBBER
  // ==========================================================================

  useEffect(() => {
    if (currentScreen !== "progress" || !yearPillBgRef.current) return;
    const pillEl = yearPillBgRef.current;
    gsap.killTweensOf(pillEl);
    gsap.to(pillEl, {
      x: selectedYear === 2025 ? 0 : 76,
      duration: prefersReducedMotion ? 0.05 : 0.28,
      ease: "power3.out",
    });
  }, [selectedYear, currentScreen, prefersReducedMotion]);

  const handleSelectYear = useCallback(
    (year: 2025 | 2026) => {
      setIsPlaying(false);
      const firstMatchIdx = CONSTRUCTION_ENTRIES.findIndex(
        (entry) => entry.year === year
      );
      if (firstMatchIdx >= 0) {
        snapToMonthKeyframe(firstMatchIdx);
      }
    },
    [snapToMonthKeyframe]
  );

  // Measure scrubber track width dynamically via ResizeObserver
  useEffect(() => {
    if (currentScreen !== "progress") return;
    const trackEl = scrubberTrackRef.current;
    if (!trackEl) return;

    const updateSize = () => {
      const nextWidth = trackEl.clientWidth;
      trackWidthRef.current = nextWidth;
      setTrackWidth(nextWidth);
      if (playheadRef.current && nextWidth > 0 && !isDraggingRef.current) {
        const x = trackPositionFromIndex(timelinePosRef.current, nextWidth);
        gsap.killTweensOf(playheadRef.current);
        gsap.set(playheadRef.current, { x });
      }
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(trackEl);
    return () => observer.disconnect();
  }, [currentScreen]);

  const tickPositions = useMemo(
    () =>
      CONSTRUCTION_ENTRIES.map((_, idx) =>
        trackPositionFromIndex(idx, trackWidth)
      ),
    [trackWidth]
  );

  // Animate playhead needle directly from current X to target tick (never reverts to 0)
  useEffect(() => {
    if (
      currentScreen !== "progress" ||
      isDraggingRef.current ||
      !playheadRef.current ||
      trackWidth <= 0
    ) {
      return;
    }

    const playheadEl = playheadRef.current;
    const targetX = tickPositions[activeIndex] ?? 0;
    gsap.killTweensOf(playheadEl);

    if (prefersReducedMotion) {
      gsap.set(playheadEl, { x: targetX });
      return;
    }

    gsap.to(playheadEl, {
      x: targetX,
      duration: isPlaying ? 0.3 : 0.22,
      ease: "power2.out",
    });
  }, [activeIndex, currentScreen, trackWidth, tickPositions, prefersReducedMotion, isPlaying]);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

  const handleTrackPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const trackEl = scrubberTrackRef.current;
      const playheadEl = playheadRef.current;
      if (!trackEl || !playheadEl) return;

      const rect = trackEl.getBoundingClientRect();
      if (rect.width <= 0) return;

      e.stopPropagation();
      trackEl.setPointerCapture(e.pointerId);

      const clampedX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));

      dragStateRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        didDrag: false,
        trackLeft: rect.left,
        trackWidth: rect.width,
        latestX: clampedX,
      };
    },
    []
  );

  const handleTrackPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (!state || e.pointerId !== state.pointerId) return;

      if (!state.didDrag && Math.abs(e.clientX - state.startClientX) > 4) {
        state.didDrag = true;
        stopHyperlapseAnim();
        setIsPlaying(false);
        isDraggingRef.current = true;
        setIsDragging(true);
        if (playheadRef.current) {
          gsap.killTweensOf(playheadRef.current);
        }
      }

      if (!state.didDrag) return;

      state.latestX = Math.max(
        0,
        Math.min(state.trackWidth, e.clientX - state.trackLeft)
      );

      if (dragRafRef.current !== null) return;
      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        const currentState = dragStateRef.current;
        const playheadEl = playheadRef.current;
        if (!currentState || !playheadEl) return;

        gsap.set(playheadEl, { x: currentState.latestX });
        const progress = progressFromTrackPosition(
          currentState.latestX,
          currentState.trackWidth
        );
        applyHyperlapseProgress(progress, false);
      });
    },
    [stopHyperlapseAnim, applyHyperlapseProgress]
  );

  const finishTrackScrub = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (!state || e.pointerId !== state.pointerId) return;

      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }

      const trackEl = scrubberTrackRef.current;
      if (trackEl?.hasPointerCapture(e.pointerId)) {
        trackEl.releasePointerCapture(e.pointerId);
      }

      const clampedX = Math.max(
        0,
        Math.min(state.trackWidth, e.clientX - state.trackLeft)
      );
      const progress = progressFromTrackPosition(clampedX, state.trackWidth);
      const nearestIdx = nearestMonthIndex(progress);
      const wasDrag = state.didDrag;

      dragStateRef.current = null;
      isDraggingRef.current = false;
      setIsDragging(false);

      if (!wasDrag) {
        setIsPlaying(false);
        animateHyperlapseTo(nearestIdx, "seek");
        return;
      }

      // Always settle cleanly on a month keyframe, never leave a transition frame paused
      snapToMonthKeyframe(nearestIdx);

      const playheadEl = playheadRef.current;
      if (playheadEl) {
        const snapX = trackPositionFromIndex(nearestIdx, state.trackWidth);
        gsap.killTweensOf(playheadEl);
        gsap.set(playheadEl, { x: clampedX });
        gsap.to(playheadEl, {
          x: snapX,
          duration: prefersReducedMotion ? 0.05 : 0.14,
          ease: "power2.out",
        });
      }
    },
    [prefersReducedMotion, snapToMonthKeyframe, animateHyperlapseTo]
  );

  const handleTickSelect = useCallback(
    (idx: number) => {
      setIsPlaying(false);
      animateHyperlapseTo(idx, "seek");
    },
    [animateHyperlapseTo]
  );

  // ==========================================================================
  // 8. TIMELAPSE AUTOPLAY, VISIBILITY PAUSE & KEYBOARD / SWIPE NAVIGATION
  // ==========================================================================

  const handlePlayPause = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      snapToMonthKeyframe(nearestMonthIndex(timelinePosRef.current));
      return;
    }

    const lastIdx = CONSTRUCTION_ENTRIES.length - 1;
    if (timelinePosRef.current >= lastIdx - 1e-4) {
      snapToMonthKeyframe(0);
    }
    setIsPlaying(true);
    animateHyperlapseTo(lastIdx, "all", PLAY_MONTHS_PER_SEC);
  }, [isPlaying, snapToMonthKeyframe, animateHyperlapseTo]);

  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden && isPlaying) {
        setIsPlaying(false);
        snapToMonthKeyframe(nearestMonthIndex(timelinePosRef.current));
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [isPlaying, snapToMonthKeyframe]);

  const handleStepFrame = useCallback(
    (delta: number) => {
      setIsPlaying(false);
      const cur = timelinePosRef.current;
      const activeAnim = hyperlapseAnimRef.current;
      const baseMonth = activeAnim
        ? activeAnim.target
        : Math.abs(cur - Math.round(cur)) < 1e-4
          ? Math.round(cur)
          : delta > 0
            ? Math.floor(cur)
            : Math.ceil(cur);

      const nextIdx = baseMonth + delta;
      if (nextIdx < 0) {
        snapToMonthKeyframe(CONSTRUCTION_ENTRIES.length - 1);
        return;
      }
      if (nextIdx >= CONSTRUCTION_ENTRIES.length) {
        snapToMonthKeyframe(0);
        return;
      }
      animateHyperlapseTo(nextIdx, "seek", 1.5);
    },
    [animateHyperlapseTo, snapToMonthKeyframe]
  );

  useEffect(() => {
    if (currentScreen !== "progress") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleStepFrame(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleStepFrame(-1);
      } else if (e.key === "Home") {
        e.preventDefault();
        setIsPlaying(false);
        setActiveIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setIsPlaying(false);
        setActiveIndex(CONSTRUCTION_ENTRIES.length - 1);
      } else if (e.key === " ") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== "BUTTON" && tag !== "INPUT") {
          e.preventDefault();
          setIsPlaying((p) => !p);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentScreen, handleStepFrame]);

  const handleViewportTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-timeline-ui]")) {
        touchStartXRef.current = null;
        return;
      }
      touchStartXRef.current = e.touches[0]?.clientX ?? null;
    },
    []
  );

  const handleViewportTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (touchStartXRef.current === null || isDraggingRef.current) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
      const dx = endX - touchStartXRef.current;
      touchStartXRef.current = null;
      if (Math.abs(dx) > 48) {
        handleStepFrame(dx < 0 ? 1 : -1);
      }
    },
    [handleStepFrame]
  );

  useLayoutEffect(() => {
    const prev = prevActiveRef.current;
    const z = ++zCounterRef.current;
    setZMap((m) => {
      const n = [...m];
      n[activeIndex] = z;
      return n;
    });
    prevActiveRef.current = activeIndex;
    if (prev === activeIndex) return;

    const timers = leaveTimersRef.current;
    const stale = timers.get(activeIndex);
    if (stale !== undefined) {
      window.clearTimeout(stale);
      timers.delete(activeIndex);
    }
    const old = timers.get(prev);
    if (old !== undefined) window.clearTimeout(old);
    timers.set(
      prev,
      window.setTimeout(() => {
        timers.delete(prev);
        setLeaving((l) => l.filter((i) => i !== prev));
      }, fadeMs + 80)
    );
    setLeaving((l) => [...l.filter((i) => i !== activeIndex && i !== prev), prev]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  useEffect(() => {
    const timers = leaveTimersRef.current;
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  // ==========================================================================
  // 9. RENDER
  // ==========================================================================

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden bg-[#030238] text-white select-none"
      style={{ fontFamily: "'Jost', system-ui, -apple-system, sans-serif" }}
    >
      {shouldShowRotatePrompt(viewport.w, viewport.h) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rotate device to landscape"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#030238]/95 px-6 text-center backdrop-blur-md"
        >
          <p className="text-lg font-medium text-white">
            Please rotate your device to landscape
          </p>
          <p className="text-sm text-white/75">
            This experience is designed for landscape viewing.
          </p>
        </div>
      )}
      {/* ONE fixed logo slot for both screens: white on intro, blue on progress */}
      <div
        aria-label="Welspun"
        role="img"
        className="pointer-events-none absolute z-30"
        style={
          isDesktopStage
            ? {
                left: `${86 * stageScale}px`,
                top: `${8 * stageScale}px`,
                width: `${381 * stageScale}px`,
                height: `${213.64 * stageScale}px`,
              }
            : {
                left: viewport.w >= 640 ? "40px" : "24px",
                top: viewport.w >= 640 ? "8px" : "4px",
                width: viewport.w > viewport.h ? "165px" : "190px",
                aspectRatio: "381 / 214",
              }
        }
      >
        <img
          src="/images/mask-group.svg"
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full block select-none transition-opacity duration-500"
          style={{ opacity: currentScreen === "intro" ? 1 : 0 }}
        />
        <img
          src="/images/welspun-logo-blue.png"
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full block select-none transition-opacity duration-500"
          style={{ opacity: currentScreen === "progress" ? 1 : 0 }}
        />
      </div>

      {/* =====================================================================
          SCREEN 1: HOME SCREEN / LANDING OVERVIEW (FIGMA LAYER STACK)
         ===================================================================== */}
      {currentScreen === "intro" && (
        <section
          aria-label="Construction Update Overview"
          className="relative w-full h-full overflow-hidden"
          style={{ isolation: "isolate" }}
        >
          {/* Layer 1: Official Figma grainy blue gradient texture (2264x1294 at left:0, top:0) */}
          <img
            src="/images/bg-texture.jpg"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute left-0 top-0 object-cover select-none"
            style={{
              width: isDesktopStage
                ? `max(100%, ${Math.round(2264 * stageScale)}px)`
                : "118%",
              height: isDesktopStage
                ? `max(100%, ${Math.round(1294 * stageScale)}px)`
                : "120%",
            }}
          />

          {/* Layer 2: Rectangle 1 (#160A8B multiply overlay) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 welspun-bg-multiply"
          />

          {isDesktopStage ? (
            /* Exact 1920x1080 Figma composition anchored cleanly to left & right edges */
            <div className="relative z-10 w-full h-full overflow-visible">
              {/* construction-site-architectural-drawing 1: 1528x1528 at (left:987 -> right:-595, top:-144) */}
              <div
                className="pointer-events-none absolute"
                style={{
                  width: "1528px",
                  height: "1528px",
                  right: `${-595 * stageScale}px`,
                  top: `${stageTopOffset - 144 * stageScale}px`,
                  transform: `scale(${stageScale})`,
                  transformOrigin: "top right",
                  mixBlendMode: "normal",
                }}
              >
                <ArchitecturalBuildingSVG
                  svgRef={buildingSvgRef}
                  className="w-full h-full"
                />
              </div>

              {/* Frame 4: 676x256 at (86, 511) */}
              <div
                className="absolute flex flex-col items-start gap-[34px]"
                style={{
                  width: "676px",
                  left: `${86 * stageScale}px`,
                  top: `${stageTopOffset + 511 * stageScale}px`,
                  transform: `scale(${stageScale})`,
                  transformOrigin: "top left",
                }}
              >
                {/* Frame 3 */}
                <div className="flex flex-col items-start gap-[10px] w-[676px]">
                  <h1
                    className="m-0 font-medium text-[#FFFFFF]"
                    style={{
                      fontFamily: "'Jost', sans-serif",
                      fontSize: "44px",
                      lineHeight: "64px",
                    }}
                  >
                    Construction Update
                  </h1>

                  {/* Line 1: 419px (white -> transparent per Frame 4.svg) */}
                  <div
                    className="w-[419px] h-[1px]"
                    style={{
                      background:
                        "linear-gradient(90deg, #FFFFFF 0%, rgba(153,153,153,0) 100%)",
                    }}
                  />

                  <p
                    className="m-0 font-normal text-[#FFFFFF]"
                    style={{
                      fontFamily: "'Jost', sans-serif",
                      fontSize: "28px",
                      lineHeight: "40px",
                    }}
                  >
                    <span className="block whitespace-nowrap">
                      View how the structure has risen, month by month, and
                    </span>
                    <span className="block whitespace-nowrap">
                      watch the whole journey come together in one timelapse.
                    </span>
                  </p>
                </div>

                {/* Component 1: 289x58 View Progress CTA */}
                <button
                  ref={ctaButtonRef}
                  type="button"
                  onClick={handleEnterProgress}
                  onMouseEnter={handleCtaMouseEnter}
                  onMouseLeave={handleCtaMouseLeave}
                  className="group inline-flex items-center justify-center gap-[30px] w-[289px] h-[58px] p-0 rounded-[48px] border border-white bg-[#160A8B]/30 hover:bg-white text-white hover:text-[#160A8B] transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                >
                  <TrowelBrickIcon className="w-[34px] h-[33px] shrink-0" />
                  <span
                    className="font-normal whitespace-nowrap"
                    style={{
                      fontFamily: "'Jost', sans-serif",
                      fontSize: "26px",
                      lineHeight: "38px",
                    }}
                  >
                    View Progress
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* Responsive Mobile Portrait / Compact Landscape Layout */
            <div className="relative z-10 flex flex-col justify-between w-full h-full px-6 py-4 sm:px-10 sm:py-6">
              {/* Architectural drawing backdrop positioned on the right/bottom */}
              <div
                className={`pointer-events-none absolute right-[-12%] bottom-[-8%] ${
                  viewport.w > viewport.h
                    ? "w-[62%] max-w-[440px] opacity-85"
                    : "w-[110%] max-w-[520px] opacity-35"
                }`}
              >
                <ArchitecturalBuildingSVG
                  svgRef={buildingSvgRef}
                  className="w-full h-auto aspect-square"
                />
              </div>

              {/* Spacer reserving the fixed logo's slot */}
              <header
                aria-hidden="true"
                className={`relative z-10 shrink-0 aspect-[381/214] ${
                  viewport.w > viewport.h ? "w-[165px]" : "w-[190px]"
                }`}
              />

              {/* Main Content */}
              <div
                className={`relative z-10 flex flex-col items-start max-w-[560px] ${
                  viewport.w > viewport.h
                    ? "gap-4 my-auto max-w-[56%]"
                    : "gap-6 mb-10 mt-auto"
                }`}
              >
                <div className="flex flex-col items-start gap-2">
                  <h1
                    className={`m-0 font-medium text-white ${
                      viewport.w > viewport.h
                        ? "text-[26px] leading-[34px]"
                        : "text-[32px] leading-[42px]"
                    }`}
                  >
                    Construction Update
                  </h1>

                  <div
                    className="w-[240px] sm:w-[320px] max-w-full h-[1px]"
                    style={{
                      background:
                        "linear-gradient(90deg, #FFFFFF 0%, rgba(153,153,153,0) 100%)",
                    }}
                  />

                  <p
                    className={`m-0 font-normal text-white ${
                      viewport.w > viewport.h
                        ? "text-[16px] leading-[23px]"
                        : "text-[19px] leading-[28px]"
                    }`}
                  >
                    View how the structure has risen, month by month, and watch
                    the whole journey come together in one timelapse.
                  </p>
                </div>

                <button
                  ref={ctaButtonRef}
                  type="button"
                  onClick={handleEnterProgress}
                  onMouseEnter={handleCtaMouseEnter}
                  onMouseLeave={handleCtaMouseLeave}
                  className={`inline-flex items-center justify-center gap-5 rounded-[48px] border border-white bg-[#160A8B]/30 hover:bg-white text-white hover:text-[#160A8B] transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${
                    viewport.w > viewport.h
                      ? "w-[220px] h-[46px]"
                      : "w-[248px] h-[52px]"
                  }`}
                >
                  <TrowelBrickIcon className="w-[28px] h-[27px] shrink-0" />
                  <span
                    className={
                      viewport.w > viewport.h
                        ? "text-[20px] leading-[28px] font-normal"
                        : "text-[22px] leading-[32px] font-normal"
                    }
                  >
                    View Progress
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          SCREEN 2: INTERACTIVE PROGRESS & TIMELAPSE VIEWER
         ===================================================================== */}
      {currentScreen === "progress" && (
        <section
          aria-label="Construction Progress Timeline Viewer"
          onTouchStart={handleViewportTouchStart}
          onTouchEnd={handleViewportTouchEnd}
          className="relative w-full h-full overflow-hidden bg-[#0E1528]"
          style={{ animation: "wl-fade-in 600ms ease-out both" }}
        >
          {/* FULL-BLEED CROSSFADE STACK (webp): isolated at z-0 so zMap never covers UI overlays */}
          <div className="absolute inset-0 z-0 isolate overflow-hidden">
            {CONSTRUCTION_ENTRIES.map((entry, idx) => {
              const isActive = idx === activeIndex;
              const isLeaving = !isActive && leaving.includes(idx);
              return (
                <img
                  key={entry.id}
                  src={entry.src}
                  alt={entry.monthFull}
                  decoding="async"
                  draggable={false}
                  style={{
                    opacity: isActive || isLeaving ? 1 : 0,
                    zIndex: isActive || isLeaving ? (zMap[idx] ?? 1) : 0,
                    transition: isActive || isLeaving
                      ? `opacity ${fadeMs}ms cubic-bezier(0.4, 0, 0.2, 1)`
                      : "none",
                  }}
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                />
              );
            })}
            <img
              ref={hyperlapseImgRef}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              style={{ opacity: 0, zIndex: 999 }}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover"
            />
          </div>

          {/* Bottom Scrim for Flat Playback Icons & June-to-June Ruler Legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 sm:h-60"
            style={{
              background:
                "linear-gradient(0deg, rgba(6, 9, 26, 0.88) 0%, rgba(6, 9, 26, 0.5) 55%, transparent 100%)",
            }}
          />

          {/* Top-Right Year Toggle Pill (2025 | 2026) */}
          <div
            className="absolute z-20"
            style={{
              right: "clamp(14px, 2.45vw, 47px)",
              top: "clamp(28px, 5.2vh, 56px)",
            }}
          >
            <div
              role="tablist"
              aria-label="Select construction year"
              className="relative inline-flex items-center p-1 rounded-full bg-[#242D4A]/85 border border-white/25 backdrop-blur-md shadow-lg"
            >
              <div
                ref={yearPillBgRef}
                className="absolute left-1 top-1 w-[74px] h-[36px] rounded-full bg-white shadow-md pointer-events-none"
              />

              <button
                type="button"
                role="tab"
                aria-selected={selectedYear === 2025}
                onClick={() => handleSelectYear(2025)}
                className={`relative z-10 w-[74px] h-[36px] rounded-full text-sm font-semibold tracking-wider transition-colors duration-200 cursor-pointer ${
                  selectedYear === 2025
                    ? "text-[#160A8B]"
                    : "text-white/90 hover:text-white"
                }`}
              >
                2025
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={selectedYear === 2026}
                onClick={() => handleSelectYear(2026)}
                className={`relative z-10 w-[74px] h-[36px] rounded-full text-sm font-semibold tracking-wider transition-colors duration-200 cursor-pointer ${
                  selectedYear === 2026
                    ? "text-[#160A8B]"
                    : "text-white/90 hover:text-white"
                }`}
              >
                2026
              </button>
            </div>
          </div>

          {/* BOTTOM CENTERED PLAYBACK CONTROLS + JUNE-TO-JUNE TIMELINE SLIDER */}
          <div
            data-timeline-ui="true"
            className="absolute inset-x-0 bottom-0 z-20 px-4 sm:px-8 lg:px-14 pb-4 sm:pb-7 flex flex-col gap-2.5 sm:gap-3.5"
          >
            {/* JUNE-TO-JUNE HORIZONTAL TIMELINE SCRUBBER RULER */}
            <div className="relative pt-4 pb-1 px-3 sm:px-6">
              <div
                ref={scrubberTrackRef}
                onPointerDown={handleTrackPointerDown}
                onPointerMove={handleTrackPointerMove}
                onPointerUp={finishTrackScrub}
                onPointerCancel={finishTrackScrub}
                className="relative w-full h-14 flex flex-col justify-end touch-none cursor-pointer"
              >
                {/* Fine Minor Sub-Ticks Across Ruler */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-7 flex items-end justify-between"
                >
                  {Array.from({ length: (CONSTRUCTION_ENTRIES.length - 1) * 4 + 1 }).map((_, idx) => {
                    const isMajorPosition = idx % 4 === 0;
                    return (
                      <span
                        key={`subtick-${idx}`}
                        className={`block w-[1px] ${
                          isMajorPosition
                            ? "h-3.5 bg-white/40"
                            : "h-2 bg-white/20"
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Year Start Marker Just Left of JUN 2025 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-6 -left-5 sm:-left-6 -translate-x-1/2 flex flex-col items-center"
                >
                  <span className="text-[9px] font-semibold tracking-widest text-indigo-300/80 mb-0.5">
                    2025
                  </span>
                  <span className="w-[1px] h-5 bg-indigo-300/45" />
                </div>

                {/* Year Transition Divider Between DEC 2025 (idx 6) and JAN 2026 (idx 7) */}
                <div
                  aria-hidden="true"
                  style={{
                    left: `${(6.5 / (CONSTRUCTION_ENTRIES.length - 1)) * 100}%`,
                  }}
                  className="pointer-events-none absolute bottom-6 -translate-x-1/2 flex flex-col items-center"
                >
                  <span className="text-[9px] font-semibold tracking-widest text-indigo-300/80 mb-0.5">
                    2026
                  </span>
                  <span className="w-[1px] h-5 bg-indigo-300/45" />
                </div>

                {/* Clickable Major Month Ticks & Labels */}
                {CONSTRUCTION_ENTRIES.map((entry, idx) => {
                  const pct = (idx / (CONSTRUCTION_ENTRIES.length - 1)) * 100;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      data-month-tick="true"
                      onClick={(e) => {
                        if (e.detail === 0) handleTickSelect(idx);
                      }}
                      style={{ left: `${pct}%` }}
                      aria-label={`Jump to ${entry.monthFull}`}
                      aria-current={isActive ? "true" : undefined}
                      className="group absolute bottom-0 -translate-x-1/2 flex flex-col items-center gap-1.5 py-1 px-1 sm:px-1.5 focus:outline-none cursor-pointer"
                    >
                      <span
                        className={`block transition-all duration-150 ${
                          isActive
                            ? "w-[2px] h-6 bg-white"
                            : "w-[1.5px] h-4 bg-white/55 group-hover:bg-white group-hover:h-5"
                        }`}
                      />
                      <span
                        className={`text-[9px] sm:text-xs tracking-[0.04em] sm:tracking-[0.12em] transition-colors duration-150 ${
                          isActive
                            ? "font-bold text-white"
                            : "font-medium text-white/60 group-hover:text-white/95"
                        }`}
                      >
                        {entry.monthShort}
                      </span>
                    </button>
                  );
                })}

                {/* DIRECT-SEEK PLAYHEAD NEEDLE WITH DOWNWARD TRIANGLE */}
                <div
                  ref={playheadRef}
                  role="slider"
                  aria-label="Construction timeline scrubber"
                  aria-valuemin={1}
                  aria-valuemax={CONSTRUCTION_ENTRIES.length}
                  aria-valuenow={activeIndex + 1}
                  aria-valuetext={activeEntry.monthFull}
                  tabIndex={0}
                  className={`pointer-events-none absolute bottom-6 left-0 -ml-4 w-8 h-12 flex flex-col items-center justify-end z-30 will-change-transform ${
                    isDragging ? "cursor-grabbing" : "cursor-grab"
                  }`}
                >
                  <svg
                    width="12"
                    height="9"
                    viewBox="0 0 12 9"
                    fill="none"
                    className="mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
                  >
                    <path d="M6 9L0.5 0.5H11.5L6 9Z" fill="#FFFFFF" />
                  </svg>
                  <span className="block w-[2.5px] h-7 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.85)]" />
                </div>
              </div>
            </div>

            {/* Flat playback icons (Prev | Play/Pause | Next) */}
            <div
              role="group"
              aria-label="Timelapse controls"
              className="flex items-center justify-center gap-7 sm:gap-9"
            >
              <button
                type="button"
                onClick={() => handleStepFrame(-1)}
                aria-label="Previous construction month"
                className="inline-flex items-center justify-center w-10 h-10 bg-transparent border-0 p-0 text-white/90 hover:text-white hover:scale-110 active:scale-95 transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
              >
                <RewindIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                type="button"
                onClick={handlePlayPause}
                aria-label={isPlaying ? "Pause timelapse" : "Play timelapse"}
                aria-pressed={isPlaying}
                className="inline-flex items-center justify-center w-10 h-10 bg-transparent border-0 p-0 text-white hover:scale-110 active:scale-95 transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
              >
                {isPlaying ? (
                  <PauseIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                ) : (
                  <PlayIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleStepFrame(1)}
                aria-label="Next construction month"
                className="inline-flex items-center justify-center w-10 h-10 bg-transparent border-0 p-0 text-white/90 hover:text-white hover:scale-110 active:scale-95 transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
              >
                <ForwardIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
          </div>
        </section>
      )}

      <a
        className="TKniNa_credit TKniNa_right"
        href={project.brand.creditUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit The VR Company website (opens in a new tab)"
        title="Visit The VR Company"
      >
        <span className="tvrc" role="img" aria-label="Produced by The VR Company">
          <svg className="tvrc__mark" viewBox="543 247 271 143" aria-hidden="true" focusable="false">
            <defs>
              <clipPath id="clip-0">
                <path clipRule="nonzero" d="M 568 247 L 789 247 L 789 390 L 568 390 Z M 568 247 " />
              </clipPath>
              <clipPath id="clip-1">
                <path clipRule="nonzero" d="M 614.628906 250.054688 C 587.617188 253.03125 568.015625 272.925781 568.015625 297.351562 L 568.015625 338.617188 C 568.015625 362.707031 586.585938 381.675781 614.238281 385.863281 C 616.3125 386.253906 634.605469 389.449219 678.71875 389.449219 C 724.996094 389.449219 741.003906 386.179688 742.667969 385.808594 C 771.441406 379.878906 788.617188 362.238281 788.617188 338.617188 L 788.617188 297.351562 C 788.617188 272.53125 768.972656 252.636719 741.863281 250.039062 C 741.578125 250.015625 712.90625 247.5 678.316406 247.5 C 635.15625 247.5 615.34375 249.960938 614.628906 250.054688 M 616.644531 372.898438 L 616.328125 372.84375 C 600.121094 370.421875 581.199219 360.007812 581.199219 338.617188 L 581.199219 297.351562 C 581.199219 279.484375 595.542969 265.425781 616.183594 263.148438 C 616.378906 263.121094 636.144531 260.683594 678.316406 260.683594 C 712.292969 260.683594 740.417969 263.148438 740.652344 263.167969 C 761.128906 265.128906 775.433594 279.1875 775.433594 297.351562 L 775.433594 338.617188 C 775.433594 362.109375 753.203125 370.183594 739.953125 372.90625 L 739.792969 372.941406 C 739.644531 372.976562 724.632812 376.261719 678.71875 376.261719 C 634.359375 376.261719 616.800781 372.929688 616.644531 372.898438 " />
              </clipPath>
              <linearGradient id="linear-pattern-0" gradientUnits="userSpaceOnUse" x1="0.113975" y1="0" x2="1.03569" y2="0" gradientTransform="matrix(107.526276, -218.786102, 218.786102, 107.526276, 616.316162, 444.145599)">
                <stop offset="0" stopColor="#DF19FB" />
                <stop offset="0.2383" stopColor="#A749F4" />
                <stop offset="0.4805" stopColor="#6F7BED" />
                <stop offset="0.7227" stopColor="#36ACE5" />
                <stop offset="1" stopColor="#00DBDE" />
              </linearGradient>
            </defs>
            <path fillRule="nonzero" fill="rgb(100%,100%,100%)" fillOpacity="1" d="M 802.363281 262.429688 L 804.707031 267.183594 L 801.78125 267.183594 L 799.589844 262.429688 Z M 795.800781 267.183594 L 795.800781 256.894531 L 800.832031 256.894531 C 801.480469 256.894531 802.078125 257.03125 802.625 257.300781 C 803.167969 257.570312 803.597656 257.957031 803.917969 258.464844 C 804.242188 258.96875 804.398438 259.585938 804.398438 260.308594 C 804.398438 261.035156 804.230469 261.652344 803.898438 262.164062 C 803.5625 262.675781 803.117188 263.0625 802.558594 263.328125 C 802.003906 263.59375 801.382812 263.726562 800.707031 263.726562 L 797.261719 263.726562 L 797.261719 261.789062 L 800.148438 261.789062 C 800.539062 261.789062 800.875 261.664062 801.160156 261.410156 C 801.441406 261.160156 801.585938 260.789062 801.585938 260.296875 C 801.585938 259.785156 801.441406 259.421875 801.160156 259.203125 C 800.875 258.984375 800.542969 258.875 800.164062 258.875 L 798.476562 258.875 L 798.476562 267.183594 Z M 799.828125 270.375 C 801.351562 270.375 802.734375 270.007812 803.972656 269.265625 C 805.214844 268.527344 806.203125 267.539062 806.9375 266.296875 C 807.671875 265.058594 808.039062 263.679688 808.039062 262.164062 C 808.039062 260.648438 807.667969 259.273438 806.929688 258.03125 C 806.191406 256.789062 805.203125 255.800781 803.960938 255.0625 C 802.71875 254.324219 801.34375 253.953125 799.828125 253.953125 C 798.324219 253.953125 796.949219 254.324219 795.707031 255.0625 C 794.46875 255.800781 793.476562 256.789062 792.738281 258.03125 C 792 259.273438 791.628906 260.648438 791.628906 262.164062 C 791.628906 263.679688 791.996094 265.058594 792.730469 266.296875 C 793.464844 267.539062 794.453125 268.527344 795.695312 269.265625 C 796.933594 270.007812 798.3125 270.375 799.828125 270.375 M 799.828125 273.316406 C 798.285156 273.316406 796.839844 273.027344 795.492188 272.453125 C 794.144531 271.878906 792.960938 271.078125 791.9375 270.054688 C 790.914062 269.03125 790.117188 267.847656 789.539062 266.5 C 788.964844 265.152344 788.675781 263.707031 788.675781 262.164062 C 788.675781 260.621094 788.964844 259.175781 789.539062 257.828125 C 790.117188 256.480469 790.914062 255.296875 791.9375 254.273438 C 792.960938 253.253906 794.144531 252.453125 795.492188 251.875 C 796.839844 251.300781 798.285156 251.011719 799.828125 251.011719 C 801.371094 251.011719 802.816406 251.300781 804.164062 251.875 C 805.511719 252.453125 806.695312 253.253906 807.71875 254.273438 C 808.742188 255.296875 809.539062 256.480469 810.117188 257.828125 C 810.691406 259.175781 810.980469 260.621094 810.980469 262.164062 C 810.980469 263.707031 810.691406 265.152344 810.117188 266.5 C 809.539062 267.847656 808.742188 269.03125 807.71875 270.054688 C 806.695312 271.078125 805.511719 271.878906 804.164062 272.453125 C 802.816406 273.027344 801.371094 273.316406 799.828125 273.316406 " />
            <g clipPath="url(#clip-0)">
              <g clipPath="url(#clip-1)">
                <path fillRule="nonzero" fill="url(#linear-pattern-0)" d="M 511.824219 361.832031 L 745.699219 476.773438 L 844.808594 275.117188 L 610.933594 160.171875 Z M 511.824219 361.832031 " />
              </g>
            </g>
            <path fillRule="nonzero" fill="rgb(100%,100%,100%)" fillOpacity="1" d="M 648.605469 343.144531 C 644.992188 343.144531 642.066406 340.214844 642.066406 336.605469 L 642.066406 300.34375 C 642.066406 296.730469 644.992188 293.804688 648.605469 293.804688 C 652.21875 293.804688 655.144531 296.730469 655.144531 300.34375 L 655.144531 336.605469 C 655.144531 340.214844 652.21875 343.144531 648.605469 343.144531 " />
            <path fillRule="nonzero" fill="rgb(100%,100%,100%)" fillOpacity="1" d="M 708.027344 343.144531 C 704.414062 343.144531 701.488281 340.214844 701.488281 336.605469 L 701.488281 300.34375 C 701.488281 296.730469 704.414062 293.804688 708.027344 293.804688 C 711.640625 293.804688 714.566406 296.730469 714.566406 300.34375 L 714.566406 336.605469 C 714.566406 340.214844 711.640625 343.144531 708.027344 343.144531 " />
            <path fillRule="nonzero" fill="rgb(100%,100%,100%)" fillOpacity="1" d="M 805.320312 335.644531 C 801.710938 335.644531 798.78125 332.714844 798.78125 329.105469 L 798.78125 307.84375 C 798.78125 304.230469 801.710938 301.304688 805.320312 301.304688 C 808.933594 301.304688 811.859375 304.230469 811.859375 307.84375 L 811.859375 329.105469 C 811.859375 332.714844 808.933594 335.644531 805.320312 335.644531 " />
            <path fillRule="nonzero" fill="rgb(100%,100%,100%)" fillOpacity="1" d="M 550.410156 335.644531 C 546.800781 335.644531 543.871094 332.714844 543.871094 329.105469 L 543.871094 307.84375 C 543.871094 304.230469 546.800781 301.304688 550.410156 301.304688 C 554.023438 301.304688 556.949219 304.230469 556.949219 307.84375 L 556.949219 329.105469 C 556.949219 332.714844 554.023438 335.644531 550.410156 335.644531 " />
          </svg>
          <span className="tvrc__word" aria-hidden="true">{project.brand.creditName}</span>
        </span>
      </a>
    </div>
  );
}

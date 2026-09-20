import { useEffect, useRef, useState } from 'react';

export default function LiveMousePointer() {
  const [enabled, setEnabled] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isClicking, setIsClicking] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // High performance refs for requestAnimationFrame
  const mousePos = useRef({ x: -200, y: -200 });
  const trailPos = useRef({ x: -200, y: -200 });
  const auraPos = useRef({ x: -200, y: -200 });
  const hueRef = useRef(190);
  const isMovingRef = useRef(false);
  const moveTimeoutRef = useRef<number | null>(null);

  // DOM elements
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Only enable for desktop / fine pointer devices (never touchscreens)
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(pointer: fine)');
    if (!media.matches) return;
    setEnabled(true);

    let lastX = -200;
    let lastY = -200;

    const onMouseMove = (e: MouseEvent) => {
      setIsVisible(true);
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);

      lastX = e.clientX;
      lastY = e.clientY;
      mousePos.current = { x: e.clientX, y: e.clientY };

      // Cycle hue smoothly as mouse travels across the screen
      isMovingRef.current = true;
      hueRef.current = (hueRef.current + Math.min(dist * 0.35, 6)) % 360;

      if (moveTimeoutRef.current) clearTimeout(moveTimeoutRef.current);
      moveTimeoutRef.current = window.setTimeout(() => {
        isMovingRef.current = false;
      }, 150);

      // Detect hover target
      const target = e.target as HTMLElement | null;
      if (target) {
        const isInteractive = Boolean(
          target.closest('button, a, [role="button"], input, select, textarea, .cursor-pointer')
        );
        setIsHovered(isInteractive);
      }
    };

    const onMouseDown = () => setIsClicking(true);
    const onMouseUp = () => setIsClicking(false);
    const onMouseLeave = () => setIsVisible(false);
    const onMouseEnter = () => setIsVisible(true);

    // Keep trail pinned accurately even during page scrolling
    const onScroll = () => {
      trailPos.current = { ...mousePos.current };
      auraPos.current = { ...mousePos.current };
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);

    // 60FPS RAF animation loop
    let animId: number;
    const render = () => {
      // Smooth interpolation for fluid movement
      trailPos.current.x += (mousePos.current.x - trailPos.current.x) * 0.32;
      trailPos.current.y += (mousePos.current.y - trailPos.current.y) * 0.32;

      auraPos.current.x += (mousePos.current.x - auraPos.current.x) * 0.16;
      auraPos.current.y += (mousePos.current.y - auraPos.current.y) * 0.16;

      const hue = hueRef.current;
      const color1 = `hsl(${hue}, 85%, 55%)`;
      const color2 = `hsl(${(hue + 45) % 360}, 90%, 60%)`;

      // 1. Center pointer dot
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mousePos.current.x}px, ${mousePos.current.y}px, 0) translate(-50%, -50%)`;
        dotRef.current.style.background = color1;
        dotRef.current.style.boxShadow = `0 0 8px ${color1}, 0 0 14px ${color2}`;
      }

      // 2. Trailing ring (always centered cleanly via translate(-50%, -50%))
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${trailPos.current.x}px, ${trailPos.current.y}px, 0) translate(-50%, -50%)`;
        ringRef.current.style.borderColor = color1;
        ringRef.current.style.boxShadow = `0 0 10px ${color1}44`;
      }

      // 3. Ambient soft color glow
      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${auraPos.current.x}px, ${auraPos.current.y}px, 0) translate(-50%, -50%)`;
        const opacity = isMovingRef.current ? 0.18 : 0.08;
        auraRef.current.style.background = `radial-gradient(circle, hsla(${hue}, 90%, 60%, ${opacity}) 0%, hsla(${(hue + 45) % 360}, 85%, 55%, ${opacity * 0.4}) 45%, transparent 70%)`;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      cancelAnimationFrame(animId);
      if (moveTimeoutRef.current) clearTimeout(moveTimeoutRef.current);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-200 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Soft Ambient Colorful Aura */}
      <div
        ref={auraRef}
        className="pointer-events-none absolute left-0 top-0 h-36 w-36 rounded-full blur-xl will-change-transform"
      />

      {/* Sleek Trailing Ring (never balloons over text or distorts layout) */}
      <div
        ref={ringRef}
        className={`pointer-events-none absolute left-0 top-0 rounded-full border border-solid transition-[width,height,transform,opacity,background-color] duration-150 ease-out will-change-transform ${
          isClicking
            ? 'h-4 w-4 scale-75 bg-white/20 opacity-80'
            : isHovered
            ? 'h-7 w-7 scale-110 bg-cyan-400/10 opacity-90'
            : 'h-6 w-6 opacity-60'
        }`}
      />

      {/* Crisp Center Pointer Dot */}
      <div
        ref={dotRef}
        className={`pointer-events-none absolute left-0 top-0 rounded-full transition-[width,height,transform] duration-75 will-change-transform ${
          isClicking
            ? 'h-2 w-2 scale-90'
            : isHovered
            ? 'h-2.5 w-2.5 scale-110'
            : 'h-2 w-2'
        }`}
      />
    </div>
  );
}

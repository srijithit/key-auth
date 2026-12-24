import React, { useEffect, useRef } from 'react';

export default function SpotlightCursor({ radius = 240, brightness = 0.11, color = '245,245,245' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const mq =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(min-width: 1024px) and (pointer: fine) and (hover: hover)')
        : null;
    if (!mq || !mq.matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }

    function paint(x, y) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (x < -100 || y < -100) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, `rgba(${color},${brightness})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }

    function onMove(e) {
      paint(e.clientX, e.clientY);
    }

    function onLeave() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, [radius, brightness, color]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="xa-spotlight-canvas"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 90
      }}
    />
  );
}

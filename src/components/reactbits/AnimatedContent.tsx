import React, { useEffect, useState } from 'react';

interface AnimatedContentProps {
  children: React.ReactNode;
  distance?: number;
  durationMs?: number;
  delayMs?: number;
  className?: string;
}

/**
 * Inspirado en AnimatedContent de DavidHDev/react-bits.
 * Entrada suave con curva exponencial al montar o cambiar de estado.
 */
export function AnimatedContent({
  children,
  distance = 12,
  durationMs = 240,
  delayMs = 0,
  className = '',
}: AnimatedContentProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 16 + delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0px)' : `translateY(${distance}px)`,
        transition: `opacity ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      {children}
    </div>
  );
}

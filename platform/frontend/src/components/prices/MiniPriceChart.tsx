import { useEffect, useRef } from 'react';

type Props = {
  series: number[];
  compact?: boolean;
  className?: string;
};

export function MiniPriceChart({ series, compact = false, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || series.length < 2) return;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const parent = canvas.parentElement;
      const width = Math.max(Math.round(parent?.clientWidth ?? (compact ? 80 : 280)), compact ? 64 : 120);
      const height = Math.max(Math.round(parent?.clientHeight ?? (compact ? 32 : 96)), compact ? 28 : 72);
      const ratio = window.devicePixelRatio || 1;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const high = Math.max(...series);
      const low = Math.min(...series);
      const pad = (high - low) * 0.15 || 1;
      const yMin = low - pad;
      const yMax = high + pad;
      const yRange = yMax - yMin;
      const padX = compact ? 2 : 6;
      const padY = compact ? 2 : 4;
      const chartW = width - padX * 2;
      const chartH = height - padY * 2;
      const isUp = series[series.length - 1]! >= series[0]!;
      const color = isUp ? '#2DC870' : '#E04040';

      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = color;
      ctx.lineWidth = compact ? 1.25 : 1.75;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      series.forEach((v, i) => {
        const x = padX + (i / (series.length - 1)) * chartW;
        const y = padY + chartH - ((v - yMin) / yRange) * chartH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      if (!compact) {
        const lastX = padX + chartW;
        const lastY = padY + chartH - ((series[series.length - 1]! - yMin) / yRange) * chartH;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(lastX, lastY, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    return () => ro.disconnect();
  }, [series, compact]);

  return (
    <canvas
      ref={canvasRef}
      className={`mini-price-chart ${className}`.trim()}
      aria-hidden="true"
    />
  );
}

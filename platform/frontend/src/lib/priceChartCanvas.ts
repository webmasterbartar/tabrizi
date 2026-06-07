export type ModalChartStats = {
  high: number;
  low: number;
  avg: number;
  last: number;
  color: string;
  tooltipLeft: number;
  tooltipTop: number;
};

function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function chartSeedFromSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 1000;
}

export function buildScaledSeries(buyNum: number, seed: number): number[] {
  const out: number[] = [];
  const n = 24;
  for (let i = 0; i < n; i++) {
    const wave = Math.sin((i + seed * 0.01) * 0.85) * buyNum * 0.004;
    const drift = buyNum * (0.992 + (i / Math.max(n - 1, 1)) * 0.016);
    out.push(Math.round(drift + wave));
  }
  return out;
}

type ChartPoint = { x: number; y: number; value: number };

function drawSmoothPath(ctx: CanvasRenderingContext2D, points: ChartPoint[], closePath: boolean, padTop: number, chartH: number) {
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const point = points[i]!;
    const midX = (prev.x + point.x) / 2;
    ctx.bezierCurveTo(midX, prev.y, midX, point.y, point.x, point.y);
  }
  if (closePath) {
    const last = points[points.length - 1]!;
    ctx.lineTo(last.x, padTop + chartH);
    ctx.lineTo(points[0]!.x, padTop + chartH);
    ctx.closePath();
  }
}

export function drawModalPriceChart(
  canvas: HTMLCanvasElement,
  series: number[],
  viewport: HTMLElement,
): ModalChartStats {
  const ctx = canvas.getContext('2d');
  const width = Math.max(Math.round(viewport.clientWidth), 280);
  const height = Math.max(Math.round(viewport.clientHeight), 160);
  const ratio = window.devicePixelRatio || 1;

  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);

  const high = Math.max(...series);
  const low = Math.min(...series);
  const avg = Math.round(series.reduce((a, b) => a + b, 0) / series.length);
  const last = series[series.length - 1] ?? avg;
  const isUp = last >= (series[0] ?? last);
  const color = isUp ? '#2DC870' : '#E04040';

  if (!ctx || series.length < 2) {
    return {
      high,
      low,
      avg,
      last,
      color,
      tooltipLeft: 18,
      tooltipTop: 48,
    };
  }

  const pad = (high - low) * 0.12 || 1;
  const yMin = low - pad;
  const yMax = high + pad;
  const yRange = yMax - yMin;
  const padX = 12;
  const padTop = 10;
  const padBottom = 18;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const gridColor = readCssVar('--border', 'rgba(0,0,0,.08)');
  const mutedColor = readCssVar('--text-muted', '#888');
  const surfaceColor = readCssVar('--surface', '#fff');

  const points: ChartPoint[] = series.map((value, index) => ({
    x: padX + (index / (series.length - 1)) * chartW,
    y: padTop + chartH - ((value - yMin) / yRange) * chartH,
    value,
  }));

  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  for (const part of [0, 0.25, 0.5, 0.75, 1]) {
    const y = padTop + chartH * part;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + chartW, y);
    ctx.stroke();
  }
  for (const part of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const x = padX + chartW * part;
    ctx.beginPath();
    ctx.moveTo(x, padTop);
    ctx.lineTo(x, padTop + chartH);
    ctx.stroke();
  }

  const avgY = padTop + chartH - ((avg - yMin) / yRange) * chartH;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.25;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(padX, avgY);
  ctx.lineTo(padX + chartW, avgY);
  ctx.stroke();
  ctx.restore();

  const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
  gradient.addColorStop(0, isUp ? 'rgba(45,200,112,.30)' : 'rgba(217,75,75,.30)');
  gradient.addColorStop(0.58, isUp ? 'rgba(45,200,112,.09)' : 'rgba(217,75,75,.09)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  drawSmoothPath(ctx, points, true, padTop, chartH);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width >= 640 ? 1.25 : 1.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = isUp ? 'rgba(45,200,112,.22)' : 'rgba(217,75,75,.22)';
  ctx.shadowBlur = width >= 640 ? 3 : 7;
  drawSmoothPath(ctx, points, false, padTop, chartH);
  ctx.stroke();
  ctx.restore();

  const lastPoint = points[points.length - 1]!;
  ctx.strokeStyle = mutedColor;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(lastPoint.x, padTop);
  ctx.lineTo(lastPoint.x, padTop + chartH);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = surfaceColor;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(lastPoint.x, lastPoint.y, width >= 640 ? 3.6 : 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const chartBox = viewport.parentElement;
  const chartRect = chartBox?.getBoundingClientRect();
  const viewportRect = viewport.getBoundingClientRect();
  const offsetLeft = chartRect ? viewportRect.left - chartRect.left : 0;
  const offsetTop = chartRect ? viewportRect.top - chartRect.top : 0;
  const tooltipLeft = Math.max(8, Math.min((chartRect?.width ?? width) - 88, offsetLeft + lastPoint.x - 36));
  const tooltipTop = Math.max(34, Math.min((chartRect?.height ?? height) - 56, offsetTop + lastPoint.y - 44));

  return { high, low, avg, last, color, tooltipLeft, tooltipTop };
}

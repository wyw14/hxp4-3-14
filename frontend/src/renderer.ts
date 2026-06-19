import type {
  BackgroundStar,
  AnchorPoint,
  Connection,
  ScreenPoint,
  CurvePoint
} from './types';
import { rotatePoint } from './utils';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private width: number = 0;
  private height: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');
    this.ctx = ctx;
  }

  resize(width: number, height: number): void {
    const dpr = window.devicePixelRatio || 1;
    this.width = width;
    this.height = height;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getCenter(): ScreenPoint {
    return { x: this.width / 2, y: this.height / 2 };
  }

  private clear(): void {
    this.ctx.fillStyle = '#02030a';
    this.ctx.fillRect(0, 0, this.width, this.height);

    const gradient = this.ctx.createRadialGradient(
      this.width / 2, this.height / 2, 0,
      this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.7
    );
    gradient.addColorStop(0, 'rgba(10, 15, 40, 0.3)');
    gradient.addColorStop(1, 'rgba(0, 0, 10, 1)');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBackgroundStars(
    stars: BackgroundStar[],
    rotation: number,
    time: number
  ): void {
    const center = this.getCenter();

    for (const star of stars) {
      const rotated = rotatePoint(
        { x: star.x, y: star.y },
        { x: 0, y: 0 },
        rotation * star.z
      );

      const px = center.x + rotated.x * (0.3 + star.z * 0.8);
      const py = center.y + rotated.y * (0.3 + star.z * 0.8);

      if (px < -20 || px > this.width + 20 || py < -20 || py > this.height + 20) {
        continue;
      }

      const twinkle = Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
      const brightness = star.baseBrightness * (0.6 + 0.4 * twinkle);

      this.ctx.beginPath();
      this.ctx.arc(px, py, star.size, 0, Math.PI * 2);
      this.ctx.fillStyle = `${star.color}${this.alphaToHex(brightness)}`;
      this.ctx.fill();

      if (brightness > 0.5 && star.size > 1) {
        const glowR = star.size * 3;
        const glow = this.ctx.createRadialGradient(px, py, 0, px, py, glowR);
        glow.addColorStop(0, `${star.color}${this.alphaToHex(brightness * 0.3)}`);
        glow.addColorStop(1, `${star.color}00`);
        this.ctx.beginPath();
        this.ctx.arc(px, py, glowR, 0, Math.PI * 2);
        this.ctx.fillStyle = glow;
        this.ctx.fill();
      }
    }
  }

  drawLightPollution(
    time: number,
    config: { baseIntensity: number; variability: number; speed: number }
  ): void {
    const layers = 5;
    for (let i = 0; i < layers; i++) {
      const phase = time * config.speed * (0.5 + i * 0.2);
      const offsetX = Math.sin(phase + i * 1.7) * 150;
      const offsetY = Math.cos(phase * 0.7 + i * 2.3) * 120;
      const sizeW = 200 + Math.sin(phase * 1.3 + i) * 100;
      const sizeH = 180 + Math.cos(phase * 0.9 + i * 1.5) * 80;

      const cx = this.width * (0.2 + i * 0.18) + offsetX;
      const cy = this.height * (0.3 + (i % 2) * 0.4) + offsetY;

      const intensity = config.baseIntensity +
        Math.sin(time * config.speed * 2 + i * 0.8) * config.variability;

      const colors = [
        `rgba(100, 150, 255, ${intensity * 0.15})`,
        `rgba(180, 100, 255, ${intensity * 0.12})`,
        `rgba(255, 150, 200, ${intensity * 0.1})`
      ];

      const glow = this.ctx.createRadialGradient(
        cx, cy, 0,
        cx, cy, Math.max(sizeW, sizeH)
      );
      glow.addColorStop(0, colors[i % colors.length]);
      glow.addColorStop(0.5, `rgba(80, 100, 180, ${intensity * 0.06})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');

      this.ctx.fillStyle = glow;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  getAnchorScreenPos(anchor: AnchorPoint, rotation: number): ScreenPoint {
    const center = this.getCenter();
    const maxDim = Math.min(this.width, this.height) * 0.9;
    const relX = (anchor.x - 0.5) * maxDim;
    const relY = (anchor.y - 0.5) * maxDim;
    const rotated = rotatePoint({ x: relX, y: relY }, { x: 0, y: 0 }, rotation);
    return {
      x: center.x + rotated.x,
      y: center.y + rotated.y
    };
  }

  drawAnchorPoints(
    anchors: AnchorPoint[],
    rotation: number,
    time: number,
    showFreq: boolean,
    highlightedId: string | null,
    connectedIds: Set<string>
  ): void {
    for (const anchor of anchors) {
      const pos = this.getAnchorScreenPos(anchor, rotation);
      const twinkle = Math.sin(time * anchor.frequency * 0.8) * 0.3 + 0.7;
      const brightness = (anchor.baseBrightness ?? 0.7) * twinkle;
      const size = (anchor.size ?? 3) * (highlightedId === anchor.id ? 1.8 : 1);

      const isAnchor = anchor.id.startsWith('a') || anchor.id.startsWith('b') || anchor.id.startsWith('c');
      const baseColor = isAnchor ? { r: 200, g: 220, b: 255 } : { r: 180, g: 180, b: 200 };
      const isConnected = connectedIds.has(anchor.id);
      const connColor = isConnected ? { r: 255, g: 215, b: 100 } : baseColor;

      const glowR = size * 8;
      const glow = this.ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, glowR);
      glow.addColorStop(0, `rgba(${connColor.r}, ${connColor.g}, ${connColor.b}, ${brightness * 0.5})`);
      glow.addColorStop(0.4, `rgba(${connColor.r}, ${connColor.g}, ${connColor.b}, ${brightness * 0.15})`);
      glow.addColorStop(1, `rgba(${connColor.r}, ${connColor.g}, ${connColor.b}, 0)`);
      this.ctx.beginPath();
      this.ctx.arc(pos.x, pos.y, glowR, 0, Math.PI * 2);
      this.ctx.fillStyle = glow;
      this.ctx.fill();

      this.ctx.beginPath();
      this.ctx.arc(pos.x, pos.y, size, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(${connColor.r}, ${connColor.g}, ${connColor.b}, ${brightness})`;
      this.ctx.fill();

      this.ctx.beginPath();
      this.ctx.arc(pos.x, pos.y, size * 0.4, 0, Math.PI * 2);
      this.ctx.fillStyle = '#ffffff';
      this.ctx.fill();

      if (highlightedId === anchor.id) {
        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, size * 2.5, 0, Math.PI * 2);
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + Math.sin(time * 5) * 0.3})`;
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([4, 4]);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
      }

      if (showFreq && isAnchor) {
        this.ctx.font = '11px monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = `rgba(160, 196, 255, ${brightness * 0.9})`;
        this.ctx.fillText(`${anchor.frequency.toFixed(1)}Hz`, pos.x, pos.y - size - 10);
      }
    }
  }

  drawCurve(
    points: CurvePoint[],
    color: string,
    lineWidth: number = 3,
    opacity: number = 1,
    glow: boolean = true
  ): void {
    if (points.length < 2) return;

    if (glow) {
      for (let pass = 3; pass >= 1; pass--) {
        this.ctx.beginPath();
        this.ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          this.ctx.lineTo(points[i].x, points[i].y);
        }
        const alpha = opacity * (0.15 / pass);
        this.ctx.strokeStyle = color + this.alphaToHex(alpha);
        this.ctx.lineWidth = lineWidth + pass * 4;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.stroke();
      }
    }

    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    this.ctx.strokeStyle = color + this.alphaToHex(opacity);
    this.ctx.lineWidth = lineWidth;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.stroke();
  }

  drawConnections(connections: Connection[], time: number): void {
    for (const conn of connections) {
      const pulse = 0.7 + Math.sin(time * 2) * 0.3;
      const opacity = conn.opacity * pulse;

      if (conn.valid) {
        this.drawCurve(conn.curve, '#ffd700', 3, opacity, true);

        for (const pt of conn.curve) {
          if (Math.random() < 0.02) {
            const r = 2 + Math.random() * 3;
            this.ctx.beginPath();
            this.ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(255, 230, 150, ${opacity * 0.6})`;
            this.ctx.fill();
          }
        }
      } else {
        this.drawCurve(conn.curve, '#ff6b6b', 2, opacity * 0.6, false);
      }
    }
  }

  drawCurrentPath(
    points: CurvePoint[],
    startAnchor: AnchorPoint | null,
    currentPos: ScreenPoint,
    time: number,
    rotation: number
  ): void {
    if (!startAnchor) return;

    const startPos = this.getAnchorScreenPos(startAnchor, rotation);
    const fullPath: CurvePoint[] = [{ x: startPos.x, y: startPos.y }, ...points, currentPos];

    const wave = Math.sin(time * 8) * 0.2 + 0.8;
    this.drawCurve(fullPath, '#a0c4ff', 2.5, wave, true);
  }

  drawCreatureOutline(
    anchors: AnchorPoint[],
    edges: { from: string; to: string }[],
    connections: Connection[],
    rotation: number,
    progress: number
  ): void {
    const connectedEdges = new Set(
      connections.filter(c => c.valid).map(c => `${c.from}-${c.to}`)
    );

    let drawCount = 0;
    const totalToDraw = Math.floor(edges.length * progress);

    for (const edge of edges) {
      const edgeKey = `${edge.from}-${edge.to}`;
      const edgeKeyRev = `${edge.to}-${edge.from}`;
      const isConnected = connectedEdges.has(edgeKey) || connectedEdges.has(edgeKeyRev);

      if (!isConnected && drawCount >= totalToDraw) continue;
      drawCount++;

      const from = anchors.find(a => a.id === edge.from);
      const to = anchors.find(a => a.id === edge.to);
      if (!from || !to) continue;

      const fromPos = this.getAnchorScreenPos(from, rotation);
      const toPos = this.getAnchorScreenPos(to, rotation);

      if (progress >= 0.99) {
        const glow = this.ctx.createRadialGradient(
          (fromPos.x + toPos.x) / 2, (fromPos.y + toPos.y) / 2, 0,
          (fromPos.x + toPos.x) / 2, (fromPos.y + toPos.y) / 2, 120
        );
        glow.addColorStop(0, 'rgba(255, 200, 100, 0.15)');
        glow.addColorStop(1, 'rgba(255, 200, 100, 0)');
        this.ctx.fillStyle = glow;
        this.ctx.fillRect(0, 0, this.width, this.height);
      }
    }
  }

  drawCompletionEffect(time: number, progress: number): void {
    if (progress < 1) return;

    const center = this.getCenter();
    const pulse = Math.sin(time * 3) * 0.1 + 0.9;
    const maxR = Math.max(this.width, this.height) * 0.8;

    for (let i = 0; i < 3; i++) {
      const r = (maxR * 0.3 + i * maxR * 0.2) * pulse;
      const alpha = (0.15 - i * 0.04) * (Math.sin(time * 2 + i) * 0.3 + 0.7);

      const ring = this.ctx.createRadialGradient(center.x, center.y, r * 0.8, center.x, center.y, r);
      ring.addColorStop(0, `rgba(255, 215, 0, 0)`);
      ring.addColorStop(0.7, `rgba(255, 200, 100, ${alpha})`);
      ring.addColorStop(1, `rgba(255, 180, 50, 0)`);

      this.ctx.beginPath();
      this.ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      this.ctx.fillStyle = ring;
      this.ctx.fill();
    }

    for (let i = 0; i < 50; i++) {
      const angle = (i / 50) * Math.PI * 2 + time;
      const dist = 100 + Math.sin(time * 2 + i) * 50 + i * 5;
      const x = center.x + Math.cos(angle) * dist;
      const y = center.y + Math.sin(angle) * dist;
      const size = 1 + Math.sin(time * 4 + i * 0.5) * 1.5;

      this.ctx.beginPath();
      this.ctx.arc(x, y, size, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 230, 150, ${0.5 + Math.sin(time * 3 + i) * 0.3})`;
      this.ctx.fill();
    }
  }

  beginFrame(): void {
    this.clear();
  }

  private alphaToHex(alpha: number): string {
    const clamped = Math.max(0, Math.min(1, alpha));
    const hex = Math.round(clamped * 255).toString(16).padStart(2, '0');
    return hex;
  }
}

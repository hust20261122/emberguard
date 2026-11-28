import { pointSegDist2 } from '../util.js';

// Chaikin 平滑：把折线变成圆滑的曲线道路
export function chaikin(points, iterations = 3) {
  let pts = points.map((p) => [p[0], p[1]]);
  for (let it = 0; it < iterations; it++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      out.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25]);
      out.push([x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

export class Path {
  constructor(controlPoints) {
    this.control = controlPoints;
    this.pts = chaikin(controlPoints, 4);
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) {
      const [ax, ay] = this.pts[i - 1];
      const [bx, by] = this.pts[i];
      this.cum.push(this.cum[i - 1] + Math.hypot(bx - ax, by - ay));
    }
    this.length = this.cum[this.cum.length - 1];
  }

  // 返回距离 d 处的坐标与法线
  at(d, out = {}) {
    const pts = this.pts, cum = this.cum;
    if (d <= 0) d = 0;
    if (d >= this.length) d = this.length - 0.001;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const [ax, ay] = pts[lo];
    const [bx, by] = pts[lo + 1];
    const seg = cum[lo + 1] - cum[lo] || 1;
    const t = (d - cum[lo]) / seg;
    const dx = (bx - ax) / seg, dy = (by - ay) / seg;
    out.x = ax + (bx - ax) * t;
    out.y = ay + (by - ay) * t;
    out.dx = dx;
    out.dy = dy;
    out.nx = -dy;
    out.ny = dx;
    return out;
  }

  distTo(x, y) {
    let best = Infinity;
    const pts = this.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = pointSegDist2(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  // 在半径 r 内的路径长度（用于评估建塔位覆盖率）
  coverage(x, y, r) {
    let total = 0;
    const step = 8;
    const p = {};
    for (let d = 0; d < this.length; d += step) {
      this.at(d, p);
      if ((p.x - x) ** 2 + (p.y - y) ** 2 <= r * r) total += step;
    }
    return total;
  }
}

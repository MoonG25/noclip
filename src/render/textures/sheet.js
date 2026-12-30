// 텍스처 한 장을 그리는 종이. 캔버스 2D 의 반복되는 동작(채우기, 그라디언트, 얼룩, 잡티)을 묶어 둔다.
import { RNG } from '../../core/rng.js';
import { TAU } from '../../core/math.js';

export const KO_FONT = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

function withStops(gradient, stops) {
  for (const [t, color] of stops) gradient.addColorStop(t, color);
  return gradient;
}

const value = (v, rng) => (typeof v === 'function' ? v(rng) : v);

export class Sheet {
  constructor(w, h, fill, seed = 0) {
    this.w = w;
    this.h = h;
    this.rng = new RNG(seed);
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    // 마지막에 픽셀을 읽어 잡티를 입히므로 처음부터 CPU 캔버스로 만든다
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (fill) this.rect(fill, 0, 0, w, h);
  }

  // ---------- 기본 도형 ----------
  rect(style, x, y, w, h) {
    this.ctx.fillStyle = style;
    this.ctx.fillRect(x, y, w, h);
  }

  outline(style, width, x, y, w, h) {
    this.ctx.strokeStyle = style;
    this.ctx.lineWidth = width;
    this.ctx.strokeRect(x, y, w, h);
  }

  // draw 가 그린 경로를 채운다 / 긋는다
  fill(style, draw) {
    this.ctx.fillStyle = style;
    this.ctx.beginPath();
    draw(this.ctx);
    this.ctx.fill();
  }

  stroke(style, width, draw) {
    this.ctx.strokeStyle = style;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    draw(this.ctx);
    this.ctx.stroke();
  }

  polygon(style, points) {
    this.fill(style, (c) => {
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
    });
  }

  line(style, width, points) {
    this.stroke(style, width, (c) => {
      for (const [x, y] of points) c.lineTo(x, y);
    });
  }

  ellipse(style, x, y, rx, ry, rotation = 0) {
    this.fill(style, (c) => c.ellipse(x, y, rx, ry, rotation, 0, TAU));
  }

  disc(style, x, y, r) {
    this.fill(style, (c) => c.arc(x, y, r, 0, TAU));
  }

  text(string, x, y, font, style, align = 'start', baseline = 'alphabetic') {
    Object.assign(this.ctx, { font, fillStyle: style, textAlign: align, textBaseline: baseline });
    this.ctx.fillText(string, x, y);
  }

  // 원점을 옮기고 돌린 채로 그린다
  at(x, y, angle, draw) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(angle);
    draw(this.ctx);
    this.ctx.restore();
  }

  // draw 가 만든 경로 안에만 그린다
  clip(path, draw) {
    this.ctx.save();
    this.ctx.beginPath();
    path(this.ctx);
    this.ctx.clip();
    draw(this.ctx);
    this.ctx.restore();
  }

  // ---------- 그라디언트 ----------
  // stops: [[위치, 색], ...]
  linearGradient(stops, [x0, y0, x1, y1]) {
    return withStops(this.ctx.createLinearGradient(x0, y0, x1, y1), stops);
  }

  radialGradient(stops, x0, y0, r0, x1, y1, r1) {
    return withStops(this.ctx.createRadialGradient(x0, y0, r0, x1, y1, r1), stops);
  }

  linear(stops, line, x = 0, y = 0, w = this.w, h = this.h) {
    this.rect(this.linearGradient(stops, line), x, y, w, h);
  }

  // half 를 주면 중심에서 그만큼만, 아니면 종이 전체를 칠한다
  radial(stops, x, y, r0, r1, half = null) {
    const g = this.radialGradient(stops, x, y, r0, x, y, r1);
    if (half === null) this.rect(g, 0, 0, this.w, this.h);
    else this.rect(g, x - half, y - half, half * 2, half * 2);
  }

  // ---------- 무작위 질감 ----------
  // 잔점. style·w 에 함수를 주면 점마다 난수로 정한다
  speckle(count, style, w, h = w, [ax, ay, aw, ah] = [0, 0, this.w, this.h]) {
    const { ctx, rng } = this;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = value(style, rng);
      const x = ax + rng.next() * aw;
      const y = ay + rng.next() * ah;
      ctx.fillRect(x, y, value(w, rng), h);
    }
  }

  // 얼룩: 반투명 원을 여러 개 겹쳐 불규칙한 모양을 만든다. 이어 붙여도 끊기지 않게 반대편에도 그린다
  stains(count, color, maxR, alpha) {
    const { rng, w, h } = this;
    const stops = [
      [0, `rgba(${color},${alpha})`],
      [1, `rgba(${color},0)`],
    ];
    for (let i = 0; i < count; i++) {
      const x = rng.next() * w;
      const y = rng.next() * h;
      const r = maxR * (0.3 + rng.next() * 0.7);
      for (let j = 0; j < 6; j++) {
        const ox = x + (rng.next() - 0.5) * r;
        const oy = y + (rng.next() - 0.5) * r;
        const rr = r * (0.3 + rng.next() * 0.6);
        for (let kx = -1; kx <= 1; kx++) {
          const cx = ox + kx * w;
          if (cx + rr <= 0 || cx - rr >= w) continue;
          for (let ky = -1; ky <= 1; ky++) {
            const cy = oy + ky * h;
            if (cy + rr > 0 && cy - rr < h) this.radial(stops, cx, cy, 0, rr, rr);
          }
        }
      }
    }
  }

  // 필름 입자처럼 고른 잡티
  grain(amount) {
    const { ctx, rng, w, h } = this;
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng.next() - 0.5) * amount;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }

  // 나뭇결. vertical 이면 세로로 흐른다
  woodGrain(count, dark, light, alpha, vertical = false) {
    const { rng } = this;
    const [along, across] = vertical ? [this.h, this.w] : [this.w, this.h];
    const [near, far] = vertical ? [170, 340] : [80, 170];
    for (let i = 0; i < count; i++) {
      const style = `rgba(${rng.next() > 0.5 ? dark : light},${alpha})`;
      const width = 1 + rng.next() * 2;
      const p = rng.next() * across;
      const p1 = p + (rng.next() - 0.5) * 12;
      const p2 = p + (rng.next() - 0.5) * 12;
      this.stroke(style, width, (c) => {
        if (vertical) {
          c.moveTo(p, 0);
          c.bezierCurveTo(p1, near, p2, far, p, along);
        } else {
          c.moveTo(0, p);
          c.bezierCurveTo(near, p1, far, p2, along, p);
        }
      });
    }
  }

  // 머리카락 가닥. sway: [휘는 폭, 휘는 지점, 끝 폭, 끝 지점]
  strands(count, [ax, ay, aw, ah], alpha, thickness, sway, rng = this.rng) {
    for (let i = 0; i < count; i++) {
      const style = rng.next() > 0.5 ? `rgba(140,70,35,${alpha})` : `rgba(25,10,5,${alpha})`;
      const width = 1 + rng.next() * thickness;
      const x = ax + rng.next() * aw;
      const y = ay + rng.next() * ah;
      this.stroke(style, width, (c) => {
        c.moveTo(x, y);
        c.quadraticCurveTo(x + (rng.next() - 0.5) * sway[0], y + sway[1], x + (rng.next() - 0.5) * sway[2], y + sway[3]);
      });
    }
  }

  // 비치는 핏줄
  veins(count, [ax, ay, aw, ah], style, wander, rng = this.rng) {
    for (let i = 0; i < count; i++) {
      const color = value(style, rng);
      let x = ax + rng.next() * aw;
      let y = ay + rng.next() * ah;
      this.stroke(color, 1.2, (c) => {
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (rng.next() - 0.5) * wander;
          y += (rng.next() - 0.5) * wander;
          c.lineTo(x, y);
        }
      });
    }
  }

  // 가장자리가 들쭉날쭉한 타원 (찢어진 눈과 입)
  jagged(style, x, y, rx, ry, points, amount, rng) {
    this.fill(style, (c) => {
      for (let k = 0; k <= points; k++) {
        const a = (k / points) * TAU;
        const j = 1 + (rng.next() - 0.5) * amount;
        c.lineTo(x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j);
      }
    });
  }

  // 픽셀마다 [r, g, b] 를 계산해 채운다
  pixels(shade) {
    const img = this.ctx.createImageData(this.w, this.h);
    const rgb = [0, 0, 0];
    for (let y = 0, k = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++, k += 4) {
        shade(x, y, rgb);
        img.data[k] = Math.round(rgb[0]);
        img.data[k + 1] = Math.round(rgb[1]);
        img.data[k + 2] = Math.round(rgb[2]);
        img.data[k + 3] = 255;
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }
}

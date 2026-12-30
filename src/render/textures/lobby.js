// LEVEL 0 · 로비: 노란 벽지와 장판, 흡음 타일 천장, 형광등 패널
export const lobby = {
  wallpaper: {
    size: [512, 512],
    fill: '#c4ad5a',
    seed: 1996,
    draw(s) {
      // 세로 줄무늬
      for (let x = 0; x < 512; x += 64) {
        s.rect('rgba(120,96,30,0.22)', x, 0, 10, 512);
        s.rect('rgba(255,240,170,0.18)', x + 12, 0, 3, 512);
      }
      // 줄 사이 다이아몬드 무늬
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          const x = i * 64 + 40;
          const y = j * 64 + (i % 2) * 32 + 16;
          s.polygon('rgba(110,90,30,0.16)', [[x, y - 9], [x + 6, y], [x, y + 9], [x - 6, y]]);
        }
      }
      s.stains(5, '110,85,25', 90, 0.07);
      s.stains(3, '80,70,30', 50, 0.09);
      s.grain(18);
    },
  },

  // 노란 장판: 얼룩 없이 고른 색, 아주 고운 표면 결, 장판 이음매만 희미하게 (2m 한 장)
  vinyl: {
    size: [512, 512],
    fill: '#d6b55a',
    seed: 0x8c5c1094,
    draw(s) {
      // 한지처럼 고운 결 (거의 보이지 않을 정도)
      const fibre = (r) => (r.next() > 0.5 ? 'rgba(240,215,130,0.12)' : 'rgba(150,120,50,0.1)');
      s.speckle(9000, fibre, (r) => 1 + r.next() * 4, 1);
      s.grain(6);
      // 장판 이음매
      s.rect('rgba(120,95,40,0.35)', 0, 0, 2, 512);
      s.rect('rgba(255,240,190,0.25)', 2, 0, 1, 512);
    },
  },

  ceiling: {
    size: [512, 512],
    fill: '#d9d3bc',
    seed: 0x760e45b4,
    draw(s) {
      // 흡음 타일 구멍
      s.speckle(5000, (r) => `rgba(90,85,70,${0.15 + r.next() * 0.3})`, 1.5, 1.5);
      s.stains(3, '140,110,50', 70, 0.18);
      // 타일 격자 (2x2 = 1.2m)
      for (let i = 0; i <= 2; i++) {
        s.rect('#8e887a', i * 256 - 3, 0, 6, 512);
        s.rect('#8e887a', 0, i * 256 - 3, 512, 6);
      }
      s.grain(14);
    },
  },

  panel: {
    size: [256, 128],
    fill: '#ffffff',
    seed: 0xe7073477,
    clamp: true,
    draw(s) {
      // 프리즘 확산판 격자
      for (let x = 0; x < 256; x += 8) s.line('rgba(200,200,190,0.6)', 1, [[x, 0], [x, 128]]);
      for (let y = 0; y < 128; y += 8) s.line('rgba(200,200,190,0.6)', 1, [[0, y], [256, y]]);
      // 안에 죽은 벌레 몇 마리
      s.speckle(4, 'rgba(40,30,20,0.5)', 3, 2, [20, 20, 216, 88]);
      s.outline('#777', 10, 0, 0, 256, 128);
    },
  },
};

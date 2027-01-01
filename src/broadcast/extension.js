// 주조정실 뒤의 한 바퀴. 녹색 선은 어느 쪽으로 갈라져도 비상구로 이어진다.
export function extension(plan, tools) {
  const { box, rod, wire, label, shadow, halo, basic, screen, lamp, light } = tools;
  const ink = 0x11161a,
    steel = 0x5d676b,
    ivory = 0xd5ccaf,
    exit = basic(0x84f6be),
    hot = basic(0xff4f32);
  const X = plan.X,
    pi = Math.PI;
  box(47.5, -0.1, 30.5, 47, 0.2, 60, 'tile');
  box(47.5, 6, 30.5, 47, 0.2, 60, ink);
  // 릴 보관실, 철제 테이프 통, 유리가 달린 녹음실과 텅 빈 저녁 뉴스 데스크.
  for (const { kind: k, x, z, w, d, h } of plan.boxes) {
    if (k === 'reel') {
      box(x, h / 2, z, w, h, d, 'iron');
      for (const u of [-1, 1]) {
        const face = z + u * (d / 2 + 0.015);
        for (let i = 0; i < 6; i++) {
          box(x, 0.3 + i * 0.58, face, w, 0.042, 0.08, steel);
          for (let j = 0; j < Math.floor(w / 0.34); j++) {
            const a = x - w / 2 + 0.18 + 0.34 * j;
            const color = [0x20282e, 0x714738, 0x55584f, 0x313637][(j * 3 + i) % 4];
            box(a, 0.57 + i * 0.58, face, 0.308, 0.49, 0.052, color);
            box(a, 0.66 + i * 0.58, face + 0.034 * u, 0.209, 0.087, 0.018, (i + j) % 13 === 0 ? exit : ivory);
          }
        }
        label(
          x,
          h - 0.43,
          face + 0.054 * u,
          Math.min(w - 0.1, 2.66),
          0.41,
          '자료 보관   /   ' + x,
          '#2c2420',
          '#ecd5b9',
          u > 0 ? 0 : pi,
        );
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          box(x + s * w * 0.5, 1.1 + 0.38 * i, z, 0.074, 0.12, d + 0.02, i === 1 ? ink : 0x996431);
    }
    if (k === 'news') {
      box(x, 0.44, z, w, 0.88, d, 'wood');
      box(x, 0.9, z, w + 0.1, 0.15, d + 0.12, ink);
      box(x, 1.92, z, w - 0.32, 2, 0.14, 'foam');
      for (const s of [-1, 1]) {
        const y = s === 1 ? 0 : pi;
        label(
          x,
          1.97,
          z + 0.081 * s,
          6.5,
          1.64,
          'NBS    /    03 : 14\n심 야    뉴 스',
          '#112132',
          '#fae8b6',
          y,
        );
        for (const u of [-4.3, 4.3]) screen(x + u, 1.62, z + s * 1.48, 1.38, 'program', y);
        box(x, 0.59, z + s * (d / 2 + 0.03), w, 0.07, 0.04, hot);
        for (const t of [-1, 1]) {
          rod([x + t * 2, 0.98, z + s * 1.18], [x + t * 2.15, 1.37, z + s * 0.52], 0.028, ink);
          rod([x + t * 2.15, 1.37, z + s * 0.52], [x + t * 2.2, 1.405, z + s * 0.41], 0.058, ink);
          box(x + t * 2.69, 0.993, z + s * 0.79, 0.6, 0.03, 0.46, ivory).rotation.y = t * 0.21;
        }
      }
      for (const i of [-4, -1, 2, 5]) {
        rod([x + i, 5.9, z], [x + i, 4.21, z], 0.04, steel);
        rod([x + i, 4.4, z], [x + i, 4.02, z], 0.33, ink);
        rod([x + i, 4.03, z], [x + i, 4, z], 0.24, hot);
        halo(x + i, 4, z, 1.3, 0xff5234, 0.23);
      }
      label(x, 3.55, z, 4.3, 0.58, '●  ON AIR', '#8b1a0f', '#ffe2ba');
      light(x, 3.54, z, 0xff5522, 36, 10);
    }
    if (k === 'booth') {
      box(x, h / 2, z, w, h, d, 'wood');
      for (const s of [-1, 1]) {
        box(x + s * w * 0.5, 1.91, z, 0.07, 1.75, d - 0.24, ink);
        box(x + s * (w * 0.5 + 0.05), 1.91, z, 0.032, 1.57, d - 0.42, 0x22363c);
        for (let i = -1; i <= 1; i++)
          box(x + s * (w * 0.5 + 0.08), 1.91, z + i * 0.78, 0.025, 1.65, 0.05, steel);
        box(x + s * w * 0.5, 2.99, z, 0.14, 0.073, 1.22, hot);
        label(
          x + s * (w / 2 + 0.08),
          3.29,
          z,
          1.67,
          0.33,
          '녹음 중   /   0' + (x === 39 ? 2 : x === 50 ? 3 : 1),
          '#481b19',
          '#ffc596',
          (s * pi) / 2,
        );
        box(x, h / 2, z + s * d * 0.5, w - 0.15, h, 0.053, 'foam');
        for (let y = 0; y < 9; y++)
          box(x, 1 + y * 0.19, z + s * (d * 0.5 + 0.05), w - 0.54, 0.053, 0.073, ink);
      }
    }
  }
  // 케이블 사다리와 유도등. 보이는 기계는 통로에 튀어나오지 않는다.
  for (const z of [3.4, 9.6, 15.7, 25.6, 31.1, 37.85, 44]) {
    for (const s of [-1, 1]) box(45, 4.95, z + s * 0.4, 41, 0.133, 0.091, steel);
    for (let i = 25; i < 66; i += 1.4) box(i, 4.96, z, 0.049, 0.06, 0.86, steel);
    for (let i = 25; i < 65; i += 10) {
      wire(
        [
          [i, 5, z],
          [i + 3, 4.47, z + 0.17],
          [i + 6, 4.39, z],
          [i + 10, 5, z],
        ],
        0.041,
        ink,
      );
      lamp(i + 2, z, z === 3.4 || z === 25.6 || z === 37.85, 4.12);
    }
  }
  lamp(21, 3, true, 3.72);
  for (const [x, z] of [
    [60, 6],
    [63, 20],
    [32, 22],
    [32, 33],
    [63, 38],
    [69, 38],
    [68.5, 44],
    [68.5, 50],
    [32.5, 50],
    [32.5, 57],
    [68.5, 57],
  ])
    lamp(x, z, false, 3.74);
  for (const x of [38, 49, 60]) {
    for (const z of [47.7, 51.3]) lamp(x, z, true, 3.92);
    lamp(x, 56.5, false, 4.1);
  }
  // 바닥 화살표는 이동 벡터로 그린다.
  function stripe(row) {
    for (let i = 1; i < row.length; i++) {
      const [ax, az] = row[i - 1],
        [x, z] = row[i];
      const dist = Math.hypot(x - ax, z - az),
        r = Math.atan2(x - ax, z - az);
      box((ax + x) / 2, 0.012, (az + z) / 2, 0.058, 0.012, dist, 0x328169).rotation.y = r;
      const count = Math.max(1, Math.floor(dist / 3.1));
      for (let j = 0; j < count; j++) {
        const f = (j + 0.48) / count;
        for (const s of [-1, 1]) {
          const a = ax + (x - ax) * f + s * Math.cos(r) * 0.155,
            b = az + (z - az) * f - s * Math.sin(r) * 0.155;
          box(a, 0.024, b, 0.081, 0.01, 0.43, exit).rotation.y = r - s * 0.81;
        }
      }
    }
  }
  stripe(plan.spine.map(({ x, z }) => [x, z]));
  stripe([[68.5, 47.7], [32.5, 47.7], [32.5, 51.3]]);
  stripe([
    [X(4.8), 21],
    [X(4.8), 8],
    [X(10.45), 8],
  ]);
  stripe([
    [26, 9],
    [55, 9],
    [55, 4],
  ]);
  stripe([
    [60, 25],
    [39, 25],
    [39, 22],
  ]);
  stripe([
    [33, 31],
    [55, 31],
    [63, 33],
    [63, 37],
  ]);
  function sign(x, z, angle, msg) {
    box(x, 3.18, z, 2.67, 0.63, 0.145, ink).rotation.y = angle;
    label(
      x + 0.08 * Math.sin(angle),
      3.18,
      z + 0.08 * Math.cos(angle),
      2.58,
      0.55,
      msg,
      '#064738',
      '#d6ffdf',
      angle,
    );
    for (const i of [-1, 1]) {
      const a = x + Math.cos(angle) * i,
        b = z - Math.sin(angle) * i;
      rod([a, 3.48, b], [a, 5.95, b], 0.026, steel);
    }
  }
  sign(X(10), 2, 0, '비상구    →');
  sign(25, 3, -pi / 2, '↑   EXIT    /    중계동');
  sign(59, 4, -pi / 2, '뉴스실    →');
  sign(62, 22, pi, '비상구    →');
  sign(39, 15, pi / 2, '←    녹음실');
  sign(32, 35, pi, '←    비상구');
  sign(56, 37.8, -pi / 2, '↙   EXIT   ↘');
  sign(69, 38, -pi / 2, '자료 반납실   →');
  sign(68.5, 51.9, pi, '비상구   →');
  sign(32, 49.5, pi / 2, '←   반출구');
  sign(32.5, 58.9, pi, '←   비상구');
  sign(66, 57, -pi / 2, '↑   비 상 구');
  light(68, 2.8, 57, 0x64ffb9, 27, 7);
  for (const z of [55, 59]) box(66, 1.6, z, 0.26, 3.2, 0.2, exit);
  label(70.8, 1.7, 57, 2.51, 0.63, '외 부    /    EXIT', '#124937', '#d8ffe1', -pi / 2);
  // 대형 브라운관 리턴. 코너에 닿기 전 채널과 7초 전 피사체가 함께 보인다.
  for (const [x, z, yaw, w] of [
    [65.79, 4.45, -pi / 2, 5.45],
    [62, 28.78, pi, 5.25],
    [24.23, 21.4, pi / 2, 5.27],
    [32, 45.77, pi, 5.78],
    [59, 36.32, pi, 3.18],
    [70.77, 38.5, -pi / 2, 3.18],
    [29.23, 49.5, pi / 2, 4.65],
    [51.4, 58.4, -pi / 2, 2.46],
  ]) {
    const y = w * 0.375 + 0.36,
      u = Math.sin(yaw),
      v = Math.cos(yaw);
    box(x, y, z, w + 0.21, w * 0.75 + 0.21, 0.065, ink).rotation.y = yaw;
    tools.feeds.add('program', x + u * 0.044, y, z + v * 0.044, w, yaw);
    label(
      x + u * 0.04,
      y + w * 0.375 + 0.29,
      z + v * 0.04,
      w,
      0.42,
      '●    ON AIR       /       7초 지연',
      '#601b11',
      '#ffe6c8',
      yaw,
    );
    light(x + u * 1.24, 2.57, z + v * 1.24, 0x62c5ff, 11, 7);
    halo(x + u * 0.6, y, z + v * 0.6, w * 1.15, 0x88c9ff, 0.11);
  }
  // 좁은 복도에서는 통로 바깥에 붙인 벽면 조명으로 거리를 읽는다.
  for (const [z, x0, x1, s] of [
    [1, 24, 63, 1],
    [12, 26, 55, -1],
    [12, 27, 54, 1],
    [29, 36, 64, -1],
    [46, 26, 64, -1],
    [46, 31, 66, 1],
    [53, 37, 66, -1],
    [60, 31, 50, -1],
  ]) {
    for (let x = x0; x < x1; x += 5) {
      box(x, 2.53, z + s * 0.19, 0.16, 5, 0.1, steel);
      box(x, 2.35, z + s * 0.27, 0.084, 1.42, 0.082, s > 0 ? exit : hot);
      halo(x, 2.35, z + s * 0.35, 0.98, s > 0 ? 0x8deaff : 0xff6134, 0.19);
      for (let i = 0; i < 4; i++) box(x + 0.93, 1.51 + i * 0.114, z + s * 0.21, 1.43, 0.06, 0.08, ink);
    }
  }
  for (const [x, z, yaw] of [
    [29, plan.seam, -pi / 2],
    [43, plan.seam, -pi / 2],
  ]) {
    const y = 2.04;
    screen(x, y, z, 1.82, 'program', yaw);
    rod([x, y + 0.72, z], [x, 5.95, z], 0.054, steel);
    light(x + Math.sin(yaw), 2.44, z + Math.cos(yaw), 0x92dfff, 4, 5);
  }
}

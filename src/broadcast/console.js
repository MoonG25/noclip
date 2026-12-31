import { makeScore, width, Phase } from './score.js';
import { distance } from './plan.js';
import { ticks } from './link.js';

const arrows = ['↑', '→', '↓', '←'];
const dirs = ['KeyW', 'KeyD', 'KeyS', 'KeyA', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const title = ['원 신호', '반대 방향', '시계 90°', '반시계 90°'];
const cell = (text, styles = '') => '<b class="' + styles + '">' + text + '</b>';
const row = (text, style = '') => '<div class="rail ' + style + '">' + text + '</div>';
const legend = (text) => '<p>' + text + '</p>';
const here = (on) => (on ? ' focus' : '');

function diagram(p) {
  const leads = ['M20 20V0', 'M20 20H40', 'M20 20V40', 'M20 20H0'];
  return (
    [0, 6, 12, 18]
      .map((start) => {
        const socket = start === 0 ? 'A' : start === 18 ? 'B' : '';
        const track = start === 0 ? 'a' : 'b';
        return row(
          cell(socket, socket ? track : 'off') +
            p.tiles
              .slice(start, start + 6)
              .map((m, j) => {
                const k = start + j;
                return cell(
                  '<svg viewBox="0 0 40 40"><path d="' +
                    leads.filter((_, i) => m & (1 << i)).join('') +
                    '"/><circle cx="20" cy="20" r="4"/></svg>',
                  ['', 'a', 'b'][p.power[k]] + here(k === p.cursor),
                );
              })
              .join('') +
            cell(socket, socket && p.done[start ? 1 : 0] ? track : 'off'),
          'patch',
        );
      })
      .join('') +
    legend('같은 글자끼리 이어 모든 칸에 불을 켜라.') +
    'WASD  이동　　 E  시계 방향 회전'
  );
}
function monitor(t) {
  const i = Math.max(0, t.index),
    r = Math.floor(i / width),
    j = i % width;
  let out = '';
  for (let k = 0; k < 4; k++) {
    out += row(
      '<span>' +
        title[k] +
        '</span>' +
        t.tape
          .slice(k * width, k * width + width)
          .map((d, n) => {
            const a = k * width + n;
            return cell(
              arrows[d] ?? (k === 0 ? arrows[t.script[n]] : '·'),
              (d === null ? '' : t.valid(a) ? 'a' : 'bad') + here(a === t.index),
            );
          })
          .join(''),
      'take',
    );
  }
  const meter = '<div class="meter"><i style="width:' + Math.round((t.live ? t.fill || 0 : 0) * 100) + '%"></i></div>';
  if (t.index < 0)
    return (
      out +
      meter +
      legend('첫 줄은 그대로, 다음 줄은 바로 윗줄을 돌려 입력한다. 한 칸에 한 방향. 놓친 칸은 나중에 고칠 수 있다.') +
      'E  녹음 시작　　 WASD  또는  방향키'
    );
  const ref = t.reference(i);
  return (
    out +
    meter +
    legend(
      (t.repair ? '오류 수정 · 시간 제한 없음' : r ? (t.returns[i] != null ? '−7초 수신' : '−7초 예고') : '입력') +
        '　' +
        arrows[ref] +
        '　/　' +
        title[r] +
        '　·　' +
        (j + 1) +
        '번',
    ) +
    'W ↑　D →　S ↓　A ←　　 ' +
    (t.live ? '같은 칸에서 수정 가능' : '틀린 칸만 재입력')
  );
}
function slate(s) {
  const col = s.reverse ? 4 - s.input.length : s.input.length;
  const line = (f) =>
    row(
      s.pairs
        .map((pair, k) => cell(f(pair, k), here(k === col) + (s.input[s.reverse ? 4 - k : k] ? ' a' : '')))
        .join(''),
      'attendance',
    );
  return (
    line((p) => p[0]) +
    line((p) => p[1]) +
    (s.extra ? line((_, k) => s.extra[k][0]) + line((_, k) => s.extra[k][1]) : '') +
    line((_, k) => s.input[s.reverse ? 4 - k : k] || '–') +
    legend(
      (s.extra ? '넷이 들린다. 세로로 두 번 나온 번호를 넣어라.<br>' : '세로로 1 · 2 · 3 중 빠진 번호를 넣어라.<br>') +
        (s.reverse ? '← 역재생　오른쪽부터 왼쪽으로' : '→ 정재생　왼쪽부터 오른쪽으로'),
    ) +
    'A  1번　　 S  2번　　 D  3번'
  );
}
function phase(p) {
  const affected = p.linked(p.cursor);
  return (
    [0, 1, 2, 3]
      .map((k) =>
        row(
          '<span>MIC　0' +
            (k + 1) +
            '</span>' +
            p.noise
              .slice(k * 5, k * 5 + 5)
              .map((on, n) => {
                const i = k * 5 + n;
                return cell(
                  on ? '▂▆▃' : '─',
                  (on ? 'bad' : 'a') + here(i === p.cursor) + (i !== p.cursor && affected.includes(i) ? ' echo' : ''),
                );
              })
              .join(''),
          'inverse',
        ),
      )
      .join('') +
    legend('위에서부터 잡음을 모두 꺼라.<br>반전하면 아래의 점선 칸도 함께 바뀐다.') +
    'WASD  이동　　 E  위상 반전'
  );
}
function strips(e) {
  return (
    e.tracks
      .map((t, i) =>
        row(
          '<span>0' +
            (i + 1) +
            '</span>' +
            t
              .map((on, k) => {
                const pin = e.guides[i].includes(k);
                return cell(pin ? '◆' : on ? '▮' : '·', on ? (pin ? 'a' : 'ink') : pin ? 'bad' : '');
              })
              .join('') +
            '<span>' +
            (e.sync[i] ? '✓' : '–') +
            '</span>',
          'strip' + here(i === e.cursor),
        ),
      )
      .join('') +
    row(
      '<span>Σ</span>' + e.mix.map((n) => cell(n, n === 1 ? 'a' : n ? 'bad' : '')).join('') + '<span></span>',
      'strip mix',
    ) +
    legend('◆ 두 곳을 테이프로 덮고, 각 세로줄에 한 조각만 남겨라. 아래 합계가 모두 1이면 연결된다.') +
    'W S  트랙 선택　　 A D  테이프 이동'
  );
}

export class Console {
  constructor(level) {
    this.lv = level;
    Object.assign(this, makeScore(level.seed, level.plan.X));
    this.count = this.received = 0;
    this.mode = '';
    this.lastStamp = -Infinity;
  }
  mount() {
    this.el = document.createElement('aside');
    this.el.id = 'air-desk';
    this.el.hidden = true;
    document.getElementById('hud').append(this.el);
  }
  get card() {
    return this.cards[this.count];
  }
  get ready() {
    return this.spliced && this.received === this.cards.length;
  }
  get spot() {
    const {
      plan,
      game: { player: p },
    } = this.lv;
    // Either lane works. Prefer the off-air path if both are equally accessible.
    const [side, front] = this.card.places;
    if (p.pos.z >= 42) return this.lv.link.camera ? front : side;
    const cost = (q) => distance(p.pos, q) + (plan.clear(p.pos, q, 0.28) ? 0 : 6);
    return cost(front) < cost(side) ? front : side;
  }
  get atMark() {
    const p = this.lv.game.player.pos;
    return this.card?.places.some((q) => distance(p, q) < 1.44 && this.lv.plan.clear(p, q));
  }
  get pose() {
    return this.card.crouch ? '[C] 앉아서' : '서서';
  }
  get match() {
    return this.card.crouch ? this.lv.game.player.crouch > 0.55 : this.lv.game.player.crouch < 0.45;
  }
  open(mode) {
    this.mode = mode;
    this.lv.game.player.focused = true;
    this.lv.game.player.vel.set(0, 0);
    this.lv.game.hud.message('', 0);
    this.lv.game.hud.prompt('');
    this.error = 0;
    this.lv.audio.sound('press', this.lv.game.player.pos);
    this.draw();
  }
  close() {
    this.mode = '';
    this.el.hidden = true;
    this.lv.game.player.focused = false;
    this.lv.game.player.keys.clear();
  }
  dispose() {
    this.close();
    this.el.remove();
  }
  finish(text) {
    this.close();
    this.lv.audio.sound('receive', this.lv.game.player.pos);
    this.lv.game.hud.message(text, 3.6);
  }
  draw() {
    const m = this.mode;
    if (!m) return;
    const live = this.lv.visible;
    const danger = this.lv.game.entity.contact > 0;
    const [name, content] =
      m === 'patch'
        ? ['01　회선 복구', diagram(this.patch)]
        : m === 'talk'
          ? ['02　지연 수신호', monitor(this.talk)]
          : m === 'slate'
            ? ['03　출석부　/　' + (this.count + 1) + '호', slate(this.card)]
            : m === 'phase'
              ? ['04　역상　/　누설음', phase(this.phase)]
              : ['05　접합　/　7초', strips(this.edit)];
    const status = danger
      ? '접촉 · V 이탈'
      : live
        ? '● 촬영 중'
        : this.error > this.lv.link.now
          ? '번호 불일치'
          : 'STUDIO   A';
    this.el.hidden = false;
    this.el.classList.toggle('fourth', m === 'slate' && !!this.card?.extra);
    this.el.dataset.mode = m;
    this.el.innerHTML =
      '<header><strong>' +
      name +
      '</strong><span class="' +
      (danger || live || this.error > this.lv.link.now ? 'bad' : '') +
      '">' +
      status +
      '</span></header>' +
      content +
      '<footer>KR–314　 /　 ' +
      (this.talk.live ? '녹음 진행 중' : 'CONTROL') +
      '<span>V　내려놓기</span></footer>';
  }
  key(code) {
    const m = this.mode,
      { game: g, link: l, audio } = this.lv;
    if (code === 'KeyV') {
      this.close();
      return;
    }
    const d = dirs.indexOf(code) % 4;
    if (d < 0 && code !== 'KeyE') return;
    audio.sound('press', g.player.pos);
    if (m === 'patch' && this.patch.key(d)) {
      this.patched = true;
      this.open('talk');
      return;
    }
    if (m === 'talk') {
      if (this.talk.index < 0 && d === -1) this.talk.start(l.now);
      else if (d >= 0) this.talk.hit(d);
    }
    if (m === 'slate' && d > 0) {
      const s = this.card;
      if (4 - d === s.code[s.input.length]) {
        s.input.push(4 - d);
        this.error = 0;
        if (s.input.length === s.code.length) {
          this.stamp = this.count++;
          if (!this.card) this.phase = new Phase(this.cards);
          this.lastStamp = l.now + 1;
          this.lv.sound = this.count % 2 ? 'seat' : 'line';
          audio.sound(this.lv.sound, this.count % 2 ? { x: this.lv.plan.X(9.5), z: 32.35 } : g.player.pos);
          this.finish(
            this.count === 4 ? '출연 3명  ·  4번 회선이 열렸다' : '녹음 ' + this.count + ' / 4　·　다음 표식 [V]',
          );
          return;
        }
      } else {
        this.error = l.now + ticks(0.8);
        audio.sound('miss', g.player.pos);
      }
    }
    if (m === 'phase' && this.phase.key(d)) {
      this.quiet = true;
      audio.sound('line', this.lv.plan.stations.A);
      this.lv.sound = 'line';
      this.open('edit');
      return;
    }
    if (m === 'edit' && d >= 0 && this.edit.key(d)) {
      this.spliced = true;
      this.finish(this.ready ? '접합 완료　·　[E] 송신' : '접합 완료　·　마지막 출석 송출 중');
      return;
    }
    this.draw();
  }
  record(now) {
    const stamp = this.stamp;
    this.stamp = undefined;
    return {
      stamp,
      punch: this.talk.frame(),
      count: this.count,
      armed: !!this.armed,
      shift: Math.min(1, (now - this.lastStamp) / ticks(1.1)),
      edited: this.spliced,
    };
  }
  update() {
    const { link: l, game: g, audio: a } = this.lv;
    if (l.output?.desk.stamp === this.received && this.received < 4) {
      this.received++;
      if (this.received === 4 && this.spliced) g.hud.message('수신 4　·　[E] 송신', 2);
    }
    if (this.talk.tick(l)) {
      const line = this.talk.index === 10 || this.talk.index === 15;
      this.lv.sound = line ? 'line' : 'click';
      a.sound(this.lv.sound, this.lv.plan.stations.bank);
    }
    if (this.talk.done && !this.armed) {
      this.armed = true;
      if (this.mode) this.close();
      this.lv.sound = 'relay';
      a.sound('relay', this.lv.plan.stations.bank);
      g.hud.message('표식 01　·　중앙과 소품 통로 중 한 곳을 선택하라  [V]', 4);
    }
    if (this.mode && (l.now % 6 === 0 || this.el.hidden)) this.draw();
  }
}

// 테이프 선택 화면의 카드들. 잠긴 테이프에는 노이즈가 흐른다
import { $, $$ } from '../core/dom.js';
import { available } from '../data/levels/index.js';
import { recordText } from '../core/tapeClock.js';

const NOISE_MS = 66; // 노이즈를 다시 그리는 간격

export class TapeShelf {
  constructor(levels) {
    this.levels = levels;
    this.row = $('tapes-row');
    this.screens = []; // 잠긴 테이프의 화면
    this.drawnAt = 0;
  }

  render(progress, archive) {
    const cards = this.levels.map((level, i) => {
      const locked = level.after != null ? !available(progress, level) : i > progress.unlocked;
      return locked ? lockedCard(level) : openCard(level, i, progress);
    });
    cards.push(archive.length < 4
      ? noSignal(`<b>CH 04</b> · 원본 ${archive.length}/4`, '본편 00~03에서 원본 테이프를 하나씩 회수하세요.')
      : { cover: '<img src="assets/horror/wordmark.svg" alt="">', label: '무인 녹화',
          meta: '<b>CH 04</b> · 복구 완료', hover: '<p>네 채널을 시간순으로 재생합니다.</p>' });
    this.row.innerHTML = cards.map(cardHTML).join('');
    this.row.lastElementChild.dataset.archive = 'true';
    this.screens = $$('canvas', this.row).map((canvas) => {
      const context = canvas.getContext('2d');
      const image = context.createImageData(canvas.width, canvas.height);
      return { context, image, pixels: new Uint32Array(image.data.buffer) };
    });
  }

  drawNoise(now) {
    if (now - this.drawnAt < NOISE_MS) return;
    this.drawnAt = now;
    for (const { context, image, pixels } of this.screens) {
      // 불투명한 회색 점 하나를 정수 하나로 쓴다
      for (let i = 0; i < pixels.length; i++) pixels[i] = 0xff000000 | (Math.floor(Math.random() * 200) * 0x010101);
      context.putImageData(image, 0, 0);
    }
  }
}

function openCard({ code, subtitle, tape }, i, { best, clears, seen, houseV1 }) {
  let previous = '';
  if (i === 5) {
    if (seen[i] || best[i] || clears[i]) {
      previous = '<p class="best">이전 테이프 · 축척 1:50<br>' +
        (best[i] ? recordText(+best[i]) + ' · ' : '') + (+clears[i] || 0) + '회</p>';
    }
    best = { 5: +houseV1?.best };
    clears = { 5: +houseV1?.clears || 0 };
    seen = { 5: houseV1?.seen };
  }
  const record = best[i] ? `최고 기록 ${recordText(best[i])} · 탈출 ${clears[i]}회` : '탈출 기록 없음';
  return {
    cover: `<img src="${tape.cover}" alt=""><span class="rec"><i>●</i> REC</span>`,
    label: tape.label,
    meta: `<b>${code}</b> · ${subtitle}`,
    hover: `<p>${tape.desc}</p>${threatHTML(tape.threat, seen[i])}<p class="best">${record}</p>${previous}`,
  };
}

// 직접 겪기 전에는 엔티티 정보를 검게 지운다. 글자 수만 막대 길이로 남긴다
function threatHTML(threat, seen) {
  if (seen) return `<p class="threat">⚠ ${threat}</p>`;
  const bars = threat.split(/\s+/).map((word) => `<span class="bar" style="width:${(word.length * 0.95).toFixed(2)}em"></span>`);
  return `<p class="threat redacted" title="기록 손상">⚠ ${bars.join('')}</p>`;
}

const noSignal = (meta, hover) => ({
  locked: true,
  cover: '<canvas width="96" height="128"></canvas><div class="nosig">NO SIGNAL</div>',
  label: '???',
  meta,
  hover: `<p>${hover}</p>`,
});
const lockedCard = ({ code, after }) => noSignal(`<b>${code}</b> · 잠김`, after === 4 ? '심야 방송국 탈출 후 열림' : after != null ? '전기 설비실 탈출 후 공개됩니다.' : '이전 구역을 탈출하면 열립니다.');

const cardHTML = ({ locked, cover, label, meta, hover }, i) =>
  `<button class="tape${locked ? ' locked' : ''}" data-index="${i}">` +
  `<div class="sleeve"><div class="sleeve-top"><span>NOCLIP · T-120</span><span>TAPE ${i}</span></div>` +
  `<div class="cover">${cover}</div><div class="label"><span class="hand">${label}</span></div>` +
  `<div class="meta">${meta}</div></div><div class="hover">${hover}</div></button>`;

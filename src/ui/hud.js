// 캠코더 화면에 겹쳐 보이는 것들. 매 프레임 불려도 값이 바뀐 것만 화면에 반영한다.
import { $, $$, bindBars, bindText, onChange, replay, setHidden } from '../core/dom.js';
import { clockText, counterText, dateText } from '../core/tapeClock.js';

const METER = 12; // 오디오 레벨 막대의 칸 수

export class Hud {
  constructor() {
    this.root = $('hud');
    this.note = $('note');
    this.noteText = $('note-text');
    this.messageEl = $('message');
    this.messageT = 0;
    this.card = $('titlecard');
    this.card.addEventListener('animationend', () => setHidden(this.card, true));

    this.prompt = bindText($('prompt'));
    this.objective = bindText($('objective'));
    this.levelCode = bindText($('level-code'));
    this._time = bindTime();
    this._battery = bindBattery();
    this._stamina = bindStamina();
    this._signal = bindBars($$('#signal i'), 'off', true);
    this._meter = bindBars($$('#audio-meter i'), 'on');
  }

  show(on) {
    setHidden(this.root, !on);
  }

  showMic() {
    setHidden($('mic-tag'), false);
  }

  update(dt, player, elapsed, noise) {
    this._time(Math.floor(elapsed));
    this._battery(player.flashlight);
    this._stamina(player);
    this._signal(Math.ceil(player.sanity * 5));
    this._meter(Math.ceil(Math.min(1, noise) * METER - 0.001));
    if (this.messageT <= 0) return;
    this.messageT -= dt;
    if (this.messageT <= 0) {
      this.messageEl.style.opacity = 0;
      this.follow = null;
    } else if (this.follow) {
      const text = this.follow();
      if (text !== this.messageEl.textContent) this.messageEl.textContent = text;
    }
  }

  message(text, seconds = 3.5) {
    // 방향은 화면에 남아 있는 동안만 갱신한다. 다음 경고가 뜨면 추적도 끝난다.
    this.follow = typeof text === 'function' ? text : null;
    this.messageEl.textContent = this.follow ? this.follow() : text;
    this.messageEl.style.opacity = 1;
    this.messageT = seconds;
  }

  openNote(text) {
    this.noteText.textContent = text;
    setHidden(this.note, false);
  }

  closeNote() {
    setHidden(this.note, true);
  }

  // 레벨이 시작될 때 화면 가운데에 떴다 사라지는 제목
  titleCard({ code, subtitle, name, hint }) {
    $('tc-code').textContent = code;
    $('tc-name').textContent = `${subtitle} · ${name}`;
    $('tc-hint').textContent = hint;
    replay(this.card, (on) => setHidden(this.card, !on));
  }
}

function bindTime() {
  const counter = bindText($('counter'));
  const clock = bindText($('clock'));
  const date = bindText($('date'));
  return onChange((sec) => {
    counter(counterText(sec));
    clock(clockText(sec));
    date(dateText(sec));
  });
}

function bindBattery() {
  const [body] = $$('.battery');
  const fill = $('battery-fill');
  const text = $('battery-pct');
  const level = onChange((percent) => {
    fill.style.width = text.textContent = `${percent}%`;
    body.classList.toggle('low', percent < 20);
  });
  const power = onChange((on) => body.classList.toggle('off', !on));
  return ({ battery, on }) => {
    level(Math.ceil(battery));
    power(on);
  };
}

// 스태미나 막대는 줄어들었을 때만 보인다
function bindStamina() {
  const bar = $('stamina');
  const fill = $('stamina-fill');
  const level = onChange((percent) => (fill.style.width = `${percent}%`));
  const visible = onChange((on) => (bar.style.opacity = on ? 1 : 0));
  const tired = onChange((on) => bar.classList.toggle('tired', on));
  return ({ stamina, exhausted }) => {
    level(Math.round(stamina * 200) / 2);
    visible(stamina < 0.99);
    tired(exhausted);
  };
}

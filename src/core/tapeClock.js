// 캠코더 화면에 찍히는 시각과 테이프 카운터. HUD 와 메뉴가 같이 쓴다
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// 녹화 시작 시각: 1996-10-15 03:14:00
const START = new Date(1996, 9, 15, 3, 14, 0).getTime();

const pad = (n) => String(n).padStart(2, '0');
const at = (sec) => new Date(START + sec * 1000);

// 0:03:14
export const counterText = (sec) => `${Math.floor(sec / 3600)}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;

// 3:14 (최고 기록)
export function recordText(sec) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function clockText(sec) {
  const d = at(sec);
  const h = d.getHours();
  return `${h < 12 ? 'AM' : 'PM'} ${h % 12 || 12}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function dateText(sec) {
  const d = at(sec);
  return `${MONTHS[d.getMonth()]}. ${d.getDate()} ${d.getFullYear()}`;
}

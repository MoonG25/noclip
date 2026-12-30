// 브라우저 저장소. 시크릿 모드처럼 막혀 있어도 게임은 돌아가야 하므로 실패는 조용히 넘긴다
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export const readJSON = (key, fallback) => ({ ...fallback, ...read(key) });
export const readNumber = (key, fallback) => Number(read(key)) || fallback;

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

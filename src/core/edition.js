// 한 페이지 안에서는 레벨 설명, 저장 키, 메뉴가 같은 판본을 사용한다.
const query = new URLSearchParams(globalThis.location?.search);
export const classic = query.has('classic');
export const testProfile = ['test', 'seed', 'level'].some((key) => query.has(key));
export const localKey = (name) => testProfile ? name + '.test' : name;

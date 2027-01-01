// Actor steps never pass this way. Apparitions get only non-rhythmic fabric or air.
const cues = {
  relay:['wind',.51,.86], claw:['wood',.49,.42], snort:['breath',.59,.37], gasp:['breath',.66,.65],
  ratchet:['cloth',.46,.29], sole:['cloth',.21,.51], step:['cloth',.22,.43], metal:['paper',.53,.39],
  breath:['breath',.36,.58], hiss:['wind',.31,1.2], crawl:['cloth',.25,.51], peel:['rip',.54,.92],
  rip:['rip',.71,.8], snap:['rip',.67,.34], scrape:['wood',.45,.59], slam:['wood',.58,.54],
  drip:['fall',.32,.26], tick:['paper',.35,.18], paper:['paper',.39,.52], rewind:['cloth',.46,.32],
  scream:['breath',.76,.45], guide:['wind',.73,1.46],
};

export function playCue(a,name,x,z,amount) {
  const level = a.scape.level, cue = cues[name];
  if (!level || !cue || !Number.isFinite(x+z) || !(amount>0)) return;
  if (a.threat && ['step','sole','crawl','tick'].includes(name)) return;
  const [key,levelGain,duration] = cue;
  const y = level.groundAt(x,z) + (['sole','step','drip','scrape'].includes(name) ? .1 : 1.26);
  const point = name === 'rewind' ? undefined : {x,y,z};
  const gain = Math.min(1.35,amount)*levelGain;
  const guide = name === 'guide';
  a.bank.play(key,{point,gain,duration,delay:guide ? .22 : 0,ref:guide ? 4 : 2,
    priority:guide || levelGain>.48,rate:name==='snap' ? 1.32 : name==='peel' ? .77 : .98});
  if (name === 'claw') a.bank.play('wood',{point,gain:gain*.65,delay:.32,duration:.31});
}

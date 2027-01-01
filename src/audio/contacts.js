// One audible event per physical support. The release is part of that support.
export function contact(bank, event) {
  const { part, surface, side, run, landing } = event;
  const soft = surface === 'rug' || surface === 'booth';
  const speed = (run ? 1.09 : .98) + bank.random()*.05;
  const weight = (run ? 1.17 : 1) * (soft ? .73 : 1);
  const hit = (key, gain, rate=1, delay=0, duration, cutoff) =>
    bank.play(key, {point:event, gain:gain*weight, rate:rate*speed, side, delay:delay/speed,
      duration, cutoff:surface === 'booth' ? 3650 : soft ? 2100 : cutoff, priority:gain>.3, send:soft ? .45 : .85});
  switch (part) {
    case 'palm': hit('palm', .73, .87, 0, .43, 5100); break;
    case 'hind': hit('hind', .46, .84, run ? .054 : .096, .29, 2300); break;
    case 'sole':
      hit('china', .6, 1.18, 0, .18);
      bank.play('lining',{point:event,gain:.17,offset:.13,rate:1.34,delay:.018,duration:run ? .14 : .24,cutoff:6200});
      break;
    case 'swim': hit('swim', .64, run ? 1 : .86); break;
    case 'tile':
      hit('tile', landing ? .92 : .64, .92);
      if (!landing) hit('swim', .16, 1.14, .063, .23);
      break;
    case 'toe': hit('toe', .49, .96, 0, .36, 3800); break;
    case 'heavy':
      hit('heavy', .84, .85);
      hit('rip', .22, .83, run ? .08 : .15, .24);
      break;
    case 'shoe':
      hit('shoe', .86, .86, 0, .43);
      hit('cloth', .12, 1.1, .098, .18);
      break;
    case 'sock':
      hit('sock', .83, .79, 0, soft ? .28 : .48);
      bank.play('lining',{point:event,gain:.18,offset:.18,rate:.78,delay:.05,duration:.18,cutoff:3150});
      if (surface === 'stairs' || surface === 'wood')
        hit('wood', surface === 'stairs' ? .31 : .13, .94, .046, .36);
      if (surface === 'tile') hit('cloth', .17, 1.32, .082, .15);
      break;
  }
}

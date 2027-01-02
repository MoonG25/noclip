// Three mono textures, made once for the current recording. No oscillators,
// listeners or scheduled callbacks survive a retry. Separate noise sequence
// so the weather cannot change either the pursuit or the next foley slot.
export function weather(ctx) {
  const rate = 16000, tau = 2 * Math.PI;
  let seed = 19961015;
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648);
  const clip = (length, sample) => {
    const buffer = ctx.createBuffer(1, Math.round(rate * length), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = sample(i / rate);
    return buffer;
  };

  // Broad hiss broken by single impacts on lead and two different depths
  // of water. No periodic taps in the courtyard that could pass for steps.
  let bed = 0, tap = 0, grain = 0;
  const rain = clip(4.2, () => {
    if (noise() > .989) tap = .4 * Math.abs(noise());
    tap *= .981;
    const hiss = noise();
    bed += (hiss - bed) * .22;
    grain += (hiss - grain) * .71;
    return .12 * bed + (.125 + tap) * (grain - bed);
  });
  const drip = clip(.13, t => {
    const splash = noise() * .22 * Math.exp(-280 * t);
    const bubble = Math.sin(tau * t * (1190 + 6600 * t)) * .38 * Math.exp(-69 * t);
    return (splash + bubble) * Math.min(1, t * 1800);
  });
  // Two almost coincident modes of the rim decay at different rates.
  const cup = clip(.49, t => Math.min(1, t * 940) * (
    (.14 * Math.sin(tau * 1707 * t) + .09 * Math.sin(tau * 1719 * t)) * Math.exp(-13 * t) +
    .12 * Math.sin(tau * 3252 * t) * Math.exp(-37 * t) + .15 * noise() * Math.exp(-210 * t)));
  return { rain, drip, cup };
}

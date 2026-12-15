// Beat timing belongs to presentation. These models have no frame clock.
export function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return (value ^ (value >>> 14)) >>> 0;
  };
}

export const counts = [12, 9, 8, 7];
export const tracks = counts.flatMap((count, artist) =>
  Array.from({length: count}, (_, i) => ({artist, id: `${'ABCD'[artist]}${String(i + 1).padStart(2, '0')}`}))
);

export function shuffled(source, seed) {
  const draw = randomStream(seed);
  const items = [...source];
  for (let i = items.length - 1; i > 0; i--) {
    const range = i + 1;
    const ceiling = Math.floor(2 ** 32 / range) * range;
    let pick;
    do pick = draw(); while (pick >= ceiling);
    const j = pick % range;
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function spaced(source) {
  const groups = counts.map((_, artist) => source.filter(track => track.artist === artist));
  const result = [];
  while (result.length < source.length) {
    const available = groups
      .map((queue, artist) => ({queue, artist}))
      .filter(({queue}) => queue.length)
      .sort((a, b) => b.queue.length - a.queue.length || a.artist - b.artist);
    const next = available.find(({artist}) => artist !== result.at(-1)?.artist) ?? available[0];
    result.push(next.queue.shift());
  }
  return result;
}

export function inspectOrder(order) {
  const pairs = [];
  let run = [];
  let longest = [];
  order.forEach((track, i) => {
    if (track.artist === order[i - 1]?.artist) pairs.push(i);
    else run = [];
    run.push(i);
    if (run.length > longest.length) longest = [...run];
  });
  return {pairs, longest};
}

export function transferModel(amount = 500) {
  const before = [1200, 250];
  const after = [before[0] - amount, before[1] + amount];
  return {
    amount, before, after,
    events: ['instruction', 'customer-postings', 'interbank-settlement'],
    obligation: amount,
    settlement: [0 - amount, amount],
  };
}

export const voiceModel = {
  speaking: [
    {from: 'voice', through: 'air', to: 'ear'},
    {from: 'voice', through: 'bone and tissue', to: 'ear'},
    {from: 'voice', through: 'air', to: 'microphone'},
  ],
  playback: [{from: 'speaker', through: 'air', to: 'ear'}],
};

export function signals({phase = 180, amplitude = 1, noiseAmplitude = 1, frequency = 2, count = 181, offsetCycles = 0} = {}) {
  const offset = phase * Math.PI / 180;
  return Array.from({length: count}, (_, i) => {
    const t = i / (count - 1);
    const angle = 2 * Math.PI * (frequency * t + offsetCycles);
    const a = noiseAmplitude * Math.sin(angle);
    const b = amplitude * Math.sin(angle + offset);
    return {t, a, b, sum: a + b};
  });
}

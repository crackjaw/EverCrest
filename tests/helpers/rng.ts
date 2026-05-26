/**
 * Returns a generator that yields the given sequence cyclically.
 * Useful for tests that need to force specific dice rolls.
 */
export function sequenceRng(values: number[]): () => number {
  if (values.length === 0) {
    throw new Error('sequenceRng requires at least one value');
  }
  let i = 0;
  return () => {
    const value = values[i % values.length];
    i++;
    return value ?? 0;
  };
}

/**
 * Returns a deterministic PRNG (Mulberry32) seeded with the given value.
 * Identical seeds always produce identical sequences across runs/platforms.
 */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

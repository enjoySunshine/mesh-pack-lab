// Benchmark protocol (pure ESM, also loaded from Node via import()).
// Write STL + OBJ + 3MF seven times in one process, discard the first two
// runs, sort the remaining five, take the third (median). A "run" is one
// complete STL+OBJ+3MF write of the sphere.

const now = () => (typeof performance !== 'undefined' && performance.now)
  ? performance.now()
  : Number(process.hrtime.bigint() / 1000n)

export const runSeven = (serializers, mesh) => {
  const samples = []
  for (let run = 0; run < 7; run++) {
    const start = now()
    serializers.serializeStl(mesh)
    serializers.serializeObj(mesh)
    serializers.serialize3mf(mesh)
    samples.push(now() - start)
  }
  return samples
}

export const medianOfLastFive = (samples) => {
  if (samples.length !== 7) throw new Error('benchmark requires exactly seven runs')
  const kept = samples.slice(2).sort((a, b) => a - b)
  return kept[2] // third of five
}

export const benchmark = (serializers, mesh) => {
  const samples = runSeven(serializers, mesh)
  const median = medianOfLastFive(samples)
  return { samples, median }
}

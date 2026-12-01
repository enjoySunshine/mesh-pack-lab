'use strict'

// Node benchmark: seven-run protocol for slow vs fast serializers.

import { createSphere } from '../src/mesh.mjs'
import * as slow from '../src/serializers-slow.mjs'
import * as fast from '../src/serializers-fast.mjs'
import { benchmark } from '../src/benchmark.mjs'

const formatSamples = (samples) => {
  const kept = samples.slice(2).sort((a, b) => a - b)
  return `seven=[${samples.map((v) => v.toFixed(3)).join(', ')}] kept5=[${kept.map((v) => v.toFixed(3)).join(', ')}] median=${kept[2].toFixed(3)}ms`
}

const run = (label, serializers, mesh) => {
  const result = benchmark(serializers, mesh)
  console.log(`${label}: ${formatSamples(result.samples)}`)
  return result.median
}

// warm up both paths before measuring anything
benchmark(slow, createSphere())
benchmark(fast, fast.prepareMesh(createSphere()))

const oldMedian = run('slow (before)', slow, createSphere())
const newMedian = run('fast (after) ', fast, fast.prepareMesh(createSphere()))

console.log('')
console.log(`old median: ${oldMedian.toFixed(4)} ms`)
console.log(`new median: ${newMedian.toFixed(4)} ms`)
console.log(`ratio new/old: ${(newMedian / oldMedian).toFixed(3)}`)
console.log(newMedian < oldMedian / 2
  ? 'PASS: new median is less than half the old median'
  : 'FAIL: new median is NOT less than half the old median')

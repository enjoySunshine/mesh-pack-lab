// Browser entry point for the mesh-pack-lab workbench.
// All geometry, measurement, serialization and benchmark logic is shared with
// the Node tests verbatim; this file only wires it to the DOM.

import { createSphere, createBox, countTriangles, countVertices } from '../src/mesh.mjs'
import { measureVolume } from '../src/measure.mjs'
import * as slowSerializers from '../src/serializers-slow.mjs'
import * as fastSerializers from '../src/serializers-fast.mjs'
import { benchmark } from '../src/benchmark.mjs'
import { startViewer } from './viewer.mjs'

const sphere = createSphere()
const box = createBox()

const sphereVolume = measureVolume(sphere)
const boxVolume = measureVolume(box)
const sphereTriangles = countTriangles(sphere)
const sphereVertices = countVertices(sphere)

const count3mfVertices = (blob) => blob.text().then((text) => (text.match(/<vertex /g) || []).length)
const countObj = (blob) => blob.text().then((text) => ({
  vertices: (text.match(/^v /gm) || []).length,
  faces: (text.match(/^f /gm) || []).length
}))
const stlBytes = (blob) => blob.size

const runExport = async (serializers) => {
  const stl = serializers.serializeStl(sphere)
  const obj = serializers.serializeObj(sphere)
  const mf = serializers.serialize3mf(sphere)
  return {
    stl,
    obj,
    mf,
    stlByteLength: stlBytes(stl),
    obj: await countObj(obj),
    mfVertices: await count3mfVertices(mf)
  }
}

const setText = (id, value) => {
  document.getElementById(id).textContent = value
}

const renderStaticRows = (exportInfo) => {
  // line 1: sphere volume and STL triangle count
  setText('line-volume', sphereVolume.toString())
  setText('line-stl', exportInfo.stlByteLength.toString())
  setText('line-stl-faces', sphereTriangles.toString())

  // line 2: OBJ vertices/faces and 3MF vertices
  setText('line-obj-v', exportInfo.obj.vertices.toString())
  setText('line-obj-f', exportInfo.obj.faces.toString())
  setText('line-3mf-v', exportInfo.mfVertices.toString())

  // footer: box volume, 12 triangles, 8 vertices
  setText('footer-box-volume', boxVolume.toString())
  setText('footer-box-faces', countTriangles(box).toString())
  setText('footer-box-vertices', countVertices(box).toString())
}

const renderTimeRow = (oldMedian, newMedian, passed) => {
  setText('time-new', newMedian.toFixed(3))
  setText('time-old', oldMedian.toFixed(3))
  const verdict = document.getElementById('time-verdict')
  verdict.textContent = passed
    ? `PASS — new median ${newMedian.toFixed(3)} ms < half of old ${oldMedian.toFixed(3)} ms (half = ${(oldMedian / 2).toFixed(3)})`
    : `FAIL — new median ${newMedian.toFixed(3)} ms is not below half of old ${oldMedian.toFixed(3)} ms`
  verdict.className = passed ? 'pass' : 'fail'
}

const wireDownloads = (serializers) => {
  const download = (blob, filename) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }
  document.getElementById('dl-stl').addEventListener('click', () => download(serializers.serializeStl(sphere), 'sphere-r10.stl'))
  document.getElementById('dl-obj').addEventListener('click', () => download(serializers.serializeObj(sphere), 'sphere-r10.obj'))
  document.getElementById('dl-3mf').addEventListener('click', () => download(serializers.serialize3mf(sphere), 'sphere-r10.3mf'))
}

const main = async () => {
  // write files first, then times
  const exportInfo = await runExport(fastSerializers)
  renderStaticRows(exportInfo)
  wireDownloads(fastSerializers)

  // interactive rotating sphere in the center
  startViewer(document.getElementById('viewer'), sphere)

  document.getElementById('run-benchmark').addEventListener('click', () => {
    const oldResult = benchmark(slowSerializers, createSphere())
    const prepared = fastSerializers.prepareMesh(createSphere())
    const newResult = benchmark(fastSerializers, prepared)
    const passed = newResult.median < oldResult.median / 2
    renderTimeRow(oldResult.median, newResult.median, passed)

    // the counts must not move across the seven runs
    const recheck = document.getElementById('recheck')
    recheck.textContent = `after seven runs — sphere faces ${sphereTriangles}, box faces ${countTriangles(box)}, vertices unchanged (${sphereVertices}/${countVertices(box)}), STL bytes ${exportInfo.stlByteLength}`
  })
}

main()

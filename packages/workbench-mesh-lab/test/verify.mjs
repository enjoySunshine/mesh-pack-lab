'use strict'

// Re-parse serialized files independently and assert every number from the
// workbench contract. No production code is reused for counting here.

import assert from 'node:assert'
import { createSphere, createBox, countTriangles, countVertices } from '../src/mesh.mjs'
import { measureVolume } from '../src/measure.mjs'
import * as slow from '../src/serializers-slow.mjs'
import * as fast from '../src/serializers-fast.mjs'

const asBytes = async (blob) => new Uint8Array(await blob.arrayBuffer())
const asText = async (blob) => new TextDecoder().decode(await blob.arrayBuffer())

const parseStl = (bytes) => {
  assert.ok(bytes.length >= 84, 'STL too short')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const count = view.getUint32(80, true)
  assert.strictEqual(bytes.length, 84 + 50 * count, 'STL length does not match triangle count')
  return { triangleCount: count, byteLength: bytes.length }
}

const parseObj = (text) => {
  const lines = text.split('\n')
  let vertices = 0
  let faces = 0
  for (const line of lines) {
    if (line.startsWith('v ')) vertices++
    else if (line.startsWith('f ')) {
      const refs = line.trim().split(/\s+/).slice(1)
      assert.strictEqual(refs.length, 3, 'OBJ face is not a triangle')
      faces++
    }
  }
  return { vertexCount: vertices, faceCount: faces }
}

const parse3mf = (text) => {
  const vertexCount = (text.match(/<vertex /g) || []).length
  const triangleCount = (text.match(/<triangle /g) || []).length
  return { vertexCount, triangleCount }
}

const main = async () => {
  const sphere = createSphere()
  const box = createBox()

  // ---- geometry-level invariants -----------------------------------------
  assert.strictEqual(countVertices(sphere), 482, 'sphere must have 482 welded vertices')
  assert.strictEqual(countTriangles(sphere), 960, 'sphere must have 960 triangles')
  assert.strictEqual(countVertices(box), 8, 'box must have 8 vertices')
  assert.strictEqual(countTriangles(box), 12, 'box must have 12 triangles')

  // ---- volumes ------------------------------------------------------------
  const sphereVolume = measureVolume(sphere)
  const boxVolume = measureVolume(box)
  assert.strictEqual(sphereVolume, 4121.941740785848, `sphere volume is ${sphereVolume}`)
  assert.strictEqual(boxVolume, 800.0000000000001, `box volume is ${boxVolume}`)
  console.log('volumes OK:', sphereVolume, boxVolume)

  // ---- both serializer families, both meshes ------------------------------
  for (const [name, serializers] of [['slow', slow], ['fast', fast]]) {
    const sphereStl = await asBytes(serializers.serializeStl(sphere))
    const sphereObj = await asText(serializers.serializeObj(sphere))
    const sphere3mf = await asText(serializers.serialize3mf(sphere))

    const stlInfo = parseStl(sphereStl)
    assert.strictEqual(stlInfo.triangleCount, 960, `${name} STL triangle count`)
    assert.strictEqual(stlInfo.byteLength, 48084, `${name} STL byte length`)

    const objInfo = parseObj(sphereObj)
    assert.strictEqual(objInfo.vertexCount, 482, `${name} OBJ vertex count`)
    assert.strictEqual(objInfo.faceCount, 960, `${name} OBJ face count`)

    const mfInfo = parse3mf(sphere3mf)
    assert.strictEqual(mfInfo.triangleCount, 960, `${name} 3MF triangle count`)
    assert.strictEqual(mfInfo.vertexCount, 2880, `${name} 3MF vertex count`)
    assert.strictEqual(mfInfo.vertexCount, mfInfo.triangleCount * 3, '3MF vertices must be 3x faces')

    // box (STL + OBJ only participate in the footer checks)
    const boxStl = parseStl(await asBytes(serializers.serializeStl(box)))
    const boxObj = parseObj(await asText(serializers.serializeObj(box)))
    assert.strictEqual(boxStl.triangleCount, 12, `${name} box STL triangles`)
    assert.strictEqual(boxObj.faceCount, 12, `${name} box OBJ faces`)
    assert.strictEqual(boxObj.vertexCount, 8, `${name} box OBJ vertices`)

    console.log(`${name} serializer counts OK: STL ${stlInfo.byteLength}B/960, OBJ 482v/960f, 3MF 2880v/960f; box 12f/8v`)
  }

  // ---- byte-for-byte parity between slow and fast -------------------------
  const slowStl = await asBytes(slow.serializeStl(createSphere()))
  const fastStl = await asBytes(fast.serializeStl(fast.prepareMesh(createSphere())))
  assert.ok(Buffer.from(slowStl).equals(Buffer.from(fastStl)), 'STL outputs differ between slow and fast')

  const slowObj = await asText(slow.serializeObj(sphere))
  const fastObj = await asText(fast.serializeObj(fast.prepareMesh(createSphere())))
  assert.strictEqual(slowObj, fastObj, 'OBJ outputs differ between slow and fast')

  const slowMf = await asText(slow.serialize3mf(sphere))
  const fastMf = await asText(fast.serialize3mf(fast.prepareMesh(createSphere())))
  assert.strictEqual(slowMf, fastMf, '3MF outputs differ between slow and fast')
  console.log('slow/fast output parity OK: identical STL bytes, OBJ text and 3MF text')

  console.log('\nALL CONTRACT CHECKS PASSED')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

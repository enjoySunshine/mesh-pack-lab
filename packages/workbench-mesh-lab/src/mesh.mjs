// Mesh builders (pure ESM, also loaded from Node via import()).
// A mesh is { name, positions: Float64Array(x,y,z...), polygons: Array<Uint32Array> }

// Sphere: radius 10, 32 radial segments, 16 height segments (welded UV sphere).
// Polygon order matters for the exact floating-point volume: ring quads first,
// caps last.
export const createSphere = (radius = 10, radialSegments = 32, heightSegments = 16) => {
  const positions = []
  positions.push(0, 0, radius) // top pole, index 0
  for (let iy = 1; iy < heightSegments; iy++) {
    const phi = Math.PI * iy / heightSegments
    const sinPhi = Math.sin(phi)
    const cosPhi = Math.cos(phi)
    for (let ix = 0; ix < radialSegments; ix++) {
      const theta = 2 * Math.PI * ix / radialSegments
      positions.push(
        radius * sinPhi * Math.cos(theta),
        radius * sinPhi * Math.sin(theta),
        radius * cosPhi
      )
    }
  }
  positions.push(0, 0, -radius) // bottom pole
  const bottomPole = (positions.length / 3) - 1
  const ringStart = (iy) => 1 + (iy - 1) * radialSegments

  const polygons = []

  // ring quads first (this order is required by the volume summation contract)
  for (let iy = 1; iy < heightSegments - 1; iy++) {
    const upper = ringStart(iy)
    const lower = ringStart(iy + 1)
    for (let ix = 0; ix < radialSegments; ix++) {
      const a = upper + ix
      const b = upper + ((ix + 1) % radialSegments)
      const c = lower + ((ix + 1) % radialSegments)
      const d = lower + ix
      polygons.push(Uint32Array.of(a, b, c, d))
    }
  }

  // top cap fan
  const topRing = ringStart(1)
  for (let ix = 0; ix < radialSegments; ix++) {
    const curr = topRing + ix
    const next = topRing + ((ix + 1) % radialSegments)
    polygons.push(Uint32Array.of(0, next, curr))
  }

  // bottom cap fan
  const lastRing = ringStart(heightSegments - 1)
  for (let ix = 0; ix < radialSegments; ix++) {
    const curr = lastRing + ix
    const next = lastRing + ((ix + 1) % radialSegments)
    polygons.push(Uint32Array.of(bottomPole, curr, next))
  }

  return {
    name: 'sphere-r10-s32',
    radius,
    radialSegments,
    heightSegments,
    positions: Float64Array.from(positions),
    polygons
  }
}

// Straight-edged box, 20 x 10 x 4, welded 8 corners.
export const createBox = (sizeX = 20, sizeY = 10, sizeZ = 4) => {
  const hx = sizeX / 2
  const hy = sizeY / 2
  const hz = sizeZ / 2
  const positions = Float64Array.of(
    -hx, -hy, -hz, // 0
    hx, -hy, -hz, // 1
    hx, hy, -hz, // 2
    -hx, hy, -hz, // 3
    -hx, -hy, hz, // 4
    hx, -hy, hz, // 5
    hx, hy, hz, // 6
    -hx, hy, hz // 7
  )
  // outward-facing quads
  const polygons = [
    Uint32Array.of(0, 1, 2, 3), // bottom (-z)
    Uint32Array.of(4, 7, 6, 5), // top (+z)
    Uint32Array.of(0, 4, 5, 1), // front (-y)
    Uint32Array.of(3, 2, 6, 7), // back (+y)
    Uint32Array.of(0, 3, 7, 4), // left (-x)
    Uint32Array.of(1, 5, 6, 2) // right (+x)
  ]
  return {
    name: 'box-20-10-4',
    size: [sizeX, sizeY, sizeZ],
    positions,
    polygons
  }
}

// Fan triangulation of a polygon, as index triples.
export const trianglesOf = (polygon) => {
  const out = []
  for (let i = 1; i < polygon.length - 1; i++) {
    out.push([polygon[0], polygon[i], polygon[i + 1]])
  }
  return out
}

export const countTriangles = (mesh) => mesh.polygons.reduce((n, p) => n + (p.length - 2), 0)

export const countVertices = (mesh) => mesh.positions.length / 3

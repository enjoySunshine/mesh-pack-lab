// Shared helpers for serializers (pure ESM, also loaded from Node via import()).

// Flatten every polygon into fan triangles. Returns an array of
// [ia, ib, ic, ia, ib, ic, ...] vertex indices, one triple per triangle.
export const flattenTriangles = (mesh) => {
  const triples = []
  const { polygons } = mesh
  for (let p = 0; p < polygons.length; p++) {
    const polygon = polygons[p]
    for (let i = 1; i < polygon.length - 1; i++) {
      triples.push(polygon[0], polygon[i], polygon[i + 1])
    }
  }
  return triples
}

export const triangleCount = (mesh) => {
  let n = 0
  for (const polygon of mesh.polygons) n += polygon.length - 2
  return n
}

// Flat-shaded triangle stream for 3MF: every triangle carries its own three
// coordinate copies, so vertex count is always 3 * triangle count.
export const flatTriangleCoordinates = (mesh) => {
  const triples = flattenTriangles(mesh)
  const out = new Float64Array(triples.length * 3)
  const src = mesh.positions
  for (let i = 0; i < triples.length; i++) {
    const base = triples[i] * 3
    const dst = i * 3
    out[dst] = src[base]
    out[dst + 1] = src[base + 1]
    out[dst + 2] = src[base + 2]
  }
  return out
}

// shortest round-trip, same as String(number)
export const formatNumber = (n) => String(n)

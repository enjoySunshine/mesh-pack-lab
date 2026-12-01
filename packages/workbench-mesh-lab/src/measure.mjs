// Volume measurement (pure ESM, also loaded from Node via import()).
// Reproduces the reference values exactly:
//   sphere r10 / 32 segments -> 4121.941740785848
//   box 20x10x4              -> 800.0000000000001
//
// Rule: for each polygon, fan from vertex 0 and sum dot(v0, cross(v[i], v[i+1]))
// inside the polygon, divide THAT polygon's sum by 6, then accumulate the
// per-polygon signed volumes. The mesh's polygon order is part of the contract.

export const signedDot = (positions, i0, i1, i2) => {
  const a0 = i0 * 3
  const b0 = i1 * 3
  const c0 = i2 * 3
  const ax = positions[a0]
  const ay = positions[a0 + 1]
  const az = positions[a0 + 2]
  const bx = positions[b0]
  const by = positions[b0 + 1]
  const bz = positions[b0 + 2]
  const cx = positions[c0]
  const cy = positions[c0 + 1]
  const cz = positions[c0 + 2]
  return ax * (by * cz - bz * cy) +
    ay * (bz * cx - bx * cz) +
    az * (bx * cy - by * cx)
}

export const measureVolume = (mesh) => {
  let volume = 0
  const { positions, polygons } = mesh
  for (let p = 0; p < polygons.length; p++) {
    const polygon = polygons[p]
    let polySum = 0
    for (let i = 1; i < polygon.length - 1; i++) {
      polySum += signedDot(positions, polygon[0], polygon[i], polygon[i + 1])
    }
    volume += polySum / 6
  }
  return Math.abs(volume)
}

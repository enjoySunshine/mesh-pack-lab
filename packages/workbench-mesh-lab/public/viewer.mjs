// Zero-dependency rotating sphere viewer on a 2D canvas.
// Renders the actual welded mesh (482 vertices, 960 triangles) with a simple
// perspective projection; drag to rotate, release to resume auto-spin.

const project = (point, rotation, scale, center) => {
  const [x, y, z] = point
  const [rx, ry] = rotation

  // rotate around Y axis
  const cosY = Math.cos(ry)
  const sinY = Math.sin(ry)
  const x1 = x * cosY - z * sinY
  const z1 = x * sinY + z * cosY

  // rotate around X axis
  const cosX = Math.cos(rx)
  const sinX = Math.sin(rx)
  const y2 = y * cosX - z1 * sinX
  const z2 = y * sinX + z1 * cosX

  const perspective = 4 / (4 + z2 / 10)
  return {
    sx: center.x + x1 * scale * perspective,
    sy: center.y + y2 * scale * perspective,
    depth: z2,
    shade: perspective
  }
}

export const startViewer = (canvas, mesh) => {
  const ctx = canvas.getContext('2d')
  const rotation = [0.2, 0]
  let dragging = false
  let lastPointer = null
  let raf = 0

  const resize = () => {
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize)

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true
    lastPointer = [event.clientX, event.clientY]
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return
    const [px, py] = lastPointer
    rotation[1] += (event.clientX - px) * 0.01
    rotation[0] += (event.clientY - py) * 0.01
    lastPointer = [event.clientX, event.clientY]
  })
  const endDrag = (event) => {
    dragging = false
    try { canvas.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
  }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)

  const radius = mesh.radius || 10
  const positions = mesh.positions

  const draw = () => {
    const rect = canvas.getBoundingClientRect()
    const width = rect.width
    const height = rect.height
    ctx.clearRect(0, 0, width, height)

    const center = { x: width / 2, y: height / 2 }
    const scale = Math.min(width, height) * 0.32

    // project every welded vertex once per frame
    const projected = new Array(positions.length / 3)
    for (let i = 0; i < projected.length; i++) {
      projected[i] = project(
        [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]],
        rotation, scale, center
      )
    }

    // collect triangles, draw back-to-front
    const drawList = []
    for (const polygon of mesh.polygons) {
      for (let i = 1; i < polygon.length - 1; i++) {
        const tri = [polygon[0], polygon[i], polygon[i + 1]]
        const avgDepth = (projected[tri[0]].depth + projected[tri[1]].depth + projected[tri[2]].depth) / 3
        drawList.push({ tri, avgDepth })
      }
    }
    drawList.sort((a, b) => b.avgDepth - a.avgDepth)

    for (const { tri } of drawList) {
      const p0 = projected[tri[0]]
      const p1 = projected[tri[1]]
      const p2 = projected[tri[2]]
      const light = Math.min(1, Math.max(0.15, (p0.shade + p1.shade + p2.shade) / 3))
      const blue = Math.round(120 + 90 * light)
      ctx.beginPath()
      ctx.moveTo(p0.sx, p0.sy)
      ctx.lineTo(p1.sx, p1.sy)
      ctx.lineTo(p2.sx, p2.sy)
      ctx.closePath()
      ctx.fillStyle = `rgb(40, ${Math.round(70 + 60 * light)}, ${blue})`
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'
      ctx.lineWidth = 0.5
      ctx.stroke()
    }

    // radius readout anchored next to the shape
    ctx.fillStyle = '#9fb4c7'
    ctx.font = '12px monospace'
    ctx.fillText(`r=${radius} segments=${mesh.radialSegments}`, 10, height - 10)

    if (!dragging) rotation[1] += 0.004
    raf = requestAnimationFrame(draw)
  }
  draw()

  return () => cancelAnimationFrame(raf)
}

import { useEffect, useRef } from 'react'
// A decorative pulse over a field of fine, phase-shifted contour lines.
export function Wave() {
  const ref = useRef()
  useEffect(() => {
    const canvas = ref.current
    function paint() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(devicePixelRatio, 2)
      canvas.width = w * d
      canvas.height = h * d
      const ctx = canvas.getContext('2d')
      ctx.scale(d, d)
      const seed = (i) => Math.abs(Math.sin(i * 282.3) * 8953) % 1
      const bell = (x, center, width) => Math.exp(-(((x - center) / width) ** 2))
      for (let i = 0; i < 420; i++) {
        const x = seed(i) * w,
          y = seed(i + 720) * h
        ctx.fillStyle = 'rgba(168,161,255,' + seed(i + 10) * 0.6 + ')'
        ctx.beginPath()
        ctx.arc(x, y, seed(i + 200) * 1.15, 0, 7)
        ctx.fill()
      }
      const base = h * (w > 767 ? 0.81 : 0.74)
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < 76; i++) {
          const t = i / 76
          ctx.beginPath()
          for (let x = 0; x < w + 3; x += 2) {
            let u = x / w
            if (layer) u = 1 - u
            const wave =
              bell(u, 0.087 + 0.135 * t, 0.078 + 0.04 * t) * (0.78 - t * 0.6) +
              bell(u, 0.88 - 0.12 * t, 0.09) * (0.46 - t * 0.42)
            const y =
              base +
              h *
                ((t - 0.45) * 0.3 -
                  wave * 0.44 +
                  Math.sin(u * 16 + 5 * t + layer * 1.8) * (0.04 + wave * 0.12) +
                  0.16 * t * t)
            ctx.lineTo(x, y)
          }
          ctx.strokeStyle =
            'rgba(' + (layer ? '121,82,255' : '80,111,255') + ',' + (0.46 * (1 - t) + 0.04) + ')'
          ctx.lineWidth = 0.9
          ctx.stroke()
        }
      }
      const scale = Math.min(1, w / 700)
      const path = new Path2D()
      path.moveTo(0, base)
      for (const [x, y] of [
        [-140, 0],
        [-115, -2],
        [-105, 4],
        [-94, -6],
        [-84, 0],
        [-56, 0],
        [-44, -12],
        [-31, 13],
        [-13, -52],
        [6, 39],
        [20, -12],
        [28, 0],
        [55, 0],
        [66, -6],
        [78, 0],
        [142, 0],
      ])
        path.lineTo(w / 2 + x * scale, base + y * scale)
      path.lineTo(w, base)
      const g = ctx.createLinearGradient(0, 0, w, 0)
      ;['#5351ee33', '#8174ff', '#f4f3ff', '#8975ff', '#6559ff44'].forEach((color, i) =>
        g.addColorStop(i / 4, color),
      )
      ctx.lineJoin = 'round'
      for (const width of [12, 5, 1.8]) {
        ctx.strokeStyle = g
        ctx.lineWidth = width
        ctx.shadowColor = '#7665ff'
        ctx.shadowBlur = width * 2 * d
        ctx.globalAlpha = width > 2 ? 0.2 : 1
        ctx.stroke(path)
      }
      for (const x of [0.181, 0.278, 0.714, 0.87]) {
        ctx.beginPath()
        ctx.arc(w * x, base, 3, 0, 7)
        ctx.fillStyle = '#ddd9ff'
        ctx.shadowBlur = 12 * d
        ctx.fill()
      }
    }
    const observer = new ResizeObserver(paint)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])
  return <canvas ref={ref} className="wave" aria-hidden="true" />
}

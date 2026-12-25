import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GeoBatch, type Mats } from './architecture'

export interface MorphDecor {
  group: THREE.Group
  textures: THREE.Texture[]
  animatedMaterials: THREE.ShaderMaterial[]
}

type Tex = THREE.Texture | null

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): Tex {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  draw(ctx, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function drawRelief(ctx: CanvasRenderingContext2D, w: number, h: number, variant: number): void {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#e9dfcc')
  base.addColorStop(0.5, '#d9cdb7')
  base.addColorStop(1, '#e5dac6')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(31 + variant * 13)
  for (let i = 0; i < 18; i += 1) {
    ctx.strokeStyle = `rgba(${130 + r() * 40},${118 + r() * 36},${102 + r() * 30},${0.05 + r() * 0.06})`
    ctx.lineWidth = 1 + r() * 2
    ctx.beginPath()
    const x = r() * w
    const y = r() * h
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + 80, y + r() * 60 - 30, x + 140, y + r() * 80 - 40, x + 220, y + r() * 100 - 50)
    ctx.stroke()
  }
  ctx.strokeStyle = '#b4924e'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(w / 2, h / 2, w * 0.43, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,244,214,.65)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(w / 2, h / 2, w * 0.4, 0, Math.PI * 2)
  ctx.stroke()
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2
    ctx.save()
    ctx.translate(w / 2 + Math.cos(a) * w * 0.43, h / 2 + Math.sin(a) * w * 0.43)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = k % 2 ? '#c9a55b' : '#b28d4a'
    ctx.beginPath()
    ctx.ellipse(0, 0, w * 0.035, w * 0.018, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const cx = w / 2
  const cy = h / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.38, 0, Math.PI * 2)
  ctx.clip()
  const glow = ctx.createRadialGradient(cx, cy * 0.9, 10, cx, cy, w * 0.42)
  glow.addColorStop(0, 'rgba(255,248,228,.55)')
  glow.addColorStop(1, 'rgba(90,76,56,.16)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  ctx.shadowColor = 'rgba(70,56,38,.55)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetX = 5
  ctx.shadowOffsetY = 6
  const stone = '#efe6d6'
  const shade = '#b8a98f'
  const drawFigure = (x: number, y: number, s: number, lean: number, tone: string): void => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(lean)
    ctx.fillStyle = tone
    ctx.beginPath()
    ctx.moveTo(-s * 0.16, -s * 0.62)
    ctx.quadraticCurveTo(s * 0.12, -s * 0.72, s * 0.17, -s * 0.4)
    ctx.quadraticCurveTo(s * 0.12, -s * 0.08, s * 0.32, s * 0.18)
    ctx.quadraticCurveTo(s * 0.52, s * 0.55, s * 0.18, s * 0.78)
    ctx.quadraticCurveTo(-s * 0.28, s * 0.62, -s * 0.26, s * 0.24)
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.02, -s * 0.18, -s * 0.36)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,104,80,.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-s * 0.08, -s * 0.52)
    ctx.quadraticCurveTo(s * 0.16, -s * 0.1, s * 0.04, s * 0.62)
    ctx.moveTo(s * 0.02, -s * 0.48)
    ctx.quadraticCurveTo(-s * 0.14, s * 0.1, s * 0.18, s * 0.6)
    ctx.stroke()
    ctx.fillStyle = tone
    ctx.beginPath()
    ctx.ellipse(s * 0.03, -s * 0.82, s * 0.13, s * 0.16, 0.08, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-s * 0.01, -s * 0.98, s * 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  if (variant === 0) {
    drawFigure(cx - w * 0.05, cy + h * 0.14, h * 0.3, 0.12, stone)
    ctx.fillStyle = shade
    ctx.beginPath()
    ctx.ellipse(cx - w * 0.2, cy + h * 0.16, w * 0.1, h * 0.14, -0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = shade
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(cx + w * 0.18, cy + h * 0.14, w * 0.09, 0, Math.PI * 2)
    ctx.stroke()
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath()
      ctx.moveTo(cx + w * 0.18, cy + h * 0.14 - w * 0.09 + k * w * 0.035)
      ctx.lineTo(cx + w * 0.18, cy + h * 0.14 + w * 0.09)
      ctx.stroke()
    }
    ctx.fillStyle = stone
    ctx.beginPath()
    ctx.ellipse(cx - w * 0.12, cy - h * 0.2, w * 0.13, h * 0.06, -0.5, 0, Math.PI * 2)
    ctx.fill()
  } else if (variant === 1) {
    drawFigure(cx, cy + h * 0.16, h * 0.3, -0.05, stone)
    ctx.fillStyle = stone
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k += 1) {
        ctx.save()
        ctx.translate(cx + side * w * 0.04, cy - h * 0.04)
        ctx.rotate(side * (0.5 + k * 0.18))
        ctx.beginPath()
        ctx.ellipse(side * w * 0.16, -h * 0.08, w * 0.16, h * 0.045, side * 0.35, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    ctx.strokeStyle = stone
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(cx, cy - h * 0.24, w * 0.12, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy - h * 0.24, w * 0.12, 0, Math.PI * 2)
    ctx.stroke()
  } else if (variant === 2) {
    drawFigure(cx - w * 0.2, cy + h * 0.16, h * 0.25, 0.18, stone)
    drawFigure(cx, cy + h * 0.1, h * 0.29, 0, '#f4ecde')
    drawFigure(cx + w * 0.2, cy + h * 0.16, h * 0.25, -0.18, stone)
    ctx.strokeStyle = 'rgba(255,246,224,.8)'
    ctx.lineWidth = 3
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath()
      ctx.arc(cx - w * 0.2 + k * w * 0.2, cy - h * 0.12, w * 0.08, 0.2, Math.PI - 0.2)
      ctx.stroke()
    }
  } else {
    drawFigure(cx, cy + h * 0.14, h * 0.3, 0, stone)
    ctx.fillStyle = '#e4d5b8'
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx, cy - h * 0.12)
      ctx.lineTo(cx + Math.cos(a - 0.04) * w * 0.34, cy - h * 0.12 + Math.sin(a - 0.04) * w * 0.34)
      ctx.lineTo(cx + Math.cos(a + 0.04) * w * 0.34, cy - h * 0.12 + Math.sin(a + 0.04) * w * 0.34)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = stone
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(cx, cy - h * 0.12, w * 0.1, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  const vignette = ctx.createRadialGradient(cx, cy, w * 0.2, cx, cy, w * 0.5)
  vignette.addColorStop(0, 'rgba(0,0,0,0)')
  vignette.addColorStop(1, 'rgba(64,50,34,.32)')
  ctx.fillStyle = vignette
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.4, 0, Math.PI * 2)
  ctx.fill()
}

function drawPlaque(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, subtitle: string): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#3a2f22')
  bg.addColorStop(0.5, '#2a2118')
  bg.addColorStop(1, '#3c3023')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#c9a14d'
  ctx.lineWidth = 8
  ctx.strokeRect(7, 7, w - 14, h - 14)
  ctx.strokeStyle = 'rgba(240,214,156,.55)'
  ctx.lineWidth = 2
  ctx.strokeRect(15, 15, w - 30, h - 30)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f0d79c'
  ctx.shadowColor = 'rgba(0,0,0,.5)'
  ctx.shadowBlur = 4
  ctx.font = `600 ${Math.round(h * 0.26)}px Georgia, "Times New Roman", serif`
  ctx.fillText(title, w / 2, h * 0.39)
  ctx.fillStyle = '#d7bd85'
  ctx.font = `400 ${Math.round(h * 0.145)}px Georgia, "Times New Roman", serif`
  ctx.fillText(subtitle, w / 2, h * 0.7)
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(201,161,77,.65)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(w * 0.32, h * 0.56)
  ctx.lineTo(w * 0.68, h * 0.56)
  ctx.stroke()
  ctx.fillStyle = '#c9a14d'
  ctx.beginPath()
  ctx.arc(w / 2, h * 0.56, 4, 0, Math.PI * 2)
  ctx.fill()
}

function drawRadial(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
  g.addColorStop(0, 'rgba(255,226,176,.85)')
  g.addColorStop(0.35, 'rgba(255,214,158,.38)')
  g.addColorStop(0.7, 'rgba(255,204,146,.1)')
  g.addColorStop(1, 'rgba(255,204,146,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function drawBronzePatina(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#57452f')
  base.addColorStop(0.5, '#3f3123')
  base.addColorStop(1, '#5a4630')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(131)
  for (let i = 0; i < 80; i += 1) {
    const x = r() * w
    const y = r() * h
    const rad = 10 + r() * 55
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    const kind = r()
    if (kind < 0.38) g.addColorStop(0, 'rgba(74,112,98,.32)')
    else if (kind < 0.62) g.addColorStop(0, 'rgba(28,22,16,.34)')
    else if (kind < 0.85) g.addColorStop(0, 'rgba(126,102,72,.24)')
    else g.addColorStop(0, 'rgba(96,78,54,.22)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 40; i += 1) {
    ctx.strokeStyle = r() > 0.5 ? 'rgba(84,116,102,.2)' : 'rgba(30,24,18,.25)'
    ctx.lineWidth = 1 + r() * 2
    ctx.beginPath()
    const x = r() * w
    const y = r() * h
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + r() * 50 - 25, y + r() * 26 - 13, x + r() * 80 - 40, y + r() * 36 - 18, x + r() * 110 - 55, y + r() * 46 - 23)
    ctx.stroke()
  }
}

function drawContactShadow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
  g.addColorStop(0, 'rgba(18,12,8,.82)')
  g.addColorStop(0.42, 'rgba(18,12,8,.48)')
  g.addColorStop(0.75, 'rgba(18,12,8,.14)')
  g.addColorStop(1, 'rgba(18,12,8,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function drawSunPool(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.56)
  g.addColorStop(0, 'rgba(255,231,186,.95)')
  g.addColorStop(0.55, 'rgba(255,214,158,.58)')
  g.addColorStop(0.82, 'rgba(255,204,146,.2)')
  g.addColorStop(1, 'rgba(255,204,146,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'rgba(0,0,0,.62)'
  ctx.fillRect(w * 0.48, 0, w * 0.04, h)
  ctx.fillRect(0, h * 0.36, w, h * 0.045)
  ctx.fillRect(0, h * 0.64, w, h * 0.045)
  ctx.globalCompositeOperation = 'source-over'
}

function drawBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  const v = ctx.createLinearGradient(0, 0, 0, h)
  v.addColorStop(0, 'rgba(255,236,204,.9)')
  v.addColorStop(0.35, 'rgba(255,224,178,.5)')
  v.addColorStop(1, 'rgba(255,214,164,0)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
  const mask = ctx.createLinearGradient(0, 0, w, 0)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(0.18, 'rgba(0,0,0,.55)')
  mask.addColorStop(0.5, 'rgba(0,0,0,.12)')
  mask.addColorStop(0.82, 'rgba(0,0,0,.55)')
  mask.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = mask
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  const r = rng(77)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 7; i += 1) {
    const x = w * (0.12 + i * 0.13)
    ctx.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.14})`
    ctx.fillRect(x, 0, w * 0.025, h)
  }
  ctx.globalCompositeOperation = 'source-over'
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const clean = parts.map((part) => {
    const g = part.index ? part.toNonIndexed() : part.clone()
    part.dispose()
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2))
    }
    return g
  })
  const merged = mergeGeometries(clean, false)
  clean.forEach((g) => g.dispose())
  return merged ?? new THREE.SphereGeometry(0.2, 8, 6)
}

function tubeAlong(points: number[][], radius: number, tubular = 12, radial = 5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false)
}

interface Ring {
  t: number
  rx: number
  rz: number
  cx: number
  cz: number
  fold: number
  phase: number
}

function loftBody(levels: Ring[], radial = 24, folds = 8): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (const level of levels) {
    const weight = 1 - Math.min(1, Math.max(0, (level.t - 0.5) / 0.34))
    for (let i = 0; i <= radial; i += 1) {
      const a = (i / radial) * Math.PI * 2
      const fold = level.fold * weight * (0.6 * Math.sin(a * folds + level.phase + level.t * 4.2) + 0.4 * Math.sin(a * folds * 2 - level.phase * 0.6))
      positions.push(level.cx + Math.cos(a) * level.rx * (1 + fold), level.t, level.cz + Math.sin(a) * level.rz * (1 + fold))
      uvs.push(i / radial, level.t)
    }
  }
  const row = radial + 1
  for (let r = 0; r < levels.length - 1; r += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = r * row + i
      const b = a + row
      const c = a + 1
      const d = b + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function figureBody(): THREE.BufferGeometry {
  return loftBody([
    { t: 0, rx: 0.34, rz: 0.27, cx: 0.03, cz: 0, fold: 0.2, phase: 0 },
    { t: 0.06, rx: 0.37, rz: 0.29, cx: 0.05, cz: 0.01, fold: 0.22, phase: 0.4 },
    { t: 0.16, rx: 0.36, rz: 0.28, cx: 0.07, cz: 0.01, fold: 0.22, phase: 0.9 },
    { t: 0.28, rx: 0.32, rz: 0.25, cx: 0.08, cz: 0, fold: 0.2, phase: 1.4 },
    { t: 0.4, rx: 0.27, rz: 0.21, cx: 0.07, cz: -0.01, fold: 0.16, phase: 1.9 },
    { t: 0.5, rx: 0.22, rz: 0.17, cx: 0.04, cz: -0.02, fold: 0.12, phase: 2.3 },
    { t: 0.58, rx: 0.17, rz: 0.14, cx: 0.01, cz: -0.02, fold: 0.08, phase: 2.6 },
    { t: 0.66, rx: 0.2, rz: 0.15, cx: -0.02, cz: -0.02, fold: 0.06, phase: 2.9 },
    { t: 0.74, rx: 0.27, rz: 0.18, cx: -0.04, cz: -0.01, fold: 0.05, phase: 3.2 },
    { t: 0.8, rx: 0.33, rz: 0.19, cx: -0.04, cz: 0, fold: 0.04, phase: 3.5 },
    { t: 0.84, rx: 0.32, rz: 0.17, cx: -0.03, cz: 0, fold: 0.03, phase: 3.8 },
    { t: 0.87, rx: 0.18, rz: 0.13, cx: -0.01, cz: 0, fold: 0.02, phase: 4 },
    { t: 0.89, rx: 0.09, rz: 0.09, cx: 0, cz: 0, fold: 0, phase: 0 },
  ], 26, 9)
}

function addDrapery(parts: THREE.BufferGeometry[]): void {
  for (const [x, phase, radius] of [[-0.19, 0.4, 0.046], [-0.08, 1.7, 0.052], [0.05, 3.1, 0.05], [0.17, 4.4, 0.044]] as [number, number, number][]) {
    parts.push(tubeAlong([
      [x * 0.55, 0.6, 0.12],
      [x * 0.85 + 0.02 * Math.sin(phase), 0.42, 0.2],
      [x * 1.05 - 0.025 * Math.sin(phase), 0.22, 0.24],
      [x * 1.28, 0.06, 0.27],
    ], radius, 11, 5))
  }
  parts.push(tubeAlong([[-0.28, 0.8, 0.05], [-0.12, 0.7, 0.16], [0.12, 0.62, 0.19], [0.28, 0.5, 0.12], [0.3, 0.34, 0.13]], 0.056, 13, 5))
  parts.push(tubeAlong([[-0.25, 0.74, 0.1], [-0.08, 0.64, 0.19], [0.16, 0.56, 0.18], [0.3, 0.42, 0.1]], 0.04, 12, 5))
  parts.push(tubeAlong([[0.26, 0.82, -0.02], [0.1, 0.6, 0.12], [-0.14, 0.4, 0.16], [-0.25, 0.18, 0.14]], 0.048, 12, 5))
  for (const side of [-1, 1]) {
    const foot = new THREE.SphereGeometry(0.085, 10, 8)
    foot.scale(0.85, 0.55, 1.7)
    foot.translate(side * 0.105, 0.055, 0.19)
    parts.push(foot)
  }
}

function addHead(parts: THREE.BufferGeometry[], yOffset = 0): void {
  const head = new THREE.SphereGeometry(0.105, 14, 12)
  head.scale(0.9, 1.24, 0.98)
  head.translate(0, 0.935 + yOffset, 0.015)
  parts.push(head)
  const nose = new THREE.ConeGeometry(0.022, 0.075, 5)
  nose.rotateX(Math.PI / 2)
  nose.translate(0, 0.93 + yOffset, 0.122)
  parts.push(nose)
  const brow = new THREE.SphereGeometry(0.05, 8, 6)
  brow.scale(1.35, 0.32, 0.55)
  brow.translate(0, 0.975 + yOffset, 0.088)
  parts.push(brow)
  const chin = new THREE.SphereGeometry(0.04, 8, 6)
  chin.scale(1.1, 0.7, 0.9)
  chin.translate(0, 0.868 + yOffset, 0.075)
  parts.push(chin)
  const hair = new THREE.SphereGeometry(0.114, 14, 10)
  hair.scale(1.02, 0.95, 1.0)
  hair.translate(0, 0.99 + yOffset, -0.032)
  parts.push(hair)
  const bun = new THREE.SphereGeometry(0.062, 10, 8)
  bun.scale(1, 0.95, 1)
  bun.translate(0, 0.96 + yOffset, -0.108)
  parts.push(bun)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      const wave = new THREE.TorusGeometry(0.062 - k * 0.01, 0.014, 5, 12, Math.PI * 1.2)
      wave.rotateY(side * 0.5)
      wave.rotateZ(side * (0.3 + k * 0.35))
      wave.translate(side * (0.062 + k * 0.012), (0.985 - k * 0.045) + yOffset, -0.01 - k * 0.02)
      parts.push(wave)
    }
  }
  const diadem = new THREE.TorusGeometry(0.1, 0.012, 6, 20)
  diadem.rotateX(Math.PI / 2 - 0.18)
  diadem.translate(0, 1.005 + yOffset, -0.005)
  parts.push(diadem)
  const neck = new THREE.CylinderGeometry(0.052, 0.064, 0.13, 12)
  neck.translate(0, 0.855 + yOffset, 0)
  parts.push(neck)
}

function addSocle(parts: THREE.BufferGeometry[], radius = 0.3): void {
  const socle = new THREE.CylinderGeometry(radius, radius * 1.08, 0.075, 24)
  socle.translate(0, 0.0375, 0)
  parts.push(socle)
  const torus = new THREE.TorusGeometry(radius * 0.98, 0.018, 6, 24)
  torus.rotateX(Math.PI / 2)
  torus.translate(0, 0.075, 0)
  parts.push(torus)
}

function createMuseGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [figureBody()]
  addDrapery(parts)
  addSocle(parts, 0.3)
  addHead(parts)
  parts.push(tubeAlong([[-0.25, 0.75, 0.0], [-0.36, 0.62, 0.06], [-0.3, 0.44, 0.1], [-0.24, 0.3, 0.12]], 0.045, 12, 5))
  parts.push(tubeAlong([[-0.27, 0.75, 0.01], [-0.35, 0.6, 0.05]], 0.075, 9, 5))
  parts.push(tubeAlong([[0.25, 0.75, 0.0], [0.38, 0.64, 0.12], [0.28, 0.7, 0.26], [0.16, 0.74, 0.3]], 0.042, 12, 5))
  parts.push(tubeAlong([[0.27, 0.75, 0.01], [0.37, 0.65, 0.1]], 0.072, 9, 5))
  const hand = new THREE.SphereGeometry(0.05, 8, 6)
  hand.scale(1, 0.8, 1.1)
  hand.translate(0.16, 0.74, 0.3)
  parts.push(hand)
  const lyreArm = new THREE.TorusGeometry(0.12, 0.016, 6, 14, Math.PI * 1.1)
  lyreArm.rotateZ(0.45)
  lyreArm.translate(0.1, 0.83, 0.31)
  parts.push(lyreArm)
  const lyreBase = new THREE.CylinderGeometry(0.018, 0.022, 0.2, 6)
  lyreBase.translate(0.16, 0.76, 0.31)
  parts.push(lyreBase)
  for (let k = 0; k < 3; k += 1) {
    const string = new THREE.CylinderGeometry(0.006, 0.006, 0.17, 4)
    string.translate(0.1 + k * 0.055, 0.84, 0.31)
    parts.push(string)
  }
  parts.push(tubeAlong([[0.2, 0.79, 0.09], [0.02, 0.58, 0.16], [-0.16, 0.34, 0.12]], 0.036, 11, 5))
  parts.push(tubeAlong([[-0.18, 0.66, 0.08], [-0.05, 0.5, 0.15], [0.1, 0.38, 0.12]], 0.028, 11, 5))
  return mergeParts(parts)
}

function featherGeometry(length: number, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(length * 0.22, width, length * 0.62, width * 0.85, length, 0)
  shape.bezierCurveTo(length * 0.62, -width * 0.85, length * 0.22, -width, 0, 0)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 4 })
  geo.translate(0, 0, -0.01)
  return geo
}

function createVictoryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [figureBody()]
  addDrapery(parts)
  addSocle(parts, 0.3)
  addHead(parts)
  parts.push(tubeAlong([[-0.25, 0.75, 0.0], [-0.36, 0.58, 0.08], [-0.32, 0.38, 0.12]], 0.045, 12, 5))
  parts.push(tubeAlong([[-0.27, 0.75, 0.01], [-0.35, 0.58, 0.06]], 0.075, 9, 5))
  parts.push(tubeAlong([[0.25, 0.75, 0.0], [0.4, 0.88, 0.06], [0.48, 1.06, 0.08]], 0.042, 12, 5))
  parts.push(tubeAlong([[0.27, 0.75, 0.01], [0.39, 0.88, 0.05]], 0.072, 9, 5))
  const hand = new THREE.SphereGeometry(0.05, 8, 6)
  hand.translate(0.48, 1.06, 0.08)
  parts.push(hand)
  const wreath = new THREE.TorusGeometry(0.095, 0.018, 6, 18)
  wreath.rotateX(0.25)
  wreath.translate(0.5, 1.15, 0.08)
  parts.push(wreath)
  for (let k = 0; k < 9; k += 1) {
    const leaf = new THREE.SphereGeometry(0.03, 6, 4)
    leaf.scale(1.3, 0.55, 0.4)
    const a = (k / 9) * Math.PI * 2
    leaf.rotateZ(a)
    leaf.translate(0.5 + Math.cos(a) * 0.095, 1.15 + Math.sin(a) * 0.095, 0.09)
    parts.push(leaf)
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row += 1) {
      const count = row === 0 ? 5 : 3
      for (let k = 0; k < count; k += 1) {
        const len = (row === 0 ? 0.38 : 0.24) + k * (row === 0 ? 0.095 : 0.07)
        const feather = featherGeometry(len, 0.07 + k * 0.008)
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(row === 0 ? 0.05 : -0.08, side * -0.28, side * (0.14 + k * (row === 0 ? 0.19 : 0.16))))
        const m = new THREE.Matrix4().compose(new THREE.Vector3(side * 0.075, 0.79 - k * 0.03, -0.12 - row * 0.035 - k * 0.012), q, new THREE.Vector3(side, 1, 1))
        feather.applyMatrix4(m)
        parts.push(feather)
      }
    }
  }
  parts.push(tubeAlong([[-0.05, 0.82, 0.06], [-0.1, 0.6, 0.16], [0.05, 0.42, 0.16]], 0.034, 11, 5))
  parts.push(tubeAlong([[-0.22, 0.72, 0.06], [-0.08, 0.55, 0.15], [0.12, 0.36, 0.12]], 0.032, 11, 5))
  return mergeParts(parts)
}

function createLampBearerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [figureBody()]
  addDrapery(parts)
  addSocle(parts, 0.3)
  addHead(parts)
  parts.push(tubeAlong([[-0.25, 0.75, 0.0], [-0.33, 0.54, 0.08], [-0.28, 0.34, 0.1]], 0.046, 12, 5))
  parts.push(tubeAlong([[-0.27, 0.75, 0.01], [-0.32, 0.56, 0.06]], 0.076, 9, 5))
  parts.push(tubeAlong([[0.25, 0.75, 0.0], [0.36, 0.88, 0.07], [0.35, 1.04, 0.09]], 0.044, 12, 5))
  parts.push(tubeAlong([[0.27, 0.75, 0.01], [0.35, 0.88, 0.05]], 0.074, 9, 5))
  const hand = new THREE.SphereGeometry(0.052, 8, 6)
  hand.translate(0.35, 1.04, 0.09)
  parts.push(hand)
  const bowl = new THREE.LatheGeometry([new THREE.Vector2(0.04, 0), new THREE.Vector2(0.1, 0.05), new THREE.Vector2(0.13, 0.1), new THREE.Vector2(0.14, 0.135), new THREE.Vector2(0.125, 0.14)], 16)
  bowl.translate(0.35, 1.05, 0.09)
  parts.push(bowl)
  parts.push(tubeAlong([[0.16, 0.8, 0.08], [0.02, 0.58, 0.16], [-0.16, 0.34, 0.1]], 0.034, 11, 5))
  parts.push(tubeAlong([[0.22, 0.72, 0.06], [0.08, 0.54, 0.15], [-0.12, 0.34, 0.1]], 0.032, 11, 5))
  return mergeParts(parts)
}

function createBustGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  parts.push(loftBody([
    { t: 0, rx: 0.2, rz: 0.13, cx: 0, cz: 0, fold: 0.08, phase: 0 },
    { t: 0.12, rx: 0.25, rz: 0.16, cx: 0, cz: 0, fold: 0.12, phase: 0.6 },
    { t: 0.28, rx: 0.33, rz: 0.19, cx: 0, cz: 0, fold: 0.1, phase: 1.2 },
    { t: 0.42, rx: 0.35, rz: 0.18, cx: 0, cz: -0.01, fold: 0.07, phase: 1.8 },
    { t: 0.5, rx: 0.24, rz: 0.14, cx: 0, cz: -0.01, fold: 0.04, phase: 2.2 },
    { t: 0.55, rx: 0.11, rz: 0.11, cx: 0, cz: 0, fold: 0, phase: 0 },
  ], 24, 6))
  parts.push(tubeAlong([[-0.28, 0.34, 0.1], [-0.1, 0.24, 0.17], [0.14, 0.18, 0.15]], 0.042, 10, 5))
  parts.push(tubeAlong([[0.26, 0.42, 0.08], [0.08, 0.3, 0.16], [-0.12, 0.18, 0.14]], 0.038, 10, 5))
  const socle = new THREE.CylinderGeometry(0.24, 0.29, 0.1, 24)
  socle.translate(0, -0.05, 0)
  parts.push(socle)
  addHead(parts, -0.43)
  return mergeParts(parts)
}

function placeStatues(geo: THREE.BufferGeometry, material: THREE.Material, placements: { x: number; y: number; z: number; height: number; yaw: number }[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, material, placements.length)
  const dummy = new THREE.Object3D()
  placements.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z)
    dummy.rotation.set(0, p.yaw, 0)
    dummy.scale.set(p.height, p.height, p.height)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.frustumCulled = false
  return mesh
}

export function buildMorphDecor(env: THREE.DataTexture, mats: Mats): MorphDecor {
  const group = new THREE.Group()
  const batch = new GeoBatch()
  const textures: THREE.Texture[] = []
  const crystalMatrices: THREE.Matrix4[] = []
  const candleMatrices: THREE.Matrix4[] = []
  const flameMatrices: THREE.Matrix4[] = []
  const glowPos: number[] = []
  const glowSize: number[] = []
  const glowColor: number[] = []
  const glowPhase: number[] = []
  const dummy = new THREE.Object3D()
  let phaseSeed = 1
  const addGlow = (x: number, y: number, z: number, size: number, color: [number, number, number]): void => {
    glowPos.push(x, y, z)
    glowSize.push(size)
    glowColor.push(color[0], color[1], color[2])
    phaseSeed = (phaseSeed * 1.618 + 0.7) % 6.28
    glowPhase.push(phaseSeed)
  }
  const pushCrystal = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): void => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, ry, 0)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    crystalMatrices.push(dummy.matrix.clone())
  }
  const pushCandle = (x: number, y: number, z: number): void => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    candleMatrices.push(dummy.matrix.clone())
  }
  const pushFlame = (x: number, y: number, z: number): void => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(0.05, 0.11, 0.05)
    dummy.updateMatrix()
    flameMatrices.push(dummy.matrix.clone())
  }
  const rotatePoint = (x: number, z: number, yaw: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]

  const crystalMat = new THREE.MeshPhysicalMaterial({ color: '#fff6e6', roughness: 0.08, metalness: 0.05, envMap: env, envMapIntensity: 1.7, emissive: '#ffe2b0', emissiveIntensity: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true })
  const waxMat = new THREE.MeshStandardMaterial({ color: '#f4ead8', roughness: 0.5, metalness: 0 })
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fff2cc', toneMapped: false, fog: false })
  const bronzeTex = canvasTexture(512, 512, drawBronzePatina)
  if (bronzeTex) textures.push(bronzeTex)
  const bronzeMat = new THREE.MeshStandardMaterial({ color: bronzeTex ? '#ffffff' : '#4d3b2a', map: bronzeTex, roughness: 0.5, metalness: 0.8, envMap: env, envMapIntensity: 1.0 })
  const orbMat = new THREE.MeshStandardMaterial({ color: '#ffe6bc', emissive: '#ffd090', emissiveIntensity: 1.15, roughness: 0.22, metalness: 0.1 })
  const statueMat = mats.marbleWhite.clone()
  statueMat.color.set('#f2ece2')
  statueMat.roughness = 0.36
  statueMat.envMapIntensity = 0.8
  statueMat.needsUpdate = true

  const stemProfile = [
    new THREE.Vector2(0.04, -0.9),
    new THREE.Vector2(0.1, -0.8),
    new THREE.Vector2(0.055, -0.62),
    new THREE.Vector2(0.14, -0.4),
    new THREE.Vector2(0.07, -0.15),
    new THREE.Vector2(0.17, 0.08),
    new THREE.Vector2(0.08, 0.34),
    new THREE.Vector2(0.13, 0.58),
    new THREE.Vector2(0.05, 0.78),
    new THREE.Vector2(0.08, 0.92),
    new THREE.Vector2(0.02, 1.02),
  ]
  const stemGeo = new THREE.LatheGeometry(stemProfile, 18)

  interface Tier { count: number; radius: number; y: number }
  interface Chandelier { x: number; z: number; topY: number; bodyY: number; scale: number; tiers: Tier[] }
  const chandeliers: Chandelier[] = [
    { x: 0, z: 4.92, topY: 8.18, bodyY: 6.62, scale: 1, tiers: [{ count: 10, radius: 1.05, y: -0.36 }, { count: 8, radius: 0.72, y: 0.12 }] },
    { x: 0, z: 10.68, topY: 8.18, bodyY: 6.62, scale: 1, tiers: [{ count: 10, radius: 1.05, y: -0.36 }, { count: 8, radius: 0.72, y: 0.12 }] },
    { x: 0, z: -4.4, topY: 10.2, bodyY: 7.38, scale: 1.3, tiers: [{ count: 12, radius: 1.45, y: -0.52 }, { count: 10, radius: 1.08, y: -0.04 }, { count: 8, radius: 0.74, y: 0.42 }] },
    { x: 0.45, z: -12.6, topY: 9.3, bodyY: 7.02, scale: 0.92, tiers: [{ count: 10, radius: 1.0, y: -0.38 }, { count: 8, radius: 0.68, y: 0.1 }] },
  ]
  for (const ch of chandeliers) {
    const base = new THREE.Matrix4().compose(new THREE.Vector3(ch.x, ch.bodyY, ch.z), new THREE.Quaternion(), new THREE.Vector3(ch.scale, ch.scale, ch.scale))
    batch.addShared(stemGeo, mats.gold, base.clone())
    batch.add(new THREE.SphereGeometry(0.12 * ch.scale, 12, 8), mats.goldBright, ch.x, ch.bodyY + 1.02 * ch.scale, ch.z)
    batch.add(new THREE.TorusGeometry(0.15 * ch.scale, 0.022 * ch.scale, 6, 20), mats.gold, ch.x, ch.bodyY + 0.78 * ch.scale, ch.z, Math.PI / 2, 0, 0)
    const bottomY = ch.bodyY - 0.92 * ch.scale
    pushCrystal(ch.x, bottomY - 0.12 * ch.scale, ch.z, 0.09 * ch.scale, 0.22 * ch.scale, 0.09 * ch.scale, 0.4)
    addGlow(ch.x, ch.bodyY, ch.z, 1.55 * ch.scale, [1, 0.82, 0.56])
    const chainTop = ch.topY
    const chainBottom = ch.bodyY + 1.05 * ch.scale
    const links = Math.max(2, Math.round((chainTop - chainBottom) / (0.13 * ch.scale)))
    for (let i = 0; i <= links; i += 1) {
      const y = chainTop - (i / links) * (chainTop - chainBottom)
      batch.add(new THREE.TorusGeometry(0.048 * ch.scale, 0.013 * ch.scale, 5, 10), mats.gold, ch.x, y, ch.z, 0, i % 2 === 0 ? 0 : Math.PI / 2, 0, 1, 1.35, 1)
    }
    batch.add(new THREE.CylinderGeometry(0.018 * ch.scale, 0.018 * ch.scale, Math.max(0.05, chainTop - chainBottom), 6), mats.goldDark, ch.x, (chainTop + chainBottom) / 2, ch.z)
    for (const tier of ch.tiers) {
      const radius = tier.radius * ch.scale
      const tierY = ch.bodyY + tier.y * ch.scale
      const tipY = tierY + 0.22 * ch.scale
      const armGeo = tubeAlong([[0.09 * ch.scale, 0, 0], [radius * 0.5, -0.18 * ch.scale, 0], [radius * 0.9, 0.02 * ch.scale, 0], [radius, 0.22 * ch.scale, 0]], 0.027 * ch.scale, 12, 5)
      const tips: [number, number, number][] = []
      for (let i = 0; i < tier.count; i += 1) {
        const a = (i / tier.count) * Math.PI * 2
        const m = new THREE.Matrix4().makeTranslation(ch.x, tierY, ch.z).multiply(new THREE.Matrix4().makeRotationY(a - Math.PI / 2))
        batch.addShared(armGeo, mats.gold, m)
        const tx = Math.sin(a) * radius
        const tz = Math.cos(a) * radius
        tips.push([ch.x + tx, tipY, ch.z + tz])
        batch.add(new THREE.CylinderGeometry(0.052 * ch.scale, 0.034 * ch.scale, 0.06 * ch.scale, 8), mats.gold, ch.x + tx, tipY + 0.02 * ch.scale, ch.z + tz)
        pushCandle(ch.x + tx, tipY + 0.13 * ch.scale, ch.z + tz)
        pushFlame(ch.x + tx, tipY + 0.27 * ch.scale, ch.z + tz)
        addGlow(ch.x + tx, tipY + 0.28 * ch.scale, ch.z + tz, 0.24 * ch.scale, [1, 0.88, 0.66])
        pushCrystal(ch.x + tx, tipY - 0.1 * ch.scale, ch.z + tz, 0.038 * ch.scale, 0.1 * ch.scale, 0.038 * ch.scale, a)
        pushCrystal(ch.x + tx * 0.98, tipY - 0.22 * ch.scale, ch.z + tz * 0.98, 0.03 * ch.scale, 0.075 * ch.scale, 0.03 * ch.scale, a + 0.5)
        addGlow(ch.x + tx, tipY - 0.1 * ch.scale, ch.z + tz, 0.1 * ch.scale, [1, 0.92, 0.78])
      }
      for (let i = 0; i < tier.count; i += 1) {
        const p0 = tips[i]
        const p1 = tips[(i + 1) % tier.count]
        for (let s = 1; s <= 4; s += 1) {
          const t = s / 5
          const x = p0[0] + (p1[0] - p0[0]) * t
          const z = p0[2] + (p1[2] - p0[2]) * t
          const y = p0[1] - 0.17 * ch.scale * Math.sin(Math.PI * t)
          pushCrystal(x, y, z, 0.026 * ch.scale, 0.062 * ch.scale, 0.026 * ch.scale, t * 3)
        }
      }
      const ring = new THREE.TorusGeometry(radius * 0.62, 0.016 * ch.scale, 6, 32)
      batch.addShared(ring, mats.gold, new THREE.Matrix4().makeTranslation(ch.x, tierY + 0.02 * ch.scale, ch.z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)))
      ring.dispose()
      armGeo.dispose()
    }
  }

  const addSconce = (x: number, y: number, z: number, yaw: number): void => {
    const back = new THREE.SphereGeometry(0.12, 10, 8)
    back.scale(0.55, 1.15, 0.3)
    const bm = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1))
    batch.addShared(back, mats.gold, bm)
    for (const side of [-1, 1]) {
      const armPts = [[side * 0.04, 0.0, 0.04], [side * 0.17, -0.08, 0.16], [side * 0.22, 0.04, 0.24], [side * 0.22, 0.15, 0.25]]
      const armGeo = tubeAlong(armPts, 0.018, 9, 4)
      batch.addShared(armGeo, mats.gold, bm)
      armGeo.dispose()
      const [lx, lz] = rotatePoint(side * 0.22, 0.25, yaw)
      const tx = x + lx
      const tz = z + lz
      const ty = y + 0.15
      batch.add(new THREE.CylinderGeometry(0.038, 0.025, 0.045, 8), mats.gold, tx, ty + 0.015, tz)
      pushCandle(tx, ty + 0.1, tz)
      pushFlame(tx, ty + 0.23, tz)
      addGlow(tx, ty + 0.24, tz, 0.18, [1, 0.87, 0.64])
      pushCrystal(tx, ty - 0.08, tz, 0.03, 0.08, 0.03, side)
      pushCrystal(tx + side * 0.02, ty - 0.18, tz, 0.022, 0.06, 0.022, side + 0.5)
      addGlow(tx, ty - 0.08, tz, 0.085, [1, 0.92, 0.78])
    }
  }
  for (const side of [-1, 1]) {
    addSconce(side * 10.32, 3.15, -4.4 - 1.55, side > 0 ? -Math.PI / 2 : Math.PI / 2)
    addSconce(side * 10.32, 3.15, -4.4 + 1.55, side > 0 ? -Math.PI / 2 : Math.PI / 2)
  }

  const crystalGeo = new THREE.OctahedronGeometry(1, 0)
  if (crystalMatrices.length > 0) {
    const mesh = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalMatrices.length)
    crystalMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    group.add(mesh)
  } else {
    crystalGeo.dispose()
  }
  const candleGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.2, 6)
  if (candleMatrices.length > 0) {
    const mesh = new THREE.InstancedMesh(candleGeo, waxMat, candleMatrices.length)
    candleMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    group.add(mesh)
  } else {
    candleGeo.dispose()
  }
  const flameGeo = new THREE.SphereGeometry(1, 8, 6)
  if (flameMatrices.length > 0) {
    const mesh = new THREE.InstancedMesh(flameGeo, flameMat, flameMatrices.length)
    flameMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    group.add(mesh)
  } else {
    flameGeo.dispose()
  }

  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float aSize; attribute vec3 aColor; attribute float aPhase; uniform float uTime; varying vec3 vColor; varying float vAlpha; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; float tw=0.84+0.16*sin(uTime*1.5+aPhase); gl_PointSize=min(72.0, aSize*(320.0/max(0.1,-mv.z))*tw); vColor=aColor; vAlpha=tw; }`,
    fragmentShader: `varying vec3 vColor; varying float vAlpha; void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); float a=pow(max(0.0,1.0-d*2.0),2.6)*vAlpha; if(a<0.004) discard; gl_FragColor=vec4(vColor,a); }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  })
  if (glowPos.length > 0) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3))
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(glowSize, 1))
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(glowColor, 3))
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(glowPhase, 1))
    const points = new THREE.Points(geo, glowMat)
    points.frustumCulled = false
    group.add(points)
  }

  const radialTex = canvasTexture(128, 128, drawRadial)
  if (radialTex) textures.push(radialTex)
  if (radialTex) {
    const poolMat = new THREE.MeshBasicMaterial({ map: radialTex, color: '#ffd6a2', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })
    const pools: [number, number, number, number, number][] = [
      [0, 0.035, 4.92, 6.4, 5.0],
      [0, 0.035, 10.68, 6.4, 5.0],
      [0, 0.04, -4.4, 8.0, 6.2],
      [0.45, 1.515, -13.4, 4.8, 2.2],
    ]
    const poolGeos = pools.map(([x, y, z, w, h]) => {
      const geo = new THREE.PlaneGeometry(w, h)
      geo.rotateX(-Math.PI / 2)
      geo.translate(x, y, z)
      return geo
    })
    const mergedPool = mergeGeometries(poolGeos, false)
    poolGeos.forEach((geo) => geo.dispose())
    if (mergedPool) {
      const pool = new THREE.Mesh(mergedPool, poolMat)
      pool.renderOrder = 2
      group.add(pool)
    }
  }

  const sunPoolTex = canvasTexture(256, 128, drawSunPool)
  if (sunPoolTex) textures.push(sunPoolTex)
  if (sunPoolTex) {
    const sunMat = new THREE.MeshBasicMaterial({ map: sunPoolTex, color: '#ffd7a2', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })
    const bayCenters = [2.04, 4.92, 7.8, 10.68, 13.56]
    const sunGeos: THREE.BufferGeometry[] = []
    for (const z of bayCenters) {
      const geo = new THREE.PlaneGeometry(4.8, 2.3)
      geo.rotateX(-Math.PI / 2)
      geo.translate(-3.15, 0.033, z)
      sunGeos.push(geo)
    }
    for (const side of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(2.9, 2.1)
      geo.rotateX(-Math.PI / 2)
      geo.translate(side * 8.3, 0.033, -4.4)
      sunGeos.push(geo)
    }
    const mergedSun = mergeGeometries(sunGeos, false)
    sunGeos.forEach((geo) => geo.dispose())
    if (mergedSun) {
      const pool = new THREE.Mesh(mergedSun, sunMat)
      pool.renderOrder = 2.2
      group.add(pool)
    }
  }
  const beamTex = canvasTexture(128, 256, drawBeam)
  if (beamTex) textures.push(beamTex)
  if (beamTex) {
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const addQuad = (a: number[], b: number[], c: number[], d: number[]): void => {
      const base = positions.length / 3
      positions.push(...a, ...b, ...c, ...d)
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    for (const z of [2.04, 4.92, 7.8, 10.68, 13.56]) {
      addQuad([-6.02, 4.0, z - 0.72], [-6.02, 4.0, z + 0.72], [-1.85, 0.08, z + 1.02], [-1.85, 0.08, z - 1.02])
    }
    addQuad([-10.28, 4.0, -4.4 - 0.68], [-10.28, 4.0, -4.4 + 0.68], [-7.0, 0.08, -4.4 + 0.92], [-7.0, 0.08, -4.4 - 0.92])
    addQuad([10.28, 4.0, -4.4 + 0.68], [10.28, 4.0, -4.4 - 0.68], [7.0, 0.08, -4.4 - 0.92], [7.0, 0.08, -4.4 + 0.92])
    const beamGeo = new THREE.BufferGeometry()
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    beamGeo.setIndex(indices)
    const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: '#ffd6a0', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })
    const beams = new THREE.Mesh(beamGeo, beamMat)
    beams.renderOrder = 2.5
    beams.frustumCulled = false
    group.add(beams)
  }
  const contactTex = canvasTexture(128, 128, drawContactShadow)
  if (contactTex) textures.push(contactTex)
  if (contactTex) {
    const shadowMat = new THREE.MeshBasicMaterial({ map: contactTex, color: '#160f0a', transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false })
    const spots: [number, number, number, number, number][] = [
      [0, 0.026, -4.4, 3.4, 3.4],
      [-7.9, 0.026, -4.4, 2.6, 2.6],
      [7.9, 0.026, -4.4, 2.6, 2.6],
      [1.25, 1.526, -13.4, 2.2, 2.2],
      [-2.0, 1.526, -13.15, 1.7, 1.7],
      [-4.9, 0.026, -8.75, 1.7, 1.7],
      [4.9, 0.026, -8.75, 1.7, 1.7],
      [-4.9, 0.026, -0.25, 1.7, 1.7],
      [4.9, 0.026, -0.25, 1.7, 1.7],
      [-4.5, 0.026, 8.32, 1.6, 1.5],
      [4.5, 0.026, 8.32, 1.6, 1.5],
      [-5.2, 0.026, 3.48, 1.05, 1.05],
      [5.2, 0.026, 3.48, 1.05, 1.05],
      [-5.2, 0.026, 9.24, 1.05, 1.05],
      [5.2, 0.026, 9.24, 1.05, 1.05],
      [-3.98, 0.026, -9.88, 1.25, 1.25],
      [3.98, 0.026, -9.88, 1.25, 1.25],
      [-3.98, 1.526, -12.35, 1.25, 1.25],
      [3.98, 1.526, -12.35, 1.25, 1.25],
    ]
    const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shadowMat, spots.length)
    spots.forEach(([x, y, z, sx, sz], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.set(sx, sz, 1)
      dummy.updateMatrix()
      shadowMesh.setMatrixAt(i, dummy.matrix)
    })
    shadowMesh.instanceMatrix.needsUpdate = true
    shadowMesh.frustumCulled = false
    shadowMesh.renderOrder = 1.5
    group.add(shadowMesh)
  }

  const museGeo = createMuseGeometry()
  const victoryGeo = createVictoryGeometry()
  const lampGeo = createLampBearerGeometry()
  const bustGeo = createBustGeometry()

  const muses = [
    { x: -2.0, y: 2.0, z: -13.15, height: 2.0, yaw: 0.08 },
    { x: -4.9, y: 0.95, z: -8.75, height: 1.85, yaw: 0.3 },
    { x: 4.9, y: 0.95, z: -8.75, height: 1.85, yaw: -0.3 },
  ]
  const victories = [
    { x: -4.5, y: 0.9, z: 8.32, height: 1.95, yaw: Math.PI },
    { x: 4.5, y: 0.9, z: 8.32, height: 1.95, yaw: Math.PI },
    { x: -4.9, y: 0.95, z: -0.25, height: 1.85, yaw: 0.3 },
    { x: 4.9, y: 0.95, z: -0.25, height: 1.85, yaw: -0.3 },
  ]
  const lamps = [
    { x: -3.98, y: 1.26, z: -9.88, height: 1.35, yaw: 0 },
    { x: 3.98, y: 1.26, z: -9.88, height: 1.35, yaw: 0 },
    { x: -3.98, y: 2.7, z: -12.35, height: 1.35, yaw: 0 },
    { x: 3.98, y: 2.7, z: -12.35, height: 1.35, yaw: 0 },
  ]
  const busts = [
    { x: -5.2, y: 1.2, z: 3.48, height: 0.72, yaw: Math.PI / 2 },
    { x: 5.2, y: 1.2, z: 3.48, height: 0.72, yaw: -Math.PI / 2 },
    { x: -5.2, y: 1.2, z: 9.24, height: 0.72, yaw: Math.PI / 2 },
    { x: 5.2, y: 1.2, z: 9.24, height: 0.72, yaw: -Math.PI / 2 },
  ]
  group.add(placeStatues(museGeo, statueMat, muses))
  group.add(placeStatues(victoryGeo, statueMat, victories))
  group.add(placeStatues(lampGeo, bronzeMat, lamps))
  group.add(placeStatues(bustGeo, statueMat, busts))

  const orbGeo = new THREE.SphereGeometry(0.115, 14, 12)
  const orbMesh = new THREE.InstancedMesh(orbGeo, orbMat, lamps.length)
  lamps.forEach((lamp, i) => {
    const [ox, oz] = rotatePoint(0.35 * lamp.height, 0.09 * lamp.height, lamp.yaw)
    const px = lamp.x + ox
    const py = lamp.y + 1.27 * lamp.height
    const pz = lamp.z + oz
    dummy.position.set(px, py, pz)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1.1, 1)
    dummy.updateMatrix()
    orbMesh.setMatrixAt(i, dummy.matrix)
    addGlow(px, py, pz, 0.55, [1, 0.82, 0.52])
  })
  orbMesh.instanceMatrix.needsUpdate = true
  orbMesh.frustumCulled = false
  group.add(orbMesh)

  batch.cylinder(0.48, 0.54, 0.5, 24, mats.marbleRose, muses[0].x, 1.75, muses[0].z)
  batch.cylinder(0.5, 0.5, 0.07, 24, mats.gold, muses[0].x, 1.985, muses[0].z)
  for (const p of muses.slice(1)) {
    batch.cylinder(0.46, 0.52, 0.95, 24, mats.marbleRose, p.x, 0.475, p.z)
    batch.cylinder(0.49, 0.49, 0.07, 24, mats.gold, p.x, 0.92, p.z)
  }
  for (const p of victories.slice(0, 2)) {
    batch.box(0.95, 0.9, 0.55, mats.marbleRose, p.x, 0.45, p.z)
    batch.box(1.05, 0.09, 0.65, mats.gold, p.x, 0.905, p.z)
  }
  for (const p of victories.slice(2)) {
    batch.cylinder(0.46, 0.52, 0.95, 24, mats.marbleRose, p.x, 0.475, p.z)
    batch.cylinder(0.49, 0.49, 0.07, 24, mats.gold, p.x, 0.92, p.z)
  }
  for (const b of busts) {
    batch.cylinder(0.24, 0.3, 1.2, 20, mats.marbleWhite, b.x, 0.6, b.z)
    batch.box(0.52, 0.12, 0.52, mats.marbleRose, b.x, 0.06, b.z)
    batch.box(0.5, 0.07, 0.5, mats.gold, b.x, 1.22, b.z)
    batch.box(0.36, 0.34, 0.07, mats.goldDark, b.x, 0.86, b.z + (b.x < 0 ? 0.02 : 0.02), 0, b.yaw, 0)
  }

  const reliefTextures = [0, 1, 2, 3].map((v) => canvasTexture(512, 512, (ctx, w, h) => drawRelief(ctx, w, h, v)))
  const reliefMats = reliefTextures.map((tex, i) => {
    if (tex) textures.push(tex)
    return new THREE.MeshStandardMaterial({ color: tex ? '#ffffff' : ['#e9dfcc', '#e2d6c0', '#eadfcd', '#e4d8c3'][i], map: tex, roughness: 0.55, metalness: 0.05, envMap: env, envMapIntensity: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.03 })
  })
  const reliefPlacements: { x: number; y: number; z: number; yaw: number; variant: number; scale: number }[] = [
    { x: -5.51, y: 3.72, z: -7.85, yaw: Math.PI / 2, variant: 0, scale: 0.88 },
    { x: 5.51, y: 3.72, z: -7.85, yaw: -Math.PI / 2, variant: 1, scale: 0.88 },
    { x: -5.51, y: 3.72, z: -0.95, yaw: Math.PI / 2, variant: 2, scale: 0.88 },
    { x: 5.51, y: 3.72, z: -0.95, yaw: -Math.PI / 2, variant: 3, scale: 0.88 },
    { x: -5.35, y: 3.7, z: -12.4, yaw: Math.PI / 2, variant: 1, scale: 0.72 },
    { x: 5.35, y: 3.7, z: -12.4, yaw: -Math.PI / 2, variant: 3, scale: 0.72 },
  ]
  for (const rp of reliefPlacements) {
    const relief = new THREE.Mesh(new THREE.CircleGeometry(0.92, 48), reliefMats[rp.variant % reliefMats.length])
    relief.position.set(rp.x, rp.y, rp.z)
    relief.rotation.y = rp.yaw
    relief.scale.set(rp.scale * 0.88, rp.scale * 1.08, 1)
    group.add(relief)
    batch.add(new THREE.TorusGeometry(0.86, 0.045, 8, 48), mats.gold, rp.x + Math.sin(rp.yaw) * 0.02, rp.y, rp.z + Math.cos(rp.yaw) * 0.02, 0, rp.yaw, 0, rp.scale * 0.92, rp.scale * 1.14, rp.scale * 0.92)
    batch.add(new THREE.TorusGeometry(0.82, 0.018, 6, 48), mats.goldBright, rp.x + Math.sin(rp.yaw) * 0.035, rp.y, rp.z + Math.cos(rp.yaw) * 0.035, 0, rp.yaw, 0, rp.scale * 0.92, rp.scale * 1.14, rp.scale * 0.92)
  }

  interface PlaqueDef { x: number; y: number; z: number; yaw: number; w: number; h: number; title: string; subtitle: string }
  const plaques: PlaqueDef[] = [
    { x: -7.0, y: 0.64, z: -4.4, yaw: Math.PI / 2, w: 0.5, h: 0.22, title: 'THE GYROID', subtitle: 'Minimal Surface' },
    { x: 7.0, y: 0.64, z: -4.4, yaw: -Math.PI / 2, w: 0.5, h: 0.22, title: 'THE KNOT', subtitle: 'Trefoil in Three Strands' },
    { x: 0, y: 0.6, z: -3.36, yaw: 0, w: 0.52, h: 0.24, title: 'THE BLOOM', subtitle: 'Porcelain in Respiration' },
    { x: 1.25, y: 1.94, z: -12.53, yaw: 0, w: 0.42, h: 0.2, title: 'THE SEED', subtitle: 'Recursive Aperture' },
    { x: 0, y: 5.98, z: 8.55, yaw: Math.PI, w: 1.9, h: 0.34, title: 'GALERIE DES FORMES VIVANTES', subtitle: 'Ouverte à l’infini' },
    { x: 0.2, y: 0.88, z: -12.18, yaw: 0, w: 1.7, h: 0.36, title: 'L’INFINI EST À L’INTÉRIEUR', subtitle: 'Musée Morphé' },
    { x: -5.47, y: 2.72, z: -7.85, yaw: Math.PI / 2, w: 0.68, h: 0.2, title: 'LA MUSIQUE', subtitle: 'Relief en marbre' },
    { x: 5.47, y: 2.72, z: -7.85, yaw: -Math.PI / 2, w: 0.68, h: 0.2, title: 'LA VICTOIRE', subtitle: 'Relief en marbre' },
  ]
  plaques.forEach((pl) => {
    const tex = canvasTexture(512, Math.round(512 * (pl.h / pl.w)), (ctx, w, h) => drawPlaque(ctx, w, h, pl.title, pl.subtitle))
    if (tex) textures.push(tex)
    const mat = new THREE.MeshStandardMaterial({ color: tex ? '#ffffff' : '#2c241b', map: tex, roughness: 0.36, metalness: 0.55, envMap: env, envMapIntensity: 0.8 })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pl.w, pl.h), mat)
    mesh.position.set(pl.x, pl.y, pl.z)
    mesh.rotation.y = pl.yaw
    group.add(mesh)
    const dx = Math.sin(pl.yaw) * 0.012
    const dz = Math.cos(pl.yaw) * 0.012
    batch.box(pl.w + 0.07, 0.035, 0.035, mats.gold, pl.x + dx, pl.y + pl.h / 2 + 0.015, pl.z + dz, 0, pl.yaw, 0)
    batch.box(pl.w + 0.07, 0.035, 0.035, mats.gold, pl.x + dx, pl.y - pl.h / 2 - 0.015, pl.z + dz, 0, pl.yaw, 0)
    batch.box(0.035, pl.h + 0.07, 0.035, mats.gold, pl.x + dx + Math.cos(pl.yaw) * (pl.w / 2 + 0.015), pl.y, pl.z + dz - Math.sin(pl.yaw) * (pl.w / 2 + 0.015), 0, pl.yaw, 0)
    batch.box(0.035, pl.h + 0.07, 0.035, mats.gold, pl.x + dx - Math.cos(pl.yaw) * (pl.w / 2 + 0.015), pl.y, pl.z + dz + Math.sin(pl.yaw) * (pl.w / 2 + 0.015), 0, pl.yaw, 0)
  })

  batch.build(group)
  return { group, textures, animatedMaterials: [glowMat] }
}

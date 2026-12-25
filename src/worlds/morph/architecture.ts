import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface MorphArchitecture {
  group: THREE.Group
  textures: THREE.Texture[]
  mats: Mats
}

type Tex = THREE.Texture | null

const NAVE = { halfW: 6.2, z0: 0.6, z1: 15.0, wallH: 4.8, soffitY: 8.2, soffitHalf: 3.4 }
const CROSS = { halfW: 5.8, z0: -9.4, z1: 0.6, centerZ: -4.4, wallH: 6.2, domeR: 5.8, domeRise: 4.2 }
const CHAPEL = { innerX: 5.8, outerX: 10.4, z0: -7.0, z1: -1.8, height: 5.2 }
const APSE = { halfW: 5.4, z0: -14.6, z1: -9.9, height: 6.2, domeCenterZ: -12.25, stairStart: -10.0, stairEnd: -12.2, daisY: 1.5, stairHalf: 3.8 }

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number], linear = false): Tex {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  draw(ctx, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  if (repeat) texture.repeat.set(repeat[0], repeat[1])
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function drawVeins(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const r = rng(seed)
  for (let i = 0; i < 24; i += 1) {
    const x = r() * w
    const y = r() * h
    ctx.strokeStyle = `rgba(${120 + r() * 50},${112 + r() * 44},${104 + r() * 40},${0.05 + r() * 0.08})`
    ctx.lineWidth = 1 + r() * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + r() * 160 - 80, y + r() * 80 - 40, x + r() * 220 - 110, y + r() * 120 - 60, x + r() * 300 - 150, y + r() * 160 - 80)
    ctx.stroke()
  }
}

function drawParquet(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#c39a62')
  base.addColorStop(0.5, '#b58a52')
  base.addColorStop(1, '#c9a068')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(9)
  const cells = 4
  const s = w / cells
  const tones = ['#c79d64', '#b88b52', '#d0a971', '#ad7f48', '#c2965c']
  for (let j = 0; j < cells; j += 1) {
    for (let i = 0; i < cells; i += 1) {
      const x = i * s
      const y = j * s
      const border = s * 0.1
      ctx.fillStyle = '#7a532d'
      ctx.fillRect(x, y, s, s)
      ctx.fillStyle = tones[(i + j * 2) % tones.length]
      ctx.fillRect(x + border, y + border, s - border * 2, s - border * 2)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x + border, y + border, s - border * 2, s - border * 2)
      ctx.clip()
      ctx.translate(x + s / 2, y + s / 2)
      const dir = (i + j) % 2 === 0 ? 1 : -1
      ctx.rotate(dir * Math.PI / 4)
      ctx.strokeStyle = 'rgba(86,52,24,.3)'
      ctx.lineWidth = 2
      for (let k = -10; k <= 10; k += 1) {
        ctx.beginPath()
        ctx.moveTo(-s, k * s * 0.09)
        ctx.lineTo(s, k * s * 0.09)
        ctx.stroke()
      }
      ctx.restore()
      ctx.save()
      ctx.translate(x + s / 2, y + s / 2)
      ctx.rotate(Math.PI / 4)
      const d = s * 0.24
      ctx.fillStyle = '#8a6034'
      ctx.fillRect(-d, -d, d * 2, d * 2)
      ctx.fillStyle = tones[(i + j + 2) % tones.length]
      ctx.fillRect(-d + border * 0.45, -d + border * 0.45, d * 2 - border * 0.9, d * 2 - border * 0.9)
      ctx.strokeStyle = 'rgba(86,52,24,.35)'
      ctx.lineWidth = 2
      for (let k = -3; k <= 3; k += 1) {
        ctx.beginPath()
        ctx.moveTo(-d, k * d * 0.28)
        ctx.lineTo(d, k * d * 0.28)
        ctx.stroke()
      }
      ctx.restore()
      for (const [cx, cy] of [[x + border * 0.5, y + border * 0.5], [x + s - border * 0.5, y + border * 0.5], [x + border * 0.5, y + s - border * 0.5], [x + s - border * 0.5, y + s - border * 0.5]]) {
        ctx.fillStyle = '#8a6034'
        ctx.beginPath()
        ctx.arc(cx, cy, border * 0.34, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#d8b57c'
        ctx.beginPath()
        ctx.arc(cx, cy, border * 0.15, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(255,231,190,.18)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x + border + 4, y + border + 4, s - border * 2 - 8, s - border * 2 - 8)
      ctx.strokeStyle = 'rgba(70,42,20,.55)'
      ctx.lineWidth = 3
      ctx.strokeRect(x, y, s, s)
    }
  }
  for (let n = 0; n < 420; n += 1) {
    ctx.strokeStyle = `rgba(${68 + r() * 42},${40 + r() * 26},18,${0.035 + r() * 0.05})`
    ctx.lineWidth = 1
    const y = r() * h
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(w * 0.3, y + r() * 10 - 5, w * 0.7, y + r() * 10 - 5, w, y)
    ctx.stroke()
  }
}

function drawMedallion(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cx = w / 2
  const cy = h / 2
  ctx.fillStyle = '#e9dfcd'
  ctx.fillRect(0, 0, w, h)
  drawVeins(ctx, w, h, 3)
  ctx.fillStyle = '#c9a39c'
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.47, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c9a14d'
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.455, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#efe6d6'
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.435, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#a7b7a6'
  ctx.lineWidth = w * 0.018
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.4, 0, Math.PI * 2)
  ctx.stroke()
  const R = w * 0.39
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2
    const a2 = ((i + 1) / 32) * Math.PI * 2
    const rOut = i % 2 === 0 ? R : R * 0.62
    const r2 = i % 2 === 0 ? R : R * 0.62
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut)
    ctx.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2)
    ctx.closePath()
    ctx.fillStyle = i % 4 === 0 ? '#c9a39c' : i % 4 === 2 ? '#a7b7a6' : '#e7d9c2'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,90,50,.22)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = '#f1e7d4'
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.42, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#c9a14d'
  ctx.lineWidth = w * 0.012
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.42, 0, Math.PI * 2)
  ctx.stroke()
  for (let i = 0; i < 12; i += 1) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((i / 12) * Math.PI * 2)
    ctx.fillStyle = i % 2 ? '#c9a39c' : '#b99a5c'
    ctx.beginPath()
    ctx.ellipse(R * 0.22, 0, R * 0.16, R * 0.055, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#c9a14d'
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.11, 0, Math.PI * 2)
  ctx.fill()
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2
    ctx.fillStyle = i % 2 ? '#c9a14d' : '#efe6d6'
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * w * 0.465, cy + Math.sin(a) * w * 0.465, w * 0.006, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawChecker(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#efe6d6'
  ctx.fillRect(0, 0, w, h)
  const n = 8
  const s = w / n
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      if ((i + j) % 2 === 0) {
        ctx.fillStyle = '#c9a39c'
        ctx.fillRect(i * s, j * s, s, s)
      }
    }
  }
  drawVeins(ctx, w, h, 12)
  ctx.strokeStyle = 'rgba(180,150,90,.35)'
  ctx.lineWidth = 2
  for (let i = 0; i <= n; i += 1) {
    ctx.beginPath()
    ctx.moveTo(i * s, 0)
    ctx.lineTo(i * s, h)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i * s)
    ctx.lineTo(w, i * s)
    ctx.stroke()
  }
}

function drawMarble(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#f4efe5')
  g.addColorStop(0.35, '#ece5d8')
  g.addColorStop(0.7, '#e8e2d8')
  g.addColorStop(1, '#f1ebe1')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const r = rng(23)
  for (let i = 0; i < 22; i += 1) {
    const cx = r() * w
    const cy = r() * h
    const rad = 60 + r() * 160
    const cloud = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
    const cool = r() > 0.5
    cloud.addColorStop(0, cool ? 'rgba(178,194,206,.16)' : 'rgba(214,196,184,.14)')
    cloud.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = cloud
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
  }
  for (let pass = 0; pass < 2; pass += 1) {
    const seed = pass === 0 ? 37 : 61
    const rr = rng(seed)
    for (let i = 0; i < 18; i += 1) {
      const x = rr() * w
      const y = rr() * h
      const length = 120 + rr() * 260
      const angle = (rr() - 0.5) * 1.2
      const cool = rr() > 0.38
      ctx.strokeStyle = cool ? `rgba(118,136,150,${0.12 + rr() * 0.14})` : `rgba(160,126,120,${0.1 + rr() * 0.12})`
      ctx.lineWidth = 1 + rr() * (pass === 0 ? 2.2 : 4.2)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x + Math.cos(angle) * length * 0.35 + rr() * 40 - 20, y + Math.sin(angle) * length * 0.35 + rr() * 30 - 15, x + Math.cos(angle) * length * 0.7 + rr() * 60 - 30, y + Math.sin(angle) * length * 0.7 + rr() * 40 - 20, x + Math.cos(angle) * length, y + Math.sin(angle) * length)
      ctx.stroke()
      if (rr() > 0.55) {
        ctx.strokeStyle = cool ? 'rgba(110,130,146,.08)' : 'rgba(150,116,112,.07)'
        ctx.lineWidth = 8 + rr() * 10
        ctx.stroke()
      }
    }
  }
  const vignette = ctx.createLinearGradient(0, 0, 0, h)
  vignette.addColorStop(0, 'rgba(255,255,255,.08)')
  vignette.addColorStop(1, 'rgba(120,104,88,.06)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, w, h)
}

function drawCoffer(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#cdb074')
  bg.addColorStop(0.5, '#a98a52')
  bg.addColorStop(1, '#d6ba7c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const cols = 4
  const rows = 2
  const cw = w / cols
  const ch = h / rows
  const palettes = [['#8c9ab5', '#d8b6a8', '#9caf9d', '#d9c49a'], ['#a992b8', '#d6b08e', '#8fa9b8', '#d8c7a0'], ['#b78f88', '#8fa2bf', '#d3bd8a', '#a8b8a6'], ['#8fa6b3', '#d6b6a0', '#b4a4c4', '#d7c59b']]
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const x = i * cw
      const y = j * ch
      const inset = 12
      ctx.fillStyle = '#7d5f2c'
      ctx.fillRect(x + inset - 4, y + inset - 4, cw - 2 * inset + 8, ch - 2 * inset + 8)
      const panel = ctx.createLinearGradient(x, y, x + cw, y + ch)
      panel.addColorStop(0, '#f4ead4')
      panel.addColorStop(0.5, '#e7d7b8')
      panel.addColorStop(1, '#f2e6ce')
      ctx.fillStyle = panel
      ctx.fillRect(x + inset, y + inset, cw - 2 * inset, ch - 2 * inset)
      ctx.strokeStyle = '#a98545'
      ctx.lineWidth = 4
      ctx.strokeRect(x + inset + 8, y + inset + 8, cw - 2 * inset - 16, ch - 2 * inset - 16)
      ctx.strokeStyle = 'rgba(255,244,214,.65)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x + inset + 13, y + inset + 13, cw - 2 * inset - 26, ch - 2 * inset - 26)
      const cx = x + cw / 2
      const cy = y + ch / 2
      const pal = palettes[(i + j * 3) % palettes.length]
      const kind = (i * 2 + j) % 4
      ctx.fillStyle = pal[0]
      if (kind === 0) {
        ctx.beginPath()
        ctx.arc(cx, cy, Math.min(cw, ch) * 0.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        for (let k = 0; k < 12; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 12) * Math.PI * 2)
          ctx.fillStyle = k % 2 ? '#e3c47e' : '#b9924a'
          ctx.beginPath()
          ctx.ellipse(Math.min(cw, ch) * 0.12, 0, Math.min(cw, ch) * 0.07, Math.min(cw, ch) * 0.025, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = '#d8b56c'
        ctx.beginPath()
        ctx.arc(cx, cy, Math.min(cw, ch) * 0.035, 0, Math.PI * 2)
        ctx.fill()
      } else if (kind === 1) {
        ctx.fillStyle = pal[1]
        ctx.beginPath()
        ctx.ellipse(cx, cy, cw * 0.23, ch * 0.26, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 7
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,244,214,.8)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(cx, cy, cw * 0.19, ch * 0.21, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#e8ca86'
        for (let k = 0; k < 6; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 6) * Math.PI * 2 + 0.3)
          ctx.beginPath()
          ctx.ellipse(cw * 0.1, 0, cw * 0.07, cw * 0.025, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = '#b9924a'
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.035, 0, Math.PI * 2)
        ctx.fill()
      } else if (kind === 2) {
        ctx.fillStyle = pal[2]
        ctx.beginPath()
        ctx.moveTo(cx, cy - ch * 0.28)
        ctx.lineTo(cx + cw * 0.2, cy)
        ctx.lineTo(cx, cy + ch * 0.28)
        ctx.lineTo(cx - cw * 0.2, cy)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,244,214,.75)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(cx, cy - ch * 0.18)
        ctx.lineTo(cx + cw * 0.13, cy)
        ctx.lineTo(cx, cy + ch * 0.18)
        ctx.lineTo(cx - cw * 0.13, cy)
        ctx.closePath()
        ctx.stroke()
        for (const dx of [-1, 1]) {
          ctx.strokeStyle = '#c9a55b'
          ctx.lineWidth = 5
          ctx.beginPath()
          ctx.arc(cx + dx * cw * 0.24, cy, ch * 0.09, dx > 0 ? Math.PI * 0.5 : Math.PI * 1.5, dx > 0 ? Math.PI * 1.5 : Math.PI * 2.5)
          ctx.stroke()
        }
        ctx.fillStyle = '#e8ca86'
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.045, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = pal[3]
        ctx.beginPath()
        ctx.ellipse(cx, cy, cw * 0.21, ch * 0.25, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.strokeStyle = '#8a6a34'
        ctx.lineWidth = 3
        for (let k = 0; k < 4; k += 1) {
          ctx.beginPath()
          ctx.arc(cx, cy, cw * (0.06 + k * 0.035), k * 0.7, k * 0.7 + Math.PI * 1.25)
          ctx.stroke()
        }
        ctx.fillStyle = '#e8ca86'
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.03, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const [sx, sy] of [[x + inset + 24, y + inset + 24], [x + cw - inset - 24, y + inset + 24], [x + inset + 24, y + ch - inset - 24], [x + cw - inset - 24, y + ch - inset - 24]]) {
        ctx.fillStyle = '#b9924a'
        ctx.beginPath()
        ctx.arc(sx, sy, 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#e8ca86'
        ctx.lineWidth = 2
        ctx.stroke()
      }
    }
  }
  ctx.strokeStyle = '#7d5f2c'
  ctx.lineWidth = 4
  for (let i = 0; i <= cols; i += 1) {
    ctx.beginPath()
    ctx.moveTo(i * cw, 0)
    ctx.lineTo(i * cw, h)
    ctx.stroke()
  }
  for (let j = 0; j <= rows; j += 1) {
    ctx.beginPath()
    ctx.moveTo(0, j * ch)
    ctx.lineTo(w, j * ch)
    ctx.stroke()
  }
}

function drawCove(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#c9aa6c')
  bg.addColorStop(0.5, '#ab8a4e')
  bg.addColorStop(1, '#cfb176')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const cols = 4
  const rows = 2
  const cw = w / cols
  const ch = h / rows
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const x = i * cw
      const y = j * ch
      ctx.fillStyle = '#7d5f2c'
      ctx.fillRect(x + 9, y + 9, cw - 18, ch - 18)
      ctx.fillStyle = '#f2e7d0'
      ctx.fillRect(x + 15, y + 15, cw - 30, ch - 30)
      ctx.strokeStyle = '#b28d4a'
      ctx.lineWidth = 4
      ctx.strokeRect(x + 24, y + 24, cw - 48, ch - 48)
      const cx = x + cw / 2
      const cy = y + ch / 2
      if ((i + j) % 2 === 0) {
        for (let k = 0; k < 8; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 8) * Math.PI * 2)
          ctx.strokeStyle = k % 2 ? '#b28d4a' : '#8f6f36'
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.moveTo(cw * 0.05, 0)
          ctx.bezierCurveTo(cw * 0.12, -ch * 0.12, cw * 0.22, -ch * 0.05, cw * 0.27, 0)
          ctx.bezierCurveTo(cw * 0.22, ch * 0.05, cw * 0.12, ch * 0.12, cw * 0.05, 0)
          ctx.stroke()
          ctx.fillStyle = '#c9a55b'
          ctx.beginPath()
          ctx.ellipse(cw * 0.2, 0, cw * 0.06, cw * 0.022, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = '#c9a55b'
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.055, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.strokeStyle = '#b28d4a'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.16, 0, Math.PI * 2)
        ctx.stroke()
        for (let k = 0; k < 10; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 10) * Math.PI * 2)
          ctx.fillStyle = k % 2 ? '#c9a55b' : '#b28d4a'
          ctx.beginPath()
          ctx.ellipse(cw * 0.1, 0, cw * 0.055, cw * 0.022, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = '#8f6f36'
        ctx.beginPath()
        ctx.arc(cx, cy, cw * 0.04, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const [sx, sy] of [[x + 36, y + 36], [x + cw - 36, y + 36], [x + 36, y + ch - 36], [x + cw - 36, y + ch - 36]]) {
        ctx.fillStyle = '#b28d4a'
        ctx.beginPath()
        ctx.arc(sx, sy, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.strokeStyle = '#7d5f2c'
  ctx.lineWidth = 4
  for (let i = 0; i <= cols; i += 1) {
    ctx.beginPath()
    ctx.moveTo(i * cw, 0)
    ctx.lineTo(i * cw, h)
    ctx.stroke()
  }
  for (let j = 0; j <= rows; j += 1) {
    ctx.beginPath()
    ctx.moveTo(0, j * ch)
    ctx.lineTo(w, j * ch)
    ctx.stroke()
  }
}

function drawDome(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#cdb074')
  bg.addColorStop(0.5, '#a98a52')
  bg.addColorStop(1, '#d6ba7c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const wedges = 8
  const rows = 3
  const ww = w / wedges
  const hh = h / rows
  const palettes = [['#7f93b8', '#c9a39c', '#9fb3a3', '#d9c49a'], ['#b99a8f', '#8fa6b8', '#d3bd8a', '#a8b8a6'], ['#9d8fb8', '#d6b08e', '#8fa9b8', '#d8c7a0'], ['#8fa6b3', '#c9a39c', '#b4a4c4', '#d7c59b']]
  for (let i = 0; i < wedges; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const x = i * ww
      const y = j * hh
      ctx.fillStyle = '#7d5f2c'
      ctx.fillRect(x + 9, y + 9, ww - 18, hh - 18)
      ctx.fillStyle = '#f2e8d4'
      ctx.fillRect(x + 15, y + 15, ww - 30, hh - 30)
      const cx = x + ww / 2
      const cy = y + hh / 2
      const pal = palettes[(i + j * 2) % palettes.length]
      const kind = (i + j) % 3
      ctx.fillStyle = pal[0]
      if (kind === 0) {
        ctx.beginPath()
        ctx.ellipse(cx, cy, ww * 0.24, hh * 0.27, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        for (let k = 0; k < 12; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 12) * Math.PI * 2)
          ctx.fillStyle = k % 2 ? '#e3c47e' : '#b9924a'
          ctx.beginPath()
          ctx.ellipse(ww * 0.14, 0, ww * 0.07, ww * 0.024, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = '#d8b56c'
        ctx.beginPath()
        ctx.arc(cx, cy, ww * 0.04, 0, Math.PI * 2)
        ctx.fill()
      } else if (kind === 1) {
        ctx.beginPath()
        ctx.arc(cx, cy, ww * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        for (let k = 0; k < 8; k += 1) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((k / 8) * Math.PI * 2)
          ctx.fillStyle = k % 2 ? '#e3c47e' : '#b9924a'
          ctx.beginPath()
          ctx.ellipse(ww * 0.13, 0, ww * 0.065, ww * 0.024, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = pal[1]
        ctx.beginPath()
        ctx.arc(cx, cy, ww * 0.055, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(cx, cy - hh * 0.28)
        ctx.lineTo(cx + ww * 0.22, cy)
        ctx.lineTo(cx, cy + hh * 0.28)
        ctx.lineTo(cx - ww * 0.22, cy)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = '#c9a55b'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.fillStyle = pal[2]
        ctx.beginPath()
        ctx.arc(cx, cy, ww * 0.07, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#e3c47e'
        ctx.lineWidth = 3
        ctx.stroke()
      }
      for (const [sx, sy] of [[x + 28, y + 28], [x + ww - 28, y + 28], [x + 28, y + hh - 28], [x + ww - 28, y + hh - 28]]) {
        ctx.fillStyle = '#b9924a'
        ctx.beginPath()
        ctx.arc(sx, sy, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  for (let i = 0; i < wedges; i += 1) {
    ctx.strokeStyle = '#7d5f2c'
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.moveTo(i * ww, 0)
    ctx.lineTo(i * ww, h)
    ctx.stroke()
    ctx.strokeStyle = '#d8b56c'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(i * ww + 7, 0)
    ctx.lineTo(i * ww + 7, h)
    ctx.stroke()
  }
  for (let j = 0; j <= rows; j += 1) {
    ctx.strokeStyle = '#7d5f2c'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(0, j * hh)
    ctx.lineTo(w, j * hh)
    ctx.stroke()
  }
}

function drawPaintedPanel(ctx: CanvasRenderingContext2D, w: number, h: number, variant: number): void {
  const r = rng(17 + variant * 23)
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, ['#2f3f70', '#38466f', '#3c3d6e'][variant % 3])
  sky.addColorStop(0.4, ['#7f7fa6', '#8b84a8', '#8c7fa6'][variant % 3])
  sky.addColorStop(0.7, ['#d6a08e', '#d9a68f', '#d49a8c'][variant % 3])
  sky.addColorStop(1, ['#f4e2c0', '#f3dfbc', '#f2dcb8'][variant % 3])
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  const sx = w * (0.34 + 0.12 * (variant % 2))
  const sy = h * (0.56 + 0.06 * (variant % 3))
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.5)
  sun.addColorStop(0, 'rgba(255,247,218,.98)')
  sun.addColorStop(0.25, 'rgba(255,224,170,.62)')
  sun.addColorStop(1, 'rgba(255,224,170,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2 + variant * 0.2
    ctx.fillStyle = `rgba(255,228,172,${0.05 + r() * 0.06})`
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + Math.cos(a - 0.035) * w * 0.9, sy + Math.sin(a - 0.035) * w * 0.9)
    ctx.lineTo(sx + Math.cos(a + 0.035) * w * 0.9, sy + Math.sin(a + 0.035) * w * 0.9)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = 0; i < 34; i += 1) {
    const cx = r() * w
    const cy = r() * h * 0.86
    const rx = 22 + r() * 76
    const ry = 9 + r() * 26
    const tone = r() > 0.45 ? '255,238,218' : '246,208,190'
    ctx.fillStyle = `rgba(${tone},${0.07 + r() * 0.15})`
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, r() * 0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  if (variant === 2) {
    ctx.strokeStyle = 'rgba(255,232,176,.55)'
    ctx.lineWidth = 2
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath()
      ctx.ellipse(sx, sy, w * (0.14 + k * 0.07), h * (0.1 + k * 0.05), -0.35, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const [px, py] of [[0.2, 0.3], [0.76, 0.26], [0.62, 0.68], [0.28, 0.72]]) {
      ctx.fillStyle = 'rgba(255,244,210,.7)'
      ctx.beginPath()
      ctx.arc(w * px, h * py, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.fillStyle = 'rgba(52,48,78,.18)'
  for (let k = 0; k < 6; k += 1) {
    const x = w * (0.1 + k * 0.16)
    ctx.fillRect(x, h * 0.84, w * 0.025, h * 0.13)
    ctx.beginPath()
    ctx.arc(x + w * 0.0125, h * 0.84, w * 0.026, Math.PI, 0)
    ctx.fill()
  }
  ctx.fillRect(w * 0.08, h * 0.86, w * 0.84, h * 0.012)
  const figures = 6 + (variant % 2)
  for (let i = 0; i < figures; i += 1) {
    const cx = w * (0.13 + (i / Math.max(1, figures - 1)) * 0.74) + (r() - 0.5) * w * 0.05
    const cy = h * (0.32 + r() * 0.24)
    const s = h * (0.06 + r() * 0.035)
    const tone = i % 2 === 0 ? '246,232,210' : i % 3 === 0 ? '228,196,188' : '208,216,238'
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((r() - 0.5) * 0.42)
    const cloth = ctx.createLinearGradient(-s, -s, s * 1.4, s * 2.2)
    cloth.addColorStop(0, `rgba(${tone},.86)`)
    cloth.addColorStop(0.55, `rgba(${tone},.58)`)
    cloth.addColorStop(1, `rgba(${tone},.16)`)
    ctx.fillStyle = cloth
    ctx.beginPath()
    ctx.moveTo(-s * 0.16, -s * 0.86)
    ctx.quadraticCurveTo(s * 0.18, -s * 0.98, s * 0.22, -s * 0.52)
    ctx.quadraticCurveTo(s * 0.14, -s * 0.12, s * 0.34, s * 0.36)
    ctx.quadraticCurveTo(s * 0.95, s * 1.15, s * 1.42, s * 1.62)
    ctx.quadraticCurveTo(s * 0.5, s * 1.58, s * 0.1, s * 1.2)
    ctx.quadraticCurveTo(-s * 0.34, s * 1.42, -s * 0.68, s * 1.16)
    ctx.quadraticCurveTo(-s * 0.36, s * 0.62, -s * 0.3, s * 0.1)
    ctx.quadraticCurveTo(-s * 0.28, -s * 0.42, -s * 0.16, -s * 0.86)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,230,176,.42)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-s * 0.08, -s * 0.66)
    ctx.quadraticCurveTo(s * 0.18, -s * 0.1, s * 0.36, s * 1.28)
    ctx.moveTo(s * 0.06, -s * 0.62)
    ctx.quadraticCurveTo(-s * 0.16, s * 0.2, s * 0.74, s * 1.38)
    ctx.stroke()
    ctx.strokeStyle = `rgba(${tone},.78)`
    ctx.lineWidth = s * 0.16
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-s * 0.16, -s * 0.5)
    ctx.quadraticCurveTo(-s * 0.72, -s * 0.34, -s * 0.82, s * 0.1)
    ctx.moveTo(s * 0.2, -s * 0.46)
    ctx.quadraticCurveTo(s * 0.72, -s * 0.6, s * 0.9, -s * 0.98)
    ctx.stroke()
    ctx.fillStyle = `rgba(${tone},.92)`
    ctx.beginPath()
    ctx.ellipse(s * 0.02, -s * 1.02, s * 0.2, s * 0.25, 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(s * 0.04, -s * 1.25, s * 0.14, s * 0.16, 0.08, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-s * 0.02, -s * 1.32, s * 0.09, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,232,176,.6)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(0.04 * s, -s * 1.28, s * 0.22, Math.PI * 0.88, Math.PI * 2.12)
    ctx.stroke()
    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(255,236,190,.75)'
      for (let k = 0; k < 3; k += 1) {
        const a = k * 2.1 + i
        ctx.beginPath()
        ctx.arc(Math.cos(a) * s * 1.1, -s * 1.1 + Math.sin(a) * s * 0.7, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  ctx.strokeStyle = 'rgba(255,232,180,.45)'
  ctx.lineWidth = 2
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.74 + i * 0.035)
    ctx.beginPath()
    ctx.moveTo(w * 0.08, y)
    ctx.bezierCurveTo(w * 0.3, y - 12, w * 0.65, y + 14, w * 0.92, y - 4)
    ctx.stroke()
  }
  const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.78)
  vignette.addColorStop(0, 'rgba(0,0,0,0)')
  vignette.addColorStop(1, 'rgba(26,17,10,.46)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#c9a14d'
  ctx.lineWidth = 14
  ctx.strokeRect(8, 8, w - 16, h - 16)
  ctx.strokeStyle = 'rgba(255,236,184,.7)'
  ctx.lineWidth = 2
  ctx.strokeRect(22, 22, w - 44, h - 44)
  for (const [px, py] of [[28, 28], [w - 28, 28], [28, h - 28], [w - 28, h - 28]]) {
    ctx.fillStyle = '#c9a14d'
    ctx.beginPath()
    ctx.arc(px, py, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f0d99c'
    ctx.beginPath()
    ctx.arc(px, py, 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#7d9dcc')
  g.addColorStop(0.45, '#b7b7d6')
  g.addColorStop(0.72, '#efc3ae')
  g.addColorStop(1, '#f8ead0')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const sun = ctx.createRadialGradient(w * 0.38, h * 0.72, 0, w * 0.38, h * 0.72, w * 0.62)
  sun.addColorStop(0, 'rgba(255,250,232,1)')
  sun.addColorStop(0.24, 'rgba(255,226,176,.66)')
  sun.addColorStop(1, 'rgba(255,226,176,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)
  const r = rng(31)
  for (let i = 0; i < 28; i += 1) {
    const cx = r() * w
    const cy = r() * h * 0.72
    const rx = 26 + r() * 90
    const ry = 10 + r() * 30
    const tone = r() > 0.5 ? '255,245,230' : '250,214,196'
    ctx.fillStyle = `rgba(${tone},${0.1 + r() * 0.2})`
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, r() * 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(108,120,140,.32)'
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(0, h * 0.88)
  for (let i = 0; i <= 12; i += 1) {
    const x = (i / 12) * w
    const y = h * (0.88 - (i % 3 === 0 ? 0.05 : 0.015) - r() * 0.02)
    ctx.lineTo(x, y)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()
}

function drawMosaic(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#d8b66b')
  bg.addColorStop(0.5, '#bd9548')
  bg.addColorStop(1, '#dfbf78')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const r = rng(15)
  const cell = 8
  const palette = ['#d8b66b', '#c8a04e', '#e2c17a', '#c1994a', '#ebd394', '#b48c40', '#d2ae62']
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      ctx.fillStyle = palette[Math.floor(r() * palette.length)]
      ctx.fillRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2)
    }
  }
  const cx = w / 2
  const cy = h * 0.56
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2
    ctx.fillStyle = i % 2 ? 'rgba(250,236,196,.3)' : 'rgba(255,224,160,.18)'
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a - 0.035) * w * 0.66, cy + Math.sin(a - 0.035) * w * 0.66)
    ctx.lineTo(cx + Math.cos(a + 0.035) * w * 0.66, cy + Math.sin(a + 0.035) * w * 0.66)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#7f93b8'
  ctx.beginPath()
  ctx.ellipse(cx, cy, w * 0.2, h * 0.21, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#f1dfae'
  ctx.lineWidth = 12
  ctx.stroke()
  ctx.strokeStyle = '#b48c40'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = 'rgba(241,223,174,.8)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(cx, cy, w * 0.155, h * 0.165, 0, 0, Math.PI * 2)
  ctx.stroke()
  for (let i = 0; i < 16; i += 1) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((i / 16) * Math.PI * 2)
    ctx.fillStyle = i % 2 ? '#f1dfae' : '#d8b66b'
    ctx.beginPath()
    ctx.ellipse(w * 0.085, 0, w * 0.06, w * 0.02, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#e6c77e'
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.045, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#8f6d32'
  ctx.lineWidth = 14
  ctx.strokeRect(8, 8, w - 16, h - 16)
  ctx.strokeStyle = '#f1dfae'
  ctx.lineWidth = 3
  ctx.strokeRect(22, 22, w - 44, h - 44)
  ctx.strokeStyle = 'rgba(143,109,50,.7)'
  ctx.lineWidth = 2
  ctx.strokeRect(32, 32, w - 64, h - 64)
  for (let i = 0; i < 64; i += 1) {
    const x = 40 + (i / 64) * (w - 80)
    ctx.fillStyle = i % 2 ? '#f1dfae' : '#b48c40'
    ctx.beginPath()
    ctx.arc(x, 38, 3, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawFrieze(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#c9aa6c')
  bg.addColorStop(0.5, '#b08f52')
  bg.addColorStop(1, '#cdb074')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#7d5f2c'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(0, 8)
  ctx.lineTo(w, 8)
  ctx.moveTo(0, h - 8)
  ctx.lineTo(w, h - 8)
  ctx.stroke()
  ctx.strokeStyle = '#e8cf94'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 14)
  ctx.lineTo(w, 14)
  ctx.moveTo(0, h - 14)
  ctx.lineTo(w, h - 14)
  ctx.stroke()
  const unit = w / 8
  for (let i = 0; i < 8; i += 1) {
    const x = i * unit
    const cx = x + unit / 2
    const cy = h / 2
    ctx.strokeStyle = i % 2 ? '#f0dfb6' : '#8f6f36'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(x + 10, cy + h * 0.16)
    ctx.bezierCurveTo(x + unit * 0.22, cy - h * 0.28, x + unit * 0.34, cy + h * 0.28, cx, cy)
    ctx.bezierCurveTo(x + unit * 0.68, cy - h * 0.28, x + unit * 0.8, cy + h * 0.28, x + unit - 10, cy - h * 0.16)
    ctx.stroke()
    ctx.strokeStyle = '#e8cf94'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy, h * 0.16, 0, Math.PI * 2)
    ctx.stroke()
    for (let k = 0; k < 8; k += 1) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate((k / 8) * Math.PI * 2 + i * 0.2)
      ctx.fillStyle = k % 2 ? '#f0dfb6' : '#c9a14d'
      ctx.beginPath()
      ctx.ellipse(h * 0.11, 0, h * 0.07, h * 0.026, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = '#f0dfb6'
    ctx.beginPath()
    ctx.arc(cx, cy, h * 0.035, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8f6f36'
    ctx.beginPath()
    ctx.arc(x + 12, cy, h * 0.08, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8cf94'
    ctx.beginPath()
    ctx.arc(x + 12, cy, h * 0.035, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawGildColor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#c9a55c')
  base.addColorStop(0.45, '#b9924a')
  base.addColorStop(1, '#d2ae64')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(71)
  for (let i = 0; i < 90; i += 1) {
    const x = r() * w
    const y = r() * h
    const rad = 12 + r() * 55
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    const kind = r()
    if (kind < 0.4) g.addColorStop(0, 'rgba(128,102,54,.22)')
    else if (kind < 0.7) g.addColorStop(0, 'rgba(86,104,88,.16)')
    else if (kind < 0.9) g.addColorStop(0, 'rgba(238,210,148,.24)')
    else g.addColorStop(0, 'rgba(150,104,62,.18)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  ctx.strokeStyle = 'rgba(92,72,38,.22)'
  for (let i = 0; i < 26; i += 1) {
    ctx.lineWidth = 1 + r() * 2
    ctx.beginPath()
    const x = r() * w
    const y = r() * h
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + r() * 60 - 30, y + r() * 30 - 15, x + r() * 90 - 45, y + r() * 40 - 20, x + r() * 120 - 60, y + r() * 50 - 25)
    ctx.stroke()
  }
}

function drawGildRough(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#c2c2c2')
  base.addColorStop(0.5, '#aeaeae')
  base.addColorStop(1, '#c8c8c8')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(93)
  for (let i = 0; i < 120; i += 1) {
    const x = r() * w
    const y = r() * h
    const rad = 8 + r() * 46
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    const v = r() > 0.5 ? 92 + r() * 40 : 190 + r() * 45
    g.addColorStop(0, `rgba(${v},${v},${v},.42)`)
    g.addColorStop(1, 'rgba(180,180,180,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 80; i += 1) {
    const v = 90 + r() * 150
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.16})`
    ctx.lineWidth = 1 + r() * 3
    ctx.beginPath()
    const x = r() * w
    const y = r() * h
    ctx.moveTo(x, y)
    ctx.lineTo(x + r() * 80 - 40, y + r() * 40 - 20)
    ctx.stroke()
  }
}

function drawInscription(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  ctx.font = '600 62px Georgia, "Times New Roman", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(80,50,10,.65)'
  ctx.shadowBlur = 10
  ctx.fillStyle = '#e8c575'
  ctx.fillText('M U S É E   M O R P H É', w / 2, h / 2)
}

export interface Mats {
  limestone: THREE.MeshStandardMaterial
  plaster: THREE.MeshStandardMaterial
  marbleWhite: THREE.MeshStandardMaterial
  marbleRose: THREE.MeshStandardMaterial
  marbleSage: THREE.MeshStandardMaterial
  gold: THREE.MeshStandardMaterial
  goldBright: THREE.MeshStandardMaterial
  goldDark: THREE.MeshStandardMaterial
  parquet: THREE.MeshStandardMaterial
  medallion: THREE.MeshStandardMaterial
  checker: THREE.MeshStandardMaterial
  coffer: THREE.MeshStandardMaterial
  cove: THREE.MeshStandardMaterial
  dome: THREE.MeshStandardMaterial
  mosaic: THREE.MeshStandardMaterial
  frieze: THREE.MeshStandardMaterial
  painted: THREE.MeshStandardMaterial[]
  window: THREE.MeshBasicMaterial
  mirror: THREE.MeshStandardMaterial
  inscription: THREE.MeshBasicMaterial
}

function createMaterials(env: THREE.DataTexture): { mats: Mats; textures: THREE.Texture[] } {
  const parquetTex = canvasTexture(1024, 1024, drawParquet, [4, 4])
  const medallionTex = canvasTexture(1024, 1024, drawMedallion)
  const checkerTex = canvasTexture(512, 512, drawChecker, [2, 2])
  const marbleTex = canvasTexture(1024, 1024, drawMarble, [2, 2])
  const gildColorTex = canvasTexture(512, 512, drawGildColor, [2, 2])
  const gildRoughTex = canvasTexture(512, 512, drawGildRough, [2, 2], true)
  const cofferTex = canvasTexture(1024, 512, drawCoffer, [3, 4])
  const coveTex = canvasTexture(512, 512, drawCove)
  const domeTex = canvasTexture(1024, 512, drawDome)
  const mosaicTex = canvasTexture(1024, 512, drawMosaic)
  const skyTex = canvasTexture(512, 1024, drawSky)
  const inscriptionTex = canvasTexture(1024, 160, drawInscription)
  const friezeTex = canvasTexture(1024, 128, drawFrieze)
  const paintedTex = [0, 1, 2].map((variant) => canvasTexture(512, 512, (ctx, w, h) => drawPaintedPanel(ctx, w, h, variant)))
  const textures = [parquetTex, medallionTex, checkerTex, marbleTex, gildColorTex, gildRoughTex, cofferTex, coveTex, domeTex, mosaicTex, skyTex, inscriptionTex, friezeTex, ...paintedTex].filter((t): t is THREE.Texture => Boolean(t))

  const standard = (color: string, roughness: number, metalness = 0, envMapIntensity = 0.4): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity })
  const mats: Mats = {
    limestone: standard('#d9d1c5', 0.84, 0, 0.25),
    plaster: standard('#e9e3da', 0.88, 0, 0.2),
    marbleWhite: new THREE.MeshStandardMaterial({ color: marbleTex ? '#ffffff' : '#efe8dc', map: marbleTex, roughness: 0.3, metalness: 0, envMap: env, envMapIntensity: 0.82 }),
    marbleRose: new THREE.MeshStandardMaterial({ color: marbleTex ? '#d9b0a8' : '#c9a39c', map: marbleTex, roughness: 0.32, metalness: 0.02, envMap: env, envMapIntensity: 0.72 }),
    marbleSage: new THREE.MeshStandardMaterial({ color: marbleTex ? '#b4c6b6' : '#a7b7a6', map: marbleTex, roughness: 0.34, metalness: 0.02, envMap: env, envMapIntensity: 0.68 }),
    gold: new THREE.MeshStandardMaterial({ color: gildColorTex ? '#ffffff' : '#b9924a', map: gildColorTex, roughnessMap: gildRoughTex, roughness: 0.52, metalness: 0.9, envMap: env, envMapIntensity: 1.05 }),
    goldBright: new THREE.MeshStandardMaterial({ color: gildColorTex ? '#fff1d4' : '#d9b56a', map: gildColorTex, roughnessMap: gildRoughTex, roughness: 0.42, metalness: 0.92, envMap: env, envMapIntensity: 1.2, emissive: '#2a1d0a', emissiveIntensity: 0.16 }),
    goldDark: new THREE.MeshStandardMaterial({ color: gildColorTex ? '#c7b08a' : '#8a6d3e', map: gildColorTex, roughnessMap: gildRoughTex, roughness: 0.75, metalness: 0.8, envMap: env, envMapIntensity: 0.9 }),
    parquet: new THREE.MeshStandardMaterial({ color: parquetTex ? '#ffffff' : '#b5854f', map: parquetTex, roughness: 0.27, metalness: 0.06, envMap: env, envMapIntensity: 0.92 }),
    medallion: new THREE.MeshStandardMaterial({ color: medallionTex ? '#ffffff' : '#e9dfcd', map: medallionTex, roughness: 0.28, metalness: 0.05, envMap: env, envMapIntensity: 0.82 }),
    checker: new THREE.MeshStandardMaterial({ color: checkerTex ? '#ffffff' : '#efe6d6', map: checkerTex, roughness: 0.3, metalness: 0.04, envMap: env, envMapIntensity: 0.78 }),
    coffer: new THREE.MeshStandardMaterial({ color: cofferTex ? '#eae4d9' : '#d9b566', map: cofferTex, roughness: 0.42, metalness: 0.42, envMap: env, envMapIntensity: 0.85, side: THREE.DoubleSide }),
    cove: new THREE.MeshStandardMaterial({ color: coveTex ? '#eae4d9' : '#d9b566', map: coveTex, roughness: 0.42, metalness: 0.42, envMap: env, envMapIntensity: 0.85, side: THREE.DoubleSide }),
    dome: new THREE.MeshStandardMaterial({ color: domeTex ? '#eae4d9' : '#d9b566', map: domeTex, roughness: 0.42, metalness: 0.42, envMap: env, envMapIntensity: 0.88, side: THREE.BackSide }),
    mosaic: new THREE.MeshStandardMaterial({ color: mosaicTex ? '#f0e8da' : '#d8b364', map: mosaicTex, roughness: 0.38, metalness: 0.58, envMap: env, envMapIntensity: 0.95, side: THREE.DoubleSide, emissive: '#3a2a10', emissiveIntensity: 0.12 }),
    frieze: new THREE.MeshStandardMaterial({ color: friezeTex ? '#efe6d4' : '#c9aa6c', map: friezeTex, roughness: 0.38, metalness: 0.62, envMap: env, envMapIntensity: 0.95, side: THREE.DoubleSide }),
    painted: paintedTex.map((tex, i) => new THREE.MeshStandardMaterial({ color: tex ? '#ffffff' : ['#8b86a8', '#c98d82', '#7f93b8'][i], map: tex, roughness: 0.62, metalness: 0.05, envMap: env, envMapIntensity: 0.3, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12, side: THREE.DoubleSide })),
    window: new THREE.MeshBasicMaterial({ color: '#fff8ee', map: skyTex, toneMapped: false, fog: false, side: THREE.DoubleSide }),
    mirror: new THREE.MeshStandardMaterial({ color: '#c9d4dc', roughness: 0.1, metalness: 0.92, envMap: env, envMapIntensity: 1.25 }),
    inscription: new THREE.MeshBasicMaterial({ color: '#ffffff', map: inscriptionTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
  }
  return { mats, textures }
}

export class GeoBatch {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()

  addMatrix(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, shared = false): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    if (!shared) geometry.dispose()
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2))
    }
    g.applyMatrix4(matrix)
    const list = this.buckets.get(material) ?? []
    list.push(g)
    this.buckets.set(material, list)
  }

  addShared(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4): void {
    this.addMatrix(geometry, material, matrix, true)
  }

  add(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))
    this.addMatrix(geometry, material, matrix, false)
  }

  box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d), material, x, y, z, rx, ry, rz)
  }

  cylinder(rt: number, rb: number, h: number, seg: number, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z, rx, ry, rz)
  }

  build(group: THREE.Group): void {
    for (const [material, list] of this.buckets) {
      if (list.length === 0) continue
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false)
      if (!merged) continue
      if (list.length > 1) list.forEach((g) => g.dispose())
      const mesh = new THREE.Mesh(merged, material)
      mesh.frustumCulled = true
      group.add(mesh)
    }
    this.buckets.clear()
  }
}

function normalizeUV(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  const pos = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  if (!box || !pos || !uv) return geometry
  const sx = Math.max(0.0001, box.max.x - box.min.x)
  const sy = Math.max(0.0001, box.max.y - box.min.y)
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) - box.min.x) / sx, (pos.getY(i) - box.min.y) / sy)
  }
  uv.needsUpdate = true
  return geometry
}

function archedShapeGeometry(width: number, bottom: number, top: number): THREE.BufferGeometry {
  const r = width / 2
  const spring = top - r
  const shape = new THREE.Shape()
  shape.moveTo(-r, bottom)
  shape.lineTo(-r, spring)
  shape.absarc(0, spring, r, Math.PI, 0, true)
  shape.lineTo(r, bottom)
  shape.closePath()
  return normalizeUV(new THREE.ShapeGeometry(shape, 18))
}

function archHolePath(width: number, bottom: number, top: number): THREE.Path {
  const r = width / 2
  const spring = top - r
  const hole = new THREE.Path()
  hole.moveTo(-r, bottom)
  hole.lineTo(-r, spring)
  hole.absarc(0, spring, r, Math.PI, 0, true)
  hole.lineTo(r, bottom)
  hole.closePath()
  return hole
}

function archWallGeometry(width: number, height: number, openingWidth: number, openingTop: number, thickness: number, openingBottom = 0): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(width / 2, 0)
  shape.lineTo(width / 2, height)
  shape.lineTo(-width / 2, height)
  shape.closePath()
  shape.holes.push(archHolePath(openingWidth, openingBottom, openingTop))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 })
  geometry.translate(0, 0, -thickness / 2)
  return geometry
}

function flutedShaftGeometry(radius: number, height: number, flutes = 10, radial = 40, rings = 3): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let r = 0; r <= rings; r += 1) {
    const y = (r / rings) * height
    for (let i = 0; i <= radial; i += 1) {
      const a = (i / radial) * Math.PI * 2
      const flute = 0.5 + 0.5 * Math.cos(a * flutes)
      const rad = radius * (1 - 0.075 * flute)
      positions.push(Math.cos(a) * rad, y, Math.sin(a) * rad)
      uvs.push(i / radial, r / rings)
    }
  }
  const row = radial + 1
  for (let r = 0; r < rings; r += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = r * row + i
      const b = a + row
      const c = a + 1
      const d = b + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

let leafGeoCache: THREE.BufferGeometry | null = null
let voluteGeoCache: THREE.BufferGeometry | null = null
let bellGeoCache: THREE.BufferGeometry | null = null
let abacusGeoCache: THREE.BufferGeometry | null = null
let rosetteGeoCache: THREE.BufferGeometry | null = null
let bossGeoCache: THREE.BufferGeometry | null = null

function leafGeometry(): THREE.BufferGeometry {
  if (leafGeoCache) return leafGeoCache
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(-0.2, 0.04, -0.46, 0.12, -0.4, 0.24)
  shape.bezierCurveTo(-0.3, 0.32, -0.2, 0.26, -0.24, 0.36)
  shape.bezierCurveTo(-0.5, 0.42, -0.52, 0.58, -0.34, 0.64)
  shape.bezierCurveTo(-0.22, 0.68, -0.18, 0.62, -0.2, 0.72)
  shape.bezierCurveTo(-0.34, 0.8, -0.26, 0.94, 0, 1.02)
  shape.bezierCurveTo(0.26, 0.94, 0.34, 0.8, 0.2, 0.72)
  shape.bezierCurveTo(0.18, 0.62, 0.22, 0.68, 0.34, 0.64)
  shape.bezierCurveTo(0.52, 0.58, 0.5, 0.42, 0.24, 0.36)
  shape.bezierCurveTo(0.2, 0.26, 0.3, 0.32, 0.4, 0.24)
  shape.bezierCurveTo(0.46, 0.12, 0.2, 0.04, 0, 0)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false, curveSegments: 1 })
  geo.translate(0, 0, -0.0225)
  leafGeoCache = geo
  return geo
}

function voluteGeometry(): THREE.BufferGeometry {
  if (voluteGeoCache) return voluteGeoCache
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 26; i += 1) {
    const t = i / 26
    const angle = t * Math.PI * 3.4
    const radius = 0.34 * (1 - 0.78 * t)
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0))
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.045, 5, false)
  voluteGeoCache = geo
  return geo
}

function bellGeometry(): THREE.BufferGeometry {
  if (bellGeoCache) return bellGeoCache
  const profile = [
    new THREE.Vector2(0.58, 0),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.62, 0.36),
    new THREE.Vector2(0.76, 0.62),
    new THREE.Vector2(0.94, 0.86),
    new THREE.Vector2(0.98, 0.94),
  ]
  const geo = new THREE.LatheGeometry(profile, 16)
  bellGeoCache = geo
  return geo
}

function abacusGeometry(): THREE.BufferGeometry {
  if (abacusGeoCache) return abacusGeoCache
  const geo = new THREE.BoxGeometry(2.35, 0.16, 2.35)
  abacusGeoCache = geo
  return geo
}

function rosetteGeometry(): THREE.BufferGeometry {
  if (rosetteGeoCache) return rosetteGeoCache
  const parts: THREE.BufferGeometry[] = []
  const ring = new THREE.TorusGeometry(0.42, 0.075, 5, 14)
  parts.push(ring.index ? ring.toNonIndexed() : ring)
  const center = new THREE.SphereGeometry(0.16, 7, 5)
  center.scale(1, 1, 0.55)
  parts.push(center.index ? center.toNonIndexed() : center)
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2
    const petal = new THREE.SphereGeometry(0.15, 5, 3)
    petal.scale(1.15, 0.52, 0.32)
    petal.rotateZ(a)
    petal.translate(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.02)
    parts.push(petal.index ? petal.toNonIndexed() : petal)
  }
  const merged = mergeGeometries(parts, false)
  parts.forEach((g) => g.dispose())
  rosetteGeoCache = merged ?? new THREE.SphereGeometry(0.2, 8, 6)
  return rosetteGeoCache
}

function addRosette(batch: GeoBatch, mats: Mats, x: number, y: number, z: number, radius: number, facing: 'x' | 'y' | 'z', material: THREE.Material = mats.goldBright): void {
  const m = new THREE.Matrix4()
  if (facing === 'z') m.makeRotationY(0)
  else if (facing === 'x') m.makeRotationY(Math.PI / 2)
  else m.makeRotationX(Math.PI / 2)
  m.scale(new THREE.Vector3(radius, radius, radius))
  m.setPosition(x, y, z)
  batch.addShared(rosetteGeometry(), material, m)
}

function addColumn(batch: GeoBatch, mats: Mats, x: number, z: number, baseY: number, height: number, radius: number): void {
  const plinthH = 0.22
  const baseH = 0.18
  const capH = 0.68
  const shaftBottom = baseY + plinthH + baseH
  const shaftTop = baseY + height - capH
  batch.box(radius * 2.5, plinthH, radius * 2.5, mats.marbleWhite, x, baseY + plinthH / 2, z)
  batch.cylinder(radius * 1.24, radius * 1.34, baseH, 20, mats.marbleWhite, x, baseY + plinthH + baseH / 2, z)
  batch.cylinder(radius * 1.12, radius * 1.12, 0.05, 20, mats.gold, x, baseY + plinthH + baseH - 0.02, z)
  batch.cylinder(radius * 1.08, radius * 1.08, 0.035, 20, mats.goldDark, x, baseY + plinthH + baseH + 0.035, z)
  batch.add(flutedShaftGeometry(radius, shaftTop - shaftBottom), mats.marbleWhite, x, shaftBottom, z)
  batch.cylinder(radius * 1.07, radius * 1.0, 0.1, 20, mats.goldDark, x, shaftTop + 0.05, z)
  batch.cylinder(radius * 1.12, radius * 1.12, 0.04, 20, mats.gold, x, shaftTop + 0.11, z)
  const capital = new THREE.Matrix4().compose(new THREE.Vector3(x, shaftTop, z), new THREE.Quaternion(), new THREE.Vector3(radius, capH, radius))
  batch.addShared(bellGeometry(), mats.goldDark, capital.clone())
  const lowerTilt = 0.62
  for (let row = 0; row < 2; row += 1) {
    const count = 8
    const offset = row === 0 ? 0 : Math.PI / 8
    const leafScale = row === 0 ? 0.62 : 0.48
    const yLocal = row === 0 ? 0.06 : 0.32
    const tilt = row === 0 ? lowerTilt : 0.42
    const rBase = row === 0 ? 0.52 : 0.56
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + offset
      const normal = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
      const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
      const up = new THREE.Vector3(0, 1, 0).multiplyScalar(Math.cos(tilt)).addScaledVector(normal, Math.sin(tilt))
      const basis = new THREE.Matrix4().makeBasis(tangent, up, normal)
      basis.scale(new THREE.Vector3(leafScale * 0.86, leafScale, leafScale * 0.9))
      basis.setPosition(Math.cos(a) * rBase, yLocal, Math.sin(a) * rBase)
      const world = capital.clone().multiply(basis)
      batch.addShared(leafGeometry(), row === 0 ? mats.goldDark : mats.gold, world)
    }
  }
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + k * Math.PI / 2
    const normal = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
    const up = new THREE.Vector3(0, 1, 0)
    const basis = new THREE.Matrix4().makeBasis(tangent, up, normal)
    basis.scale(new THREE.Vector3(0.62, 0.62, 0.62))
    basis.setPosition(Math.cos(a) * 0.88, 0.8, Math.sin(a) * 0.88)
    batch.addShared(voluteGeometrySafe(), mats.goldBright, capital.clone().multiply(basis))
  }
  const abacus = new THREE.Matrix4().makeTranslation(0, 0.93, 0)
  batch.addShared(abacusGeometry(), mats.gold, capital.clone().multiply(abacus))
  for (let k = 0; k < 4; k += 1) {
    const a = k * Math.PI / 2
    const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 1.19, 0.93, Math.sin(a) * 1.19), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(0.16, 0.12, 0.16))
    if (!bossGeoCache) bossGeoCache = new THREE.SphereGeometry(1, 8, 6)
    batch.addShared(bossGeoCache, mats.goldBright, capital.clone().multiply(m))
  }
}

function voluteGeometrySafe(): THREE.BufferGeometry {
  return voluteGeometry()
}

function addArchRib(batch: GeoBatch, mats: Mats, axis: 'x' | 'z', plane: number, centerAlong: number, width: number, bottom: number, top: number, tubeRadius = 0.045, material: THREE.Material = mats.gold): void {
  const r = width / 2
  const spring = top - r
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= 28; i += 1) {
    const a = Math.PI - (i / 28) * Math.PI
    const along = centerAlong + Math.cos(a) * r
    const y = spring + Math.sin(a) * r
    points.push(axis === 'z' ? new THREE.Vector3(along, y, plane) : new THREE.Vector3(plane, y, along))
  }
  const curve = new THREE.CatmullRomCurve3(points)
  batch.add(new THREE.TubeGeometry(curve, 40, tubeRadius, 7, false), material)
  for (const side of [-1, 1]) {
    const along = centerAlong + side * r
    const h = spring - bottom
    if (h > 0.05) {
      if (axis === 'z') {
        batch.box(0.075, h, 0.075, material, along, bottom + h / 2, plane)
        batch.box(0.04, h, 0.04, mats.goldBright, along + side * 0.055, bottom + h / 2, plane + 0.02)
      } else {
        batch.box(0.075, h, 0.075, material, plane, bottom + h / 2, along)
        batch.box(0.04, h, 0.04, mats.goldBright, plane + 0.02, bottom + h / 2, along + side * 0.055)
      }
    }
  }
  const keyY = top + 0.08
  if (axis === 'z') addRosette(batch, mats, centerAlong, keyY, plane, 0.2, 'z')
  else addRosette(batch, mats, plane, keyY, centerAlong, 0.2, 'x')
}

function addWallPanel(batch: GeoBatch, mats: Mats, plane: 'x' | 'z', planePos: number, centerAlong: number, yCenter: number, widthAlong: number, height: number, material: THREE.Material = mats.gold, bar = 0.075, depth = 0.06): void {
  if (plane === 'x') {
    batch.box(depth, bar, widthAlong, material, planePos, yCenter + height / 2, centerAlong)
    batch.box(depth, bar, widthAlong, material, planePos, yCenter - height / 2, centerAlong)
    batch.box(depth, height, bar, material, planePos, yCenter, centerAlong - widthAlong / 2)
    batch.box(depth, height, bar, material, planePos, yCenter, centerAlong + widthAlong / 2)
  } else {
    batch.box(widthAlong, bar, depth, material, centerAlong, yCenter + height / 2, planePos)
    batch.box(widthAlong, bar, depth, material, centerAlong, yCenter - height / 2, planePos)
    batch.box(bar, height, depth, material, centerAlong - widthAlong / 2, yCenter, planePos)
    batch.box(bar, height, depth, material, centerAlong + widthAlong / 2, yCenter, planePos)
  }
}

function addArchedWindow(group: THREE.Group, batch: GeoBatch, mats: Mats, kind: 'window' | 'mirror', axis: 'x' | 'z', plane: number, centerAlong: number, width: number, bottom: number, top: number, facing: 1 | -1): void {
  const pane = new THREE.Mesh(archedShapeGeometry(width, bottom, top), kind === 'window' ? mats.window : mats.mirror)
  if (axis === 'x') {
    pane.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2
    pane.position.set(plane, 0, centerAlong)
  } else {
    pane.rotation.y = facing > 0 ? 0 : Math.PI
    pane.position.set(centerAlong, 0, plane)
  }
  group.add(pane)
  const r = width / 2
  const spring = top - r
  const frameMat = mats.gold
  const inset = 0.09
  addArchRib(batch, mats, axis, plane + facing * 0.04, centerAlong, width + 0.16, bottom, top + 0.04, 0.038, frameMat)
  for (const side of [-1, 1]) {
    const along = centerAlong + side * (r + inset)
    if (axis === 'x') batch.box(0.12, spring - bottom, 0.14, mats.limestone, plane + facing * 0.04, bottom + (spring - bottom) / 2, along)
    else batch.box(0.14, spring - bottom, 0.12, mats.limestone, along, bottom + (spring - bottom) / 2, plane + facing * 0.04)
  }
  if (axis === 'x') batch.box(0.2, 0.12, width + 0.4, mats.marbleWhite, plane + facing * 0.06, bottom - 0.06, centerAlong)
  else batch.box(width + 0.4, 0.12, 0.2, mats.marbleWhite, centerAlong, bottom - 0.06, plane + facing * 0.06)
  const mullionMat = mats.goldDark
  if (axis === 'x') {
    batch.box(0.06, top - bottom - 0.08, 0.055, mullionMat, plane + facing * 0.05, bottom + (top - bottom) / 2, centerAlong)
    for (const frac of [0.32, 0.62]) {
      const y = bottom + (spring - bottom) * frac
      batch.box(0.06, 0.055, width - 0.04, mullionMat, plane + facing * 0.05, y, centerAlong)
    }
  } else {
    batch.box(0.055, top - bottom - 0.08, 0.06, mullionMat, centerAlong, bottom + (top - bottom) / 2, plane + facing * 0.05)
    for (const frac of [0.32, 0.62]) {
      const y = bottom + (spring - bottom) * frac
      batch.box(width - 0.04, 0.055, 0.06, mullionMat, centerAlong, y, plane + facing * 0.05)
    }
  }
}

function coveGeometry(side: 1 | -1, z0: number, z1: number): THREE.BufferGeometry {
  const seg = 16
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let r = 0; r <= 1; r += 1) {
    const z = r === 0 ? z0 : z1
    for (let i = 0; i <= seg; i += 1) {
      const t = (i / seg) * Math.PI / 2
      const x = side * (NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t))
      const y = NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t)
      positions.push(x, y, z)
      uvs.push(r === 0 ? 0 : (z1 - z0) / 3.4, i / seg * 2)
    }
  }
  const row = seg + 1
  for (let i = 0; i < seg; i += 1) {
    const a = i
    const b = i + row
    indices.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function naveProfileShape(withDoor: boolean): THREE.Shape {
  const steps = 14
  const shape = new THREE.Shape()
  shape.moveTo(-NAVE.halfW, 0)
  shape.lineTo(NAVE.halfW, 0)
  shape.lineTo(NAVE.halfW, NAVE.wallH)
  for (let i = 1; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI / 2
    shape.lineTo(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t))
  }
  shape.lineTo(-NAVE.soffitHalf, NAVE.soffitY)
  for (let i = steps - 1; i >= 0; i -= 1) {
    const t = (i / steps) * Math.PI / 2
    shape.lineTo(-(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t)), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t))
  }
  shape.lineTo(-NAVE.halfW, 0)
  shape.closePath()
  if (withDoor) shape.holes.push(archHolePath(4.6, 0, 5.6))
  return shape
}

function naveGableGeometry(): THREE.ExtrudeGeometry {
  const steps = 14
  const t0 = Math.asin((CROSS.wallH - NAVE.wallH) / (NAVE.soffitY - NAVE.wallH))
  const shape = new THREE.Shape()
  shape.moveTo(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t0), CROSS.wallH)
  for (let i = 1; i <= steps; i += 1) {
    const t = t0 + ((Math.PI / 2) - t0) * (i / steps)
    shape.lineTo(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t))
  }
  shape.lineTo(-NAVE.soffitHalf, NAVE.soffitY)
  for (let i = steps; i >= 0; i -= 1) {
    const t = t0 + ((Math.PI / 2) - t0) * (i / steps)
    shape.lineTo(-(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t)), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t))
  }
  shape.lineTo(-(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t0)), CROSS.wallH)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false, curveSegments: 8 })
  geometry.translate(0, 0, -0.15)
  return geometry
}

function crossingCeilingSlab(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-CROSS.halfW, CROSS.z0)
  shape.lineTo(CROSS.halfW, CROSS.z0)
  shape.lineTo(CROSS.halfW, CROSS.z1)
  shape.lineTo(-CROSS.halfW, CROSS.z1)
  shape.closePath()
  const hole = new THREE.Path()
  hole.absarc(0, CROSS.centerZ, CROSS.domeR - 0.02, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const geometry = normalizeUV(new THREE.ShapeGeometry(shape, 48))
  geometry.rotateX(Math.PI / 2)
  return geometry
}

export function buildMorphArchitecture(env: THREE.DataTexture): MorphArchitecture {
  const { mats, textures } = createMaterials(env)
  const group = new THREE.Group()
  const batch = new GeoBatch()
  const plane = (w: number, h: number, material: THREE.Material, x: number, y: number, z: number, rx: number, ry: number, rz = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
    mesh.position.set(x, y, z)
    mesh.rotation.set(rx, ry, rz)
    group.add(mesh)
    return mesh
  }

  const bayEdges = [NAVE.z0, 3.48, 6.36, 9.24, 12.12, NAVE.z1]
  const bayCenters = bayEdges.slice(0, -1).map((z, index) => (z + bayEdges[index + 1]) / 2)
  const friezePlane = (width: number, height: number, x: number, y: number, z: number, ry: number, repeat: number): void => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * repeat)
    uv.needsUpdate = true
    const mesh = new THREE.Mesh(geometry, mats.frieze)
    mesh.position.set(x, y, z)
    mesh.rotation.y = ry
    group.add(mesh)
  }
  plane(NAVE.halfW * 2, NAVE.z1 - NAVE.z0, mats.parquet, 0, 0, (NAVE.z0 + NAVE.z1) / 2, -Math.PI / 2, 0)
  plane(CROSS.halfW * 2, CROSS.z1 - CROSS.z0, mats.marbleWhite, 0, 0.002, (CROSS.z0 + CROSS.z1) / 2, -Math.PI / 2, 0)
  const medallion = new THREE.Mesh(new THREE.CircleGeometry(4.75, 64), mats.medallion)
  medallion.rotation.x = -Math.PI / 2
  medallion.position.set(0, 0.012, CROSS.centerZ)
  group.add(medallion)
  const medallionRing = new THREE.Mesh(new THREE.RingGeometry(4.75, 4.98, 64), mats.marbleRose)
  medallionRing.rotation.x = -Math.PI / 2
  medallionRing.position.set(0, 0.011, CROSS.centerZ)
  group.add(medallionRing)
  for (const side of [-1, 1]) {
    plane(4.6, 5.2, mats.checker, side * 8.1, 0, CROSS.centerZ, -Math.PI / 2, 0)
  }
  plane(APSE.halfW * 2, APSE.z1 - APSE.z0, mats.marbleWhite, 0, 0.002, (APSE.z0 + APSE.z1) / 2, -Math.PI / 2, 0)
  plane(APSE.halfW * 2, 2.4, mats.marbleWhite, 0, APSE.daisY + 0.004, -13.4, -Math.PI / 2, 0)

  batch.box(NAVE.halfW * 2 - 0.5, 0.02, 0.32, mats.marbleRose, 0, 0.012, NAVE.z0 + 0.22)
  batch.box(NAVE.halfW * 2 - 0.5, 0.02, 0.32, mats.marbleRose, 0, 0.012, NAVE.z1 - 0.22)
  for (const side of [-1, 1]) {
    batch.box(0.32, 0.02, NAVE.z1 - NAVE.z0 - 0.5, mats.marbleRose, side * (NAVE.halfW - 0.22), 0.012, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.06, 0.022, NAVE.z1 - NAVE.z0 - 0.9, mats.gold, side * (NAVE.halfW - 0.42), 0.013, (NAVE.z0 + NAVE.z1) / 2)
  }

  for (const side of [-1, 1]) {
    batch.box(0.5, NAVE.wallH, NAVE.z1 - NAVE.z0, mats.plaster, side * (NAVE.halfW + 0.25), NAVE.wallH / 2, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.09, 0.92, NAVE.z1 - NAVE.z0 - 0.1, mats.marbleRose, side * (NAVE.halfW - 0.02), 0.46, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.12, 0.08, NAVE.z1 - NAVE.z0 - 0.1, mats.gold, side * (NAVE.halfW - 0.04), 0.96, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.1, 0.16, NAVE.z1 - NAVE.z0, mats.marbleWhite, side * (NAVE.halfW - 0.02), 0.08, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.38, 0.28, NAVE.z1 - NAVE.z0, mats.limestone, side * (NAVE.halfW - 0.19), 4.66, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.06, 0.09, NAVE.z1 - NAVE.z0, mats.gold, side * (NAVE.halfW - 0.41), 4.57, (NAVE.z0 + NAVE.z1) / 2)
    batch.box(0.1, 0.05, NAVE.z1 - NAVE.z0, mats.goldBright, side * (NAVE.halfW - 0.39), 4.8, (NAVE.z0 + NAVE.z1) / 2)
    for (let z = NAVE.z0 + 0.32; z < NAVE.z1; z += 0.34) {
      batch.box(0.12, 0.1, 0.16, mats.goldDark, side * (NAVE.halfW - 0.43), 4.46, z)
    }
    for (const z of bayEdges) {
      addColumn(batch, mats, side * (NAVE.halfW - 0.24), z, 0, 4.5, 0.25)
    }
  }
  group.add(new THREE.Mesh(coveGeometry(-1, NAVE.z0, NAVE.z1), mats.cove))
  group.add(new THREE.Mesh(coveGeometry(1, NAVE.z0, NAVE.z1), mats.cove))
  plane(NAVE.soffitHalf * 2, NAVE.z1 - NAVE.z0, mats.coffer, 0, NAVE.soffitY, (NAVE.z0 + NAVE.z1) / 2, Math.PI / 2, 0)
  for (const side of [-1, 1]) {
    batch.box(0.06, 0.05, NAVE.z1 - NAVE.z0, mats.goldBright, side * NAVE.soffitHalf, NAVE.soffitY - 0.025, (NAVE.z0 + NAVE.z1) / 2)
  }
  for (const z of [bayEdges[0] + 0.12, ...bayEdges.slice(1, -1), bayEdges[bayEdges.length - 1] - 0.12]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 10; i += 1) {
      const t = (i / 10) * Math.PI / 2
      pts.push(new THREE.Vector3(-(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t)), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t), z))
    }
    for (let i = 1; i < 10; i += 1) {
      const x = -NAVE.soffitHalf + (i / 10) * NAVE.soffitHalf * 2
      pts.push(new THREE.Vector3(x, NAVE.soffitY - 0.02, z))
    }
    for (let i = 10; i >= 0; i -= 1) {
      const t = (i / 10) * Math.PI / 2
      pts.push(new THREE.Vector3(NAVE.soffitHalf + (NAVE.halfW - NAVE.soffitHalf) * Math.cos(t), NAVE.wallH + (NAVE.soffitY - NAVE.wallH) * Math.sin(t), z))
    }
    batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.042, 7, false), mats.gold)
  }
  bayCenters.forEach((z, index) => {
    plane(2.7, 1.95, mats.painted[index % mats.painted.length], 0, NAVE.soffitY - 0.025, z, Math.PI / 2, 0)
    batch.box(2.98, 0.07, 0.1, mats.goldBright, 0, NAVE.soffitY - 0.05, z - 1.02)
    batch.box(2.98, 0.07, 0.1, mats.goldBright, 0, NAVE.soffitY - 0.05, z + 1.02)
    batch.box(0.1, 0.07, 2.1, mats.goldBright, -1.44, NAVE.soffitY - 0.05, z)
    batch.box(0.1, 0.07, 2.1, mats.goldBright, 1.44, NAVE.soffitY - 0.05, z)
  })

  const entranceWall = new THREE.Mesh(new THREE.ExtrudeGeometry(naveProfileShape(true), { depth: 0.4, bevelEnabled: false, curveSegments: 16 }), mats.plaster)
  entranceWall.position.set(0, 0, NAVE.z1)
  group.add(entranceWall)
  const gable = new THREE.Mesh(naveGableGeometry(), mats.plaster)
  gable.position.set(0, 0, NAVE.z0)
  group.add(gable)
  plane(3.6, 1.85, mats.painted[0], 0, 7.22, NAVE.z0 + 0.17, 0, 0)
  batch.box(3.86, 0.08, 0.1, mats.goldBright, 0, 8.19, NAVE.z0 + 0.2)
  batch.box(3.86, 0.08, 0.1, mats.goldBright, 0, 6.25, NAVE.z0 + 0.2)
  batch.box(0.1, 2.02, 0.1, mats.goldBright, -1.88, 7.22, NAVE.z0 + 0.2)
  batch.box(0.1, 2.02, 0.1, mats.goldBright, 1.88, 7.22, NAVE.z0 + 0.2)
  for (const side of [-1, 1]) {
    batch.add(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 20), mats.gold, side * 3.05, 7.22, NAVE.z0 + 0.19, Math.PI / 2, 0, 0)
    batch.add(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16), mats.goldBright, side * 3.05, 7.22, NAVE.z0 + 0.22, Math.PI / 2, 0, 0)
  }
  batch.box(NAVE.halfW * 2 - 0.6, 0.26, 0.16, mats.limestone, 0, 5.95, NAVE.z0 + 0.29)
  batch.box(NAVE.halfW * 2 - 0.7, 0.09, 0.1, mats.goldBright, 0, 5.82, NAVE.z0 + 0.38)
  batch.box(NAVE.halfW * 2 - 0.7, 0.07, 0.08, mats.gold, 0, 6.08, NAVE.z0 + 0.38)
  const doorPane = new THREE.Mesh(archedShapeGeometry(4.6, 0.04, 5.56), mats.window)
  doorPane.position.set(0, 0, NAVE.z1 - 0.21)
  doorPane.rotation.y = Math.PI
  group.add(doorPane)
  addArchRib(batch, mats, 'z', NAVE.z1 - 0.26, 0, 4.78, 0, 5.64, 0.05, mats.gold)
  for (const side of [-1, 1]) {
    batch.box(0.18, 3.3, 0.16, mats.marbleWhite, side * 2.48, 1.65, NAVE.z1 - 0.26)
    addColumn(batch, mats, side * 3.35, NAVE.z1 - 0.32, 0, 4.55, 0.26)
    addColumn(batch, mats, side * 5.55, NAVE.z1 - 0.32, 0, 4.55, 0.26)
    addWallPanel(batch, mats, 'z', NAVE.z1 - 0.25, side * 4.45, 2.15, 1.45, 2.5, mats.gold)
  }
  batch.box(0.1, 4.3, 0.12, mats.goldDark, 0, 2.3, NAVE.z1 - 0.27)
  for (const frac of [0.32, 0.62]) {
    batch.box(4.55, 0.09, 0.12, mats.goldDark, 0, 0.2 + 3.1 * frac, NAVE.z1 - 0.27)
  }
  const inscription = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.62), mats.inscription)
  inscription.position.set(0, 6.55, NAVE.z1 - 0.25)
  inscription.rotation.y = Math.PI
  group.add(inscription)
  batch.box(4.2, 0.07, 0.1, mats.goldBright, 0, 6.14, NAVE.z1 - 0.26)
  batch.box(4.2, 0.07, 0.1, mats.goldBright, 0, 6.96, NAVE.z1 - 0.26)

  for (const z of bayCenters) {
    addArchedWindow(group, batch, mats, 'window', 'x', -NAVE.halfW + 0.06, z, 2.0, 1.25, 4.35, 1)
    addArchedWindow(group, batch, mats, 'mirror', 'x', NAVE.halfW - 0.06, z, 2.0, 1.25, 4.35, -1)
  }

  batch.add(archWallGeometry(NAVE.halfW * 2, CROSS.wallH, 10.0, 5.2, 0.5), mats.limestone, 0, 0, CROSS.z1)
  addArchRib(batch, mats, 'z', CROSS.z1 - 0.29, 0, 10.0, 0, 5.2, 0.05, mats.gold)
  addArchRib(batch, mats, 'z', CROSS.z1 + 0.29, 0, 10.0, 0, 5.2, 0.05, mats.gold)
  const apseArchZ = (CROSS.z0 + APSE.z1) / 2
  batch.add(archWallGeometry(CROSS.halfW * 2, CROSS.wallH, 7.8, 5.2, 0.5), mats.limestone, 0, 0, apseArchZ)
  addArchRib(batch, mats, 'z', apseArchZ - 0.29, 0, 7.8, 0, 5.2, 0.05, mats.gold)
  addArchRib(batch, mats, 'z', apseArchZ + 0.29, 0, 7.8, 0, 5.2, 0.05, mats.gold)
  batch.box(7.8, 0.02, 0.5, mats.marbleRose, 0, 0.012, apseArchZ)
  const crossLen = CROSS.z1 - CROSS.z0
  for (const side of [-1, 1]) {
    batch.add(archWallGeometry(crossLen, CROSS.wallH, 3.6, 4.8, 0.5), mats.limestone, side * CROSS.halfW, 0, CROSS.centerZ, 0, Math.PI / 2, 0)
    addArchRib(batch, mats, 'x', side * (CROSS.halfW - 0.29), CROSS.centerZ, 3.6, 0, 4.8, 0.05, mats.gold)
    addArchRib(batch, mats, 'x', side * (CROSS.halfW + 0.29), CROSS.centerZ, 3.6, 0, 4.8, 0.05, mats.gold)
    for (const z of [CROSS.z0 + 1.4, CROSS.z1 - 1.4]) {
      batch.box(0.09, 0.92, 2.6, mats.marbleRose, side * (CROSS.halfW - 0.27), 0.46, z)
      batch.box(0.12, 0.08, 2.6, mats.gold, side * (CROSS.halfW - 0.29), 0.96, z)
      addWallPanel(batch, mats, 'x', side * (CROSS.halfW - 0.29), z, 2.65, 2.15, 2.55, mats.gold)
    }
    for (const z of [CROSS.centerZ - 2.05, CROSS.centerZ + 2.05]) {
      addColumn(batch, mats, side * (CROSS.halfW - 0.28), z, 0, 5.3, 0.29)
    }
    for (const z of [CROSS.z0 + 0.75, CROSS.z1 - 0.75]) {
      addColumn(batch, mats, side * (CROSS.halfW - 0.45), z, 0, 5.4, 0.32)
      addColumn(batch, mats, side * (CROSS.halfW - 1.15), z, 0, 5.4, 0.28)
    }
    batch.box(0.34, 0.42, crossLen, mats.limestone, side * (CROSS.halfW - 0.2), 5.95, CROSS.centerZ)
    batch.box(0.1, 0.1, crossLen, mats.goldBright, side * (CROSS.halfW - 0.39), 5.8, CROSS.centerZ)
    batch.box(0.12, 0.12, crossLen, mats.gold, side * (CROSS.halfW - 0.38), 6.12, CROSS.centerZ)
  }
  const crossCeil = new THREE.Mesh(crossingCeilingSlab(), mats.coffer)
  crossCeil.position.y = CROSS.wallH
  group.add(crossCeil)
  const domeGeo = new THREE.SphereGeometry(CROSS.domeR, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  domeGeo.scale(1, CROSS.domeRise / CROSS.domeR, 1)
  const dome = new THREE.Mesh(domeGeo, mats.dome)
  dome.position.set(0, CROSS.wallH, CROSS.centerZ)
  group.add(dome)
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(CROSS.domeR, 0.13, 8, 72), mats.gold)
  baseRing.rotation.x = Math.PI / 2
  baseRing.position.set(0, CROSS.wallH, CROSS.centerZ)
  group.add(baseRing)
  const oculusR = 1.2
  const oculusY = CROSS.wallH + CROSS.domeRise * Math.sqrt(1 - (oculusR / CROSS.domeR) ** 2)
  const oculusRing = new THREE.Mesh(new THREE.TorusGeometry(oculusR, 0.12, 8, 48), mats.goldBright)
  oculusRing.rotation.x = Math.PI / 2
  oculusRing.position.set(0, oculusY, CROSS.centerZ)
  group.add(oculusRing)
  const oculusLens = new THREE.Mesh(new THREE.CircleGeometry(oculusR - 0.02, 40), mats.window)
  oculusLens.rotation.x = Math.PI / 2
  oculusLens.position.set(0, oculusY - 0.02, CROSS.centerZ)
  group.add(oculusLens)
  const phiMax = Math.acos(oculusR / CROSS.domeR)
  for (let k = 0; k < 8; k += 1) {
    const az = (k / 8) * Math.PI * 2
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 16; i += 1) {
      const phi = (i / 16) * phiMax
      const rad = CROSS.domeR * Math.cos(phi)
      const y = CROSS.wallH + CROSS.domeRise * Math.sin(phi)
      pts.push(new THREE.Vector3(0, 0, 0))
      pts[i].set(Math.cos(az) * rad, y, CROSS.centerZ + Math.sin(az) * rad)
    }
    batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.04, 7, false), mats.gold)
  }
  batch.box(CROSS.halfW * 2 - 0.2, 0.28, 0.36, mats.limestone, 0, 5.95, CROSS.z1 - 0.2)
  batch.box(CROSS.halfW * 2 - 0.2, 0.1, 0.1, mats.goldBright, 0, 5.8, CROSS.z1 - 0.39)
  batch.box(CROSS.halfW * 2 - 0.2, 0.28, 0.36, mats.limestone, 0, 5.95, CROSS.z0 + 0.2)
  batch.box(CROSS.halfW * 2 - 0.2, 0.1, 0.1, mats.goldBright, 0, 5.8, CROSS.z0 + 0.39)

  for (const side of [-1, 1]) {
    const x = side * 8.1
    batch.box(4.6, CHAPEL.height, 0.4, mats.plaster, x, CHAPEL.height / 2, CHAPEL.z0 - 0.2)
    batch.box(4.6, CHAPEL.height, 0.4, mats.plaster, x, CHAPEL.height / 2, CHAPEL.z1 + 0.2)
    batch.box(0.4, CHAPEL.height, CHAPEL.z1 - CHAPEL.z0 + 0.4, mats.plaster, side * (CHAPEL.outerX + 0.2), CHAPEL.height / 2, CROSS.centerZ)
    batch.box(4.2, 0.92, 0.09, mats.marbleRose, x, 0.46, CHAPEL.z0 + 0.02)
    batch.box(4.2, 0.92, 0.09, mats.marbleRose, x, 0.46, CHAPEL.z1 - 0.02)
    batch.box(0.09, 0.92, CHAPEL.z1 - CHAPEL.z0, mats.marbleRose, side * (CHAPEL.outerX - 0.02), 0.46, CROSS.centerZ)
    batch.box(0.1, 0.08, CHAPEL.z1 - CHAPEL.z0, mats.gold, side * (CHAPEL.outerX - 0.04), 0.96, CROSS.centerZ)
    batch.box(4.6, 0.26, 0.34, mats.limestone, x, 4.95, CHAPEL.z0 + 0.17)
    batch.box(4.6, 0.26, 0.34, mats.limestone, x, 4.95, CHAPEL.z1 - 0.17)
    batch.box(0.34, 0.26, CHAPEL.z1 - CHAPEL.z0, mats.limestone, side * (CHAPEL.outerX - 0.17), 4.95, CROSS.centerZ)
    batch.box(0.1, 0.09, CHAPEL.z1 - CHAPEL.z0, mats.goldBright, side * (CHAPEL.outerX - 0.36), 4.8, CROSS.centerZ)
    plane(4.6, 5.2, mats.coffer, x, CHAPEL.height, CROSS.centerZ, Math.PI / 2, 0)
    plane(2.15, 2.15, mats.painted[side > 0 ? 2 : 1], x, CHAPEL.height - 0.02, CROSS.centerZ, Math.PI / 2, 0)
    batch.box(2.38, 0.06, 0.08, mats.goldBright, x, CHAPEL.height - 0.04, CROSS.centerZ - 1.1)
    batch.box(2.38, 0.06, 0.08, mats.goldBright, x, CHAPEL.height - 0.04, CROSS.centerZ + 1.1)
    batch.box(0.08, 0.06, 2.28, mats.goldBright, x - 1.12, CHAPEL.height - 0.04, CROSS.centerZ)
    batch.box(0.08, 0.06, 2.28, mats.goldBright, x + 1.12, CHAPEL.height - 0.04, CROSS.centerZ)
    addArchedWindow(group, batch, mats, 'window', 'x', side * (CHAPEL.outerX - 0.06), CROSS.centerZ, 1.9, 1.4, 4.2, side > 0 ? -1 : 1)
    for (const z of [CROSS.centerZ - 1.72, CROSS.centerZ + 1.72]) {
      addColumn(batch, mats, side * (CHAPEL.outerX - 0.35), z, 0, 4.55, 0.24)
    }
    addWallPanel(batch, mats, 'x', side * (CHAPEL.outerX - 0.04), CROSS.centerZ, 2.1, 3.8, 2.4, mats.gold)
    addWallPanel(batch, mats, 'z', CHAPEL.z0 + 0.04, side * 8.1, 2.6, 3.2, 2.2, mats.gold)
    addWallPanel(batch, mats, 'z', CHAPEL.z1 - 0.04, side * 8.1, 2.6, 3.2, 2.2, mats.gold)
    batch.box(4.6, 0.2, 0.22, mats.gold, x, 5.09, CHAPEL.z0 + 0.11)
    batch.box(4.6, 0.2, 0.22, mats.gold, x, 5.09, CHAPEL.z1 - 0.11)
  }

  for (const side of [-1, 1]) {
    batch.box(0.4, APSE.height, APSE.z1 - APSE.z0, mats.plaster, side * (APSE.halfW + 0.2), APSE.height / 2, (APSE.z0 + APSE.z1) / 2)
    batch.box(0.09, 0.92, APSE.z1 - APSE.z0 - 0.4, mats.marbleRose, side * (APSE.halfW - 0.02), 0.46, (APSE.z0 + APSE.z1) / 2)
    batch.box(0.12, 0.08, APSE.z1 - APSE.z0 - 0.4, mats.gold, side * (APSE.halfW - 0.04), 0.96, (APSE.z0 + APSE.z1) / 2)
    batch.box(0.34, 0.34, APSE.z1 - APSE.z0, mats.limestone, side * (APSE.halfW - 0.17), 5.9, (APSE.z0 + APSE.z1) / 2)
    batch.box(0.1, 0.1, APSE.z1 - APSE.z0, mats.goldBright, side * (APSE.halfW - 0.36), 5.74, (APSE.z0 + APSE.z1) / 2)
    addWallPanel(batch, mats, 'x', side * (APSE.halfW - 0.04), -12.4, 3.2, 2.8, 3.2, mats.gold)
    addWallPanel(batch, mats, 'x', side * (APSE.halfW - 0.04), -14.0, 3.2, 0.9, 3.2, mats.gold)
    addColumn(batch, mats, side * 4.55, APSE.z0 + 0.42, APSE.daisY, 4.1, 0.25)
  }
  batch.box(APSE.halfW * 2 + 0.8, APSE.height, 0.4, mats.plaster, 0, APSE.height / 2, APSE.z0 - 0.2)
  batch.box(APSE.halfW * 2, 0.92, 0.09, mats.marbleRose, 0, 0.46, APSE.z0 + 0.02)
  batch.box(APSE.halfW * 2, 0.34, 0.34, mats.limestone, 0, 5.9, APSE.z0 + 0.17)
  batch.box(APSE.halfW * 2, 0.1, 0.1, mats.goldBright, 0, 5.74, APSE.z0 + 0.36)
  const apseDomeGeo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  apseDomeGeo.scale(APSE.halfW, 3.4, (APSE.z1 - APSE.z0) / 2)
  const apseDome = new THREE.Mesh(apseDomeGeo, mats.mosaic)
  apseDome.position.set(0, APSE.height, APSE.domeCenterZ)
  group.add(apseDome)
  for (let k = 0; k < 4; k += 1) {
    const az = (k / 4) * Math.PI * 2
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 14; i += 1) {
      const phi = (i / 14) * Math.PI / 2
      const px = Math.sin(phi) * Math.cos(az) * APSE.halfW
      const pz = Math.sin(phi) * Math.sin(az) * ((APSE.z1 - APSE.z0) / 2)
      const py = APSE.height + Math.cos(phi) * 3.4
      pts.push(new THREE.Vector3(px, py, APSE.domeCenterZ + pz))
    }
    batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.036, 6, false), mats.gold)
  }
  const niche = new THREE.Mesh(archedShapeGeometry(7.0, 1.75, 5.85), mats.mosaic)
  niche.position.set(0, 0, APSE.z0 + 0.03)
  group.add(niche)
  addArchRib(batch, mats, 'z', APSE.z0 + 0.1, 0, 7.16, 1.75, 5.9, 0.05, mats.goldBright)
  for (const side of [-1, 1]) {
    batch.box(0.16, 4.1, 0.14, mats.marbleWhite, side * 3.55, 3.75, APSE.z0 + 0.08)
    batch.box(0.5, 0.18, 0.5, mats.marbleRose, side * 3.55, 1.65, APSE.z0 + 0.12)
  }
  batch.box(APSE.halfW * 2, 0.34, 0.34, mats.limestone, 0, 5.9, APSE.z1 + 0.0)
  batch.box(APSE.halfW * 2, 0.1, 0.1, mats.goldBright, 0, 5.74, APSE.z1 - 0.18)

  batch.box(APSE.halfW * 2, APSE.daisY, APSE.stairEnd - APSE.z0, mats.marbleWhite, 0, APSE.daisY / 2, (APSE.stairEnd + APSE.z0) / 2)
  batch.box(APSE.halfW * 2, 0.07, 0.22, mats.marbleRose, 0, APSE.daisY - 0.035, APSE.stairEnd + 0.11)
  batch.box(APSE.halfW * 2, 0.04, 0.08, mats.gold, 0, APSE.daisY + 0.012, APSE.stairEnd + 0.06)
  const steps = 8
  const rise = APSE.daisY / steps
  const tread = (APSE.stairStart - APSE.stairEnd) / steps
  for (let i = 0; i < steps; i += 1) {
    const front = APSE.stairStart - i * tread
    const top = (i + 1) * rise
    const depth = APSE.stairEnd - front
    batch.box(APSE.stairHalf * 2, top, Math.abs(depth), mats.marbleWhite, 0, top / 2, (front + APSE.stairEnd) / 2)
    batch.box(APSE.stairHalf * 2, 0.025, 0.09, mats.marbleRose, 0, top + 0.012, front - 0.045)
    batch.box(APSE.stairHalf * 2, 0.018, 0.04, mats.gold, 0, top + 0.03, front - 0.02)
  }
  for (const side of [-1, 1]) {
    const length = Math.hypot(APSE.stairStart - APSE.stairEnd, APSE.daisY) + 0.5
    const angle = Math.atan2(APSE.daisY, APSE.stairStart - APSE.stairEnd)
    batch.box(0.38, 0.95, length, mats.marbleWhite, side * (APSE.stairHalf + 0.18), APSE.daisY / 2 + 0.55, (APSE.stairStart + APSE.stairEnd) / 2, angle, 0, 0)
    batch.box(0.5, 0.12, length + 0.1, mats.gold, side * (APSE.stairHalf + 0.18), APSE.daisY / 2 + 1.05, (APSE.stairStart + APSE.stairEnd) / 2, angle, 0, 0)
    batch.box(0.62, 1.2, 0.62, mats.marbleRose, side * (APSE.stairHalf + 0.18), 0.6, APSE.stairStart + 0.12)
    batch.box(0.72, 0.12, 0.72, mats.gold, side * (APSE.stairHalf + 0.18), 1.26, APSE.stairStart + 0.12)
    batch.box(0.62, 1.2, 0.62, mats.marbleRose, side * (APSE.stairHalf + 0.18), APSE.daisY + 0.6, APSE.stairEnd - 0.15)
    batch.box(0.72, 0.12, 0.72, mats.gold, side * (APSE.stairHalf + 0.18), APSE.daisY + 1.26, APSE.stairEnd - 0.15)
  }

  for (const side of [-1, 1]) {
    friezePlane(NAVE.z1 - NAVE.z0 - 0.5, 0.24, side * (NAVE.halfW - 0.05), 4.27, (NAVE.z0 + NAVE.z1) / 2, side > 0 ? -Math.PI / 2 : Math.PI / 2, 6)
    friezePlane(NAVE.z1 - NAVE.z0 - 0.5, 0.24, side * (CROSS.halfW - 0.29), 5.08, CROSS.centerZ, side > 0 ? -Math.PI / 2 : Math.PI / 2, 4)
    friezePlane(APSE.z1 - APSE.z0 - 0.5, 0.22, side * (APSE.halfW - 0.04), 5.36, (APSE.z0 + APSE.z1) / 2, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2)
    for (const z of bayCenters) {
      addWallPanel(batch, mats, 'x', side * (NAVE.halfW - 0.055), z, 0.47, 1.2, 0.5, mats.goldDark, 0.045, 0.045)
      batch.box(0.04, 0.32, 0.32, mats.marbleSage, side * (NAVE.halfW - 0.07), 0.47, z, Math.PI / 4, 0, 0)
      batch.box(0.055, 0.42, 0.42, mats.gold, side * (NAVE.halfW - 0.075), 0.47, z, Math.PI / 4, 0, 0)
    }
    for (const z of [CROSS.centerZ - 1.1, CROSS.centerZ + 1.1]) {
      addWallPanel(batch, mats, 'x', side * (CROSS.halfW - 0.055), z, 0.47, 1.25, 0.5, mats.goldDark, 0.045, 0.045)
    }
    for (const z of [-12.4, -14.0]) {
      addWallPanel(batch, mats, 'x', side * (APSE.halfW - 0.055), z, 0.47, 0.85, 0.5, mats.goldDark, 0.045, 0.045)
    }
  }
  friezePlane(10.2, 0.2, 0, 6.01, APSE.z0 + 0.045, 0, 4)
  friezePlane(3.4, 0.24, -4.35, 4.27, NAVE.z1 - 0.22, Math.PI, 2)
  friezePlane(3.4, 0.24, 4.35, 4.27, NAVE.z1 - 0.22, Math.PI, 2)
  for (const side of [-1, 1]) {
    friezePlane(5.0, 0.22, side * 8.1, 4.74, CHAPEL.z0 + 0.04, 0, 2)
    friezePlane(4.4, 0.22, side * (CHAPEL.outerX - 0.04), 4.74, CROSS.centerZ, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2)
  }
  for (const z of bayEdges) {
    for (const side of [-1, 1]) {
      addRosette(batch, mats, side * NAVE.soffitHalf, NAVE.soffitY - 0.07, z, 0.17, 'y')
    }
  }
  for (const z of bayCenters) {
    batch.box(0.055, 0.055, 2.4, mats.goldBright, -NAVE.soffitHalf, NAVE.soffitY - 0.045, z)
    batch.box(0.055, 0.055, 2.4, mats.goldBright, NAVE.soffitHalf, NAVE.soffitY - 0.045, z)
  }
  batch.build(group)
  return { group, textures, mats }
}


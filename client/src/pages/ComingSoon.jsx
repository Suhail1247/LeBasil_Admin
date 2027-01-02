
// import './ComingSoon.css'
// import { useEffect } from 'react'
// export default function ComingSoon() {
//     useEffect(() => {
//         const handleMouseMove = (event) => {
//             document.documentElement.style.setProperty(
//                 '--mouse-x',
//                 `${event.clientX}px`
//             )
//             document.documentElement.style.setProperty(
//                 '--mouse-y',
//                 `${event.clientY}px`
//             )
//         }

//         window.addEventListener('mousemove', handleMouseMove)

//         return () => {
//             window.removeEventListener('mousemove', handleMouseMove)
//         }
//     }, [])
//     return (
//         <main className="coming-soon">
//             <div className="ambient-glow" />
//             <div className="fragrance-waves">
//                 <svg viewBox="0 0 1440 600" preserveAspectRatio="none">
//                     <defs>
//                         <linearGradient id="goldWave" x1="0" y1="0" x2="1" y2="0">
//                             <stop offset="0%" stopColor="#8c672f" stopOpacity="0" />
//                             <stop offset="45%" stopColor="#d8b66f" stopOpacity=".8" />
//                             <stop offset="100%" stopColor="#8c672f" stopOpacity="0" />
//                         </linearGradient>
//                     </defs>

//                     <path className="wave wave-one" d="M-100 350 C250 50 450 600 800 300 S1250 100 1550 350" />
//                     <path className="wave wave-two" d="M-100 420 C250 150 500 650 850 350 S1250 200 1550 420" />
//                     <path className="wave wave-three" d="M-100 250 C300 500 550 50 900 280 S1250 500 1550 220" />
//                 </svg>
//             </div>
//             <div className="particles">
//                 {Array.from({ length: 24 }, (_, i) => (
//                     <span
//                         key={i}
//                         style={{
//                             left: `${(i * 37 + 8) % 100}%`,
//                             top: `${(i * 53 + 10) % 100}%`,
//                             animationDuration: `${4 + i * 0.3}s`,
//                             animationDelay: `${i * -0.4}s`,
//                         }}
//                     />
//                 ))}
//             </div>

//             <div className="coming-content">
//                 <div className="brand-mark">
//                     <span className="brand-line" />
//                     <span>MALABAR PRIVÉ</span>
//                     <span className="brand-line" />
//                 </div>

//                 <div className="perfume-orbit">
//                     <div className="orbit orbit-one" />
//                     <div className="orbit orbit-two" />
//                     <div className="bottle">
//                         <div className="bottle-cap" />
//                         <div className="bottle-neck" />
//                         <div className="bottle-body">
//                             <span>MP</span>
//                             <small>PARFUM</small>
//                         </div>
//                     </div>
//                     <div className="bottle-shadow" />
//                 </div>

//                 <p className="eyebrow">A NEW CHAPTER IS UNFOLDING</p>

//                 <h1>
//                     Something
//                     <br />
//                     <span>extraordinary</span>
//                     <br />
//                     is taking shape.
//                 </h1>

//                 <p className="description">
//                     We're creating an experience as unique as the
//                     fragrance itself. Our new website will be live soon.
//                 </p>

//                 <div className="coming-label">
//                     <span />
//                     COMING SOON
//                     <span />
//                 </div>

//                 <footer>
//                     <p>THE ART OF BEING UNFORGETTABLE</p>
//                     <small>© {new Date().getFullYear()} MALABAR PRIVÉ</small>
//                 </footer>
//             </div>
//         </main>
//     )
// }

// import { useEffect, useRef } from 'react'
// import './ComingSoon.css'

// const particles = Array.from({ length: 32 }, (_, i) => ({
//   left: `${(i * 47) % 100}%`,
//   top: `${(i * 29) % 100}%`,
//   animationDelay: `${(i % 9) * 0.7}s`,
//   animationDuration: `${5 + (i % 7)}s`,
//   width: `${2 + (i % 3)}px`,
//   height: `${2 + (i % 3)}px`,
// }))

// // One 7-second timeline drives the cap, pump and spray, so they stay in step
// const CYCLE = 7
// // [time, x, y, rotation]
// const CAP = [
//   [0, 0, 0, 0], [1, 0, 0, 0], [1.6, 0, -62, 0], [2.4, 125, -20, 28],
//   [4.6, 125, -20, 28], [5.4, 0, -62, 0], [6, 0, 0, 0], [7, 0, 0, 0],
// ]
// const PUMP = [[0, 0], [2.55, 0], [2.7, 8], [3.15, 8], [3.35, 0], [7, 0]]

// function at(frames, t) {
//   const i = Math.max(1, frames.findIndex((f) => f[0] >= t))
//   const a = frames[i - 1]
//   const b = frames[i]
//   const p = (t - a[0]) / (b[0] - a[0])
//   const e = p * p * (3 - 2 * p) // smooth start and stop
//   return a.map((v, k) => v + (b[k] - v) * e)
// }

// function PerfumeBottle() {
//   const cap = useRef(null)
//   const pump = useRef(null)
//   const canvas = useRef(null)

//   useEffect(() => {
//     if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

//     const ctx = canvas.current.getContext('2d')
//     let drops = []
//     let frame
//     let start
//     let last

//     const spawn = (y, isVapour) => {
//       // Dense in the middle of the cone, sparse at the edges
//       const angle = -0.2 + (Math.random() + Math.random() - 1) * (isVapour ? 0.18 : 0.32)
//       const speed = isVapour ? 150 + Math.random() * 550 : 250 + Math.random() * 1100
//       drops.push({
//         x: 153, y,
//         vx: -Math.cos(angle) * speed, // negative = leftwards, to the text
//         vy: Math.sin(angle) * speed,
//         r: isVapour ? 3 : 0.35 + Math.random() ** 3 * 1.5,
//         age: 0,
//         life: 0.8 + Math.random() * 1.5,
//         vapour: isVapour,
//       })
//     }

//     const tick = (now) => {
//       start ??= now
//       const dt = Math.min((now - (last ?? now)) / 1000, 0.033)
//       last = now
//       const t = ((now - start) / 1000) % CYCLE

//       const [, x, y, r] = at(CAP, t)
//       cap.current.setAttribute('transform', `translate(${x} ${y}) rotate(${r} 200 110)`)
//       const press = at(PUMP, t)[1]
//       pump.current.setAttribute('transform', `translate(0 ${press})`)

//       if (t > 2.68 && t < 3.15) {
//         for (let i = 0; i < dt * 1900; i++) spawn(113 + press, false)
//         for (let i = 0; i < dt * 60; i++) spawn(113 + press, true)
//       }

//       // Canvas covers 800 x 600 SVG units: 400 to the left and 100 above the bottle
//       ctx.setTransform(2, 0, 0, 2, 800, 200)
//       ctx.clearRect(-400, -100, 800, 600)
//       ctx.globalCompositeOperation = 'lighter'

//       drops = drops.filter((d) => (d.age += dt) < d.life)
//       for (const d of drops) {
//         const drag = Math.exp(-3.4 * dt) // air slows the mist quickly
//         d.vx *= drag
//         d.vy = d.vy * drag + 38 * dt // then it slowly sinks
//         d.x += d.vx * dt + (Math.random() - 0.5) * 0.6
//         d.y += d.vy * dt + (Math.random() - 0.5) * 0.6
//         const fade = 1 - d.age / d.life

//         if (d.vapour) {
//           const size = d.r + d.age * 28
//           const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, size)
//           g.addColorStop(0, `rgba(255,236,196,${0.09 * fade})`)
//           g.addColorStop(1, 'rgba(255,236,196,0)')
//           ctx.fillStyle = g
//           ctx.beginPath()
//           ctx.arc(d.x, d.y, size, 0, Math.PI * 2)
//           ctx.fill()
//         } else {
//           // Fast drops streak along their path, slow ones become dots
//           ctx.strokeStyle = `rgba(255,240,208,${0.75 * fade})`
//           ctx.lineWidth = d.r
//           ctx.lineCap = 'round'
//           ctx.beginPath()
//           ctx.moveTo(d.x, d.y)
//           ctx.lineTo(d.x - d.vx * 0.012, d.y - d.vy * 0.012)
//           ctx.stroke()
//         }
//       }
//       frame = requestAnimationFrame(tick)
//     }

//     frame = requestAnimationFrame(tick)
//     return () => cancelAnimationFrame(frame)
//   }, [])

//   return (
//     <div className="mp-bottle-wrap">
//       <svg className="mp-bottle" viewBox="0 0 400 500" role="img" aria-label="Malabar Privé perfume bottle">
//         <defs>
//           <linearGradient id="mpGold" x1="0" x2="1">
//             <stop offset="0" stopColor="#62451e" />
//             <stop offset=".3" stopColor="#fbe3a0" />
//             <stop offset=".6" stopColor="#a8792d" />
//             <stop offset=".8" stopColor="#f0d080" />
//             <stop offset="1" stopColor="#4a3012" />
//           </linearGradient>
//           <linearGradient id="mpGlass" x1="0" x2="1">
//             <stop offset="0" stopColor="#fff" stopOpacity=".32" />
//             <stop offset=".2" stopColor="#c5a45c" stopOpacity=".07" />
//             <stop offset=".8" stopColor="#fff" stopOpacity=".04" />
//             <stop offset="1" stopColor="#d8b56a" stopOpacity=".35" />
//           </linearGradient>
//           <linearGradient id="mpLiquid" x1="0" y1="0" x2="0" y2="1">
//             <stop offset="0" stopColor="#efc462" />
//             <stop offset=".5" stopColor="#ad7626" />
//             <stop offset="1" stopColor="#4d2b0c" />
//           </linearGradient>
//         </defs>

//         <ellipse cx="200" cy="455" rx="125" ry="12" fill="#c08b34" opacity=".18" />
//         <rect x="82" y="171" width="236" height="270" rx="42" fill="url(#mpGlass)" stroke="#d9bd7b" strokeWidth="3" />
//         <path className="mp-liquid-wave" d="M94 292 Q145 280 200 292 T306 292 V396 Q306 424 276 424 H124 Q94 424 94 396Z" fill="url(#mpLiquid)" />
//         <path d="M105 210 Q96 290 105 390" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".38" />
//         <path d="M296 215 V370" stroke="#fff" strokeWidth="2" opacity=".25" />

//         <rect x="116" y="245" width="168" height="105" rx="4" fill="#100d09" stroke="#c9a65b" strokeWidth="1.5" />
//         <g textAnchor="middle" fill="#e4c477">
//           <text x="200" y="287" fontSize="35" fontFamily="Georgia, serif">MP</text>
//           <text x="200" y="320" fontSize="10" letterSpacing="2.3">MALABAR PRIVÉ</text>
//           <text x="200" y="336" fontSize="6" letterSpacing="2">FINE FRAGRANCES</text>
//         </g>

//         <rect x="155" y="145" width="90" height="28" rx="5" fill="url(#mpGold)" stroke="#f7df9d" />

//         <g ref={pump}>
//           <rect x="192" y="124" width="16" height="24" fill="url(#mpGold)" />
//           <rect x="156" y="101" width="66" height="25" rx="6" fill="url(#mpGold)" stroke="#f8df9c" />
//           <circle cx="160" cy="113" r="3" fill="#241302" />
//         </g>

//         {/* Cap: wide enough to hide the pump, and rests exactly on the collar */}
//         <g ref={cap}>
//           <rect x="150" y="72" width="100" height="75" rx="9" fill="url(#mpGold)" stroke="#e7ca7e" strokeWidth="1.5" />
//           <path d="M166 76 V143 M234 76 V143" stroke="#fff0bc" opacity=".4" />
//           <rect x="150" y="137" width="100" height="10" rx="3" fill="#d8b56a" />
//         </g>
//       </svg>

//       <canvas ref={canvas} className="mp-spray" width="1600" height="1200" aria-hidden="true" />
//     </div>
//   )
// }

// export default function ComingSoon() {
//   const moveLight = (e) => {
//     const box = e.currentTarget.getBoundingClientRect()
//     e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - box.left}px`)
//     e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - box.top}px`)
//   }

//   return (
//     <main className="coming-soon" onMouseMove={moveLight}>
//       <div className="cs-background-glow" />
//       <div className="cs-grid" />
//       <div className="cs-particles">
//         {particles.map((style, i) => <span key={i} style={style} />)}
//       </div>

//       <div className="cs-content">
//         <header className="cs-brand">
//           <div className="cs-monogram">MP</div>
//           <div className="cs-brand-name">MALABAR PRIVÉ</div>
//           <div className="cs-brand-subtitle">FINE FRAGRANCES</div>
//         </header>

//         <section className="cs-hero">
//           <div className="cs-copy">
//             <span className="cs-eyebrow">THE ART OF DISTINCTIVE FRAGRANCE</span>
//             <h1>A SCENT<br /><span>BEYOND</span><br />ORDINARY.</h1>
//             <div className="cs-divider"><span /><i>✦</i><span /></div>
//             <p>An expression of elegance, crafted to leave an unforgettable impression.</p>
//             <div className="cs-coming-label"><span className="cs-live-dot" />COMING SOON</div>
//           </div>

//           <div className="cs-product">
//             <div className="cs-product-ring" />
//             <div className="cs-product-ring cs-ring-two" />
//             <div className="cs-product-light" />
//             <PerfumeBottle />
//           </div>
//         </section>

//         <footer className="cs-footer">
//           <span>CRAFTED WITH CHARACTER</span>
//           <span>✦</span>
//           <span>MADE TO BE REMEMBERED</span>
//         </footer>
//       </div>
//     </main>
//   )
// }
import { useEffect, useRef } from 'react'
import './ComingSoon.css'

// Replace with the client's real details before launch
const WHATSAPP = '910000000000' // country code + number, digits only
const INSTAGRAM = 'https://instagram.com/'
const JOIN = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('I would like early access to Malabar Privé.')}`

// One 7-second timeline drives the cap, pump and spray, so they stay in step
const CYCLE = 7
// [time, x, y, rotation]
const CAP = [
  [0, 0, 0, 0], [1, 0, 0, 0], [1.6, 0, -62, 0], [2.4, 125, -20, 28],
  [4.6, 125, -20, 28], [5.4, 0, -62, 0], [6, 0, 0, 0], [7, 0, 0, 0],
]
const PUMP = [[0, 0], [2.55, 0], [2.7, 8], [3.15, 8], [3.35, 0], [7, 0]]

function at(frames, t) {
  const i = Math.max(1, frames.findIndex((f) => f[0] >= t))
  const a = frames[i - 1]
  const b = frames[i]
  const p = (t - a[0]) / (b[0] - a[0])
  const e = p * p * (3 - 2 * p) // smooth start and stop
  return a.map((v, k) => v + (b[k] - v) * e)
}

function PerfumeBottle() {
  const cap = useRef(null)
  const pump = useRef(null)
  const canvas = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = canvas.current.getContext('2d')
    let drops = []
    let frame
    let start
    let last

    const spawn = (y, isVapour) => {
      // Dense in the middle of the cone, sparse at the edges
      const angle = -0.2 + (Math.random() + Math.random() - 1) * (isVapour ? 0.18 : 0.32)
      const speed = isVapour ? 150 + Math.random() * 550 : 250 + Math.random() * 1100
      drops.push({
        x: 153, y,
        vx: -Math.cos(angle) * speed, // negative = leftwards, to the text
        vy: Math.sin(angle) * speed,
        r: isVapour ? 3 : 0.35 + Math.random() ** 3 * 1.5,
        age: 0,
        life: 0.8 + Math.random() * 1.5,
        vapour: isVapour,
      })
    }

    const tick = (now) => {
      start ??= now
      const dt = Math.min((now - (last ?? now)) / 1000, 0.033)
      last = now
      const t = ((now - start) / 1000) % CYCLE

      const [, x, y, r] = at(CAP, t)
      cap.current.setAttribute('transform', `translate(${x} ${y}) rotate(${r} 200 110)`)
      const press = at(PUMP, t)[1]
      pump.current.setAttribute('transform', `translate(0 ${press})`)

      if (t > 2.68 && t < 3.15) {
        for (let i = 0; i < dt * 1900; i++) spawn(113 + press, false)
        for (let i = 0; i < dt * 60; i++) spawn(113 + press, true)
      }

      // Canvas covers 800 x 600 SVG units: 400 to the left and 100 above the bottle
      ctx.setTransform(2, 0, 0, 2, 800, 200)
      ctx.clearRect(-400, -100, 800, 600)
      ctx.globalCompositeOperation = 'lighter'

      drops = drops.filter((d) => (d.age += dt) < d.life)
      for (const d of drops) {
        const drag = Math.exp(-3.4 * dt) // air slows the mist quickly
        d.vx *= drag
        d.vy = d.vy * drag + 38 * dt // then it slowly sinks
        d.x += d.vx * dt + (Math.random() - 0.5) * 0.6
        d.y += d.vy * dt + (Math.random() - 0.5) * 0.6
        const fade = 1 - d.age / d.life

        if (d.vapour) {
          const size = d.r + d.age * 28
          const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, size)
          g.addColorStop(0, `rgba(255,236,196,${0.09 * fade})`)
          g.addColorStop(1, 'rgba(255,236,196,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(d.x, d.y, size, 0, Math.PI * 2)
          ctx.fill()
        } else {
          // Fast drops streak along their path, slow ones become dots
          ctx.strokeStyle = `rgba(255,240,208,${0.75 * fade})`
          ctx.lineWidth = d.r
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(d.x, d.y)
          ctx.lineTo(d.x - d.vx * 0.012, d.y - d.vy * 0.012)
          ctx.stroke()
        }
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div className="mp-bottle-wrap">
      <svg className="mp-bottle" viewBox="0 0 400 500" role="img" aria-label="Malabar Privé perfume bottle">
        <defs>
          <linearGradient id="mpGold" x1="0" x2="1">
            <stop offset="0" stopColor="#62451e" />
            <stop offset=".3" stopColor="#fbe3a0" />
            <stop offset=".6" stopColor="#a8792d" />
            <stop offset=".8" stopColor="#f0d080" />
            <stop offset="1" stopColor="#4a3012" />
          </linearGradient>
          <linearGradient id="mpGlass" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".32" />
            <stop offset=".2" stopColor="#c5a45c" stopOpacity=".07" />
            <stop offset=".8" stopColor="#fff" stopOpacity=".04" />
            <stop offset="1" stopColor="#d8b56a" stopOpacity=".35" />
          </linearGradient>
          <linearGradient id="mpLiquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#efc462" />
            <stop offset=".5" stopColor="#ad7626" />
            <stop offset="1" stopColor="#4d2b0c" />
          </linearGradient>
        </defs>

        <ellipse cx="200" cy="455" rx="125" ry="12" fill="#c08b34" opacity=".18" />
        <rect x="82" y="171" width="236" height="270" rx="42" fill="url(#mpGlass)" stroke="#d9bd7b" strokeWidth="3" />
        <path className="mp-liquid-wave" d="M94 292 Q145 280 200 292 T306 292 V396 Q306 424 276 424 H124 Q94 424 94 396Z" fill="url(#mpLiquid)" />
        <path d="M105 210 Q96 290 105 390" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".38" />
        <path d="M296 215 V370" stroke="#fff" strokeWidth="2" opacity=".25" />

        <rect x="116" y="245" width="168" height="105" rx="4" fill="#100d09" stroke="#c9a65b" strokeWidth="1.5" />
        <g textAnchor="middle" fill="#e4c477">
          <text x="200" y="287" fontSize="35" fontFamily="Georgia, serif">MP</text>
          <text x="200" y="320" fontSize="10" letterSpacing="2.3">MALABAR PRIVÉ</text>
          <text x="200" y="336" fontSize="6" letterSpacing="2">FINE FRAGRANCES</text>
        </g>

        <rect x="155" y="145" width="90" height="28" rx="5" fill="url(#mpGold)" stroke="#f7df9d" />

        <g ref={pump}>
          <rect x="192" y="124" width="16" height="24" fill="url(#mpGold)" />
          <rect x="156" y="101" width="66" height="25" rx="6" fill="url(#mpGold)" stroke="#f8df9c" />
          <circle cx="160" cy="113" r="3" fill="#241302" />
        </g>

        {/* Cap: wide enough to hide the pump, and rests exactly on the collar */}
        <g ref={cap}>
          <rect x="150" y="72" width="100" height="75" rx="9" fill="url(#mpGold)" stroke="#e7ca7e" strokeWidth="1.5" />
          <path d="M166 76 V143 M234 76 V143" stroke="#fff0bc" opacity=".4" />
          <rect x="150" y="137" width="100" height="10" rx="3" fill="#d8b56a" />
        </g>
      </svg>

      <canvas ref={canvas} className="mp-spray" width="1600" height="1200" aria-hidden="true" />
    </div>
  )
}

export default function ComingSoon() {
  const moveLight = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - box.left}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - box.top}px`)
  }

  return (
    <main className="coming-soon" onMouseMove={moveLight}>
      <div className="cs-background-glow" />

      <div className="cs-content">
        <header className="cs-brand">
          <div className="cs-brand-name">MALABAR PRIVÉ</div>
          <div className="cs-brand-subtitle">FINE FRAGRANCES</div>
        </header>

        <section className="cs-hero">
          <div className="cs-copy">
            <h1>The Niche<span> Brand Of kerala</span></h1>
            <p>Niche perfume from Kerala, made for those who want a scent of their own. Launching soon.</p>
            {/* <a className="cs-join" href={JOIN} target="_blank" rel="noreferrer">
              Get early access on WhatsApp
            </a> */}
          </div>

          <div className="cs-product">
            <div className="cs-product-light" />
            <PerfumeBottle />
          </div>
        </section>

        <footer className="cs-footer">
          <span>Coming soon</span>
          {/* <a href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</a> */}
        </footer>
      </div>
    </main>
  )
}
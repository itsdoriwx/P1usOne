import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as Ic from './icons.jsx'
import { IMG, WHEN, WHAT, EVENTS, GROUP, MEET, AGE_PREF, GENDERS, VIBE, CHARACTER, CITIES, SOON, GO_WITH, LANGS, groupFor } from './data.js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './style.css'

/* ---------- state ---------- */
const KEY = 'p1usone-v3'
const fresh = {
  signedIn: false, home: 'waw', city: 'waw', goWith: 'anyone', when: [], what: [], account: null, geo: null,
  name: '', age: 24, gender: null, agePref: null, photo: null, vibe: null, character: null,
  tickets: [], groups: [], friends: {}, bcard: { theme: 'lilac', pattern: 'waves', c1: '#e7deee', c2: '#8a68b3', label: '' }, plus: false, points: 950, cover: null, plusPlan: null, plusUntil: null, plusTrip: false,
  chat: {}, meet: {}, hosted: [], langs: [], dark: false, coupons: [], streak: { last: null, n: 0 }, claimed: [], promoSeen: false,
  notif: { msgs: true, events: true, remind: true }, privacy: { photo: true, loc: false },
}
// `home` is the city picked at the first onboarding question; older saves fall back to their current city.
const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {}
    return { ...fresh, ...s, home: s.home ?? s.city ?? fresh.home }
  } catch { return fresh }
}
const makeCode = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join('').replace(/(\d{4})(?=\d)/g, '$1 ')
const dist = (a, b) => { const k = Math.cos((a[0] * Math.PI) / 180); return Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 111 * k) }

// Reads a picture from the device and shrinks it, so a saved profile stays small enough for localStorage.
const readImage = (file, max = 900) => new Promise((resolve, reject) => {
  if (!file || !file.type.startsWith('image/')) return reject(new Error('not an image'))
  const fr = new FileReader()
  fr.onerror = reject
  fr.onload = () => {
    const im = new Image()
    im.onerror = reject
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height))
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    im.src = fr.result
  }
  fr.readAsDataURL(file)
})

/* ---------- hosted events ---------- */
// Events created by Club members. They wait for admin approval and only join EVENTS (the public list) once published.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const fmtDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${WDAYS[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS[m - 1]}` }
const HOST_IMG = { live: IMG.live, art: IMG.art, standup: IMG.standup, outdoors: IMG.outdoors, masterclass: '/img/84ddf4c8.jpg', food: '/img/05ff882a.jpg' }
const hostedToEvent = (h) => {
  const c = CITIES[h.city] || CITIES.waw
  const k = [...h.id].reduce((a, ch) => a + ch.charCodeAt(0), 0)
  return {
    id: h.id, cat: h.cat, catLabel: WHAT.find((w) => w.id === h.cat)?.title || 'Event', title: h.title, day: h.day, time: h.time,
    venue: h.venue, address: `${c.name}, ${c.country}`, area: c.name, city: h.city, cur: c.cur, price: h.price, img: h.cover || HOST_IMG[h.cat] || IMG.group,
    ll: [c.center[0] + ((k % 17) - 8) * 0.004, c.center[1] + ((k % 13) - 6) * 0.006], about: h.about,
    rating: null, reviews: 0, offer: false, was: 0, coins: Math.round(h.price * 0.5), host: { name: h.hostName, goWith: h.goWith, agePref: h.agePref },
  }
}
const syncHosted = (list = []) => {
  for (let i = EVENTS.length - 1; i >= 0; i--) if (EVENTS[i].host) EVENTS.splice(i, 1)
  list.filter((h) => h.status === 'published').forEach((h) => EVENTS.push(hostedToEvent(h)))
}

const Ctx = createContext()
const useApp = () => useContext(Ctx)

function ghost(kind) {
  const dev = document.querySelector('.device'); const v = dev?.querySelector(':scope > .view')
  if (!v) return
  dev.querySelectorAll('.ghost').forEach((g) => g.remove())
  const g = v.cloneNode(true)
  g.className = 'ghost g-' + kind; g.setAttribute('aria-hidden', 'true'); g.inert = true
  dev.appendChild(g)
  const a = v.querySelectorAll('.body, .mcards, .hscroll'), b = g.querySelectorAll('.body, .mcards, .hscroll')
  a.forEach((el, i) => { if (b[i]) { b[i].scrollTop = el.scrollTop; b[i].scrollLeft = el.scrollLeft } })
  const kill = () => g.remove(); g.addEventListener('animationend', (e) => { if (e.target === g) kill() }); setTimeout(kill, 800)
}

function zoomFrom(img) {
  const dev = document.querySelector('.device'); if (!img || !dev) return
  const d = dev.getBoundingClientRect(), r = img.getBoundingClientRect()
  window.__flip = { src: img.currentSrc || img.src, x: r.left - d.left - dev.clientLeft, y: r.top - d.top - dev.clientTop, w: r.width, h: r.height }
}
function useZoomIn(ref) {
  useLayoutEffect(() => {
    const f = window.__flip; window.__flip = null
    const el = ref.current, dev = document.querySelector('.device')
    if (!f || !el || !dev || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const d = dev.getBoundingClientRect(), t = el.getBoundingClientRect()
    const c = document.createElement('img'); c.src = f.src; c.className = 'flipimg'
    Object.assign(c.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' })
    dev.appendChild(c); el.style.opacity = 0
    const tx = t.left - d.left - dev.clientLeft, ty = t.top - d.top - dev.clientTop
    const a = c.animate([
      { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px', borderRadius: '16px' },
      { left: tx + 'px', top: ty + 'px', width: t.width + 'px', height: t.height + 'px', borderRadius: '0px' },
    ], { duration: 620, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' })
    const done = () => { el.style.opacity = ''; c.remove() }
    a.onfinish = done; setTimeout(done, 1200)
  }, [])
}

const useCount = (to, ms = 900) => {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf, t0
    const step = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step); const safety = setTimeout(() => setV(to), ms + 400)
    return () => { cancelAnimationFrame(raf); clearTimeout(safety) }
  }, [to])
  return v
}

function Provider({ children }) {
  const [st, setSt] = useState(load)
  const [stack, setStack] = useState([{ s: st.signedIn && st.name ? 'discover' : 'welcome' }])
  const [dir, setDir] = useState(1)
  const [nav, setNav] = useState('fade')
  const [toast, setToast] = useState(null)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch {} }, [st])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = st.dark ? 'dark' : 'light'
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', st.dark ? '#140f1e' : '#242225')
  }, [st.dark])
  const set = (patch) => setSt((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }))
  const move = (kind, fn) => { ghost(kind); setNav(kind); setDir(kind === 'pop' ? -1 : 1); setStack(fn) }
  const go = (s, p = {}, kind = 'push') => move(kind, (k) => [...k, { s, p }])
  const replace = (s, p = {}, kind = 'fade') => move(kind, (k) => [...k.slice(0, -1), { s, p }])
  const reset = (s, p = {}) => move('fade', () => [{ s, p }])
  const back = () => {
    if (stack.length > 1) return move('pop', (k) => k.slice(0, -1))
    if (!['discover', 'plans', 'profile', 'welcome'].includes(stack[0].s)) move('pop', () => [{ s: st.signedIn ? 'discover' : 'welcome' }])
  }
  const say = (t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2200) }
  syncHosted(st.hosted)
  const value = { st, set, go, replace, reset, back, say, top: stack[stack.length - 1], prev: stack[stack.length - 2], depth: stack.length, dir, nav, toast }
  window.__app = value
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/* ---------- shared UI ---------- */
const cx = (...a) => a.filter(Boolean).join(' ')
const Btn = ({ kind = 'dark', className, ...p }) => <button className={cx('btn', kind, className)} {...p} />
const BackBtn = ({ onClick, light }) => { const { back } = useApp(); return <button className={cx('round', light && 'on-photo')} aria-label="Back" onClick={onClick || back}><Ic.Back /></button> }
const TORN_D = (() => {
  let x = 0, d = 'M-2 20V9', i = 0
  const steps = [12, 9, 14, 10, 13, 11, 16, 9, 14, 12, 10, 15, 11, 13]
  const ys = [13, 6, 12, 4, 13, 7, 12, 3, 11, 7, 13, 5, 12, 6]
  while (x < 402) { x += steps[i % steps.length]; d += ` L${x} ${ys[i % ys.length]}`; i++ }
  return d + ` L404 9 V20 Z`
})()
const Torn = ({ color = 'var(--bg)' }) => (
  <svg className="torn" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path fill={color} d={TORN_D} /></svg>
)
const Steps = ({ n }) => (
  <div className="steps"><span>{n} of 3</span>{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</div>
)
const Chip = ({ on, onClick, children, small }) => <button className={cx('chip', on && 'on', small && 'small')} aria-pressed={!!on} onClick={onClick}>{children}</button>
function UploadBtn({ onPick, max, children }) {
  const { say } = useApp()
  const ref = useRef()
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={async (ev) => {
        const f = ev.target.files?.[0]; ev.target.value = ''
        if (!f) return
        try { onPick(await readImage(f, max)) } catch { say('Couldn’t read that picture') }
      }} />
      <button className="btn outline upload" onClick={() => ref.current.click()}><Ic.Camera size={18} />{children}</button>
    </>
  )
}
const Avatar = ({ src, size = 44 }) => src
  ? <img className="ava" src={src} alt="" style={{ width: size, height: size }} />
  : <div className="ava ph" style={{ width: size, height: size }}><Ic.User size={size * 0.55} /></div>
const Logo = ({ light }) => <span className={cx('logo', light && 'light')}>P1us<b>One</b></span>
const priceLabel = (p, cur = 'zł') => (p === 0 ? 'Free' : Number.isInteger(p) ? `${p} ${cur}` : `${p.toFixed(2).replace('.', ',')} ${cur}`)
const Rate = ({ e }) => e.rating ? <span className="rate"><Ic.Star size={13} />{e.rating.toFixed(1)}<small>({e.reviews})</small></span> : <span className="rate"><Ic.Spark size={13} />New</span>
const useCity = () => { const { st } = useApp(); return CITIES[st.city] || CITIES.waw }
const hasTicket = (st, id) => st.tickets.some((t) => t.id === id)
const firstMsgs = (G) => [{ from: G[0].name, t: 'Hi! So happy we have a group.' }, { from: G[1].name, t: 'Where should we meet?' }]
const TORN_CLIP = (() => {
  const pts = [...TORN_D.matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map((m) => `${(Math.min(400, +m[1]) / 4).toFixed(2)}% ${m[2]}px`)
  return `polygon(0 0, 100% 0, 100% 9px, ${pts.reverse().join(', ')}, 0 9px)`
})()
const TornTop = ({ color = 'var(--surf)' }) => <div className="torntop" style={{ background: color, clipPath: TORN_CLIP }} aria-hidden="true" />
const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
const langName = (code) => LANGS.find((l) => l[0] === code)?.[1] || code
const langList = (codes) => codes.map(langName).join(', ')
function LangChips({ value, onChange, city }) {
  const local = (CITIES[city] || CITIES.waw).langs
  const order = [...new Set([...local, 'en', 'uk', ...LANGS.map((l) => l[0])])]
  return <div className="chips">{order.map((c) => <Chip key={c} on={value.includes(c)} onClick={() => onChange(toggle(value, c))}>{langName(c)}</Chip>)}</div>
}

function Screen({ children, dark, className }) { return <div className={cx('scr', dark && 'dark', className)}>{children}</div> }

let lastTab = null
function TabBar({ active }) {
  const { reset } = useApp()
  const tabs = [['discover', 'Discover', Ic.Compass], ['plans', 'My plans', Ic.Calendar], ['profile', 'Profile', Ic.User]]
  const idx = tabs.findIndex((t) => t[0] === active)
  const [pos, setPos] = useState(lastTab ?? idx)
  useEffect(() => { const r = requestAnimationFrame(() => setPos(idx)); lastTab = idx; return () => cancelAnimationFrame(r) }, [idx])
  return (
    <nav className="tabbar">
      <i className="tabind" style={{ transform: `translateX(calc(${pos} * (100% + 8px)))` }} />
      {tabs.map(([id, l, I]) => (
        <button key={id} className={active === id ? 'on' : ''} onClick={() => active !== id && reset(id)}><I size={20} /><span>{l}</span></button>
      ))}
    </nav>
  )
}

/* ---------- onboarding ---------- */
// Flow: welcome → origin (1/3) → when (2/3) → what (3/3) → signup → about → onphoto → vibe → greet → discover
function Welcome() {
  const { go, set } = useApp()
  const c = useCity()
  const scr = useRef()
  const par = (ev) => {
    const el = scr.current; if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--px', ((ev.clientX - r.left) / r.width - 0.5).toFixed(3))
    el.style.setProperty('--py', ((ev.clientY - r.top) / r.height - 0.5).toFixed(3))
  }
  return (
    <div className="scr dark welcome" ref={scr} onPointerMove={par}>
      <div className="bgwrap"><img key={c.id} className="bg fadein" src={c.bg} alt="" /></div>
      <div className="shade" />
      <header className="row between pad"><Logo light /></header>
      <div className="pad wticket">
        <div key={c.id} className="flipper">
          <div className="ticket tilt float">
            <div className="tmain"><h2>Got plans?<br />Need a +1?</h2></div>
            <div className="stub"><span className="plus1">+1</span><small>ADMIT</small></div>
          </div>
        </div>
      </div>
      <div className="grow" />
      <div className="pad wbottom">
        <Btn kind="lilac" className="glow" onClick={() => { set({ when: [], what: [] }); go('origin') }}>Find events and friends</Btn>
        <button className="link light center-t mapl" onClick={() => go('signup', { mode: 'login' })}>I already have an account <span className="mapl-go">Log in</span></button>
      </div>
    </div>
  )
}

function CityPick() {
  const { st, set, reset, back, depth } = useApp()
  const box = useRef(), map = useRef(), auto = useRef(false)
  const [sel, setSel] = useState(st.city)
  const [flying, setFlying] = useState(false)
  const [ask, setAsk] = useState('ask') // 'ask' → 'no' → 'done'
  const [geoErr, setGeoErr] = useState('')
  const home = CITIES[st.home] || CITIES.waw
  const other = Object.values(CITIES).find((c) => c.id !== home.id)
  const fly = (id) => { auto.current = true; map.current.flyTo(CITIES[id].center, 11.5, { duration: 2.8, easeLinearity: 0.1 }) }
  const pick = (id) => { setSel(id); fly(id) }
  const locate = () => {
    if (!navigator.geolocation) return setGeoErr('Location is not available here. Pick a city.')
    navigator.geolocation.getCurrentPosition((p) => {
      const ll = [p.coords.latitude, p.coords.longitude]
      const near = Object.values(CITIES).map((c) => [c.id, dist(ll, c.center)]).sort((a, b) => a[1] - b[1])[0][0]
      set({ geo: ll, city: near }); pick(near); setAsk('done')
    }, () => setGeoErr('Location is blocked. Pick a city instead.'), { timeout: 8000 })
  }
  useEffect(() => {
    const m = L.map(box.current, { zoomControl: false, zoomSnap: 0 }).setView([47.5, 11.5], 4.2)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm', attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' }).addTo(m)
    m.attributionControl.setPrefix(false)
    Object.values(CITIES).forEach((c) => L.marker(c.center, { icon: L.divIcon({ className: 'cdot-wrap', html: '<span class="cdotm"></span>', iconSize: [0, 0] }) }).on('click', () => pick(c.id)).addTo(m))
    m.on('movestart', () => setFlying(true))
    m.on('moveend', () => {
      setFlying(false)
      if (auto.current) { auto.current = false; return }
      const ctr = m.getCenter()
      const near = Object.values(CITIES).map((c) => [c.id, m.distance(ctr, c.center)]).sort((a, b) => a[1] - b[1])[0]
      if (near[1] < 350000) setSel(near[0])
    })
    map.current = m
    const t = setTimeout(() => fly(st.city), 500)
    return () => { clearTimeout(t); m.remove() }
  }, [])
  const done = () => { set({ city: sel }); depth > 1 && st.signedIn && st.name ? reset('discover') : back() }
  return (
    <Screen className="citypick">
      <div className="cmap">
        <div className="lmap" ref={box} />
        <div className={cx('crosshair', flying && 'flying')} aria-hidden="true">
          <span key={sel} className="ch-label">{CITIES[sel].name}<small>{flying ? 'Flying…' : CITIES[sel].country}</small></span>
          <span className="ch-pin"><i /></span><span className="ch-shadow" />
        </div>
        <header className="row between pad top abs"><BackBtn /><span className="cpill">Choose your city</span></header>
        <Torn />
      </div>
      <div className="csheet pad">
        {ask === 'ask' && (
          <div className="askcard pop">
            <small className="label">QUICK CHECK</small>
            <b>Are you in {home.name} right now?</b>
            <div className="row gap">
              <Btn onClick={() => { pick(home.id); setAsk('done') }}>Yes</Btn>
              <Btn kind="outline" onClick={() => setAsk('no')}>No</Btn>
            </div>
          </div>
        )}
        {ask === 'no' && (
          <div className="askcard pop">
            <small className="label">WHERE ARE YOU NOW?</small>
            <b>Pick {other.name} or share your location</b>
            <div className="row gap">
              <Btn kind="outline" onClick={() => { pick(other.id); setAsk('done') }}>{other.name}</Btn>
              <Btn kind="outline" onClick={locate}>Share location</Btn>
            </div>
            {geoErr && <p className="err">{geoErr}</p>}
          </div>
        )}
        <small className="label">LIVE NOW</small>
        {Object.values(CITIES).map((c) => (
          <button key={c.id} className={cx('crow', sel === c.id && 'on')} onClick={() => pick(c.id)}>
            <span className="cdot" /><span className="col left grow"><b>{c.name}</b><small className="muted">{c.country}</small></span>
            <span className={cx('tick', sel !== c.id && 'off')}><Ic.Check size={16} /></span>
          </button>
        ))}
        <small className="label mt">COMING SOON</small>
        <div className="soon">{SOON.map(([n, k]) => <span key={n}><b>{n}</b><small className="muted">{k}</small></span>)}</div>
        <Btn onClick={done}>Continue in <b key={sel} className="swap">{CITIES[sel].name}</b></Btn>
      </div>
    </Screen>
  )
}

const QuizHead = ({ n }) => (
  <header className="row between pad top gap quizhead"><BackBtn /><div className="prog"><i style={{ '--from': ((n - 1) / 3) * 100 + '%', width: (n / 3) * 100 + '%' }} /></div><span className="muted sm stepn">{n}/3</span></header>
)
function useLiveCount(what) {
  const { st } = useApp()
  return EVENTS.filter((e) => e.city === st.city && (!what.length || what.includes(e.cat)))
}
function MatchBar({ list }) {
  const c = useCity()
  return (
    <div className="matchbar">
      <div className="mstack">{list.slice(0, 4).map((e, i) => <img key={e.id} src={e.img} alt="" style={{ zIndex: 5 - i }} />)}</div>
      <span><b key={list.length} className="swap">{list.length}</b> {list.length === 1 ? 'event' : 'events'} in {c.name} match so far</span>
    </div>
  )
}

function OptionRow({ o, on, onClick }) {
  return (
    <button className={cx('opt', on && 'on')} aria-pressed={on} onClick={onClick}>
      <span className="badge">{o.icon ? <o.icon size={24} /> : o.badge}</span>
      <span className="col"><b>{o.title}</b><small>{o.sub}</small></span>
      {on && <span className="tick"><Ic.Check size={16} /></span>}
    </button>
  )
}

function QuizOrigin() {
  const { st, set, go } = useApp()
  const [sel, setSel] = useState(null)
  const [geo, setGeo] = useState(null)
  const [locating, setLocating] = useState(false)
  const [err, setErr] = useState('')
  const share = () => {
    if (!navigator.geolocation) return setErr('Location is not available here. Pick a city below.')
    setLocating(true); setErr('')
    navigator.geolocation.getCurrentPosition((p) => {
      const ll = [p.coords.latitude, p.coords.longitude]
      const near = Object.values(CITIES).map((c) => [c.id, dist(ll, c.center)]).sort((a, b) => a[1] - b[1])[0]
      setLocating(false); setGeo(ll); setSel(near[0])
    }, () => { setLocating(false); setErr('Location is blocked. Pick a city instead.') }, { timeout: 8000 })
  }
  const next = () => {
    if (!sel) return setErr('Pick a city or share your location.')
    set({ city: sel, home: sel, geo }); go('when')
  }
  return (
    <Screen>
      <QuizHead n={1} />
      <div className="body pad">
        <h1>Where are you from?</h1><p className="muted">We’ll show events in your city first.</p>
        <div className="stack">
          <button className={cx('opt', geo && 'on')} onClick={share} disabled={locating}>
            <span className="badge"><Ic.Locate size={22} /></span>
            <span className="col"><b>{locating ? 'Finding you…' : 'Share my location'}</b><small>We’ll pick the closest city</small></span>
            {geo && <span className="tick"><Ic.Check size={16} /></span>}
          </button>
          {Object.values(CITIES).map((c) => (
            <OptionRow key={c.id} o={{ title: c.name, sub: c.country, badge: c.name.slice(0, 3) }} on={sel === c.id} onClick={() => { setErr(''); setGeo(null); setSel(c.id) }} />
          ))}
        </div>
      </div>
      <footer className="pad foot">{err && <p className="err">{err}</p>}<Btn onClick={next}>Continue</Btn></footer>
    </Screen>
  )
}

function QuizWhen({ edit }) {
  const { st, set, go, back } = useApp()
  const [err, setErr] = useState(false)
  const c = useCity()
  const live = useLiveCount(st.what)
  const per = (d) => EVENTS.filter((e) => e.city === st.city && +e.day.split(' ')[1] === d).length
  const WEEK = [['Tue', 24, 'today'], ['Wed', 25, 'week'], ['Thu', 26, 'week'], ['Fri', 27, 'week'], ['Sat', 28, 'week'], ['Sun', 29, 'week'], ['Mon', 30, 'next'], ['Tue', 1, 'next']]
  const SPECIFIC = ['today', 'week', 'next']
  const any = st.when.includes('anytime')
  // "Anytime" covers every other option: it ticks them all, and unticking one leaves the rest.
  const pickWhen = (id) => {
    if (id === 'anytime') return set({ when: any ? [] : ['anytime'] })
    const cur = any ? SPECIFIC : st.when.filter((w) => w !== 'anytime')
    const next = toggle(cur, id)
    set({ when: SPECIFIC.every((w) => next.includes(w)) ? ['anytime'] : next })
  }
  const WHEN_ICON = { today: Ic.Moon, week: Ic.Spark, next: Ic.Calendar, anytime: Ic.Globe }
  return (
    <Screen>
      <QuizHead n={2} />
      <div className="body pad">
        <h1>When are you free?</h1><p className="muted">Pick one or more.</p>
        <div className="week">
          <div className="row between"><small className="label">YOUR WEEK IN {c.name.toUpperCase()}</small><small className="muted">Nov – Dec</small></div>
          <div className="days">{WEEK.map(([w, d, tag]) => {
            const on = st.when.includes(tag) || st.when.includes('anytime')
            return <div key={w + d} className={cx('day', on && 'on')}><small>{w}</small><b>{d}</b><span className="dots">{Array.from({ length: Math.min(3, per(d)) }, (_, i) => <i key={i} />)}</span></div>
          })}</div>
        </div>
        <div className="stack">{WHEN.map((o) => <OptionRow key={o.id} o={{ ...o, icon: WHEN_ICON[o.id] }} on={st.when.includes(o.id) || (any && o.id !== 'anytime')} onClick={() => { setErr(false); pickWhen(o.id) }} />)}</div>
      </div>
      <footer className="pad foot"><MatchBar list={live} />{err && <p className="err">Pick at least one.</p>}<Btn onClick={() => (st.when.length ? (edit ? back() : go('what')) : setErr(true))}>{edit ? 'Save' : 'Continue'}</Btn></footer>
    </Screen>
  )
}

function QuizWhat({ edit }) {
  const { st, set, go, back } = useApp()
  const [err, setErr] = useState(false)
  const live = useLiveCount(st.what)
  const n = (cat) => EVENTS.filter((e) => e.city === st.city && e.cat === cat).length
  return (
    <Screen>
      <QuizHead n={3} />
      <div className="body pad">
        <h1>What sounds good?</h1><p className="muted">Pick everything you like.</p>
        <div className="grid2">
          {WHAT.map((o) => (
            <button key={o.id} className={cx('pcard', st.what.includes(o.id) && 'on')} aria-pressed={st.what.includes(o.id)} onClick={() => { setErr(false); set({ what: toggle(st.what, o.id) }) }}>
              <span className={cx('pimg', o.img && 'has-ph')}>{o.img ? <><span className="pimg-ph" style={{ background: o.bg }} /><img src={o.img} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none' }} /></> : <span className="pimg-ph" style={{ background: o.bg }} />}<span className="pn">{n(o.id)} {n(o.id) === 1 ? 'event' : 'events'}</span></span>
              <b>{o.title}</b><span className={cx('tick', !st.what.includes(o.id) && 'off')}><Ic.Check size={16} /></span>
            </button>
          ))}
        </div>
      </div>
      <footer className="pad foot"><MatchBar list={live} />{err && <p className="err">Pick at least one.</p>}<Btn onClick={() => (st.what.length ? (edit ? back() : go('signup', { mode: 'signup' })) : setErr(true))}>{edit ? 'Save' : 'Continue'}</Btn></footer>
    </Screen>
  )
}

function SignUp({ mode: start = 'signup' }) {
  const { st, set, go, replace, reset } = useApp()
  const [mode, setMode] = useState(start)
  const [d, setD] = useState({ email: '', nick: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const isLogin = mode === 'login'
  const submit = () => {
    const email = d.email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Enter a valid email.')
    if (isLogin) {
      if (!st.account || st.account.email !== email || st.account.password !== d.password) return setErr('Wrong email or password.')
    } else {
      if (d.nick.trim().length < 2) return setErr('Pick a nickname, at least 2 characters.')
      if (d.password.length < 8) return setErr('Password needs at least 8 characters.')
      if (st.account && st.account.email === email) return setErr('This email already has an account. Log in instead.')
    }
    setBusy(true)
    setTimeout(() => {
      if (isLogin) { set({ signedIn: true }); reset(st.name ? 'discover' : 'about') }
      else { set({ signedIn: true, account: { email, nick: d.nick.trim(), password: d.password } }); replace('about') }
    }, 900)
  }
  return (
    <Screen className="signup">
      <header className="pad top"><BackBtn /></header>
      <div className="body pad">
        <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        <p className="muted">{isLogin ? 'Log in to see your plans and group chats.' : 'Email and a password. You can change them later.'}</p>
        <label className="lbl">Email</label>
        <input className="field" type="email" autoComplete="email" value={d.email} placeholder="you@example.com" onChange={(e) => { setErr(''); setD({ ...d, email: e.target.value }) }} />
        {!isLogin && (
          <>
            <label className="lbl">Nickname</label>
            <input className="field" value={d.nick} maxLength={20} placeholder="How people see you in chats" onChange={(e) => { setErr(''); setD({ ...d, nick: e.target.value }) }} />
          </>
        )}
        <label className="lbl">Password</label>
        <input className="field" type="password" autoComplete={isLogin ? 'current-password' : 'new-password'} value={d.password} placeholder={isLogin ? 'Your password' : 'At least 8 characters'} onChange={(e) => { setErr(''); setD({ ...d, password: e.target.value }) }} />
      </div>
      <footer className="pad foot">
        {err && <p className="err">{err}</p>}
        <Btn onClick={submit} disabled={busy}>{busy && <span className="spin" />}{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}</Btn>
        <p className="center-t sm">{isLogin ? 'New here?' : 'Already registered?'} <button className="link plum" onClick={() => { setErr(''); setMode(isLogin ? 'signup' : 'login') }}>{isLogin ? 'Create account' : 'Log in'}</button></p>
      </footer>
    </Screen>
  )
}

function AgePicker({ value, onChange }) {
  const ref = useRef()
  const ages = Array.from({ length: 63 }, (_, i) => 18 + i)
  useEffect(() => { const el = ref.current?.querySelector('.on'); el?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [value])
  return (
    <div className="ages" ref={ref}>{ages.map((a) => <button key={a} className={a === value ? 'on' : ''} onClick={() => onChange(a)}>{a}</button>)}</div>
  )
}

function ProfileFields({ draft, setDraft }) {
  return (
    <>
      <label className="lbl">First name</label>
      <input className="field" value={draft.name} placeholder="Your name" maxLength={24} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      <div className="row between lbl"><span>Age</span><b className="plum">{draft.age}</b></div>
      <AgePicker value={draft.age} onChange={(age) => setDraft({ ...draft, age })} />
      <label className="lbl">Gender</label>
      <div className="chips">{GENDERS.map((g) => <Chip key={g} on={draft.gender === g} onClick={() => setDraft({ ...draft, gender: g })}>{g}</Chip>)}</div>
      <label className="lbl">Preferred age in your company</label>
      <div className="chips">{AGE_PREF.map((g) => <Chip key={g} on={draft.agePref === g} onClick={() => setDraft({ ...draft, agePref: g })}>{g}</Chip>)}</div>
    </>
  )
}

function PhotoHead({ title, sub }) {
  const { st, go } = useApp()
  return (
    <div className="row between photohead">
      <div><h1>{title}</h1><p className="muted">{sub}</p></div>
      <button className="photo-btn" onClick={() => go('photo')}><span className="plum">{st.photo ? 'Edit photo' : 'Add photo'}</span><Avatar src={st.photo} size={72} /></button>
    </div>
  )
}

function AboutYou() {
  const { st, set, go } = useApp()
  const [d, setD] = useState({ name: st.name, age: st.age, gender: st.gender, agePref: st.agePref })
  const [err, setErr] = useState('')
  const save = () => {
    if (!d.name.trim()) return setErr('Add your first name.')
    if (!d.gender) return setErr('Pick a gender option.')
    if (!d.agePref) return setErr('Pick a preferred age.')
    set({ ...d, name: d.name.trim() }); go('onphoto')
  }
  return (
    <Screen>
      <header className="pad top"><BackBtn /></header>
      <div className="body pad">
        <h1>About you</h1><p className="muted">So your group knows who’s coming.</p>
        <ProfileFields draft={d} setDraft={(x) => { setErr(''); setD(x) }} />
      </div>
      <footer className="pad foot">{err && <p className="err">{err}</p>}<Btn onClick={save}>Continue</Btn></footer>
    </Screen>
  )
}

function OnPhoto() {
  const { set, go } = useApp()
  const [sel, setSel] = useState(null)
  const finish = (photo) => { set({ photo }); go('vibe') }
  return (
    <Screen>
      <header className="row pad top gap quizhead"><BackBtn /></header>
      <div className="body pad">
        <h1>Add a photo</h1><p className="muted">Your group sees it before you meet. You can change it later.</p>
        <div className="center-col"><Avatar src={sel && sel !== 'plain' ? sel : null} size={140} /></div>
        <div className="row gap center-row thumbs4">
          {IMG.photos.map((p) => <button key={p} className={cx('thumb', sel === p && 'on')} aria-label="Choose photo" onClick={() => setSel(p)}><img src={p} alt="" /></button>)}
          <button className={cx('thumb plainthumb', sel === 'plain' && 'on')} aria-label="Plain background" onClick={() => setSel('plain')}><span /></button>
        </div>
        <p className="center-t"><button className="link plum" onClick={() => finish(null)}>Skip for now</button></p>
      </div>
      <footer className="pad foot"><Btn onClick={() => finish(sel && sel !== 'plain' ? sel : null)}>Continue</Btn></footer>
    </Screen>
  )
}

function VibeQ({ n, title, opts, value, onPick }) {
  return (
    <section className="vq">
      <div className="vq-head"><span className="vq-n">{n}</span><h3>{title}</h3></div>
      <div className="vq-opts">
        {opts.map((o) => (
          <button key={o.t} className={cx('vopt', value === o.t && 'on')} aria-pressed={value === o.t} onClick={() => onPick(o.t)}>
            <span className="vopt-e"><o.e size={22} /></span><span className="col"><b>{o.t}</b><small>{o.s}</small></span>
            <span className={cx('radio', value === o.t && 'on')} />
          </button>
        ))}
      </div>
    </section>
  )
}

function Vibe({ edit }) {
  const { st, set, go, back } = useApp()
  const [err, setErr] = useState(false)
  return (
    <Screen>
      <header className="row between pad top gap quizhead"><BackBtn /><div className="prog done"><i style={{ '--from': '100%', width: '100%' }} /></div><span className="muted sm stepn">Last one</span></header>
      <div className="body pad">
        <h1>Your hobby</h1><p className="muted">Two quick ones, so your group fits you.</p>
        <VibeQ n="1" title="Which hobby is closest to you?" value={st.vibe} onPick={(v) => { setErr(false); set({ vibe: v }) }} opts={[
          { t: VIBE[0], e: Ic.Music, s: 'Gigs, vinyl, playlists' },
          { t: VIBE[1], e: Ic.Camera, s: 'Galleries, film, design' },
          { t: VIBE[2], e: Ic.Compass, s: 'Walks, hikes, active days' },
          { t: VIBE[3], e: Ic.Cup, s: 'Markets, tastings, cooking' },
        ]} />
        <VibeQ n="2" title="Which one sounds like you?" value={st.character} onPick={(v) => { setErr(false); set({ character: v }) }} opts={[
          { t: CHARACTER[0], e: Ic.Chat, s: 'You start chats and love a crowd' },
          { t: CHARACTER[1], e: Ic.Moon, s: 'You warm up slowly, small groups suit you' },
        ]} />
      </div>
      <footer className="pad foot">{err && <p className="err">Answer both questions.</p>}<Btn onClick={() => (st.vibe && st.character ? (edit ? back() : go('greet')) : setErr(true))}>{edit ? 'Save' : 'Continue'}</Btn></footer>
    </Screen>
  )
}

function useMatches() {
  const { st } = useApp()
  return useMemo(() => {
    const all = EVENTS.filter((e) => e.city === st.city)
    const m = all.filter((e) => !st.what.length || st.what.includes(e.cat))
    return m.length ? m : all.slice(0, 3)
  }, [st.what, st.city])
}

function Greeting() {
  const { st, reset } = useApp()
  const c = useCity()
  const n = useCount(useMatches().length, 1200)
  useEffect(() => { const t = setTimeout(() => reset('discover'), 2600); return () => clearTimeout(t) }, [])
  return (
    <Screen dark className="center">
      <header className="pad top abs"><Logo light /></header>
      <div className="hello pop"><span className="helloic"><Ic.Spark size={30} /></span></div>
      <h1 className="xl mt">Hi, {st.name || 'there'}!</h1>
      <p className="muted-l center-t">Welcome to P1usOne</p>
      <h2 className="lilac mt">{n} events in {c.name}</h2>
      <p className="muted-l sm">Picked for you, based on your answers</p>
    </Screen>
  )
}

function PhotoPick() {
  const { st, set, back } = useApp()
  const [sel, setSel] = useState(st.photo)
  const custom = sel && !IMG.photos.includes(sel)
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Profile photo</h3></header>
      <div className="body pad">
        <div className="center-col"><Avatar src={sel} size={140} /></div>
        <p className="muted center-t">Pick a photo. Your group sees it before you meet.</p>
        <div className="row gap center-row">
          {custom && <button className="thumb on" aria-label="Your photo"><img src={sel} alt="" /></button>}
          {IMG.photos.map((p) => <button key={p} className={cx('thumb', sel === p && 'on')} onClick={() => setSel(p)}><img src={p} alt="" /></button>)}
        </div>
        <div className="mt"><UploadBtn max={500} onPick={setSel}>Upload your own</UploadBtn></div>
        {sel && <p className="center-t"><button className="link danger" onClick={() => setSel(null)}>Remove photo</button></p>}
      </div>
      <footer className="pad foot"><Btn onClick={() => { set({ photo: sel }); back() }}>Save</Btn></footer>
    </Screen>
  )
}

/* ---------- discover ---------- */
const CATS = [['foryou', 'For you'], ['all', 'All'], ['live', 'Live music'], ['art', 'Art'], ['standup', 'Stand-up'], ['outdoors', 'Outdoors'], ['masterclass', 'Masterclass'], ['food', 'Food & drinks']]
const SORTS = [['rec', 'Recommended'], ['date', 'Soonest'], ['price', 'Cheapest'], ['near', 'Nearest']]
const dayNum = (e) => +e.day.split(' ')[1]
const matchQ = (e, q) => {
  const t = q.trim().toLowerCase(); if (!t) return true
  const hay = [e.title, e.venue, e.area, e.catLabel, e.about, priceLabel(e.price, e.cur)].join(' ').toLowerCase()
  return t.split(/\s+/).every((w) => hay.includes(w))
}
const sortList = (list, sort, origin) => {
  if (sort === 'date') return [...list].sort((a, b) => dayNum(a) - dayNum(b) || a.time.localeCompare(b.time))
  if (sort === 'price') return [...list].sort((a, b) => a.price - b.price)
  if (sort === 'near') return [...list].sort((a, b) => dist(origin, a.ll) - dist(origin, b.ll))
  return list
}

function DiscoverHead({ view, setView, cat, setCat, q, setQ, fcount, onFilter }) {
  return (
    <div className="dhead">
      <div className="row between pad top dtop">
        <div className="col left dbrand"><Logo light /></div>
        <div className="seg iseg" role="tablist">
          <i className="segind" style={{ transform: `translateX(${view === 'map' ? 0 : 100}%)` }} />
          <button role="tab" aria-selected={view === 'map'} aria-label="Map" className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}><Ic.MapI size={19} /></button>
          <button role="tab" aria-selected={view === 'list'} aria-label="List" className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><Ic.List size={19} /></button>
        </div>
      </div>
      <div className="hscroll pad">{CATS.map(([id, l]) => <Chip key={id} small on={cat === id} onClick={() => setCat(id)}>{l}</Chip>)}</div>
      <div className="dfind pad row gap">
        <label className="sbox grow"><Ic.Search size={17} /><input type="search" value={q} placeholder="Search title, venue, stand-up…" onChange={(e) => setQ(e.target.value)} /></label>
        <button className={cx('fbtn', fcount > 0 && 'on')} aria-label="Filters and sorting" onClick={onFilter}><Ic.Sliders size={20} />{fcount > 0 && <i>{fcount}</i>}</button>
      </div>
      {view !== 'map' && <Torn />}
    </div>
  )
}

function EventCard({ e }) {
  const { go } = useApp()
  return (
    <button className="ecard" onClick={(ev) => { zoomFrom(ev.currentTarget.querySelector('.eimg img')); go('event', { id: e.id }, 'zoom') }}>
      <div className="eimg"><img src={e.img} alt="" /><span className="date">{e.day} · {e.time}</span><Torn color="var(--card)" /></div>
      <div className="einfo"><small className="plum">{e.catLabel}</small><b>{e.title}</b><span className="muted sm">{e.venue} · {e.area}</span><div className="row between"><Rate e={e} /><b className="sm">{priceLabel(e.price, e.cur)}</b></div></div>
    </button>
  )
}

// Asked once per app launch the first time the map opens; the city pill on the map reopens it.
const mapAsk = { done: false }
function CityAsk({ stage, setStage }) {
  const { st, set } = useApp()
  const [err, setErr] = useState('')
  const home = CITIES[st.city] || CITIES.waw
  const others = Object.values(CITIES).filter((c) => c.id !== home.id)
  const finish = (patch) => { mapAsk.done = true; setStage(null); if (patch) set(patch) }
  const locate = () => {
    if (!navigator.geolocation) return setErr('Location is not available here. Pick a city.')
    navigator.geolocation.getCurrentPosition((p) => {
      const ll = [p.coords.latitude, p.coords.longitude]
      const near = Object.values(CITIES).map((c) => [c.id, dist(ll, c.center)]).sort((a, b) => a[1] - b[1])[0][0]
      finish({ geo: ll, city: near })
    }, () => setErr('Location is blocked. Pick a city instead.'), { timeout: 8000 })
  }
  return (
    <div className="askcard mapask pop">
      {stage === 'ask' ? (
        <>
          <small className="label">QUICK CHECK</small>
          <b>Are you in {home.name} right now?</b>
          <div className="row gap"><Btn onClick={() => finish()}>Yes</Btn><Btn kind="outline" onClick={() => setStage('no')}>No</Btn></div>
        </>
      ) : (
        <>
          <small className="label">WHERE ARE YOU NOW?</small>
          <b>Pick a city or share your location</b>
          <div className="row gap wrap">
            {others.map((c) => <Btn key={c.id} kind="outline" onClick={() => finish({ city: c.id })}>{c.name}</Btn>)}
            <Btn kind="outline" onClick={locate}>Share location</Btn>
          </div>
          {err && <p className="err">{err}</p>}
          <button className="link plum" onClick={() => finish()}>Stay in {home.name}</button>
        </>
      )}
    </div>
  )
}

let lastMapCity = null
// Map position and selected pin survive leaving the screen, so Back returns to the same map view.
const mapMemo = { city: null, center: null, zoom: null, active: null }
function MapView({ list }) {
  const { st, go } = useApp()
  const c = useCity()
  const box = useRef(), map = useRef(), layer = useRef(), marks = useRef({}), strip = useRef(), from = useRef(null), restore = useRef(false)
  const [active, setActiveS] = useState(null)
  const [ask, setAsk] = useState(mapAsk.done ? null : 'ask')
  const setActive = (id) => { mapMemo.active = id; setActiveS(id) }
  const fitAll = (m, opts) => list.length && m.flyToBounds(list.map((e) => e.ll), { paddingTopLeft: [40, 80], paddingBottomRight: [40, 150], maxZoom: 15, ...opts })
  useEffect(() => {
    const keep = mapMemo.city === st.city && mapMemo.center
    restore.current = !!keep
    from.current = !keep && lastMapCity && lastMapCity !== st.city ? CITIES[lastMapCity] : null
    lastMapCity = st.city
    const start = keep ? mapMemo.center : from.current ? from.current.center : c.center
    const m = L.map(box.current, { zoomControl: false, zoomSnap: 0 }).setView(start, keep ? mapMemo.zoom : from.current ? 5.5 : 11.5)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm', attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' }).addTo(m)
    m.attributionControl.setPrefix(false)
    m.on('moveend', () => { mapMemo.city = st.city; mapMemo.center = m.getCenter(); mapMemo.zoom = m.getZoom() })
    layer.current = L.layerGroup().addTo(m); map.current = m
    return () => m.remove()
  }, [])
  useEffect(() => {
    const m = map.current, g = layer.current; g.clearLayers(); marks.current = {}
    list.forEach((e, i) => {
      const icon = L.divIcon({ className: 'mpin-wrap', html: `<span class="mpin" style="animation-delay:${(from.current ? 2400 : 500) + i * 90}ms">${priceLabel(e.price, e.cur)}</span>`, iconSize: [0, 0] })
      marks.current[e.id] = L.marker(e.ll, { icon, title: e.title }).on('click', () => focus(e.id, true)).addTo(g)
    })
    if (restore.current) { restore.current = false; setActiveS(list.some((e) => e.id === mapMemo.active) ? mapMemo.active : null); return }
    const t = setTimeout(() => fitAll(m, { duration: from.current ? 2.6 : 1.3, easeLinearity: 0.12 }), 120)
    setActive(null)
    return () => clearTimeout(t)
  }, [list.map((e) => e.id).join()])
  useEffect(() => {
    Object.entries(marks.current).forEach(([id, mk]) => { const el = mk.getElement()?.querySelector('.mpin'); el?.classList.toggle('on', id === active); mk.setZIndexOffset(id === active ? 1000 : 0) })
  }, [active])
  const focus = (id, scroll) => {
    const e = list.find((x) => x.id === id); if (!e) return
    setActive(id)
    const m = map.current, z = Math.max(m.getZoom(), 14.5)
    const pt = m.project(e.ll, z).add([0, 70])
    m.flyTo(m.unproject(pt, z), z, { duration: 0.9 })
    if (scroll) { const i = list.indexOf(e); const card = strip.current?.children[i]; card && strip.current.scrollTo({ left: card.offsetLeft - 16, behavior: 'smooth' }) }
  }
  const onScroll = () => {
    clearTimeout(onScroll.t)
    onScroll.t = setTimeout(() => {
      const el = strip.current; if (!el) return
      const w = el.children[0]?.offsetWidth + 10
      const i = Math.round(el.scrollLeft / w); const e = list[i]
      if (e && e.id !== active && el.scrollLeft > 4) focus(e.id, false)
    }, 140)
  }
  const n = list.length
  return (
    <div className="map">
      <div className="lmap" ref={box} />
      <TornTop />
      <div className="mtop"><button className="pill citypill" onClick={() => setAsk('no')} aria-label="Change city"><Ic.Pin size={13} />{c.name}<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 4l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></button><span className="pill count">{n} {n === 1 ? 'event' : 'events'}</span></div>
      {ask && <CityAsk stage={ask} setStage={setAsk} />}
      <div className="zoom"><button onClick={() => map.current.zoomIn()} aria-label="Zoom in"><Ic.Plus /></button><button onClick={() => map.current.zoomOut()} aria-label="Zoom out"><Ic.Minus /></button><button onClick={() => { setActive(null); fitAll(map.current, { duration: 1 }) }} aria-label="Show all"><Ic.Locate size={18} /></button></div>
      <div className="mcards" ref={strip} onScroll={onScroll}>
        {list.map((e) => (
          <button key={e.id} className={cx('mcard', active === e.id && 'on')} onClick={(ev) => { if (active === e.id) { zoomFrom(ev.currentTarget.querySelector('img')); go('event', { id: e.id }, 'zoom') } else focus(e.id, true) }}>
            <img src={e.img} alt="" /><span className="col left"><small className="plum">{e.day} · {e.time}</small><b>{e.title}</b><small className="muted">{e.venue} · <b>{priceLabel(e.price, e.cur)}</b></small><Rate e={e} /></span>
          </button>
        ))}
      </div>
    </div>
  )
}

// Discover filters are remembered while the app runs, so coming back from an event keeps what you were looking at.
const dprefs = { view: 'list', cat: 'foryou', q: '', sort: 'rec', price: 'any' }
const PRICES = [['any', 'Any price'], ['free', 'Free'], ['paid', 'Paid']]
const FDEF = { sort: 'rec', price: 'any' }

// Bottom sheet with sorting and filters. Changes are drafted here and only applied with the main button.
function FilterSheet({ init, count, onApply, onClose }) {
  const [d, setD] = useState(init)
  const same = d.sort === FDEF.sort && d.price === FDEF.price
  return (
    <div className="fwrap" onClick={onClose}>
      <div className="fsheet" role="dialog" aria-label="Sort and filter" onClick={(ev) => ev.stopPropagation()}>
        <i className="grab" />
        <div className="row between"><h2>Sort and filter</h2><button className="round small" aria-label="Close" onClick={onClose}><Ic.Close size={18} /></button></div>
        <small className="label">SORT BY</small>
        <div className="fchips">{SORTS.map(([id, l]) => <Chip key={id} small on={d.sort === id} onClick={() => setD({ ...d, sort: id })}>{l}</Chip>)}</div>
        <small className="label">PRICE</small>
        <div className="fchips">{PRICES.map(([id, l]) => <Chip key={id} small on={d.price === id} onClick={() => setD({ ...d, price: id })}>{l}</Chip>)}</div>
        <div className="row gap ffoot">
          <Btn kind="outline" disabled={same} onClick={() => setD(FDEF)}>Reset</Btn>
          <Btn className="grow" onClick={() => onApply(d)}>{`Show ${count(d)} ${count(d) === 1 ? 'event' : 'events'}`}</Btn>
        </div>
      </div>
    </div>
  )
}
function Discover() {
  const matches = useMatches()
  const [view, setViewS] = useState(dprefs.view)
  const [cat, setCatS] = useState(dprefs.cat)
  const [q, setQS] = useState(dprefs.q)
  const [sort, setSortS] = useState(dprefs.sort)
  const [price, setPriceS] = useState(dprefs.price)
  const [sheet, setSheet] = useState(false)
  const setView = (v) => { dprefs.view = v; setViewS(v) }
  const setCat = (v) => { dprefs.cat = v; setCatS(v) }
  const setQ = (v) => { dprefs.q = v; setQS(v) }
  const { st } = useApp()
  const cityEv = EVENTS.filter((e) => e.city === st.city)
  const base = cat === 'foryou' ? matches : cat === 'all' ? cityEv : cityEv.filter((e) => e.cat === cat)
  const origin = st.geo || CITIES[st.city].center
  const filt = (f) => sortList(base.filter((e) => matchQ(e, q) && (f.price === 'free' ? e.price === 0 : f.price === 'paid' ? e.price > 0 : true) ), f.sort, origin)
  const list = filt({ sort, price })
  const fcount = (sort !== FDEF.sort) + (price !== FDEF.price)
  const apply = (f) => { Object.assign(dprefs, f); setSortS(f.sort); setPriceS(f.price); setSheet(false) }
  return (
    <Screen className="discover">
      <DiscoverHead {...{ view, setView, cat, setCat, q, setQ, fcount }} onFilter={() => setSheet(true)} />
      {view === 'list' ? (
        <div className="body pad" onScroll={(ev) => { const b = ev.currentTarget, top = b.getBoundingClientRect().top, h = b.clientHeight; b.querySelectorAll('.eimg img').forEach((im) => { const r = im.parentElement.getBoundingClientRect(); im.style.transform = `translateY(${((r.top - top - h / 2) * -0.06).toFixed(1)}px) scale(1.12)` }) }}>
          <div className="row between baseline"><h2>{cat === 'foryou' ? 'Your shortlist' : CATS.find((c) => c[0] === cat)[1]}</h2><span className="muted sm">{fcount > 0 && <button className="link plum rst" onClick={() => apply(FDEF)}>Reset filters</button>}{list.length} events</span></div>
          <div className="stack">{list.map((e) => <EventCard key={e.id} e={e} />)}</div>
          {!list.length && <p className="muted center-t">{q.trim() ? `Nothing matches “${q.trim()}”.` : 'Nothing here yet. Try another filter.'}{fcount > 0 && <><br /><button className="link plum" onClick={() => apply(FDEF)}>Reset filters</button></>}</p>}
        </div>
      ) : <MapView key={st.city} list={list} />}
      <TabBar active="discover" />
      {sheet && <FilterSheet init={{ sort, price }} count={(f) => filt(f).length} onApply={apply} onClose={() => setSheet(false)} />}
    </Screen>
  )
}

function EventDetails({ id }) {
  const { st, set, go } = useApp()
  // Free users see the Club offer once, the first time they open an event.
  useEffect(() => {
    if (st.plus || st.promoSeen || !st.signedIn) return
    const t = setTimeout(() => { set({ promoSeen: true }); go('promo', {}, 'fade') }, 1300)
    return () => clearTimeout(t)
  }, [])
  const e = EVENTS.find((x) => x.id === id)
  const has = st.tickets.some((t) => t.id === id)
  const inGroup = st.groups.includes(id)
  const [needTicket, setNeedTicket] = useState(false)
  const heroImg = useRef()
  useZoomIn(heroImg)
  return (
    <Screen className="evscreen">
      <div className="body nopad">
        <div className="hero tall"><img ref={heroImg} src={e.img} alt="" /><header className="pad top abs"><BackBtn light /></header><Torn /></div>
        <div className="pad">
          <span className="tag">{e.catLabel}</span>
          <h1>{e.title}</h1>
          <div className="row gap ratingrow"><Rate e={e} />{e.rating && <small className="muted">from people who went</small>}</div>
          {e.offer && <div className="offer"><div><b>P1usOne offers only</b><small>Special prices for app users</small></div><span className="offerstar" aria-hidden="true"><Ic.Star size={20} /></span></div>}
          <ul className="facts">
            <li><Ic.Clock /><div><b>{e.day}</b><small>{e.time}</small></div></li>
            <li><Ic.Pin /><div><b>{e.venue}</b><small>{e.address}</small></div></li>
            {e.host && <li><Ic.People /><div><b>Looking for: {GO_WITH.find((g) => g[0] === e.host.goWith)?.[1]}</b><small>Age: {e.host.agePref} · hosted by {e.host.name}</small></div></li>}
            <li><Ic.Ticket /><div><b>{priceLabel(e.price, e.cur)}{e.offer && <s className="was">{e.was} {e.cur}</s>}</b><small>{e.offer ? 'Offer price in P1usOne' : 'Ticket in P1usOne'}{e.coins > 0 && ` · +${e.coins} coins with ${CLUB}`}</small></div></li>
          </ul>
          <h3 className="q">About</h3>
          <p className="muted">{e.about}</p>
          <p className="row gap sm mt"><Ic.People size={18} />Go with 3–5 other people from P1usOne</p>
        </div>
      </div>
      <footer className="pad foot row gap">
        <Btn onClick={() => (has ? go('ticket', { id }) : go('checkout', { id }))}>{has ? 'View ticket' : e.price ? `Buy for ${e.price} ${e.cur}` : 'Get free ticket'}</Btn>
        <Btn kind="lilac" onClick={() => (inGroup ? go('group', { id }) : has ? go('company', { id }) : setNeedTicket(true))}>{inGroup ? 'My group' : 'Find company'}</Btn>
      </footer>
      {needTicket && (
        <div className="ovl" onClick={() => setNeedTicket(false)}>
          <div className="sheet pop" onClick={(ev) => ev.stopPropagation()}>
            <h2>Get a ticket first</h2>
            <p className="muted">Company is for people who already have a ticket for {e.title}. Get yours, then we’ll find others going too.</p>
            <Btn onClick={() => { setNeedTicket(false); go('checkout', { id }) }}>{e.price ? `Buy for ${e.price} ${e.cur}` : 'Get free ticket'}</Btn>
            <button className="link" onClick={() => setNeedTicket(false)}>Not now</button>
          </div>
        </div>
      )}
    </Screen>
  )
}

/* ---------- payment ---------- */
// Card checks: 16 digits, expiry in the future, 3-digit CVC. Test numbers ending 0002 get declined.
const cardErr = ({ num, exp, cvc }) => {
  if (!/^\d{16}$/.test(num.replace(/\s/g, ''))) return 'Enter the 16-digit card number.'
  const m = exp.match(/^(\d{2})\/(\d{2})$/)
  if (!m || +m[1] < 1 || +m[1] > 12) return 'Enter the expiry as MM/YY.'
  if (new Date(2000 + +m[2], +m[1], 1) <= new Date()) return 'This card has expired.'
  if (!/^\d{3}$/.test(cvc)) return 'The CVC is the 3 digits on the back of the card.'
  return ''
}
const fmtNum = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
const fmtExp = (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d }
const PAY_METHODS = [['apple', 'Apple Pay', 'Pay'], ['google', 'Google Pay', 'G Pay'], ['card', 'Card', 'Card']]

function AddCardModal({ onSave, onClose }) {
  const [card, setCard] = useState({ num: '', exp: '', cvc: '' })
  const [err, setErr] = useState('')
  const upd = (patch) => { setErr(''); setCard({ ...card, ...patch }) }
  const save = () => { const bad = cardErr(card); if (bad) return setErr(bad); onSave({ last4: card.num.replace(/\D/g, '').slice(-4), exp: card.exp }) }
  return (
    <div className="cmodal" onClick={onClose}>
      <div className="mdsheet" role="dialog" aria-label="Add a card" onClick={(ev) => ev.stopPropagation()}>
        <div className="row between"><h3>Add a card</h3><button className="pclose lite" aria-label="Close" onClick={onClose}><Ic.Close size={16} /></button></div>
        <label className="lbl">Card number</label>
        <input className="field" inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" value={card.num} onChange={(ev) => upd({ num: fmtNum(ev.target.value) })} />
        <div className="row gap">
          <div className="col grow"><label className="lbl">Expiry</label><input className="field" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" value={card.exp} onChange={(ev) => upd({ exp: fmtExp(ev.target.value) })} /></div>
          <div className="col grow"><label className="lbl">CVV</label><input className="field" inputMode="numeric" autoComplete="cc-csc" placeholder="123" type="password" value={card.cvc} onChange={(ev) => upd({ cvc: ev.target.value.replace(/\D/g, '').slice(0, 3) })} /></div>
        </div>
        {err && <p className="err">{err}</p>}
        <Btn onClick={save}>Save</Btn>
      </div>
    </div>
  )
}

function Checkout({ id }) {
  const { st, go } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  const [n, setN] = useState(1)
  const [method, setMethod] = useState(null) // 'apple' | 'google' | 'card'
  const [card, setCard] = useState(null) // typed in for this purchase only; never stored
  const [adding, setAdding] = useState(false)
  // Club members can spend coins on a discount; the best one is applied automatically and used up on purchase.
  const coupon = st.plus && e.price > 0 ? [...st.coupons].filter((c) => c.kind === 'discount').sort((a, b) => b.pct - a.pct)[0] : null
  const gross = e.price * n
  const total = coupon ? Math.round(gross * (100 - coupon.pct)) / 100 : gross
  const coins = e.coins * n
  const done = (ok) => go('processing', { id, n, ok, coupon: coupon?.id, paid: total, last4: method === 'card' ? card?.last4 : undefined })
  const pay = () => {
    if (!e.price) return done(true)
    if (method === 'card') return done(card?.last4 !== '0002') // test cards ending 0002 are declined
    done(true)
  }
  const addCard = (c) => { setCard(c); setMethod('card'); setAdding(false) }
  const pick = (k) => (k === 'card' ? setAdding(true) : setMethod(k)) // Card always opens the form
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Checkout</h3></header>
      <div className="body pad">
        <div className="mini"><img src={e.img} alt="" /><div><b>{e.title}</b><small><b>{e.day}  {e.time}</b></small><small className="muted">{e.venue}<br />{e.address}</small></div></div>
        <div className="row between mt"><h3>Tickets</h3><div className="stepper"><button onClick={() => setN(Math.max(1, n - 1))} aria-label="Less"><Ic.Minus size={16} /></button><b>{n}</b><button onClick={() => setN(Math.min(6, n + 1))} aria-label="More"><Ic.Plus size={16} /></button></div></div>
        {e.price > 0 && <>
          <h3 className="q">Pay with</h3>
          {PAY_METHODS.map(([k, l, badge]) => (
            <button key={k} className={cx('cardopt', method === k && 'on')} aria-pressed={method === k} onClick={() => pick(k)}>
              <span className={cx('pm', 'pm-' + k)}>{badge}</span>
              <span className="col"><b>{k === 'card' && card ? `Card •••• ${card.last4}` : l}</b>{k === 'card' && card && <small>Expires {card.exp} · tap to change</small>}</span>
              {method === k ? <span className="tick dark"><Ic.Check size={14} /></span> : k === 'card' && <Ic.Arrow size={16} />}
            </button>
          ))}
        </>}
      </div>
      <footer className="pad foot">
        {coins > 0 && (st.plus
          ? <div className="earn on"><Ic.Star size={16} /><span>You’ll earn <b>{coins} coins</b> with {CLUB}</span></div>
          : <button className="earn" onClick={() => go('plus')}><Ic.Star size={16} /><span>{CLUB} members earn <b>{coins} coins</b> on this ticket</span><Ic.Arrow size={16} /></button>)}
        {coupon && <div className="row between sm disc"><span><Ic.Star size={13} /> Club discount −{coupon.pct}%</span><b>−{priceLabel(Math.round((gross - total) * 100) / 100, e.cur)}</b></div>}
        <div className="row between baseline"><span>Total</span><b className="total">{priceLabel(total, e.cur)}</b></div>
        <Btn disabled={e.price > 0 && !method} onClick={pay}>{!e.price ? 'Confirm' : method === 'apple' ? 'Pay with Apple Pay' : method === 'google' ? 'Pay with Google Pay' : `Pay ${priceLabel(total, e.cur)}`}</Btn>
      </footer>
      {adding && <AddCardModal onSave={addCard} onClose={() => setAdding(false)} />}
    </Screen>
  )
}

function Processing({ id, n, ok, coupon, paid, last4, label, onDone, title, right, steps: stepList, pop }) {
  const { st, set, replace } = useApp()
  const ev = id ? EVENTS.find((x) => x.id === id) : null
  useEffect(() => {
    const t = setTimeout(() => {
      if (onDone) return onDone()
      if (ok) { set({ coupons: coupon ? st.coupons.filter((c) => c.id !== coupon) : st.coupons, tickets: [...st.tickets.filter((x) => x.id !== id), { id, n, code: makeCode(), paid }], points: st.points + (st.plus ? (EVENTS.find((x) => x.id === id)?.coins || 0) * n : 0) }); replace('success', { id }) }
      else replace('payerror', { id })
    }, 3800) // the bar fills by ~3.1 s; the last moment shows every step ticked
    return () => clearTimeout(t)
  }, [])
  const steps = stepList || ['Checking your card', 'Talking to the bank', 'Booking your spot']
  const [i, setI] = useState(0)
  useEffect(() => { const ts = steps.map((_, k) => setTimeout(() => setI(k + 1), 100 + ((k + 1) * 3000) / steps.length)); return () => ts.forEach(clearTimeout) }, []) // each step ticks as the bar passes its share
  const booked = i >= steps.length - 1
  const tail = last4
  const look = cardLook(st.bcard)
  return (
    <Screen dark className="center payproc">
      <div className={cx('paycard', 'pat-' + look.pattern, look.photo && 'photo')} style={{ background: look.bg, color: look.fg }}>
        <i className="pchip" />
        <span className="pbrand">P1us<b>One</b></span>
        <div className="pnum">{[0, 1, 2].map((k) => <span key={k}>••••</span>)}<b>{tail || '••••'}</b></div>
        <div className="prow">
          <span className="ptitle">{title || ev?.title}</span>
          <span className="ptix">
            {pop ? <span>{right}</span> : <><span key={booked} className={cx('pay-count', booked && 'swap')}>{booked ? n : 0}</span> ticket{n > 1 ? 's' : ''}</>}
            {booked && <em className="pay-plus" aria-hidden="true">{pop || `+${n}`}</em>}
          </span>
        </div>
      </div>
      <div className="pbar"><i /></div>
      <ul className="psteps">
        {steps.map((t, k) => (
          <li key={t} className={cx(k < i && 'done', k === i && 'now')}>
            <span>{k < i ? <Ic.Check size={13} /> : k === i ? <i /> : null}</span>{t}
          </li>
        ))}
      </ul>
    </Screen>
  )
}

function PayError({ id }) {
  const { back, replace } = useApp()
  return (
    <Screen dark className="center">
      <div className="bigicon err-c"><Ic.Close size={40} /></div>
      <h1>Payment declined</h1><p className="muted-l">Card •••• 0002 was declined. Try a different card.</p>
      <footer className="pad foot full"><Btn kind="lilac" onClick={back}>Try again</Btn></footer>
    </Screen>
  )
}

function Success({ id }) {
  const { st, go, reset, say } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  useEffect(() => { say(`Ticket sent to ${st.account?.email || 'your email'}`) }, [])
  return (
    <Screen dark className="success">
      <div className="hero"><img src={IMG.group} alt="" /><header className="pad top abs"><BackBtn light onClick={() => reset('event', { id })} /></header><Torn color="var(--dscr)" /></div>
      <div className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ '--x': (Math.cos(i * 2.4) * (90 + (i % 5) * 30)).toFixed(0) + 'px', '--y': (-120 - (i % 7) * 30).toFixed(0) + 'px', '--r': (i * 47) % 360 + 'deg', '--d': (i % 6) * 40 + 'ms', background: ['#c9b7d7', '#f2efea', '#74559b', '#e7deee'][i % 4] }} />)}</div>
      <div className="body pad">
        <h1 className="hype">You’re in!</h1>
        <div className="sumcard"><img src={e.img} alt="" /><div className="col left"><b>{e.title}</b><small>{e.day} · {e.time}</small><small className="muted-l">{e.venue} · {priceLabel(e.price, e.cur)}</small>{st.plus && e.coins > 0 && <small className="lilac">+{e.coins * (st.tickets.find((t) => t.id === id)?.n || 1)} coins added</small>}</div></div>
        <ol className="nextsteps">
          <li className="done"><span><Ic.Check size={14} /></span><div><b>Ticket saved</b><small>It’s in My plans</small></div></li>
          <li><span>2</span><div><b>Find company</b><small>3–5 people going too</small></div></li>
          <li><span>3</span><div><b>Chat and meet</b><small>Pick a meeting point together</small></div></li>
        </ol>
      </div>
      <footer className="pad foot">
        <div className="btnrow"><Btn kind="light" onClick={() => go('ticket', { id })}>View ticket</Btn><Btn kind="lilac" onClick={() => go('company', { id })}>Find company</Btn></div>
        <button className="link light" onClick={() => { dprefs.cat = 'all'; reset('discover') }}>Go to all events</button>
      </footer>
    </Screen>
  )
}

// Stand-in barcode: bar widths follow the ticket's digits, so each ticket gets its own pattern.
function barRects(code) {
  const digits = code.replace(/\D/g, '')
  const bars = []; let x = 2
  const bar = (w) => { bars.push([x, w]); x += w }
  const gap = (w) => { x += w }
  bar(2); gap(2)
  for (const ch of digits) { const v = +ch; bar(1 + (v % 3)); gap(1 + (v % 2)); bar(v % 2 ? 2 : 1); gap(1) }
  bar(2)
  return { bars, width: x + 2 }
}
function Barcode({ code }) {
  const { bars, width } = barRects(code)
  return <svg className="bc" viewBox={`0 0 ${width} 48`} preserveAspectRatio="none" aria-hidden="true"><g fill="currentColor">{bars.map(([x, w], i) => <rect key={i} x={x} y={0} width={w} height={48} />)}</g></svg>
}

// Builds a one-page PDF ticket by hand (no library). Text is limited to ASCII, so accents are stripped.
function ticketPdf({ title, day, time, venue, address, city, n, total, code }) {
  const clean = (s) => String(s).replace(/€/g, 'EUR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/[^\x20-\x7E]/g, '?')
  const esc = (s) => clean(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  const W = 320, H = 540
  const ops = ['0.98 0.97 0.96 rg 0 0 ' + W + ' ' + H + ' re f', '0.14 0.13 0.145 rg']
  const text = (x, y, size, s, font = 'F1') => ops.push(`BT /${font} ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`)
  const rect = (x, y, w, h) => ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
  const lines = []
  let cur = ''
  clean(title).split(' ').forEach((wd) => { if ((cur + ' ' + wd).trim().length > 22) { lines.push(cur); cur = wd } else cur = (cur + ' ' + wd).trim() })
  if (cur) lines.push(cur)
  text(28, H - 44, 18, 'P1usOne', 'F2')
  let y = H - 96
  lines.forEach((l) => { text(28, y, 20, l, 'F2'); y -= 26 })
  text(28, y - 4, 11, 'Thank you! See you there.')
  y -= 40
  text(28, y, 9, 'DATE'); text(170, y, 9, 'TIME'); y -= 16
  text(28, y, 12, day, 'F2'); text(170, y, 12, time, 'F2'); y -= 30
  text(28, y, 9, 'PLACE'); y -= 16
  text(28, y, 12, venue, 'F2'); y -= 15
  text(28, y, 10, address); y -= 30
  text(28, y, 9, 'ADMIT'); text(170, y, 9, 'TOTAL'); y -= 16
  text(28, y, 12, `${n} ticket${n > 1 ? 's' : ''}`, 'F2'); text(170, y, 12, total, 'F2'); y -= 30
  ops.push('0.8 0.8 0.8 rg'); rect(28, y, 264, 1); ops.push('0.14 0.13 0.145 rg')
  const bc = barRects(code), scale = 264 / bc.width, bh = 90, by = y - 40 - bh
  bc.bars.forEach(([bx, bw]) => rect(28 + bx * scale, by, bw * scale, bh))
  text(28, 24, 9, 'Show this at the door')
  const content = ops.join('\n')
  let pdf = '%PDF-1.4\n'
  const offs = []
  const obj = (num, body) => { offs[num] = pdf.length; pdf += `${num} 0 obj\n${body}\nendobj\n` }
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> >>`)
  obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  obj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  obj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  obj(7, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>')
  const xref = pdf.length
  pdf += 'xref\n0 8\n0000000000 65535 f \n' + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')
  pdf += `trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}

// Ticket is an overlay: the screen underneath stays visible behind a blurred layer.
function TicketView({ id }) {
  const { st, back } = useApp()
  const card = useRef(), ovl = useRef()
  const fallbackCode = useState(makeCode)[0]
  const [bc, setBc] = useState(null) // full-screen barcode: { x, y, closing }
  useEffect(() => {
    if (!bc) return
    let lock; try { navigator.wakeLock?.request('screen').then((l) => { lock = l }).catch(() => {}) } catch {}
    return () => { try { lock?.release() } catch {} }
  }, [!!bc])
  const openBc = (ev) => { const r = ovl.current.getBoundingClientRect(); setBc({ x: ev.clientX - r.left, y: ev.clientY - r.top }) }
  const closeBc = () => { setBc((b) => b && { ...b, closing: true }); setTimeout(() => setBc(null), 340) }
  const tilt = (ev) => { const el = card.current; if (!el) return; const r = el.getBoundingClientRect(); const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5; el.style.setProperty('--rx', (-y * 14).toFixed(1) + 'deg'); el.style.setProperty('--ry', (x * 16).toFixed(1) + 'deg'); el.style.setProperty('--gx', (x + 0.5) * 100 + '%') }
  const still = () => { const el = card.current; el?.style.setProperty('--rx', '0deg'); el?.style.setProperty('--ry', '0deg') }
  const e = EVENTS.find((x) => x.id === id)
  const t = st.tickets.find((x) => x.id === id) || { n: 1 }
  const code = t.code || fallbackCode
  const download = () => {
    const blob = ticketPdf({ title: e.title, day: e.day, time: e.time, venue: e.venue, address: e.address, city: CITIES[e.city]?.name || '', n: t.n, total: priceLabel(t.paid ?? e.price * t.n, e.cur), code })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `P1usOne-${e.title.replace(/[^\w]+/g, '-')}.pdf`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="ovl tview" ref={ovl}>
      <button className="round close" onClick={back} aria-label="Close"><Ic.Close /></button>
      <div className="tilt3d" onPointerMove={tilt} onPointerLeave={still}><div className="paper-ticket pop" ref={card}>
        <span className="shine" />
        <div className="row"><Logo /></div>
        <h1>{e.title}</h1><p className="plum">Thank you! See you there.</p>
        <div className="kv"><div><small>Date</small><b>{e.day}</b></div><div><small>Time</small><b>{e.time}</b></div></div>
        <div><small>Place</small><b>{e.venue}</b><small className="muted">{e.address}</small></div>
        <div className="kv"><div><small>Admit</small><b>{t.n} ticket{t.n > 1 ? 's' : ''}</b></div><div><small>Total</small><b>{priceLabel(t.paid ?? e.price * t.n, e.cur)}</b></div></div>
        <div className="perf" />
        <button className="bcwrap bcbtn" onClick={openBc} aria-label="Show barcode full screen"><Barcode code={code} /><span className="bccode">{code}</span><small className="bchint">Tap to enlarge for scanning</small></button>
      </div></div>
      <p className="muted-l sm mt ovl-hint">Show this at the door</p>
      <button className="link light pdfbtn" onClick={download}><Ic.Doc size={16} />Download PDF</button>
      {bc && (
        <div className={cx('bcfull', bc.closing && 'out')} style={{ '--x': bc.x + 'px', '--y': bc.y + 'px' }} onClick={closeBc} role="dialog" aria-label="Ticket barcode">
          <div className="bcfull-in">
            <small className="bcfull-t">{e.title}</small>
            <Barcode code={code} />
            <span className="bccode">{code}</span>
          </div>
          <small className="bcfull-h">Tap anywhere to close</small>
        </div>
      )}
    </div>
  )
}

/* ---------- company & group ---------- */
function Company({ id }) {
  const { st, set, go, back } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  const [err, setErr] = useState('')
  return (
    <Screen>
      <div className="body nopad">
        <div className="hero"><img src={e.img} alt="" /><header className="pad top abs"><BackBtn light /></header><Torn /></div>
        <div className="pad">
          <h1>Find company</h1>
          <h3 className="q mt">Who do you want to go with?</h3>
          <div className="gowith">{GO_WITH.map(([v, l, sub]) => (
            <button key={v} className={cx('gw', st.goWith === v && 'on')} aria-pressed={st.goWith === v} onClick={() => set({ goWith: v })}>
              <span className="gwi">{v === 'anyone' ? <Ic.People /> : <Ic.User />}</span><b>{l}</b><small>{sub}</small>
            </button>
          ))}</div>
          <div className="stack mt">
            <div className="info"><Ic.User /><div><b>Preferred age</b><small>{st.agePref || 'No preference'}</small></div><button className="link plum" onClick={() => go('agepref')}>Edit</button></div>
          </div>
          <h3 className="q mt">Which language do you chat in?</h3>
          <p className="muted sm">Pick every language you’re comfortable with. We’ll match you with people who speak it.</p>
          <div className="mt"><LangChips value={st.langs} city={e.city} onChange={(langs) => { setErr(''); set({ langs }) }} /></div>
        </div>
      </div>
      <footer className="pad foot">{err && <p className="err">{err}</p>}<Btn onClick={() => (st.langs.length ? go('finding', { id }) : setErr('Pick at least one language.'))}>Send request</Btn><button className="link" onClick={back}>Not now</button></footer>
    </Screen>
  )
}

function AgePref() {
  const { st, set, back } = useApp()
  const [v, setV] = useState(st.agePref)
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Preferred age</h3></header>
      <div className="body pad"><p className="muted">Who would you like in your group?</p><div className="chips mt">{AGE_PREF.map((g) => <Chip key={g} on={v === g} onClick={() => setV(g)}>{g}</Chip>)}</div></div>
      <footer className="pad foot"><Btn onClick={() => { set({ agePref: v }); back() }} disabled={!v}>Save</Btn></footer>
    </Screen>
  )
}

function Finding({ id }) {
  const { st, replace, reset } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  const [found, setFound] = useState(0)
  const G = groupFor(st.goWith)
  useEffect(() => {
    const ts = G.map((_, i) => setTimeout(() => setFound(i + 1), 700 * (i + 1)))
    ts.push(setTimeout(() => replace('group', { id }), 700 * G.length + 900))
    return () => ts.forEach(clearTimeout)
  }, [])
  return (
    <Screen dark>
      <header className="pad top"><BackBtn light /></header>
      <div className="body pad">
        <h1>Finding your group</h1><h3 className="lilac">{e.title}</h3>
        <div className="orbit">
          <div className="me"><Avatar src={st.photo} size={84} /></div>
          {G.map((g, i) => {
            const a = (i / G.length) * Math.PI * 2 - Math.PI / 2
            return <div key={g.name} className="slot" style={{ left: 50 + Math.cos(a) * 38 + '%', top: 50 + Math.sin(a) * 38 + '%' }}>{i < found ? <img className="pop" src={g.img} alt={g.name} /> : <span>?</span>}</div>
          })}
        </div>
        <p className="center-t">Looking for 3–5 people going to this event</p>
        <p className="center-t muted-l sm">Preferred age: <b className="lilac">{st.agePref || 'No preference'}</b> · <b className="lilac">{GO_WITH.find((g) => g[0] === st.goWith)?.[1]}</b></p>
        <p className="center-t muted-l sm">Languages: <b className="lilac">{langList(st.langs) || 'Any'}</b></p>
      </div>
      <footer className="pad foot"><Btn kind="lilac" onClick={() => reset('discover')}>Keep browsing</Btn><button className="link light" onClick={() => replace('cancel', { id })}>Cancel request</button></footer>
    </Screen>
  )
}

function PersonSheet({ g, e, onClose }) {
  const { st, set, say } = useApp()
  const sent = !!st.friends?.[g.name]
  const common = g.langs.filter((c) => st.langs.includes(c))
  const toggleFriend = () => {
    if (sent) { set((s) => { const f = { ...s.friends }; delete f[g.name]; return { friends: f } }); say('Request cancelled') }
    else { set((s) => ({ friends: { ...s.friends, [g.name]: 'sent' } })); say(`Friend request sent to ${g.name}`) }
  }
  return (
    <div className="cmodal" onClick={onClose}>
      <div className="mdsheet psheet" role="dialog" aria-label={`${g.name}’s profile`} onClick={(ev) => ev.stopPropagation()}>
        <button className="pclose lite psx" aria-label="Close" onClick={onClose}><Ic.Close size={16} /></button>
        <Avatar src={g.img} size={88} />
        <h2>{g.name}, {g.age}</h2>
        <p className="muted">{g.bio}</p>
        <span className="langrow">{g.langs.map((c) => <i key={c} className={st.langs.includes(c) ? 'match' : ''}>{c.toUpperCase()}</i>)}</span>
        {common.length > 0 && <small className="muted">You both speak {langList(common)}</small>}
        <div className="info"><Ic.Ticket /><div><b>Going to {e.title}</b><small className="muted">{e.day} · {e.time}</small></div></div>
        <Btn kind={sent ? 'outline' : 'dark'} onClick={toggleFriend}>{sent ? <><Ic.Check size={16} />Request sent · Cancel</> : <><Ic.Plus size={16} />Add friend</>}</Btn>
      </div>
    </div>
  )
}

function Group({ id }) {
  const { st, set, go, reset } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  const joined = st.groups.includes(id)
  const ticket = hasTicket(st, id)
  const G = groupFor(st.goWith)
  const [who, setWho] = useState(null)
  return (
    <Screen>
      <div className="body nopad">
        <div className="hero short"><img src={IMG.group} alt="" /><header className="pad top abs"><BackBtn light onClick={joined ? () => reset('plans') : undefined} /></header><Torn /></div>
        <div className="pad">
          <h1>Your group</h1><h3 className="plum">{e.title}</h3><p className="muted sm">{e.day}  {e.time} · you + {G.length} people</p>
          <div className="people">{G.map((g) => <button key={g.name} className="person" onClick={() => setWho(g)}><Avatar src={g.img} size={46} /><div className="grow"><b>{g.name}, {g.age}</b><small className="muted">{g.bio}</small><span className="langrow">{g.langs.map((c) => <i key={c} className={st.langs.includes(c) ? 'match' : ''}>{c.toUpperCase()}</i>)}</span></div>{st.friends?.[g.name] ? <span className="fchip on">Requested</span> : <span className="fchip"><Ic.Plus size={12} />Add</span>}</button>)}</div>
          <div className="info langinfo"><Ic.Chat /><div><b>Group chat language</b><small>{(() => { const common = st.langs.filter((c) => G.every((g) => g.langs.includes(c))); const any = st.langs.filter((c) => G.some((g) => g.langs.includes(c))); return common.length ? `Everyone speaks ${langList(common)}` : any.length ? `Most of the group speaks ${langList(any)}` : 'English is the default'; })()}</small></div><button className="link plum" onClick={() => go('langs')}>Edit</button></div>
        </div>
      </div>
      <footer className="pad foot">
        <Btn onClick={() => { if (!joined) set({ groups: [...st.groups, id] }); ticket ? go('chat', { id }) : go('checkout', { id }) }}>{!ticket ? (joined ? 'Get a ticket to open chat' : 'Join and get a ticket') : joined ? 'Open group chat' : 'Join group'}</Btn>
        {!ticket && <p className="fine">The group chat opens once you have a ticket.</p>}
        <button className="link" onClick={() => go('cancel', { id })}>{joined ? 'Leave group' : 'Cancel request'}</button>
      </footer>
      {who && <PersonSheet g={who} e={e} onClose={() => setWho(null)} />}
    </Screen>
  )
}

function PollCard({ m, G, onVote }) {
  const { st } = useApp()
  const size = G.length + 1
  const votes = Object.entries(m.votes)
  const counts = MEET.map((o) => votes.filter(([, v]) => v === o.id).length)
  const top = Math.max(...counts)
  const done = votes.length >= size
  const lead = top > 0 ? counts.indexOf(top) : -1
  const who = (name) => (name === 'you' ? { src: st.photo } : { src: G.find((g) => g.name === name)?.img })
  return (
    <div className="poll pop">
      <div className="row between"><b>Where do we meet?</b><small className="muted">{votes.length}/{size} voted</small></div>
      {MEET.map((o, i) => (
        <button key={o.id} className={cx('popt', m.votes.you === o.id && 'mine', done && i === lead && 'win')} onClick={() => onVote(o.id)}>
          <i className="pfill" style={{ width: (votes.length ? (counts[i] / size) * 100 : 0) + '%' }} />
          <span className="col left grow"><b>{o.title}</b><small>{o.sub}</small></span>
          <span className="pvoters">{votes.filter(([, v]) => v === o.id).map(([n]) => <Avatar key={n} src={who(n).src} size={22} />)}</span>
          <span className="pcount">{counts[i]}</span>
        </button>
      ))}
      <small className="muted">{done ? `Most votes: ${MEET[lead].title}` : 'Tap a place to vote. You can change your mind.'}</small>
    </div>
  )
}

function Chat({ id }) {
  const { st, set, go, reset } = useApp()
  const e = EVENTS.find((x) => x.id === id)
  const G = groupFor(st.goWith)
  const msgs = st.chat[id] || firstMsgs(G)
  const [text, setText] = useState('')
  const [who, setWho] = useState(null)
  const end = useRef()
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length])
  const patchPoll = (pid, fn) => set((s) => ({ chat: { ...s.chat, [id]: (s.chat[id] || []).map((x) => (x.pid === pid ? { ...x, votes: fn(x.votes) } : x)) } }))
  // The poll opens empty. The others vote at random, a few seconds apart, so every poll ends differently.
  const startPoll = () => {
    const pid = 'p' + Date.now()
    set((s) => ({ chat: { ...s.chat, [id]: [...(s.chat[id] || msgs), { from: 'you', poll: true, pid, votes: {} }] } }))
    G.forEach((g, i) => setTimeout(() => patchPoll(pid, (v) => ({ ...v, [g.name]: MEET[Math.floor(Math.random() * MEET.length)].id })), 1000 + i * 1200 + Math.random() * 700))
  }
  const send = (t) => {
    if (!t.trim()) return
    const next = [...msgs, { from: 'you', t: t.trim() }]
    set((s) => ({ chat: { ...s.chat, [id]: next } })); setText('')
    const replies = ['Yay! 🙌', 'Can’t wait!', 'See you there!', 'Same here 😄', 'Perfect.']
    const who = G[Math.floor(Math.random() * G.length)].name
    setTimeout(() => set((s) => ({ chat: { ...s.chat, [id]: [...(s.chat[id] || next), { from: who, t: replies[Math.floor(Math.random() * replies.length)] }] } })), 1200)
  }
  if (!hasTicket(st, id)) return (
    <Screen className="center">
      <header className="pad top abs"><BackBtn onClick={() => reset('plans')} /></header>
      <div className="lockic pop"><Ic.Ticket size={34} /></div>
      <h2 className="mt">Chat opens with a ticket</h2>
      <p className="muted center-t pad">Get a ticket for {e.title} to talk to your group and pick a meeting point.</p>
      <div className="pad full"><Btn onClick={() => go('checkout', { id })}>Get a ticket · {priceLabel(e.price, e.cur)}</Btn></div>
    </Screen>
  )
  return (
    <Screen>
      <header className="row pad top gap chathead"><BackBtn onClick={() => reset('plans')} /><button className="col left" onClick={() => go('group', { id })}><b>{e.title}</b><small className="muted">{G.map((g) => g.name).join(', ')}, you</small></button></header>
      <div className="members hscroll pad">{G.map((g) => <button key={g.name} className="mem" onClick={() => setWho(g)}><span className="memav"><Avatar src={g.img} size={38} />{st.friends?.[g.name] && <i className="memchk"><Ic.Check size={9} /></i>}</span><small>{g.name}</small></button>)}</div>
      <div className="body pad msgs">
        {msgs.map((m, i) => {
          const g = G.find((x) => x.name === m.from)
          const prev = msgs[i - 1]
          if (m.poll) return <PollCard key={m.pid} m={m} G={G} onVote={(opt) => patchPoll(m.pid, (v) => ({ ...v, you: opt }))} />
          return m.from === 'you'
            ? <div key={i} className="msg me">{m.t}</div>
            : <div key={i} className="msg-row">{prev?.from !== m.from ? <button className="avabtn" aria-label={`${m.from}’s profile`} onClick={() => g && setWho(g)}><Avatar src={g?.img} size={30} /></button> : <span style={{ width: 30 }} />}<div>{prev?.from !== m.from && <small className="muted">{m.from}</small>}<div className="msg">{m.t}</div></div></div>
        })}
        <div ref={end} />
      </div>
      <div className="hscroll pad quick"><Chip small onClick={startPoll}>📍 Where to meet?</Chip>{['I’m in!', 'See you there', 'Running 5 min late'].map((q) => <Chip key={q} small onClick={() => send(q)}>{q}</Chip>)}</div>
      <form className="composer" onSubmit={(ev) => { ev.preventDefault(); send(text) }}>
        <input value={text} onChange={(ev) => setText(ev.target.value)} placeholder="Write a message" />
        <button className="sendbtn" aria-label="Send"><Ic.Send size={18} /></button>
      </form>
      {who && <PersonSheet g={who} e={e} onClose={() => setWho(null)} />}
    </Screen>
  )
}

function Cancel({ id }) {
  const { st, set, reset, back } = useApp()
  return (
    <Screen dark className="center">
      <div className="sheet">
        <h2>Cancel request?</h2><p className="muted">You’ll leave the group for this event. You can send a new request later.</p>
        <Btn onClick={() => { set({ groups: st.groups.filter((g) => g !== id), chat: { ...st.chat, [id]: undefined } }); reset('plans') }}>Yes, cancel</Btn>
        <button className="link" onClick={back}>Keep it</button>
      </div>
    </Screen>
  )
}

/* ---------- plans & profile ---------- */
const TBtn = ({ icon: I, label, kind, locked, onClick }) => (
  <button className={cx('tbtn', kind, locked && 'locked')} onClick={onClick}><i><I size={18} /></i><span>{label}</span></button>
)

function Plans() {
  const { st, set, go, reset, say } = useApp()
  const ids = [...new Set([...st.tickets.map((t) => t.id), ...st.groups])]
  return (
    <Screen>
      <div className="body pad plansbody">
        <h1 className="xl mt">My plans</h1>
        {(st.plus || st.hosted.length > 0) && (
          <section className="hostsec">
            <div className="row between"><h3>Hosted by you</h3>{st.plus && <button className="link plum" onClick={() => go('host')}>+ Host an event</button>}</div>
            {!st.hosted.length && <p className="muted sm">Create your own event and find people to go with.</p>}
            {st.hosted.map((h) => {
              const live = h.status === 'published'
              return (
                <div key={h.id} className="tkwrap">
                  <div className="ticket tcard">
                    <div className="tmain" onClick={() => live && go('event', { id: h.id })}>
                      <span className="tdate">{h.day} · {h.time}</span>
                      <b className="ttitle">{h.title}</b>
                      <span className="tvenue">{h.venue}</span>
                      <div className="row gap tags"><span className={cx('tag', live ? 'live' : 'wait')}>{live ? 'Published' : 'Waiting for approval'}</span></div>
                    </div>
                    <div className="stub">
                      {live ? <TBtn icon={Ic.Ticket} label="Open" onClick={() => go('event', { id: h.id })} /> : <TBtn icon={Ic.Close} label="Withdraw" onClick={() => { set((x) => ({ hosted: x.hosted.filter((y) => y.id !== h.id) })); say('Request withdrawn') }} />}
                    </div>
                  </div>
                </div>
              )
            })}
          </section>
        )}
        {!ids.length ? (
          <div className="empty">
            <div className="hero rounded"><img src={IMG.plansEmpty} alt="" /><Torn /></div>
            <h2>Nothing planned yet</h2><p className="muted">Pick an event, get a ticket or find company.</p>
            <Btn onClick={() => reset('discover')}>Find an event</Btn>
          </div>
        ) : (
          <div className="plans list">{ids.map((id) => {
            const e = EVENTS.find((x) => x.id === id)
            const t = st.tickets.find((x) => x.id === id)
            const g = st.groups.includes(id)
            return (
              <div key={id} className="tkwrap">
                <div className="ticket tcard">
                  <div className="tmain" onClick={() => go('event', { id })}>
                    <span className="tdate">{e.day} · {e.time}</span>
                    <b className="ttitle">{e.title}</b>
                    <span className="tvenue">{e.venue} · {e.area}</span>
                    <div className="row gap tags">{t && <span className="tag">Ticket ×{t.n}</span>}{g && <span className="tag">Group</span>}</div>
                  </div>
                  <div className="stub">
                    {t ? <TBtn icon={Ic.Ticket} label="Ticket" onClick={() => go('ticket', { id })} /> : <TBtn icon={Ic.Ticket} label="Get ticket" onClick={() => go('checkout', { id })} />}
                    {g && <TBtn icon={Ic.Chat} kind="lilac" label="Chat" locked={!t} onClick={() => go('chat', { id })} />}
                  </div>
                </div>
              </div>
            )
          })}</div>
        )}
      </div>
      <TabBar active="plans" />
    </Screen>
  )
}

function Coins({ n }) { const v = useCount(n); return <b className="coinsn">{v} <span>coins</span></b> }

function Profile() {
  const { st, set, go } = useApp()
  const c = useCity()
  return (
    <Screen>
      <div className="body nopad">
        <div className="hero short"><img src={st.cover || c.cover || IMG.profileCover} alt="" /><button className="round on-photo covbtn" aria-label="Change cover picture" onClick={() => go('cover')}><Ic.Camera size={19} /></button><button className="round on-photo themebtn" aria-label={st.dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => set({ dark: !st.dark })}>{st.dark ? <Ic.Sun size={19} /> : <Ic.Moon size={19} />}</button><Torn /></div>
        <div className="pad">
          <div className="row gap prof"><button className={cx('ava-wrap', st.plus && 'plus')} onClick={() => go('photo')} aria-label={st.plus ? 'Profile photo, Club member' : 'Profile photo'}><Avatar src={st.photo} size={92} />{st.plus && <span className="avastar" aria-hidden="true"><Ic.Star size={13} /></span>}</button><h1>{st.name || 'Guest'} <span className="plum">{st.age}</span></h1></div>
          <button className={cx('pluscard', st.plus && 'on')} onClick={() => go('plus')}>
            <span className="blob" /><span className="blob b2" />
            <span className="pcrow">
              <span className="col left grow"><b>P1usOne <span className="lilac">{CLUB}</span></b><small>{st.plus ? `Active · ${st.plusTrip ? 'ends' : 'renews'} ${st.plusUntil || '28 Dec'}` : 'Coins, early tickets and your crew'}</small></span>
              <span className="pprice">{st.plus ? 'Active' : c.plus}</span>
            </span>
            {st.plus && <span className="pbonus" role="button" tabIndex={0} onClick={(ev) => { ev.stopPropagation(); go('rewards') }}><span className="pbic"><Ic.Star size={16} /></span><span className="col left grow"><small>Your bonuses</small><Coins n={st.points} /></span><span className={cx('pbhint', canClaim(st) && 'ready')}>{canClaim(st) ? 'Daily reward ready' : 'Spend coins'}<Ic.Arrow size={13} /></span></span>}
          </button>
          {st.plus && <button className="hostrow" onClick={() => go('host')}><span className="pbic"><Ic.Plus size={18} /></span><span className="col left grow"><b>Host an event</b><small className="muted">Create your own and find people to go with</small></span><Ic.Arrow size={16} /></button>}
          <div className="grid3">
            <button className="tile" onClick={() => go('edit')}><Ic.Pencil size={18} />Edit profile</button>
            <button className="tile" onClick={() => go('prefs')}><Ic.Spark size={18} />Preferences</button>
            <button className="tile" onClick={() => go('settings')}><Ic.Sliders size={18} />Settings</button>
          </div>
        </div>
      </div>
      <TabBar active="profile" />
    </Screen>
  )
}

function EditProfile() {
  const { st, set, go, back, say } = useApp()
  const c = useCity()
  const [d, setD] = useState({ name: st.name, age: st.age, gender: st.gender, agePref: st.agePref })
  return (
    <Screen>
      <header className="pad top"><BackBtn /></header>
      <div className="body pad editbody">
        <h1>Edit profile</h1>
        <div className="covedit">
          <button className="covpic" aria-label="Change cover" onClick={() => go('cover')}>
            <img src={st.cover || c.cover || IMG.profileCover} alt="" />
            <span className="covbadge"><Ic.Camera size={16} />Change cover</span>
          </button>
          <button className="avaedit" aria-label="Change profile photo" onClick={() => go('photo')}>
            <Avatar src={st.photo} size={96} />
            <span className="avabadge"><Ic.Pencil size={15} /></span>
          </button>
        </div>
        <ProfileFields draft={d} setDraft={setD} />
      </div>
      <footer className="pad foot"><Btn disabled={!d.name.trim()} onClick={() => { set({ ...d, name: d.name.trim() }); say('Profile saved'); back() }}>Save</Btn></footer>
    </Screen>
  )
}

const COVERS = [IMG.profileCover, IMG.coverParty, IMG.welcome, IMG.signin, CITIES.bcn.cover, CITIES.bcn.bg, IMG.outdoors, IMG.live, IMG.art]

function CoverPick() {
  const { st, set, back } = useApp()
  const c = useCity()
  const [sel, setSel] = useState(st.cover)
  const shown = sel || c.cover || IMG.profileCover
  const presets = [...new Set(COVERS)]
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Cover picture</h3></header>
      <div className="body pad">
        <div className="covprev"><img src={shown} alt="" /></div>
        <p className="muted center-t">This sits behind your name on your profile.</p>
        <UploadBtn max={1200} onPick={setSel}>Upload your own</UploadBtn>
        <small className="label covlabel">OR PICK ONE</small>
        <div className="covgrid">
          {sel && !presets.includes(sel) && <button className="covopt on" aria-label="Your picture" onClick={() => setSel(sel)}><img src={sel} alt="" /></button>}
          {presets.map((p) => <button key={p} className={cx('covopt', shown === p && 'on')} aria-label="Choose cover" onClick={() => setSel(p)}><img src={p} alt="" /></button>)}
        </div>
        {st.cover || sel ? <p className="center-t"><button className="link danger" onClick={() => setSel(null)}>Back to default</button></p> : null}
      </div>
      <footer className="pad foot"><Btn onClick={() => { set({ cover: sel }); back() }}>Save</Btn></footer>
    </Screen>
  )
}

const Tog = ({ on }) => <span className={cx('tog', on && 'on')} role="switch" aria-checked={!!on}><i /></span>
const SRow = ({ icon: I, label, sub, value, onClick, right, danger }) => (
  <button className={cx('srow2', danger && 'danger')} onClick={onClick}>
    <span className="sic"><I size={18} /></span>
    <span className="col left grow"><span className="sl">{label}</span>{sub && <small className="muted">{sub}</small>}</span>
    {value && <span className="sv">{value}</span>}
    {right === undefined ? <Ic.Arrow size={16} /> : right}
  </button>
)
const SGroup = ({ title, children }) => <section className="sgroup">{title && <small className="label">{title}</small>}<div className="scard">{children}</div></section>

function Settings() {
  const { st, set, go, say } = useApp()
  const c = useCity()
  const N = st.notif || {}, P = st.privacy || {}
  const tn = (k) => set((s) => ({ notif: { ...s.notif, [k]: !s.notif?.[k] } }))
  const tp = (k) => set((s) => ({ privacy: { ...s.privacy, [k]: !s.privacy?.[k] } }))
  const cycle = () => { const i = GO_WITH.findIndex((g) => g[0] === st.goWith); const nx = GO_WITH[(i + 1) % GO_WITH.length]; set({ goWith: nx[0] }); say(`Go with: ${nx[1]}`) }
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Settings</h3></header>
      <div className="body pad settings">
        <button className="mecard" onClick={() => go('edit')}>
          <Avatar src={st.photo} size={58} />
          <span className="col left grow"><b>{st.name || 'Guest'}, {st.age}</b><small className="muted">{c.name} · {st.plus ? `${CLUB} member` : 'Free plan'}</small></span>
          <span className="round sm-r"><Ic.Pencil size={16} /></span>
        </button>
        <SGroup title="APPEARANCE">
          <SRow icon={st.dark ? Ic.Moon : Ic.Sun} label="Dark theme" sub={st.dark ? 'On' : 'Off'} onClick={() => set({ dark: !st.dark })} right={<Tog on={st.dark} />} />
          <SRow icon={Ic.Card} label="Bonus card" sub="Colors, pattern and title" onClick={() => go('cardstyle')} />
        </SGroup>
        <SGroup title="YOUR CITY">
          <SRow icon={Ic.Globe} label="City" value={c.name} onClick={() => go('city')} />
          <SRow icon={Ic.Spark} label="Interests" value={st.what.length ? `${st.what.length} picked` : 'Not set'} onClick={() => go('what', { edit: true })} />
        </SGroup>
        <SGroup title="COMPANY">
          <SRow icon={Ic.People} label="Go with" value={GO_WITH.find((g) => g[0] === st.goWith)?.[1]} onClick={cycle} />
          <SRow icon={Ic.User} label="Preferred age" value={st.agePref || 'Any'} onClick={() => go('agepref')} />
        </SGroup>
        <SGroup title="NOTIFICATIONS">
          <SRow icon={Ic.Chat} label="Group messages" onClick={() => tn('msgs')} right={<Tog on={N.msgs} />} />
          <SRow icon={Ic.Bell} label={`New events in ${c.name}`} sub="Once a week, on Monday" onClick={() => tn('events')} right={<Tog on={N.events} />} />
          <SRow icon={Ic.Ticket} label="Ticket reminders" sub="The day before the event" onClick={() => tn('remind')} right={<Tog on={N.remind} />} />
        </SGroup>
        <SGroup title="PRIVACY">
          <SRow icon={Ic.Eye} label="Show my photo to the group" onClick={() => tp('photo')} right={<Tog on={P.photo} />} />
          <SRow icon={Ic.Locate} label="Share location on event day" sub="Only with your group" onClick={() => tp('loc')} right={<Tog on={P.loc} />} />
        </SGroup>
        <SGroup title="PAYMENTS">
          <SRow icon={Ic.Spark} label={`P1usOne ${CLUB}`} value={st.plus ? 'Active' : c.plus} onClick={() => go('plus')} />
        </SGroup>
        <SGroup title="SUPPORT">
          <SRow icon={Ic.Help} label="Help centre" onClick={() => say('Help centre is coming soon')} />
          <SRow icon={Ic.Doc} label="Terms and privacy" onClick={() => say('Terms are coming soon')} />
        </SGroup>
        <SGroup>
          {st.hosted.some((h) => h.status === 'pending') && <SRow icon={Ic.Check} label="Demo: approve my events" sub="Plays the role of the admin" right={null} onClick={() => { set((x) => ({ hosted: x.hosted.map((h) => ({ ...h, status: 'published' })) })); say('Events approved and published') }} />}
          <SRow icon={Ic.Close} label="Reset demo data" right={null} onClick={() => { if (confirm('Reset all demo data?')) { localStorage.removeItem(KEY); location.reload() } }} />
          <SRow icon={Ic.Logout} label="Sign out" right={null} danger onClick={() => go('signout')} />
        </SGroup>
        <p className="fine center-t">P1usOne 1.0</p>
      </div>
    </Screen>
  )
}

function LangPick() {
  const { st, set, back } = useApp()
  const [v, setV] = useState(st.langs)
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Languages</h3></header>
      <div className="body pad">
        <p className="muted">Which languages are you comfortable chatting in? We use this to build your group.</p>
        <div className="mt"><LangChips value={v} onChange={setV} city={st.city} /></div>
      </div>
      <footer className="pad foot"><Btn disabled={!v.length} onClick={() => { set({ langs: v }); back() }}>Save</Btn></footer>
    </Screen>
  )
}

function Prefs() {
  const { st, set, go, back, say } = useApp()
  const c = useCity()
  const cycle = () => { const i = GO_WITH.findIndex((g) => g[0] === st.goWith); const nx = GO_WITH[(i + 1) % GO_WITH.length]; set({ goWith: nx[0] }); say(`Go with: ${nx[1]}`) }
  const when = st.when.map((w) => WHEN.find((x) => x.id === w)?.title).filter(Boolean).join(', ') || 'Not set'
  const what = st.what.map((w) => WHAT.find((x) => x.id === w)?.title).filter(Boolean).join(', ') || 'Not set'
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Preferences</h3></header>
      <div className="body pad settings">
        <SGroup title="EVENTS">
          <SRow icon={Ic.Spark} label="Interests" value={what} onClick={() => go('what', { edit: true })} />
          <SRow icon={Ic.Calendar} label="When" value={when} onClick={() => go('when', { edit: true })} />
          <SRow icon={Ic.Pin} label="City" value={c.name} onClick={() => go('city')} />
        </SGroup>
        <SGroup title="ABOUT YOU">
          <SRow icon={Ic.Compass} label="Hobby" value={st.vibe || 'Not set'} onClick={() => go('vibe', { edit: true })} />
          <SRow icon={Ic.Smile} label="Character" value={st.character || 'Not set'} onClick={() => go('vibe', { edit: true })} />
          <SRow icon={Ic.User} label="Gender" value={st.gender || 'Not set'} onClick={() => go('edit')} />
        </SGroup>
        <SGroup title="COMPANY">
          <SRow icon={Ic.People} label="Go with" value={GO_WITH.find((g) => g[0] === st.goWith)?.[1]} onClick={cycle} />
          <SRow icon={Ic.User} label="Preferred age" value={st.agePref || 'Any'} onClick={() => go('agepref')} />
          <SRow icon={Ic.Chat} label="Languages" value={st.langs.length ? langList(st.langs) : 'Not set'} onClick={() => go('langs')} />
        </SGroup>
      </div>
    </Screen>
  )
}

// Club members can host an event. It is sent to an admin first and goes public only after approval.
function Host() {
  const { st, set, go, replace } = useApp()
  const c = useCity()
  const t = new Date()
  const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  const [d, setD] = useState({ title: '', about: '', cat: 'live', date: '', time: '', venue: '', goWith: 'anyone', agePref: 'No preference', price: '0', cover: null })
  const [err, setErr] = useState('')
  const up = (patch) => { setErr(''); setD((x) => ({ ...x, ...patch })) }
  if (!st.plus) return (
    <Screen className="center">
      <header className="pad top abs"><BackBtn /></header>
      <div className="lockic pop"><Ic.Star size={34} /></div>
      <h2 className="mt">Hosting is for Club members</h2>
      <p className="muted center-t pad">Join the Club to create your own events and find people to go with.</p>
      <div className="pad full"><Btn onClick={() => go('plus')}>See Club plans</Btn></div>
    </Screen>
  )
  const submit = () => {
    const price = Math.round(+d.price)
    if (d.title.trim().length < 3) return setErr('Give the event a name, at least 3 characters.')
    if (d.about.trim().length < 10) return setErr('Add a short description, at least 10 characters.')
    if (!d.date || d.date < today) return setErr('Pick a date that is today or later.')
    if (!d.time) return setErr('Pick a start time.')
    if (!d.venue.trim()) return setErr('Say where it takes place.')
    if (!Number.isFinite(price) || price < 0 || price > 999) return setErr('Price must be between 0 and 999.')
    const h = { id: 'h-' + Date.now().toString(36), status: 'pending', title: d.title.trim(), about: d.about.trim(), cat: d.cat, day: fmtDay(d.date), time: d.time, venue: d.venue.trim(), city: st.city, goWith: d.goWith, agePref: d.agePref, price, cover: d.cover, hostName: st.name || 'Guest' }
    set((s) => ({ hosted: [h, ...s.hosted] })); replace('hostdone')
  }
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Host an event</h3></header>
      <div className="body pad editbody">
        <p className="muted">Tell us about your event. We review it first, then it goes live in {c.name}.</p>
        <label className="lbl">Event name</label>
        <input className="field" value={d.title} maxLength={60} placeholder="e.g. Board games and wine" onChange={(e) => up({ title: e.target.value })} />
        <label className="lbl">Description</label>
        <textarea className="field area" value={d.about} maxLength={400} placeholder="What will happen and who is it for?" onChange={(e) => up({ about: e.target.value })} />
        <label className="lbl">Category</label>
        <div className="chips">{WHAT.map((w) => <Chip key={w.id} on={d.cat === w.id} onClick={() => up({ cat: w.id })}>{w.title}</Chip>)}</div>
        <div className="row gap">
          <div className="col grow"><label className="lbl">Date</label><input className="field" type="date" min={today} value={d.date} onChange={(e) => up({ date: e.target.value })} /></div>
          <div className="col grow"><label className="lbl">Time</label><input className="field" type="time" value={d.time} onChange={(e) => up({ time: e.target.value })} /></div>
        </div>
        <label className="lbl">Place</label>
        <input className="field" value={d.venue} maxLength={60} placeholder={`Venue or address in ${c.name}`} onChange={(e) => up({ venue: e.target.value })} />
        <label className="lbl">Who are you looking for?</label>
        <div className="chips">{GO_WITH.map(([v, l]) => <Chip key={v} on={d.goWith === v} onClick={() => up({ goWith: v })}>{l}</Chip>)}</div>
        <label className="lbl">Age</label>
        <div className="chips">{AGE_PREF.map((a) => <Chip key={a} on={d.agePref === a} onClick={() => up({ agePref: a })}>{a}</Chip>)}</div>
        <label className="lbl">Price per person ({c.cur}), 0 for free</label>
        <input className="field" inputMode="numeric" value={d.price} onChange={(e) => up({ price: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        <label className="lbl">Cover picture (optional)</label>
        {d.cover && <div className="covprev"><img src={d.cover} alt="" /></div>}
        <UploadBtn max={900} onPick={(v) => up({ cover: v })}>{d.cover ? 'Change picture' : 'Upload a picture'}</UploadBtn>
        {d.cover && <p className="center-t"><button className="link danger" onClick={() => up({ cover: null })}>Remove picture</button></p>}
      </div>
      <footer className="pad foot">{err && <p className="err">{err}</p>}<Btn onClick={submit}>Send for review</Btn></footer>
    </Screen>
  )
}

function HostDone() {
  const { reset } = useApp()
  return (
    <Screen dark className="center">
      <div className="bigicon ok-c"><Ic.Check size={40} /></div>
      <h1>Sent for review</h1>
      <p className="muted-l center-t pad">An admin checks every event, usually within 24 hours. Once it’s approved, it goes live and people can join you.</p>
      <footer className="pad foot full"><Btn kind="lilac" onClick={() => reset('plans')}>Go to My plans</Btn></footer>
    </Screen>
  )
}

/* ---------- Club: rewards (earn and spend coins) ---------- */
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dayShift = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return isoDay(d) }
const canClaim = (st) => st.streak?.last !== isoDay(new Date())
const streakDots = (st) => {
  const { last, n } = st.streak || {}
  if (last !== isoDay(new Date()) && last !== dayShift(-1)) return 0
  return n % 7 === 0 && last === isoDay(new Date()) ? 7 : n % 7
}
const SHOP = [
  { id: 'd5', title: '5% off', sub: 'Your next paid ticket', cost: 100, kind: 'discount', pct: 5 },
  { id: 'd10', title: '10% off', sub: 'Your next paid ticket', cost: 180, kind: 'discount', pct: 10 },
  { id: 'gift', title: 'Gift a friend', sub: '10% off code for a friend’s first ticket', cost: 150, kind: 'gift' },
]
const QUESTS = [
  ['photo', 'Add a profile photo', 20, (st) => !!st.photo, (go) => go('photo')],
  ['langs', 'Tell us your languages', 10, (st) => st.langs.length > 0, (go) => go('langs')],
  ['interests', 'Pick 3 interests', 15, (st) => st.what.length >= 3, (go) => go('what', { edit: true })],
  ['ticket', 'Get your first ticket', 30, (st) => st.tickets.length > 0, (go, reset) => reset('discover')],
  ['host', 'Host an event', 50, (st) => st.hosted.length > 0, (go) => go('host')],
]
const giftCode = () => 'P1-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase()

/* ---------- bonus card ---------- */
const CARD_THEMES = {
  lilac: ['Lilac', '#e7deee', '#a78bc4'], graphite: ['Graphite', '#4a454d', '#1a181b'], plum: ['Plum', '#8a68b3', '#34224f'],
  sunset: ['Sunset', '#ffd7b8', '#c77daf'], mint: ['Mint', '#dcf2e6', '#6fb89c'], ocean: ['Ocean', '#9ec9f0', '#3b4fa3'], sand: ['Sand', '#f6efe3', '#c4a97f'],
  rose: ['Rose', '#ffd1e0', '#e0608f'], berry: ['Berry', '#c0407a', '#4a1a3f'], coral: ['Coral', '#ffb199', '#e8575a'], lemon: ['Lemon', '#fff3b0', '#f2c14e'],
  sky: ['Sky', '#d6ecff', '#8ec5f2'], forest: ['Forest', '#8fc9a0', '#2f6b4f'], midnight: ['Midnight', '#3a3f7a', '#12132b'],
}
const CARD_PHOTOS = [['Flowers', '/img/card-flowers.jpg'], ['Marble', '/img/card-marble.jpg'], ['Kittens', '/img/card-kittens.jpg'], ['Bubbles', '/img/card-bubbles.jpg']]
const CARD_PATTERNS = [['none', 'Plain'], ['waves', 'Waves'], ['dots', 'Dots'], ['stars', 'Stars']]
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 }
const cardLook = (b = {}) => {
  if (b.theme === 'photo' && b.photo) return { bg: `linear-gradient(180deg, rgba(20,12,30,.08), rgba(20,12,30,.4)), url("${b.photo}") center / cover`, fg: '#ffffff', pattern: 'none', photo: true }
  const t = CARD_THEMES[b.theme]
  const [c1, c2] = t ? [t[1], t[2]] : [b.c1 || '#e7deee', b.c2 || '#8a68b3']
  return { bg: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`, fg: (lum(c1) + lum(c2)) / 2 > 0.55 ? '#242225' : '#f2efea', pattern: b.pattern || 'none' }
}
function BonusCard({ look, name, coins, label, plus, small }) {
  return (
    <div className={cx('bcard', 'pat-' + look.pattern, look.photo && 'photo', small && 'small')} style={{ background: look.bg, color: look.fg }}>
      <div className="bc-top"><span className="bc-logo">P1us<b>One</b></span>{plus && <span className="bc-club"><Ic.Star size={11} />{CLUB}</span>}</div>
      <div className="bc-coins"><b>{coins}</b><span>coins</span></div>
      <div className="bc-bot"><span className="bc-name">{name || 'Guest'}</span><span className="bc-tag">{label || 'Bonus card'}</span></div>
    </div>
  )
}

function CardStyle() {
  const { st, set, back, say } = useApp()
  const [d, setD] = useState({ theme: 'lilac', pattern: 'waves', c1: '#e7deee', c2: '#8a68b3', label: '', ...st.bcard })
  const look = cardLook(d)
  const up = (patch) => setD((x) => ({ ...x, ...patch }))
  const save = () => { set({ bcard: d }); say('Bonus card updated'); back() }
  const fileRef = useRef()
  const upload = async (ev) => {
    const f = ev.target.files?.[0]; ev.target.value = ''
    if (!f) return
    try { const img = await readImage(f, 800); up({ theme: 'photo', photo: img, mine: img }) } catch { say('Couldn’t read that picture') }
  }
  const photos = d.mine ? [...CARD_PHOTOS, ['Yours', d.mine]] : CARD_PHOTOS
  return (
    <Screen>
      <header className="row pad top gap"><BackBtn /><h3>Bonus card</h3></header>
      <div className="body pad cstyle">
        <BonusCard look={look} name={st.name} coins={st.points} label={d.label.trim()} plus={st.plus} />
        <small className="label rwl">COLOR</small>
        <div className="swatches">
          {Object.entries(CARD_THEMES).map(([k, [name, a, b]]) => (
            <button key={k} className={cx('sw', d.theme === k && 'on')} aria-label={name} aria-pressed={d.theme === k} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} onClick={() => up({ theme: k })}>{d.theme === k && <Ic.Check size={14} />}</button>
          ))}
          <button className={cx('sw custom', d.theme === 'custom' && 'on')} aria-label="Custom colors" aria-pressed={d.theme === 'custom'} style={{ background: `linear-gradient(135deg, ${d.c1}, ${d.c2})` }} onClick={() => up({ theme: 'custom' })}>{d.theme === 'custom' ? <Ic.Check size={14} /> : <Ic.Plus size={14} />}</button>
        </div>
        {d.theme === 'custom' && (
          <div className="row gap cpick">
            <label className="col grow"><small className="muted">From</small><input type="color" value={d.c1} onChange={(ev) => up({ c1: ev.target.value })} /></label>
            <label className="col grow"><small className="muted">To</small><input type="color" value={d.c2} onChange={(ev) => up({ c2: ev.target.value })} /></label>
          </div>
        )}
        <small className="label rwl">PHOTO</small>
        <div className="pthumbs">
          {photos.map(([name, src]) => (
            <button key={name} className={cx('pth', d.theme === 'photo' && d.photo === src && 'on')} aria-label={name} aria-pressed={d.theme === 'photo' && d.photo === src} style={{ backgroundImage: `url("${src}")` }} onClick={() => up({ theme: 'photo', photo: src })} />
          ))}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload} />
          <button className="pth add" onClick={() => fileRef.current.click()}><Ic.Camera size={18} /><small>Upload</small></button>
        </div>
        {d.theme !== 'photo' && <><small className="label rwl">PATTERN</small>
        <div className="chips">{CARD_PATTERNS.map(([k, l]) => <Chip key={k} on={d.pattern === k} onClick={() => up({ pattern: k })}>{l}</Chip>)}</div></>}
        <small className="label rwl">CARD TITLE</small>
        <input className="field" value={d.label} maxLength={16} placeholder="Bonus card" onChange={(ev) => up({ label: ev.target.value })} />
      </div>
      <footer className="pad foot"><Btn onClick={save}>Save</Btn></footer>
    </Screen>
  )
}

function Rewards() {
  const { st, set, go, reset, say } = useApp()
  const [burst, setBurst] = useState(0)
  const bal = useCount(st.points, 700)
  const today = isoDay(new Date())
  const ready = canClaim(st)
  const dots = streakDots(st)
  const nextN = st.streak?.last === dayShift(-1) ? st.streak.n + 1 : 1
  const reward = nextN % 7 === 0 ? 50 : 10
  const pop = () => { setBurst((b) => b + 1); setTimeout(() => setBurst(0), 1100) }
  const claim = () => { if (!ready) return; set({ points: st.points + reward, streak: { last: today, n: nextN } }); pop(); say(`+${reward} coins`) }
  const buy = (it) => {
    if (st.points < it.cost) return
    const item = it.kind === 'gift' ? { id: 'c' + Date.now(), kind: 'gift', code: giftCode() } : { id: 'c' + Date.now(), kind: 'discount', pct: it.pct }
    set({ points: st.points - it.cost, coupons: [item, ...st.coupons] }); say(it.kind === 'gift' ? 'Gift code ready' : `${it.title} added to your rewards`)
  }
  const copy = (code) => { try { navigator.clipboard?.writeText(code) } catch {} say('Code copied') }
  const quest = (q) => set({ points: st.points + q[2], claimed: [...st.claimed, q[0]] }) || (pop(), say(`+${q[2]} coins`))
  return (
    <Screen dark className="clubscr rewards">
      <header className="row pad top gap"><BackBtn light /><h3>Club rewards</h3></header>
      <div className="body pad">
        <div className="bcardwrap">
          <BonusCard look={cardLook(st.bcard)} name={st.name} coins={bal} label={st.bcard?.label?.trim()} plus={st.plus} />
          <button className="bcedit" onClick={() => go('cardstyle')}><Ic.Pencil size={14} />Customize</button>
          {burst > 0 && <div className="burst" key={burst} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': i * 30 + 'deg', '--d': (i % 4) * 40 + 'ms' }} />)}</div>}
        </div>

        <small className="label rwl">DAILY CHECK-IN</small>
        <div className="rwcard">
          <div className="streak">{Array.from({ length: 7 }, (_, i) => <span key={i} className={cx('sd', i < dots && 'on', i === 6 && 'big')}>{i < dots ? <Ic.Check size={14} /> : i === 6 ? '+50' : i + 1}</span>)}</div>
          <p className="sm muted-l">{ready ? 'Come back every day to keep the streak. Day 7 pays 50 coins.' : 'Done for today. Come back tomorrow to keep your streak.'}</p>
          <Btn kind="lilac" disabled={!ready} onClick={claim}>{ready ? `Claim +${reward} coins` : 'Claimed today'}</Btn>
        </div>

        <small className="label rwl">SPEND YOUR COINS</small>
        <div className="rwcard list">
          {SHOP.map((it) => (
            <div key={it.id} className="rwrow">
              <span className="rwic">{it.kind === 'gift' ? <Ic.Ticket size={18} /> : <b>%</b>}</span>
              <span className="col left grow"><b>{it.title}</b><small>{it.sub}</small></span>
              <button className="redeem" disabled={st.points < it.cost} onClick={() => buy(it)}>{st.points < it.cost ? `${it.cost - st.points} more` : `${it.cost} coins`}</button>
            </div>
          ))}
        </div>

        {st.coupons.length > 0 && <>
          <small className="label rwl">MY REWARDS</small>
          <div className="rwcard list">
            {st.coupons.map((c) => (
              <div key={c.id} className="rwrow">
                <span className="rwic on">{c.kind === 'gift' ? <Ic.Ticket size={18} /> : <b>%</b>}</span>
                {c.kind === 'gift'
                  ? <><span className="col left grow"><b>Gift code</b><small className="mono">{c.code}</small></span><button className="redeem on" onClick={() => copy(c.code)}>Copy</button></>
                  : <><span className="col left grow"><b>{c.pct}% off</b><small>Applied at checkout automatically</small></span><span className="tag soft">Ready</span></>}
              </div>
            ))}
          </div>
        </>}

        <small className="label rwl">QUESTS</small>
        <div className="rwcard list">
          {QUESTS.map((q) => {
            const done = q[3](st), got = st.claimed.includes(q[0])
            return (
              <div key={q[0]} className="rwrow">
                <span className={cx('rwic', got && 'on')}>{got ? <Ic.Check size={18} /> : <Ic.Spark size={18} />}</span>
                <span className="col left grow"><b>{q[1]}</b><small>+{q[2]} coins</small></span>
                {got ? <span className="tag soft">Claimed</span> : done ? <button className="redeem on" onClick={() => quest(q)}>Claim</button> : <button className="redeem" onClick={() => q[4](go, reset)}>Go</button>}
              </div>
            )
          })}
        </div>
        <p className="fine center-t">Coins are earned on every paid ticket too.</p>
      </div>
    </Screen>
  )
}

// One-time offer for people without Club, shown the first time they land on Discover.
const COMPARE = [['Buy tickets and join groups', true, true], ['Coins on every ticket', false, true], ['Discounts and gifts for friends', false, true], ['Daily rewards and quests', false, true], ['Tickets 24 hours early', false, true], ['Host your own events', false, true]]
function Floaters() {
  return <div className="floaters" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--l': (i * 7.3 + 4) % 96 + '%', '--d': (i % 7) * 0.9 + 's', '--t': 6 + (i % 5) * 1.3 + 's' }}><Ic.Star size={10 + (i % 4) * 5} /></i>)}</div>
}
function Promo() {
  const { back, go } = useApp()
  const c = useCity()
  return (
    <Screen dark className="clubscr promo">
      <i className="pglow g1" /><i className="pglow g2" />
      <Floaters />
      <header className="pad top row between"><span /><button className="pclose" aria-label="Close" onClick={back}><Ic.Close size={16} /></button></header>
      <div className="body pad pbody">
        <span className="pbadge2"><Ic.Star size={13} /> P1usOne Club</span>
        <h1 className="xl">Go further<br />with <span className="lilac">Club</span></h1>
        <p className="muted-l">Free gets you in. Club makes every event cheaper, easier and a bit more fun.</p>
        <div className="cmp">
          <div className="cmph"><span /><b>Free</b><b className="lilac">Club</b></div>
          {COMPARE.map(([l, a, b], i) => (
            <div key={l} className="cmpr" style={{ animationDelay: 0.25 + i * 0.09 + 's' }}>
              <span>{l}</span>
              <i className={a ? 'yes' : 'no'}>{a ? <Ic.Check size={14} /> : '–'}</i>
              <i className="yes inclub"><Ic.Check size={14} /></i>
            </div>
          ))}
        </div>
      </div>
      <footer className="pad foot">
        <Btn kind="lilac" className="glow" onClick={() => go('plus')}>Try Club · {c.plus} / month</Btn>
        <button className="link light" onClick={back}>Maybe later</button>
      </footer>
    </Screen>
  )
}

function SignOut() {
  const { set, reset, back } = useApp()
  return (
    <Screen dark className="center">
      <div className="sheet"><h2>Sign out?</h2><p className="muted">Your plans stay saved on this device.</p>
        <Btn onClick={() => { set({ signedIn: false }); reset('welcome') }}>Sign out</Btn><button className="link" onClick={back}>Stay</button></div>
    </Screen>
  )
}

const CLUB = 'Club'
const TODAY = new Date(2026, 10, 24) // the app’s “today” (same date as in WHEN)
const untilLabel = (days) => { const d = new Date(TODAY); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
const moneyNum = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ','))
const money = (v, cur) => `${moneyNum(v)} ${cur}`
const tripPrice = (m1, d) => Math.round(m1 * (0.35 + (0.65 * d) / 30)) - 0.01 // a short pass costs more per day than a month
const MEMBER = [['m1', '1 month', 1, 30, null], ['m3', '3 months', 3, 91, 'Most popular'], ['m6', '6 months', 6, 182, null]]
const PERKS = [
  ['Coins on every ticket', 'Earn coins back on each ticket you buy'],
  ['Discounts and gifts', 'Spend coins on discounts or send a gift to a friend'],
  ['Daily rewards and quests', 'Check in every day and complete quests for coins'],
  ['Early access', 'Tickets 24 hours before everyone else'],
  ['Host your own events', 'Create events and find people to go with'],
]

const INCLUDED = ['Coins on every ticket', 'Discounts and gifts for friends', 'Daily rewards and quests', 'Tickets 24 hours earlier', 'Host your own events']

function Plus() {
  const { st, go } = useApp()
  const c = useCity()
  const [tab, setTab] = useState('member')
  const [idx, setIdx] = useState(1)
  const [days, setDays] = useState(7)
  const rail = useRef()
  const P = c.prices
  const plans = MEMBER.map(([id, label, mo, len, badge]) => {
    const price = P[id], per = Math.round((price / mo) * 100) / 100
    return { id, label, mo, len, badge, price, per, save: Math.round((1 - per / P.m1) * 100) }
  })
  const cur = plans[idx]
  const trip = tab === 'trip'
  const total = trip ? tripPrice(P.m1, days) : cur.price
  const plan = trip ? { label: `Travel pass · ${days} days`, len: days, trip: true } : { label: cur.label, len: cur.len, trip: false }
  const center = (i, smooth = true) => {
    const el = rail.current, card = el?.children[i]; if (!card) return
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }
  const onRail = () => {
    const el = rail.current; if (!el) return
    const mid = el.scrollLeft + el.clientWidth / 2
    let best = 0, d = Infinity
    ;[...el.children].forEach((ch, i) => { const k = Math.abs(ch.offsetLeft + ch.offsetWidth / 2 - mid); if (k < d) { d = k; best = i } })
    setIdx(best)
  }
  useLayoutEffect(() => { if (!trip && !st.plus) center(idx, false) }, [trip, st.plus])
  const included = <ul className="cfeat">{INCLUDED.map((t, i) => <li key={t} style={{ '--i': i }}><span className="ck"><Ic.Check size={12} /></span>{t}</li>)}</ul>
  return (
    <Screen dark className="clubscr plusscr">
      <i className="pglow g1" /><i className="pglow g2" /><Floaters />
      <header className="pad top"><BackBtn light /></header>
      <div className="body pad club">
        <div className="clubhead">
          <span className="crest"><Ic.Star size={22} /></span>
          <h1>P1usOne <span className="lilac">{CLUB}</span></h1>
          <p>A pass for every plan.</p>
        </div>
        {st.plus ? (
          <>
            <div className="clubstatus">
              <span className="cico"><Ic.Star size={20} /></span>
              <div className="col left grow"><b>You’re in the {CLUB}</b><small>{st.plusPlan || 'Member'} · {st.plusTrip ? 'ends' : 'renews'} {st.plusUntil || '28 Dec'}</small></div>
              <span className="tag soft">Active</span>
            </div>
            <div className="feats">
              <small className="label">WHAT’S INCLUDED</small>
              {PERKS.map(([a, b]) => <div key={a} className="feat"><span className="ck"><Ic.Check size={13} /></span><div><b>{a}</b><small>{b}</small></div></div>)}
            </div>
          </>
        ) : (
          <>
            <div className="ctabs" role="tablist">
              <i className="cthumb" style={{ transform: `translateX(${trip ? 100 : 0}%)` }} />
              <button role="tab" aria-selected={!trip} className={!trip ? 'on' : ''} onClick={() => setTab('member')}>Membership</button>
              <button role="tab" aria-selected={trip} className={trip ? 'on' : ''} onClick={() => setTab('trip')}>Travel pass</button>
            </div>
            {!trip ? (
              <>
                <div className="rail" ref={rail} onScroll={onRail}>
                  {plans.map((p, i) => (
                    <div key={p.id} className={cx('cplan', p.id === 'm3' && 'pop', i === idx && 'on')} onClick={() => center(i)}>
                      {p.badge && <span className="ribbon"><Ic.Star size={11} />{p.badge}</span>}
                      <b className="pl">{p.label}</b>
                      <div className="cprice"><b>{moneyNum(p.price)}</b><span className="cur">{c.cur}</span></div>
                      <small className="cper">{p.id === 'm1' ? 'per month · renews monthly' : `${money(p.per, c.cur)} / month · billed every ${p.mo} months`}</small>
                      {p.save > 0 && <span className="savechip">Save {p.save}%</span>}
                      {included}
                      <i className="sheen" aria-hidden="true" />
                    </div>
                  ))}
                </div>
                <div className="railnav">
                  <div className="dots">{plans.map((p, i) => <i key={p.id} className={i === idx ? 'on' : ''} onClick={() => center(i)} />)}</div>
                </div>
              </>
            ) : (
              <div className="tripcard">
                <div className="row between">
                  <div><small className="label">TRAVEL PASS</small><div className="tripdays"><b>{days}</b> days</div></div>
                  <div className="col right"><b className="pprice2">{money(total, c.cur)}</b><small>one-time</small></div>
                </div>
                <input className="range" type="range" min="3" max="28" value={days} aria-label="Number of days" onChange={(ev) => setDays(+ev.target.value)} />
                <div className="row between rngl"><small>3 days</small><small>28 days</small></div>
                <div className="chips">{[7, 14, 21].map((d) => <Chip key={d} small on={days === d} onClick={() => setDays(d)}>{d / 7} {d === 7 ? 'week' : 'weeks'}</Chip>)}</div>
                <p className="sm muted-l tripnote">Active until {untilLabel(days)}, no renewal.{days >= 21 && ' Staying longer? A monthly plan costs less per day.'}</p>
                {included}
              </div>
            )}
          </>
        )}
      </div>
      {!st.plus && (
        <footer className="pad foot row between">
          <div><b className="total light">{money(total, c.cur)}</b><small className="muted-l">{trip ? `${days} days · one-time` : cur.id === 'm1' ? 'per month' : `for ${cur.label}`}</small></div>
          <Btn kind="lilac" className="w-auto glow" onClick={() => go('plusproc', { plan })}>Get {CLUB}</Btn>
        </footer>
      )}
    </Screen>
  )
}

function PlusProc({ plan }) {
  const { set, replace, say } = useApp()
  return <Processing title={`P1usOne ${CLUB}`} right={plan.label} pop="★" steps={['Checking your card', 'Confirming payment', `Activating ${CLUB}`]} onDone={() => { set({ plus: true, plusPlan: plan.label, plusUntil: untilLabel(plan.len), plusTrip: plan.trip }); say(`${CLUB} is active 🎉`); replace('profile') }} />
}

/* ---------- router ---------- */
const ROUTES = {
  welcome: Welcome, city: CityPick, origin: QuizOrigin, when: QuizWhen, what: QuizWhat, signup: SignUp, about: AboutYou,
  onphoto: OnPhoto, vibe: Vibe, greet: Greeting, photo: PhotoPick, discover: Discover, event: EventDetails, checkout: Checkout,
  processing: Processing, payerror: PayError, success: Success, ticket: TicketView, company: Company, agepref: AgePref,
  finding: Finding, group: Group, chat: Chat, cancel: Cancel, plans: Plans, profile: Profile, edit: EditProfile,
  settings: Settings, prefs: Prefs, langs: LangPick, rewards: Rewards, promo: Promo, host: Host, hostdone: HostDone, cover: CoverPick, signout: SignOut, plus: Plus, plusproc: PlusProc, cardstyle: CardStyle,
}

function Shell() {
  const { top, prev, depth, nav, toast } = useApp()
  const overlay = top.s === 'ticket'
  const Base = (overlay && ROUTES[prev?.s]) || Plans
  const C = ROUTES[top.s] || Welcome
  return (
    <div className="stage">
      <div className="device">
        <div key={depth + top.s + JSON.stringify(top.p)} className={cx('view', 'nav-' + nav)}>
          {overlay ? <><Base {...(prev?.p || {})} /><TicketView {...top.p} /></> : <C {...top.p} />}
        </div>
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Provider><Shell /></Provider>)

import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import './landing.css'

const AGENT_NAMES = ['SECURITY AUDITOR', 'PERFORMANCE ENGINEER', 'QUALITY REVIEWER', 'DOCUMENTATION CRITIC', 'TEST GENERATOR']
const AGENT_COLORS = ['#FF5C38', '#FFB454', '#5EE6D0', '#B79BFF', '#7BE07B']

const CODE = [
  [<>
    <span className="pl-k">def</span> <span className="pl-f">get_user</span>(uid, token):
  </>, 0],
  [<><span className="pl-c"># TODO: clean this up later</span></>, 0],
  [<><span className="pl-k">try</span>:</>, 0],
  [<>&nbsp;&nbsp;&nbsp;&nbsp;<span className="pl-k">for</span> u <span className="pl-k">in</span> all_users:</>, 1],
  [<>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;check_quota(u)</>, 1],
  [<>&nbsp;&nbsp;&nbsp;&nbsp;row = db.query(<span className="pl-s">f&quot;SELECT * FROM users WHERE id={'{uid}'}&quot;</span>)</>, 2],
  [<>&nbsp;&nbsp;<span className="pl-k">except</span>:</>, 3],
  [<>&nbsp;&nbsp;&nbsp;&nbsp;<span className="pl-k">pass</span></>, 3],
  [<>&nbsp;&nbsp;<span className="pl-k">if</span> token == stored_token:</>, 2],
  [<>&nbsp;&nbsp;&nbsp;&nbsp;<span className="pl-k">return</span> row</>, 0],
]
const FLAG_COLOR = { 1: '#FFB454', 2: '#FF5C38', 3: '#5EE6D0' }

const AGENTS = [
  { accent: '--sec', name: 'Security', desc: 'Injection, auth flaws, secrets, unsafe deserialisation. Nothing else.', find: '▲ CRITICAL — SQL built by f-string, line 6' },
  { accent: '--perf', name: 'Performance', desc: 'Complexity, N+1 queries, memory, blocking I/O. Nothing else.', find: '▲ HIGH — query inside per-user loop' },
  { accent: '--qual', name: 'Quality', desc: 'Naming, dead code, error handling, structure. Nothing else.', find: '● MED — bare except swallows errors' },
  { accent: '--docs', name: 'Documentation', desc: 'Docstrings, type hints, comment accuracy. Nothing else.', find: '● LOW — public fn missing docstring' },
  { accent: '--test', name: 'Test Engineer', desc: 'Coverage gaps, edge cases, generated unit tests. Nothing else.', find: '✚ 4 pytest cases generated' },
]

const DEBATE_QUOTES = [
  { qc: '--perf', who: 'performance → security', text: <><b>Agrees.</b> The f-string query isn&rsquo;t just injectable — it defeats the driver&rsquo;s statement cache. One fix, two wins.</> },
  { qc: '--qual', who: 'quality → performance', text: <><b>Disagrees.</b> Batching the loop is premature at this call volume; the bare except is the real production risk here.</> },
  { qc: '--sec', who: 'security · new finding', text: <><b>Missed it first pass:</b> the token comparison on line 9 is non-constant-time. Timing attack surface.</> },
]

const SEVERITIES = [
  { label: 'CRITICAL', count: 1, pct: 22, color: '#FF5C38' },
  { label: 'HIGH', count: 2, pct: 44, color: '#FFB454' },
  { label: 'MEDIUM', count: 3, pct: 66, color: '#5EE6D0' },
  { label: 'LOW', count: 2, pct: 44, color: '#B79BFF' },
]

const NUMBERS = [
  { n: '5', label: 'specialist agents\nper review' },
  { n: '11', label: 'llm calls orchestrated\n5 review · 5 debate · 1 verdict' },
  { n: '3', label: 'step pipeline\nperceive → debate → decide' },
  { n: '<60s', label: 'submission to\nsigned verdict' },
  { n: '4', label: 'intake modes\npaste · file · repo · pull request' },
  { n: '+1', label: 'static analysis engine\nSemgrep, cross-checking every finding' },
]

function prog(el) {
  if (!el) return 0
  const r = el.getBoundingClientRect()
  return Math.max(0, Math.min(1, -r.top / (r.height - window.innerHeight)))
}

export default function Landing() {
  const navigate = useNavigate()
  const heroRef = useRef(null)
  const specimenRef = useRef(null)
  const perceptionRef = useRef(null)
  const debateRef = useRef(null)
  const verdictRef = useRef(null)
  const codeLineRefs = useRef([])
  const agentRefs = useRef([])
  const perCountRef = useRef(null)
  const dqRefs = useRef([])
  const canvasRef = useRef(null)
  const scoreNRef = useRef(null)
  const barRefs = useRef([])
  const fixCardRef = useRef(null)
  const railRefs = useRef([])

  useEffect(() => {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let scoreDone = false
    let raf

    function sizeCanvas() {
      const cv = canvasRef.current
      if (!cv) return
      const dpr = window.devicePixelRatio || 1
      cv.width = cv.offsetWidth * dpr
      cv.height = cv.offsetHeight * dpr
      cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    sizeCanvas()
    window.addEventListener('resize', sizeCanvas)

    const NODES = AGENT_COLORS.map((c, i) => ({ c, a: (i / 5) * Math.PI * 2, r: 0.32 + (i % 2) * 0.1 }))

    function drawDebate(p, t) {
      const cv = canvasRef.current
      if (!cv) return
      const ctx = cv.getContext('2d')
      const w = cv.offsetWidth, h = cv.offsetHeight, cx = w * 0.68, cy = h * 0.5, R = Math.min(w, h) * 0.3
      ctx.clearRect(0, 0, w, h)
      const pts = NODES.map(n => {
        const wob = reduceMotion ? 0 : Math.sin(t / 900 + n.a * 3) * 10
        return {
          x: cx + Math.cos(n.a + t / 6000) * (R * n.r / 0.42) + wob,
          y: cy + Math.sin(n.a + t / 6000) * (R * n.r / 0.42),
          c: n.c,
        }
      })
      const linkN = Math.floor(p * 10)
      let k = 0
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          if (k++ >= linkN) continue
          const g = ctx.createLinearGradient(pts[i].x, pts[i].y, pts[j].x, pts[j].y)
          g.addColorStop(0, pts[i].c); g.addColorStop(1, pts[j].c)
          ctx.strokeStyle = g; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.2
          ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke()
          ctx.globalAlpha = 1
        }
      }
      for (const pt of pts) {
        ctx.fillStyle = pt.c; ctx.shadowColor = pt.c; ctx.shadowBlur = 14
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0
      }
    }

    function animateScore() {
      const target = 68, t0 = performance.now(), dur = reduceMotion ? 1 : 1100
      function step(t) {
        const k = Math.min(1, (t - t0) / dur)
        if (scoreNRef.current) scoreNRef.current.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)))
        if (k < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }

    function frame(t) {
      const p1 = prog(specimenRef.current)
      codeLineRefs.current.forEach((el, i) => {
        if (!el) return
        el.classList.toggle('on', p1 > (i / CODE.length) * 0.6)
        el.classList.toggle('flag', Number(el.dataset.f) > 0 && p1 > 0.72)
      })

      const p2 = prog(perceptionRef.current)
      let on = 0
      agentRefs.current.forEach((el, i) => {
        if (!el) return
        const hit = p2 > 0.12 + i * 0.15
        el.classList.toggle('on', hit)
        if (hit) on++
      })
      if (perCountRef.current) perCountRef.current.textContent = `${on}/5`

      const p3 = prog(debateRef.current)
      if (p3 > 0 && p3 < 1.01) drawDebate(p3, t)
      dqRefs.current.forEach((el, i) => { if (el) el.classList.toggle('on', p3 > 0.22 + i * 0.2) })

      const p4 = prog(verdictRef.current)
      if (p4 > 0.15 && !scoreDone) { scoreDone = true; animateScore() }
      if (p4 < 0.05 && scoreDone && !reduceMotion) {
        scoreDone = false
        if (scoreNRef.current) scoreNRef.current.textContent = '0'
        barRefs.current.forEach(b => { if (b) b.style.width = 0 })
        if (fixCardRef.current) fixCardRef.current.classList.remove('on')
      }
      if (p4 > 0.3) barRefs.current.forEach((b, i) => { if (b) b.style.width = `${SEVERITIES[i].pct}%` })
      if (fixCardRef.current) fixCardRef.current.classList.toggle('on', p4 > 0.5)

      const sections = [heroRef.current, specimenRef.current, perceptionRef.current, debateRef.current, verdictRef.current]
      let act = 0
      sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= window.innerHeight * 0.4) act = i })
      railRefs.current.forEach((d, i) => { if (d) d.classList.toggle('on', i === act) })

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', sizeCanvas)
    }
  }, [])

  function scrollToId(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="panel-landing">
      <nav className="pl-nav">
        <div className="pl-logo">PANEL<i>.</i></div>
        <div className="pl-navR mono">
          <a onClick={() => scrollToId('pl-specimen')}>01 SPECIMEN</a>
          <a onClick={() => scrollToId('pl-perception')}>02 PERCEPTION</a>
          <a onClick={() => scrollToId('pl-debate')}>03 DEBATE</a>
          <a onClick={() => scrollToId('pl-verdict')}>04 VERDICT</a>
        </div>
      </nav>
      <div className="pl-rail">
        {[0, 1, 2, 3, 4].map(i => <span key={i} ref={el => railRefs.current[i] = el} />)}
      </div>

      <header className="pl-hero" ref={heroRef}>
        <div className="pl-eyebrow">panel · the agentic code review platform</div>
        <h1>
          <span className="pl-w pl-a1"><b>YOUR CODE,</b></span><br />
          <span className="pl-w pl-a2"><b>REVIEWED BY</b></span><br />
          <span className="pl-w pl-a3"><b>A ROOM THAT</b></span><br />
          <span className="pl-w pl-a4"><b className="pl-vr">ARGUES BACK.</b></span>
        </h1>
        <p className="pl-sub">One model gives you an opinion. <b>PANEL convenes five specialists</b> — security, performance, quality, documentation, tests — makes them review independently, forces them to debate, and ships you a single defensible verdict.</p>
        <div className="pl-ticker" aria-hidden="true">
          <div className="pl-track">
            {[...AGENT_NAMES, ...AGENT_NAMES].map((name, i) => (
              <span key={i}><i style={{ color: AGENT_COLORS[i % 5] }}>●</i>&nbsp; {name}</span>
            ))}
          </div>
        </div>
        <div className="pl-scrollcue">SCROLL TO SUBMIT A SPECIMEN</div>
      </header>

      <section className="pl-scene pl-specimen" id="pl-specimen" ref={specimenRef}>
        <div className="pl-pin">
          <div className="pl-sceneTag">phase 01 — intake</div>
          <h2 className="pl-sceneH">THE <span className="pl-hl">SPECIMEN</span> ARRIVES.</h2>
          <div className="pl-codePanel">
            <div className="pl-bar"><i></i><i></i><i></i>&nbsp;
              <span className="mono" style={{ fontSize: 10, color: 'var(--dim)', letterSpacing: '.2em' }}>auth_service.py — pull request #47</span>
            </div>
            <pre>
              {CODE.map(([content, flag], i) => (
                <div
                  key={i}
                  className="pl-cl"
                  data-f={flag}
                  ref={el => codeLineRefs.current[i] = el}
                >
                  <div className="pl-mark" style={{ background: FLAG_COLOR[flag] || 'transparent' }} />
                  <span className="pl-ln">{i + 1}</span>
                  <span>{content}</span>
                </div>
              ))}
            </pre>
          </div>
        </div>
      </section>

      <section className="pl-scene pl-perception" id="pl-perception" ref={perceptionRef}>
        <div className="pl-pin">
          <div className="pl-sceneTag">phase 02 — parallel perception</div>
          <h2 className="pl-sceneH">FIVE SPECIALISTS.<br /><span className="pl-hl">ZERO OVERLAP.</span></h2>
          <div className="pl-agents">
            {AGENTS.map((a, i) => (
              <div key={a.name} className="pl-ag" style={{ '--ac': `var(${a.accent})` }} ref={el => agentRefs.current[i] = el}>
                <div className="pl-st">AGENT 0{i + 1}</div>
                <h3>{a.name}</h3>
                <p>{a.desc}</p>
                <div className="pl-find">{a.find}</div>
              </div>
            ))}
          </div>
          <div className="pl-perLine"><b ref={perCountRef}>0/5</b> AGENTS REPORTING — SEMGREP RUNS ALONGSIDE AS A SIXTH, RULE-BASED PASS THAT DOESN&rsquo;T JOIN THE DEBATE</div>
        </div>
      </section>

      <section className="pl-scene pl-debate" id="pl-debate" ref={debateRef}>
        <div className="pl-pin">
          <canvas className="pl-debCv" ref={canvasRef} aria-hidden="true" />
          <div className="pl-sceneTag">phase 03 — structured debate</div>
          <h2 className="pl-sceneH">THEN THEY <span className="pl-hl">FIGHT.</span></h2>
          <div className="pl-debQuotes">
            {DEBATE_QUOTES.map((q, i) => (
              <div key={i} className="pl-dq" style={{ '--qc': `var(${q.qc})` }} ref={el => dqRefs.current[i] = el}>
                <div className="pl-who">{q.who}</div>
                <p>{q.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pl-scene pl-verdict" id="pl-verdict" ref={verdictRef}>
        <div className="pl-pin">
          <div className="pl-sceneTag">phase 04 — the verdict</div>
          <h2 className="pl-sceneH">ONE REPORT. <span className="pl-hl">RANKED. SIGNED.</span></h2>
          <div className="pl-vGrid">
            <div className="pl-score"><span ref={scoreNRef}>0</span><small>/100</small></div>
            <div>
              <div className="pl-sevs">
                {SEVERITIES.map((s, i) => (
                  <div className="pl-sev" key={s.label}>
                    <div className="pl-lab"><span>{s.label}</span><b>{s.count}</b></div>
                    <div className="pl-barBg"><div className="pl-bar" style={{ background: s.color }} ref={el => barRefs.current[i] = el} /></div>
                  </div>
                ))}
              </div>
              <div className="pl-fixCard" ref={fixCardRef}>
                <div className="pl-fh">SUGGESTED FIX — APPLY IN ONE CLICK</div>
                <pre>
                  <span className="pl-del">-  db.query(f&quot;SELECT * FROM users WHERE id={'{uid}'}&quot;)</span>
                  <span className="pl-add">+  db.query(&quot;SELECT * FROM users WHERE id=%s&quot;, (uid,))</span>
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pl-numbers">
        <div className="pl-grid">
          {NUMBERS.map(n => (
            <div className="pl-num" key={n.label}>
              <b>{n.n}</b>
              <span>{n.label.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="pl-cta">
        <h2 onClick={() => navigate('/signup')} style={{ cursor: 'pointer' }}>
          PUT YOUR PR<br />IN FRONT OF<br /><span>THE PANEL.</span>
        </h2>
        <div className="pl-row">
          <button type="button" className="pl-pill pl-primary" onClick={() => navigate('/signup')}>START YOUR FIRST REVIEW ↗</button>
          <button type="button" className="pl-pill" onClick={() => scrollToId('pl-specimen')}>REPLAY THE STORY ↺</button>
        </div>
      </section>
      <footer className="pl-footer">
        <span>PANEL — the agentic code review platform</span>
        <span>FASTAPI · REACT · GPT-4O · SEMGREP · SQLITE</span>
      </footer>
    </div>
  )
}

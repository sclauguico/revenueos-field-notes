import { useCallback, useEffect, useRef, useState } from 'react'
import { LevelChallenge, Walkthrough } from './LevelChallenge'
import { generateScenario, gradeLevel, levels } from './scenarios'
import type { Inputs } from './scenarios'
import './MatrixGame.css'

type GameStatus = 'ready' | 'playing' | 'review'
type Submission = ReturnType<typeof gradeLevel> & { inputs: Inputs; threshold: number; remaining: number }

export function MatrixGame() {
  const [status, setStatus] = useState<GameStatus>('ready')
  const [level, setLevel] = useState(0)
  const [data, setData] = useState(generateScenario)
  const [remaining, setRemaining] = useState(60)
  const [inputs, setInputs] = useState<Inputs>({})
  const [threshold, setThreshold] = useState(50)
  const [bestScore, setBestScore] = useState(0)
  const [submission, setSubmission] = useState<Submission | null>(null)
  const [practice, setPractice] = useState(false)
  const [practiceResult, setPracticeResult] = useState<Submission | null>(null)
  const deadline = useRef(0)
  const submitted = useRef(false)
  const scenario = levels[level]

  const submit = useCallback(() => {
    if (submitted.current) return
    submitted.current = true
    const seconds = practice ? 0 : Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
    const result = { ...gradeLevel(level, inputs, threshold, seconds, data), inputs: { ...inputs }, threshold, remaining: seconds }
    setRemaining(seconds)
    if (practice) setPracticeResult(result)
    else {
      setSubmission(result)
      setBestScore(previous => Math.max(previous, result.score))
    }
    setStatus('review')
  }, [inputs, threshold, level, practice, data])

  useEffect(() => {
    if (status !== 'playing' || practice) return
    function tick() {
      const seconds = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      setRemaining(seconds)
      if (seconds === 0) submit()
    }
    tick()
    const interval = window.setInterval(tick, 100)
    return () => window.clearInterval(interval)
  }, [status, practice, submit])

  function start(isPractice = false) {
    if (!isPractice) { setData(generateScenario()); setSubmission(null) }
    setPractice(isPractice)
    setPracticeResult(null)
    setInputs({})
    setThreshold(50)
    setRemaining(60)
    submitted.current = false
    deadline.current = Date.now() + 60_000
    setStatus('playing')
  }
  function nextLevel() {
    setLevel(previous => (previous + 1) % levels.length)
    setStatus('ready')
    setRemaining(60)
    setSubmission(null)
    setPracticeResult(null)
    setPractice(false)
  }
  function canEdit() {
    if (status !== 'playing') return false
    // Late changes must not alter the answer submitted at the deadline.
    if (!practice && Date.now() >= deadline.current) { submit(); return false }
    return true
  }
  function handleChange(key: string, value: string) {
    if (!canEdit()) return
    setInputs(previous => ({ ...previous, [key]: value }))
  }
  function handleThreshold(value: number) {
    // Review exploration changes only the live slider, never the saved submission.
    if (level === 2 && (status === 'review' || canEdit())) setThreshold(value)
  }
  const result = practice ? practiceResult : submission

  return (
    <section className="game" aria-labelledby="game-title">
      <div className="game-heading"><h1 id="game-title">{scenario.title}</h1><span className="eyebrow">Level {String(level + 1).padStart(2, '0')} / 05</span></div>
      <div className="game-stats">
        <div><span className="eyebrow">{practice ? 'Practice mode' : status === 'ready' ? 'Time limit' : 'Time remaining'}</span><strong className="timer" role="timer" aria-label={practice ? 'Untimed practice' : `${remaining} seconds`}>{practice ? 'Untimed' : `00:${String(remaining).padStart(2, '0')}`}</strong></div>
        <div><span className="eyebrow">Session best</span><strong className="best-score">{bestScore}<small> pts</small></strong></div>
      </div>
      {status === 'ready' ? (
        <div className="instructions">
          <span className="eyebrow">GTM engineering / {scenario.topic}</span>
          <h2>{scenario.title}</h2>
          <p>{scenario.instruction}</p>
          <ol><li>You have 60 seconds. The timer submits automatically.</li><li>Earn up to 300 base points. A fully correct solution earns 10 bonus points per remaining second.</li><li>Each scored attempt has new numbers. Practice reuses the same scenario. After submission, review the mathematics and practice without a timer.</li></ol>
          <button className="primary" onClick={() => start()}>Start Challenge</button>
        </div>
      ) : (
        <>
          <progress className="time-progress" max={60} value={practice ? 60 : remaining} aria-label="Time remaining" />
          <div className="problem-heading"><span className="eyebrow">{scenario.topic}</span><p>{scenario.instruction}</p></div>
          {practice && submission && <p className="original-score">Original scored attempt: {submission.score} points. Practice does not affect your session best.</p>}
          {status === 'review' && result && <div className="result" role="status"><h3>{practice ? 'Practice complete' : result.remaining === 0 ? 'Time’s up — solution reviewed' : 'Solution reviewed'}</h3><p>{level === 4 ? (result.perfect ? 'Optimal allocation' : 'Allocation reviewed') : `${result.correct} / ${result.total} ${level === 2 ? 'objectives met' : 'answers correct'}`}{practice ? ' · Untimed, no points awarded.' : ` · ${result.score} points (${result.base} + ${result.bonus} time bonus)`}</p></div>}
          <form noValidate onSubmit={event => { event.preventDefault(); if (status === 'playing') submit() }}>
            <LevelChallenge level={level} scenario={data} inputs={status === 'review' && result ? result.inputs : inputs} threshold={threshold} submittedThreshold={result?.threshold} review={status === 'review'} onChange={handleChange} onThreshold={handleThreshold} />
            {status === 'playing' && <button className="primary" type="submit">{practice ? 'Check practice answers' : 'Submit answers'}</button>}
          </form>
          {status === 'review' && <>
            <Walkthrough level={level} scenario={data} />
            <div className="actions"><button onClick={() => start()}>New scenario</button><button onClick={() => start(true)}>Practice this level</button><button className="primary" onClick={nextLevel}>{level === levels.length - 1 ? 'Restart levels' : 'Next level →'}</button></div>
          </>}
        </>
      )}
    </section>
  )
}

import { Fragment } from 'react'
import type { Challenge } from './challenges'
import { getTotals, isCorrect } from './calculations'
import type { Answers, MatrixKey } from './calculations'

const labels: Record<MatrixKey, string> = {
  tp: 'True positive', fn: 'False negative', fp: 'False positive', tn: 'True negative',
}
interface Props {
  challenge: Pick<Challenge, 'solution' | 'given' | 'showColumnTotals'>
  readOnly?: boolean
  answers: Answers
  review: boolean
  onChange: (key: MatrixKey, value: string) => void
}
export function ConfusionMatrix({ challenge, answers, review, onChange, readOnly = false }: Props) {
  const totals = getTotals(challenge.solution)
  return (
    <div className="matrix" role="group" aria-label="Confusion matrix: actual rows and predicted columns">
      <span className="matrix-axis">Actual /<br />predicted</span>
      <span className="matrix-heading">Qualified</span>
      <span className="matrix-heading">Rejected</span>
      <span className="matrix-heading">Total</span>
      {(['Relevant', 'Irrelevant'] as const).map((row, index) => (
        <Fragment key={row}>
          <span className="matrix-heading row-heading">{row}</span>
          {(index === 0 ? ['tp', 'fn'] as const : ['fp', 'tn'] as const).map(key => {
            const given = challenge.given.includes(key)
            const correct = isCorrect(answers[key], challenge.solution[key])
            return (
              <div className={`matrix-cell ${key}`} key={key}>
                {readOnly || review || given ? <strong className="matrix-number">{challenge.solution[key]}</strong> : (
                  <input aria-label={`${labels[key]} (${key.toUpperCase()})`} inputMode="numeric"
                    pattern="[0-9]*" autoComplete="off" placeholder="?" value={answers[key]}
                    onChange={event => onChange(key, event.target.value)} />
                )}
                <span className="cell-label"><abbr title={labels[key]}>{key.toUpperCase()}</abbr><span>{labels[key]}</span></span>
                {review && !given && <span className={`answer-feedback ${correct ? 'correct' : 'incorrect'}`}>
                  {correct ? '✓ Correct' : `✗ Your answer: ${answers[key].trim() || 'blank'}`}
                </span>}
                {given && !readOnly && <span className="given-label">Given</span>}
              </div>
            )
          })}
          <strong className="matrix-total">{index === 0 ? totals.actualRelevant : totals.actualIrrelevant}</strong>
        </Fragment>
      ))}
      <span className="matrix-heading row-heading">Total</span>
      <strong className="matrix-total">{review || challenge.showColumnTotals ? totals.predictedQualified : '—'}</strong>
      <strong className="matrix-total">{review || challenge.showColumnTotals ? totals.predictedRejected : '—'}</strong>
      <strong className="matrix-total">{totals.total}</strong>
    </div>
  )
}

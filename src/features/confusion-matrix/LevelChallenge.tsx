import { ConfusionMatrix } from './ConfusionMatrix'
import { getMetrics, getTotals, matrixKeys } from './calculations'
import type { Matrix } from './calculations'
import { allocationValue, getConfusionMatrix, metricCorrect, metricFormulas, metricNames, readAllocation, thresholdObjectives } from './scenarios'
import type { Inputs, Scenario } from './scenarios'

export function StaticMatrix({ matrix }: { matrix: Matrix }) {
  return <ConfusionMatrix challenge={{ solution: matrix, given: matrixKeys, showColumnTotals: true }} answers={{ tp: '', fn: '', fp: '', tn: '' }} review={false} readOnly onChange={() => {}} />
}
export function Metrics({ matrix }: { matrix: Matrix }) {
  return <div className="metrics">{Object.entries(getMetrics(matrix)).map(([name, value]) => <div key={name}><span className="eyebrow">{name}</span><strong>{value === null ? 'N/A' : `${(value * 100).toFixed(1)}%`}</strong></div>)}</div>
}
interface Props {
  level: number
  scenario: Scenario
  inputs: Inputs
  threshold: number
  review: boolean
  submittedThreshold?: number
  onChange: (key: string, value: string) => void
  onThreshold: (value: number) => void
}
export function LevelChallenge({ level, scenario, inputs, threshold, review, submittedThreshold, onChange, onThreshold }: Props) {
  const { challenge, metricMatrix, leads, models, segments, budget, correctModel, capacity } = scenario
  if (level === 0) return <>
    <p>{challenge.description}</p>
    <aside className="clues"><h3>Available information</h3><ul>{challenge.clues.map(clue => <li key={clue}>{clue}</li>)}</ul></aside>
    <ConfusionMatrix challenge={challenge} answers={{ tp: '', fn: inputs.fn ?? '', fp: inputs.fp ?? '', tn: inputs.tn ?? '' }} review={review} onChange={onChange} />
  </>
  if (level === 1) {
    const metrics = getMetrics(metricMatrix)
    return <>
      <p>{getTotals(metricMatrix).total} prospects, {getTotals(metricMatrix).actualRelevant} actually relevant. Recover the model’s four evaluation metrics.</p>
      <StaticMatrix matrix={metricMatrix} />
      <p id="rounding">Answers should have one decimal place of precision. Enter percentages from 0 to 100: for example, enter 60.0 for 60% or 50.7 for 50.7%. Round your final result, not intermediate calculations.</p>
      <div className="metric-inputs">{metricNames.map(key => <label key={key} className="numeric-field"><span>{key === 'f1' ? 'F1 score' : key}</span><span><input type="number" min="0" max="100" step="0.1" placeholder="0.0" inputMode="decimal" aria-describedby="rounding" value={inputs[key] ?? ''} disabled={review} onChange={e => onChange(key, e.target.value)} /> %</span>{review && <small className={metricCorrect(inputs[key] ?? '', metrics[key]) ? 'correct' : 'incorrect'}>{metricCorrect(inputs[key] ?? '', metrics[key]) ? '✓ Correct' : `✗ Answer: ${((metrics[key] ?? 0) * 100).toFixed(1)}% · Yours: ${inputs[key] || 'blank'}`}</small>}</label>)}</div>
    </>
  }
  if (level === 2) {
    const matrix = getConfusionMatrix(leads, threshold)
    const objectives = thresholdObjectives(threshold, leads)
    return <>
      <p>100 leads: {leads.filter(lead => lead.relevant).length} relevant, {leads.filter(lead => !lead.relevant).length} irrelevant. A lead qualifies when its AI fit score is greater than or equal to the threshold.</p>
      <label className="threshold-label" htmlFor="threshold">Qualification threshold <output>{threshold}</output></label>
      <input id="threshold" className="threshold-slider" type="range" min="0" max="100" step="1" value={threshold} onChange={e => onThreshold(Number(e.target.value))} />
      <ul className="objectives">{['Find at least 30 relevant leads (TP ≥ 30).', 'Qualify no more than 40 leads (TP + FP ≤ 40).', 'Achieve at least 80% precision.'].map((text, i) => <li key={text} className={objectives[i] ? 'correct' : 'incorrect'}>{objectives[i] ? '✓' : '✗'} {text}</li>)}</ul>
      <StaticMatrix matrix={matrix} /><Metrics matrix={matrix} />
      {review && <p>Submitted threshold: <strong>{submittedThreshold}</strong>. The slider now explores the dataset; your submitted result stays fixed.</p>}
    </>
  }
  if (level === 3) return <>
    <aside className="clues"><h3>Sales team brief</h3><p>Specialist outreach is expensive. Require at least 80% precision and no more than {capacity} qualified leads. Both models evaluated the same {getTotals(models[0].matrix).total} leads, including {getTotals(models[0].matrix).actualRelevant} relevant prospects. Which model meets both requirements?</p></aside>
    <div className="model-comparison">{models.map((model, i) => <section key={model.name}><h3>{model.name}</h3><StaticMatrix matrix={model.matrix} />{review && <Metrics matrix={model.matrix} />}<label className="model-choice"><input type="radio" name="model" value={i} checked={inputs.model === String(i)} disabled={review} onChange={e => onChange('model', e.target.value)} /> Choose {model.name}</label></section>)}</div>
    {review && <p className={inputs.model === String(correctModel) ? 'correct' : 'incorrect'}>{inputs.model === String(correctModel) ? '✓ Correct.' : '✗ Incorrect or no model selected.'} {models[correctModel].name} meets both requirements.</p>}
  </>
  const allocation = readAllocation(inputs)
  const complete = allocation.every(Number.isFinite)
  const value = allocationValue(allocation, segments, budget)
  return <>
    <p>Budget: <strong>${budget}</strong>. Contact each lead at most once. Each conversion earns the listed revenue. Unspent budget is allowed; contacts and costs are independent.</p>
    <div className="segment-table"><table><caption>Outreach economics per lead</caption><thead><tr><th>Segment</th><th>Conversion</th><th>Revenue</th><th>Cost</th><th>Available</th></tr></thead><tbody>{segments.map(s => <tr key={s.name}><th>{s.name}</th><td>{Math.round(s.probability * 100)}%</td><td>${s.revenue}</td><td>${s.cost}</td><td>{s.available}</td></tr>)}</tbody></table></div>
    <div className="allocation-inputs">{segments.map((segment, i) => <label className="numeric-field" key={segment.name}><span>{segment.name} contacts (0–{segment.available})</span><input type="number" min="0" max={segment.available} step="1" inputMode="numeric" disabled={review} value={inputs[`segment${i}`] ?? ''} onChange={e => onChange(`segment${i}`, e.target.value)} /></label>)}</div>
    <p className="formula">Expected profit = Σ(contacts × conversion probability × revenue) − Σ(contacts × outreach cost)</p>
    {complete ? <div className={value.valid ? 'budget-summary' : 'budget-summary incorrect'} aria-live="polite"><p>Outreach cost: ${value.cost.toFixed(2)} / ${budget} · Expected revenue: ${value.revenue.toFixed(2)} · Expected profit: ${value.profit.toFixed(2)}</p>{!value.valid && <p>Allocation invalid: use whole numbers within availability and stay within the ${budget} budget.</p>}</div> : <p>Enter a whole-number count for every segment, including 0 for unused segments.</p>}
  </>
}

function Step({ title, formula, calculation, explanation }: { title: string; formula: string; calculation: string; explanation?: string }) {
  return <li><h3>{title}</h3><p className="formula">{formula}</p><p className="calculation">{calculation}</p>{explanation && <p className="gtm-explanation"><strong>GTM meaning:</strong> {explanation}</p>}</li>
}
export function Walkthrough({ level, scenario }: { level: number; scenario: Scenario }) {
  const { challenge, metricMatrix, leads, validThresholds, models, capacity, correctModel, segments, budget, optimum } = scenario
  const { tp, fn, fp, tn } = metricMatrix
  const best = allocationValue(optimum.allocations[0], segments, budget)
  const combinations = segments.reduce((count, segment) => count * (segment.available + 1), 1)
  return <section className="worked-solution"><h2>Follow the mathematics</h2><ol>
    {level === 0 && challenge.steps.map(step => <Step key={step.title} {...step} />)}
    {level === 1 && metricNames.map(key => {
      const substitutions = { precision: `${tp} / ${tp + fp}`, recall: `${tp} / ${tp + fn}`, accuracy: `(${tp} + ${tn}) / ${tp + fn + fp + tn}`, f1: `${2 * tp} / (${2 * tp} + ${fp} + ${fn})` }
      const explanations = {
        precision: `Of the ${tp + fp} leads sent to sales as qualified, ${tp} were actually relevant and ${fp} were false positives. Precision measures the quality of the handoff. Higher precision can reduce outreach to irrelevant prospects when sales capacity is limited.`,
        recall: `Of the ${tp + fn} actually relevant leads, the model found ${tp} and rejected ${fn}. Recall measures how much of the relevant prospect pool you capture. Low recall means potentially suitable prospects never reach sales.`,
        accuracy: `The model correctly classified ${tp + tn} of ${tp + fn + fp + tn} leads: ${tp} relevant leads qualified and ${tn} irrelevant leads rejected. Accuracy summarizes overall classification, but can hide missed prospects when irrelevant leads dominate the dataset.`,
        f1: 'F1 is the harmonic mean of precision and recall. It helps compare qualification models when both handoff quality and capturing relevant prospects matter, because a low value for either metric pulls F1 down. It excludes true negatives and does not account for outreach costs or deal value.',
      }
      return <Step key={key} title={key === 'f1' ? 'F1 score' : key} formula={`${key} = ${metricFormulas[key]}`} calculation={`${substitutions[key]} × 100 = ${((getMetrics(metricMatrix)[key] ?? 0) * 100).toFixed(1)}%`} explanation={explanations[key]} />
    })}
    {level === 2 && <>
      <Step title="Count predictions at each threshold" formula="Qualified ⇔ score ≥ threshold" calculation="For each integer from 0 to 100, count TP, FN, FP, and TN from the same 100 leads." />
      <Step title="Test all three inequalities" formula="TP ≥ 30; TP + FP ≤ 40; TP / (TP + FP) ≥ 0.80" calculation={`All valid integer thresholds: ${validThresholds.join(', ')}.`} />
      <Step title="Verify one valid operating point" formula="Precision = TP / (TP + FP)" calculation={(() => { const t = validThresholds[0]; const m = getConfusionMatrix(leads, t); return `At threshold ${t}: TP = ${m.tp}, FN = ${m.fn}, FP = ${m.fp}, TN = ${m.tn}. Qualified = ${m.tp + m.fp}; precision = ${(100 * (getMetrics(m).precision ?? 0)).toFixed(1)}%. All three objectives hold.` })()} />
      <Step title="Understand the trade-off" formula="Higher threshold → fewer qualified leads" calculation="Raising the threshold can remove false positives, but can also lose relevant leads. Precision need not increase at every step; check all objectives together." />
    </>}
    {level === 3 && models.map((model, index) => {
      const m = model.matrix
      const precision = (getMetrics(m).precision ?? 0) * 100
      const recall = (getMetrics(m).recall ?? 0) * 100
      return <Step key={model.name} title={`${model.name}: ${index === correctModel ? 'meets both requirements' : 'higher recall, lower precision'}`} formula={`Precision = ${m.tp} / ${m.tp + m.fp}; Recall = ${m.tp} / ${m.tp + m.fn}`} calculation={`Precision = ${precision.toFixed(1)}%; recall = ${recall.toFixed(1)}%; qualified = ${m.tp + m.fp}; missed relevant = ${m.fn}. ${index === correctModel ? `Meets 80% precision and the ${capacity}-lead capacity, but misses more relevant leads.` : 'Finds more relevant leads but fails both business requirements.'}`} />
    })}
    {level === 4 && <>
      {segments.map(s => <Step key={s.name} title={`${s.name}: expected profit per contact`} formula="Expected profit per contact = probability × revenue − cost" calculation={`${s.probability} × $${s.revenue} − $${s.cost} = $${(s.probability * s.revenue - s.cost).toFixed(2)} (${((s.probability * s.revenue - s.cost) / s.cost).toFixed(2)} profit per dollar spent)`} />)}
      <Step title="Allocate the limited budget" formula={`Σ(contacts × cost) ≤ $${budget}; maximize Σ(contacts × (probability × revenue − cost))`} calculation={`Optimal counts in table order: ${optimum.allocations.map(a => a.join(', ')).join(' or ')}. For the first optimal allocation: outreach cost = $${best.cost.toFixed(2)}; expected revenue = $${best.revenue.toFixed(2)}; expected profit = $${best.profit.toFixed(2)}.`} />
      <Step title="Verify the optimum" formula={segments.map((s, i) => `0 ≤ ${String.fromCharCode(97 + i)} ≤ ${s.available}`).join('; ') + '; whole-number counts'} calculation={`Enumerating all ${combinations} allocations and discarding those over budget confirms ${optimum.allocations.length === 1 ? 'a unique optimum' : `${optimum.allocations.length} equally optimal allocations`} with expected profit $${optimum.profit.toFixed(2)}. Expected profit is an average outcome, not guaranteed revenue.`} />
    </>}
  </ol>{level === 1 && <p className="gtm-explanation">Here, “relevant” means a prospect fits the qualification criteria; it does not mean they will buy. Choose metrics based on your go-to-market (GTM) goals: sales capacity, the cost of irrelevant outreach, and the cost of missing suitable prospects. These classification metrics alone do not measure conversion rate or revenue.</p>}{level === 0 && <Metrics matrix={challenge.solution} />}</section>
}

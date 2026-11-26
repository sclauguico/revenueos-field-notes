import assert from 'node:assert/strict'
import test from 'node:test'
import { getMetrics, getTotals, isCorrect } from '../src/features/confusion-matrix/calculations.ts'
import { allocationValue, generateScenario, budget, getConfusionMatrix, gradeLevel, leads, metricCorrect, metricMatrix, models, optimum, readAllocation, segments, thresholdObjectives, validThresholds } from '../src/features/confusion-matrix/scenarios.ts'

test('fixed lead dataset and every threshold preserve all 100 labels', () => {
  assert.equal(leads.length, 100)
  assert.equal(new Set(leads.map(lead => lead.id)).size, 100)
  assert.equal(leads.filter(lead => lead.relevant).length, 40)
  assert.ok(leads.every(lead => lead.score >= 0 && lead.score <= 100))
  for (let threshold = 0; threshold <= 100; threshold++) {
    const matrix = getConfusionMatrix(leads, threshold)
    const qualified = leads.filter(lead => lead.score >= threshold)
    assert.equal(matrix.tp, qualified.filter(lead => lead.relevant).length)
    assert.equal(matrix.fp, qualified.filter(lead => !lead.relevant).length)
    assert.equal(getTotals(matrix).total, 100)
    assert.equal(matrix.tp + matrix.fn, 40)
    assert.equal(validThresholds.includes(threshold), thresholdObjectives(threshold).every(Boolean))
  }
  assert.deepEqual(validThresholds, Array.from({ length: 16 }, (_, i) => 52 + i))
  assert.deepEqual(getConfusionMatrix(leads, 0), { tp: 40, fn: 0, fp: 60, tn: 0 })
  assert.deepEqual(getConfusionMatrix(leads, 100), { tp: 0, fn: 40, fp: 0, tn: 60 })
  assert.equal(getMetrics(getConfusionMatrix(leads, 100)).precision, null)
  assert.deepEqual(getConfusionMatrix([{ id: 1, relevant: true, score: 60 }], 60), { tp: 1, fn: 0, fp: 0, tn: 0 })
})

test('metrics use percentages rounded to one decimal; blanks are not zero', () => {
  const metrics = getMetrics(metricMatrix)
  const expected = { precision: '75.0', recall: '56.3', accuracy: '75.0', f1: '64.3' }
  for (const key of Object.keys(expected)) assert.ok(metricCorrect(expected[key], metrics[key]))
  assert.equal(metricCorrect('0.75', metrics.precision), false)
  assert.equal(metricCorrect('56.25', metrics.recall), false)
  assert.equal(metricCorrect('', 0), false)
  assert.equal(metricCorrect(' ', 0), false)
  assert.equal(metricCorrect('0', 0), true)
  assert.equal(metricCorrect('0', null), false)
  assert.equal(isCorrect('', 0), false)
})

test('showdown has exactly one model meeting the business requirements', () => {
  const meets = models.map(model => getMetrics(model.matrix).precision >= .8 && getTotals(model.matrix).predictedQualified <= 65)
  assert.deepEqual(meets, [false, true])
  assert.equal(getMetrics(models[0].matrix).recall, .9)
  assert.equal(getMetrics(models[1].matrix).recall, .6)
})

test('independent exhaustive allocation check confirms the unique optimum', () => {
  const feasible = []
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let c = 0; c <= 10; c++) {
    const counts = [a, b, c]
    const cost = counts.reduce((sum, count, i) => sum + count * segments[i].cost, 0)
    const profit = counts.reduce((sum, count, i) => sum + count * (segments[i].probability * segments[i].revenue - segments[i].cost), 0)
    if (cost <= budget) feasible.push({ counts, profit })
  }
  const maximum = Math.max(...feasible.map(value => value.profit))
  assert.ok(Math.abs(maximum - 185) < 1e-8)
  assert.ok(Math.abs(optimum.profit - maximum) < 1e-8)
  assert.deepEqual(optimum.allocations, feasible.filter(value => Math.abs(value.profit - maximum) < 1e-8).map(value => value.counts))
  assert.deepEqual(optimum.allocations, [[4, 3, 0]])
  const value = allocationValue([4, 3, 0])
  assert.ok(Math.abs(value.revenue - 285) < 1e-8)
  assert.equal(value.cost, 100)
  for (const allocation of [[4,4,0], [5,0,0], [-1,0,0], [1.5,0,0], [NaN,0,0]]) assert.equal(allocationValue(allocation).valid, false)
  assert.ok(Number.isNaN(readAllocation({ segment0: '', segment1: '0', segment2: '0' })[0]))
})

test('all five levels score full answers, partial progress, blanks and timeout consistently', () => {
  const solutions = [
    { fn: '4', fp: '15', tn: '45' },
    { precision: '75.0', recall: '56.3', accuracy: '75.0', f1: '64.3' },
    {}, { model: '1' }, { segment0: '4', segment1: '3', segment2: '0' },
  ]
  solutions.forEach((inputs, level) => {
    assert.equal(gradeLevel(level, inputs, 60, 48).score, 780)
    assert.equal(gradeLevel(level, inputs, 60, 0).score, 300)
  })
  for (const level of [0,1,3,4]) assert.equal(gradeLevel(level, {}, 50, 60).score, 0)
  assert.equal(gradeLevel(0, { fn: '4' }, 50, 30).score, 100)
  assert.equal(gradeLevel(1, { precision: '75' }, 50, 30).score, 75)
  assert.equal(gradeLevel(2, {}, 0, 30).score, 100)
  assert.equal(gradeLevel(3, { model: '0' }, 50, 30).score, 0)
  const partial = gradeLevel(4, { segment0: '4', segment1: '0', segment2: '0' }, 50, 30)
  assert.equal(partial.base, Math.round(300 * 80 / 185))
  assert.equal(partial.bonus, 0)
  assert.equal(gradeLevel(4, { segment0: '4', segment1: '4', segment2: '0' }, 50, 30).score, 0)
})

function seededRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

test('200 randomized scenarios are solvable, internally consistent and scored from their own data', () => {
  const seen = new Set()
  const winners = new Set()
  for (let seed = 1; seed <= 200; seed++) {
    const scenario = generateScenario(seededRandom(seed))
    seen.add(JSON.stringify(scenario.challenge.solution))
    winners.add(scenario.correctModel)
    const totals = getTotals(scenario.challenge.solution)
    assert.equal(scenario.challenge.clues[0], `${totals.total} prospects were evaluated.`)
    assert.equal(scenario.challenge.clues[1], `${totals.actualRelevant} prospects were actually relevant.`)
    assert.equal(scenario.challenge.clues[2], `${totals.predictedQualified} prospects were predicted as qualified.`)
    assert.ok(scenario.challenge.steps[0].calculation.endsWith(`= ${scenario.challenge.solution.fn}`))
    assert.equal(scenario.leads.length, 100)
    assert.equal(new Set(scenario.leads.map(lead => lead.id)).size, 100)
    assert.ok(scenario.leads.every(lead => Number.isInteger(lead.score) && lead.score >= 0 && lead.score <= 100))
    const valid = []
    for (let threshold = 0; threshold <= 100; threshold++) {
      const qualified = scenario.leads.filter(lead => lead.score >= threshold)
      const tp = qualified.filter(lead => lead.relevant).length
      if (tp >= 30 && qualified.length <= 40 && tp / qualified.length >= .8) valid.push(threshold)
    }
    assert.ok(valid.length > 0)
    assert.deepEqual(scenario.validThresholds, valid)
    const meets = scenario.models.map(model => getMetrics(model.matrix).precision >= .8 && getTotals(model.matrix).predictedQualified <= scenario.capacity)
    assert.equal(meets.filter(Boolean).length, 1)
    assert.equal(meets[scenario.correctModel], true)
    assert.deepEqual(getTotals(scenario.models[0].matrix).actualRelevant, getTotals(scenario.models[1].matrix).actualRelevant)
    assert.ok(scenario.models.every(model => Object.values(model.matrix).every(Number.isInteger)))
    let maxProfit = -Infinity
    const best = []
    for (let a = 0; a <= scenario.segments[0].available; a++) {
      for (let b = 0; b <= scenario.segments[1].available; b++) {
        for (let c = 0; c <= scenario.segments[2].available; c++) {
          const counts = [a, b, c]
          const cost = counts.reduce((sum, count, i) => sum + count * scenario.segments[i].cost, 0)
          if (cost > scenario.budget) continue
          const profit = counts.reduce((sum, count, i) => sum + count * (scenario.segments[i].probability * scenario.segments[i].revenue - scenario.segments[i].cost), 0)
          if (profit > maxProfit + 1e-8) { maxProfit = profit; best.length = 0; best.push(counts) }
          else if (Math.abs(profit - maxProfit) < 1e-8) best.push(counts)
        }
      }
    }
    assert.ok(maxProfit > 0)
    assert.ok(Math.abs(scenario.optimum.profit - maxProfit) < 1e-8)
    assert.deepEqual(scenario.optimum.allocations, best)
    const metrics = getMetrics(scenario.metricMatrix)
    const solutions = [
      Object.fromEntries(Object.entries(scenario.challenge.solution).map(([key, value]) => [key, String(value)])),
      Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key, (value * 100).toFixed(1)])),
      {}, { model: String(scenario.correctModel) },
      Object.fromEntries(best[0].map((count, i) => [`segment${i}`, String(count)])),
    ]
    solutions.forEach((inputs, level) => {
      assert.equal(gradeLevel(level, inputs, valid[0], 48, scenario).score, 780)
      assert.equal(gradeLevel(level, inputs, valid[0], 0, scenario).score, 300)
    })
    // Exploration and grading must leave the saved scenario intact for practice.
    const snapshot = JSON.stringify(scenario)
    gradeLevel(2, {}, 100, 0, scenario)
    assert.equal(JSON.stringify(scenario), snapshot)
  }
  assert.ok(seen.size > 190)
  assert.equal(winners.size, 2)
})

test('generation handles both ends of the random range and is reproducible from a seed', () => {
  for (const random of [() => 0, () => .999999]) {
    const scenario = generateScenario(random)
    assert.ok(scenario.validThresholds.length > 0)
    assert.ok(scenario.optimum.profit > 0)
  }
  assert.deepEqual(generateScenario(seededRandom(123)), generateScenario(seededRandom(123)))
  assert.notDeepEqual(generateScenario(seededRandom(123)), generateScenario(seededRandom(124)))
})

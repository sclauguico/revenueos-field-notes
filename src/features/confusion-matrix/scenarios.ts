import { getMetrics, getTotals, isCorrect, matrixKeys } from './calculations.ts'
import type { Matrix } from './calculations.ts'
import type { Challenge } from './challenges.ts'
import { challenges } from './challenges.ts'

export interface Lead { id: number; relevant: boolean; score: number }
// Fixed cohorts with deliberate overlap: 40 relevant and 60 irrelevant leads.
export const leads: Lead[] = [
  ...Array.from({ length: 32 }, (_, i) => ({ id: i + 1, relevant: true, score: 65 + i })),
  ...Array.from({ length: 8 }, (_, i) => ({ id: i + 33, relevant: true, score: 25 + i * 3 })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: i + 41, relevant: false, score: 67 + i * 4 })),
  ...Array.from({ length: 54 }, (_, i) => ({ id: i + 47, relevant: false, score: i })),
]
export function getConfusionMatrix(dataset: Lead[], threshold: number): Matrix {
  const matrix: Matrix = { tp: 0, fn: 0, fp: 0, tn: 0 }
  for (const lead of dataset) {
    const qualified = lead.score >= threshold
    if (lead.relevant) matrix[qualified ? 'tp' : 'fn']++
    else matrix[qualified ? 'fp' : 'tn']++
  }
  return matrix
}
export function thresholdObjectives(threshold: number, dataset = leads) {
  const matrix = getConfusionMatrix(dataset, threshold)
  return [matrix.tp >= 30, getTotals(matrix).predictedQualified <= 40, (getMetrics(matrix).precision ?? 0) >= .8]
}
export const validThresholds = Array.from({ length: 101 }, (_, i) => i).filter(t => thresholdObjectives(t).every(Boolean))
if (validThresholds.length === 0) throw new Error('Threshold scenario has no solution')

export const metricMatrix: Matrix = { tp: 45, fn: 35, fp: 15, tn: 105 }
export const metricNames = ['precision', 'recall', 'accuracy', 'f1'] as const
export const metricFormulas = {
  precision: 'TP / (TP + FP)', recall: 'TP / (TP + FN)',
  accuracy: '(TP + TN) / Total', f1: '2TP / (2TP + FP + FN)',
}
export const models = [
  { name: 'Model A', matrix: { tp: 72, fn: 8, fp: 48, tn: 72 } },
  { name: 'Model B', matrix: { tp: 48, fn: 32, fp: 12, tn: 108 } },
]
export const budget = 100
export const segments = [
  { name: 'High intent', probability: .3, revenue: 100, cost: 10, available: 4 },
  { name: 'Enterprise', probability: .55, revenue: 100, cost: 20, available: 4 },
  { name: 'Early interest', probability: .1, revenue: 100, cost: 5, available: 10 },
]
export function allocationValue(allocation: number[], segmentData = segments, budgetLimit = budget) {
  let cost = 0
  let revenue = 0
  const validCounts = allocation.length === segmentData.length && segmentData.every((segment, i) =>
    Number.isInteger(allocation[i]) && allocation[i] >= 0 && allocation[i] <= segment.available)
  segmentData.forEach((segment, i) => {
    cost += allocation[i] * segment.cost
    revenue += allocation[i] * segment.probability * segment.revenue
  })
  return { cost, revenue, profit: revenue - cost, valid: validCounts && cost <= budgetLimit }
}
// Exhaustive search stays small because each segment has only a few available leads.
export function findOptimalAllocations(segmentData = segments, budgetLimit = budget) {
  let profit = -Infinity
  let allocations: number[][] = []
  for (let a = 0; a <= segmentData[0].available; a++) {
    for (let b = 0; b <= segmentData[1].available; b++) {
      for (let c = 0; c <= segmentData[2].available; c++) {
        const allocation = [a, b, c]
        const value = allocationValue(allocation, segmentData, budgetLimit)
        if (!value.valid) continue
        if (value.profit > profit + 1e-8) { profit = value.profit; allocations = [allocation] }
        else if (Math.abs(value.profit - profit) < 1e-8) allocations.push(allocation)
      }
    }
  }
  return { profit, allocations }
}
export const optimum = findOptimalAllocations()
export type Inputs = Record<string, string>
export function readAllocation(inputs: Inputs) {
  return segments.map((_, i) => /^\d+$/.test(inputs[`segment${i}`] ?? '') ? Number(inputs[`segment${i}`]) : NaN)
}
export function metricCorrect(input: string, expected: number | null) {
  return expected !== null && /^\d+(\.\d+)?$/.test(input.trim()) && Math.abs(Number(input) - Number((expected * 100).toFixed(1))) < 1e-8
}
export function gradeLevel(level: number, inputs: Inputs, threshold: number, seconds: number, scenario = defaultScenario) {
  let correct = 0
  let total = 1
  let fraction = 0
  let perfect = false
  if (level === 0) {
    const challenge = scenario.challenge
    const missing = matrixKeys.filter(key => !challenge.given.includes(key))
    correct = missing.filter(key => isCorrect(inputs[key] ?? '', challenge.solution[key])).length
    total = missing.length
    fraction = correct / total
    perfect = correct === total
  } else if (level === 1) {
    const metrics = getMetrics(scenario.metricMatrix)
    correct = metricNames.filter(key => metricCorrect(inputs[key] ?? '', metrics[key])).length
    total = 4; fraction = correct / total; perfect = correct === total
  } else if (level === 2) {
    correct = thresholdObjectives(threshold, scenario.leads).filter(Boolean).length
    total = 3; fraction = correct / total; perfect = correct === total
  } else if (level === 3) {
    correct = inputs.model === String(scenario.correctModel) ? 1 : 0
    fraction = correct; perfect = correct === 1
  } else {
    const value = allocationValue(readAllocation(inputs), scenario.segments, scenario.budget)
    fraction = value.valid ? Math.max(0, Math.min(1, value.profit / scenario.optimum.profit)) : 0
    perfect = value.valid && Math.abs(value.profit - scenario.optimum.profit) < 1e-8
    correct = perfect ? 1 : 0
  }
  const base = Math.round(300 * fraction)
  const bonus = perfect ? Math.max(0, seconds) * 10 : 0
  return { correct, total, perfect, base, bonus, score: base + bonus }
}
export const levels = [
  { title: 'Reconstruct the Matrix', topic: 'Foundations', instruction: 'Recover missing whole-number counts from an incomplete AI lead qualification report.' },
  { title: 'Recover the Metrics', topic: 'Model evaluation', instruction: 'Calculate precision, recall, accuracy, and F1 from a complete matrix. Answers should be percentages with one decimal place of precision (for example, 60.0 or 50.7).' },
  { title: 'Find the Right Threshold', topic: 'Threshold simulation', instruction: 'Move the qualification threshold to satisfy all three business objectives. Each objective earns one third of the base points.' },
  { title: 'Model Showdown', topic: 'Business trade-offs', instruction: 'Compare two models and choose the one that satisfies the sales team’s business requirements.' },
  { title: 'Maximize Business Value', topic: 'Expected value', instruction: 'Allocate a limited outreach budget across three segments. Choose whole numbers of leads. Base points reflect your share of optimal expected profit; invalid allocations earn zero.' },
]

export interface Scenario {
  challenge: Challenge
  metricMatrix: Matrix
  leads: Lead[]
  validThresholds: number[]
  models: typeof models
  capacity: number
  correctModel: number
  segments: typeof segments
  budget: number
  optimum: ReturnType<typeof findOptimalAllocations>
}
export const defaultScenario: Scenario = {
  challenge: challenges[0], metricMatrix, leads, validThresholds, models,
  capacity: 65, correctModel: 1, segments, budget, optimum,
}

// Generate only when starting a new scored attempt. Injecting random makes tests repeatable.
export function generateScenario(random: () => number = Math.random): Scenario {
  const integer = (min: number, max: number) => min + Math.floor(random() * (max - min + 1))
  const solution = { tp: integer(25, 50), fn: integer(5, 20), fp: integer(8, 25), tn: integer(35, 70) }
  const totals = getTotals(solution)
  const challenge: Challenge = {
    ...challenges[0], solution,
    clues: [
      `${totals.total} prospects were evaluated.`,
      `${totals.actualRelevant} prospects were actually relevant.`,
      `${totals.predictedQualified} prospects were predicted as qualified.`,
      `${solution.tp} relevant prospects were correctly qualified.`,
    ],
    steps: [
      { title: 'Find false negatives', formula: 'FN = Actual relevant − TP', calculation: `FN = ${totals.actualRelevant} − ${solution.tp} = ${solution.fn}` },
      { title: 'Find false positives', formula: 'FP = Predicted qualified − TP', calculation: `FP = ${totals.predictedQualified} − ${solution.tp} = ${solution.fp}` },
      { title: 'Find true negatives', formula: 'TN = Actual irrelevant − FP', calculation: `TN = (${totals.total} − ${totals.actualRelevant}) − ${solution.fp} = ${solution.tn}` },
    ],
  }
  const metricMatrix = { tp: integer(30, 70), fn: integer(10, 40), fp: integer(10, 35), tn: integer(50, 100) }
  // A known feasible operating point guarantees solvability; scan all thresholds anyway.
  const cutoff = integer(55, 75)
  const captured = integer(30, 35)
  const falsePositives = integer(3, 5)
  const relevant = integer(40, 48)
  const dataset = Array.from({ length: 100 }, (_, i): Lead => {
    const actual = i < relevant
    const highScore = actual ? i < captured : i < relevant + falsePositives
    return { id: i + 1, relevant: actual, score: highScore ? integer(cutoff, 100) : integer(0, cutoff - 1) }
  })
  const valid = Array.from({ length: 101 }, (_, t) => t).filter(t => thresholdObjectives(t, dataset).every(Boolean))
  if (!valid.length) throw new Error('Generated threshold scenario has no solution')
  const actualRelevant = integer(4, 7) * 20
  const actualIrrelevant = actualRelevant * 2
  const recallModel = { tp: actualRelevant * .9, fn: actualRelevant * .1, fp: actualRelevant * .6, tn: actualIrrelevant - actualRelevant * .6 }
  const precisionModel = { tp: actualRelevant * .6, fn: actualRelevant * .4, fp: actualRelevant * .15, tn: actualIrrelevant - actualRelevant * .15 }
  const reverse = random() < .5
  const modelMatrices = reverse ? [precisionModel, recallModel] : [recallModel, precisionModel]
  const modelData = modelMatrices.map((matrix, i) => ({ name: `Model ${i === 0 ? 'A' : 'B'}`, matrix }))
  const segmentData = segments.map(segment => {
    const cost = integer(1, 4) * 5
    // Positive expected profit keeps the proportional scoring denominator above zero.
    return { ...segment, probability: integer(cost / 5 + 1, 12) * 5 / 100, cost, available: integer(3, 6) }
  })
  const budgetLimit = integer(8, 14) * 10
  return {
    challenge, metricMatrix, leads: dataset, validThresholds: valid,
    models: modelData, capacity: Math.ceil(actualRelevant * .8), correctModel: reverse ? 0 : 1,
    segments: segmentData, budget: budgetLimit, optimum: findOptimalAllocations(segmentData, budgetLimit),
  }
}

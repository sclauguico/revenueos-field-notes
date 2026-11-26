export type MatrixKey = 'tp' | 'fn' | 'fp' | 'tn'
export type Matrix = Record<MatrixKey, number>
export type Answers = Record<MatrixKey, string>
export const matrixKeys: MatrixKey[] = ['tp', 'fn', 'fp', 'tn']

export function getTotals({ tp, fn, fp, tn }: Matrix) {
  return {
    actualRelevant: tp + fn,
    actualIrrelevant: fp + tn,
    predictedQualified: tp + fp,
    predictedRejected: fn + tn,
    total: tp + fn + fp + tn,
  }
}
export function safeDivide(a: number, b: number) {
  return b === 0 ? null : a / b
}
export function getMetrics({ tp, fn, fp, tn }: Matrix) {
  return {
    precision: safeDivide(tp, tp + fp),
    recall: safeDivide(tp, tp + fn),
    accuracy: safeDivide(tp + tn, tp + fn + fp + tn),
    f1: safeDivide(2 * tp, 2 * tp + fp + fn),
  }
}
export function isCorrect(value: string, expected: number) {
  return /^\d+$/.test(value.trim()) && Number(value) === expected
}
export function gradeAnswers(answers: Answers, solution: Matrix, given: MatrixKey[], remaining: number) {
  const missing = matrixKeys.filter(key => !given.includes(key))
  const correct = missing.filter(key => isCorrect(answers[key], solution[key])).length
  const base = missing.length === 0 ? 0 : Math.round(300 * correct / missing.length)
  const bonus = correct === missing.length ? Math.max(0, remaining) * 10 : 0
  return { correct, total: missing.length, base, bonus, score: base + bonus }
}

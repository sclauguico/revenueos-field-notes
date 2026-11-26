import type { Matrix, MatrixKey } from './calculations'

export interface Challenge {
  title: string
  difficulty: string
  description: string
  clues: string[]
  solution: Matrix
  given: MatrixKey[]
  showColumnTotals: boolean
  steps: { title: string; formula: string; calculation: string }[]
}
export const challenges: Challenge[] = [
  {
    title: 'The Missing Sales Report', difficulty: 'Foundations',
    description: 'Your sales team received an incomplete AI lead qualification report. Recover the missing classification counts.',
    clues: ['100 prospects were evaluated.', '40 prospects were actually relevant.', '51 prospects were predicted as qualified.', '36 relevant prospects were correctly qualified.'],
    solution: { tp: 36, fn: 4, fp: 15, tn: 45 }, given: ['tp'], showColumnTotals: true,
    steps: [
      { title: 'Find false negatives', formula: 'FN = Actual relevant − TP', calculation: 'FN = 40 − 36 = 4' },
      { title: 'Find false positives', formula: 'FP = Predicted qualified − TP', calculation: 'FP = 51 − 36 = 15' },
      { title: 'Find true negatives', formula: 'TN = Actual irrelevant − FP', calculation: 'TN = (100 − 40) − 15 = 45' },
    ],
  },
]

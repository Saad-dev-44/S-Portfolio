/** Tool metadata, kept apart from the tools so a list of ten costs nothing to load. */
import type { ToolMeta } from './kit/Ui'

export const META = {
  capacity: {
    id: 'capacity',
    ask: 'Will it hold on launch day, and what will it cost?',
    code: 'T-01',
    name: 'Capacity Planner',
    pillar: 'Architecture',
    line: 'How many machines you need before launch day, from queueing theory instead of guesswork.',
  },
  stream: {
    id: 'stream',
    ask: 'Can the pipeline keep up at 8 p.m. on a Friday?',
    code: 'T-02',
    name: 'Stream Pipeline Designer',
    pillar: 'Architecture',
    line: 'Partitions, consumers and retention for an event pipeline, with a day of lag simulated minute by minute.',
  },
  evals: {
    id: 'evals',
    ask: 'Can someone talk our assistant into leaking data?',
    code: 'T-03',
    name: 'LLM Eval Harness',
    pillar: 'AI',
    line: 'Seven attack families against every defence stack, with confidence intervals and the bill each defence sends honest users.',
  },
  router: {
    id: 'router',
    ask: 'Why is the AI bill this high, and what can we cut?',
    code: 'T-04',
    name: 'Agent Cost Router',
    pillar: 'AI',
    line: 'Which model should answer which request. Five routing strategies priced and scored on your traffic.',
  },
  risk: {
    id: 'risk',
    ask: 'How big can this position be without ending the account?',
    code: 'T-05',
    name: 'Risk Engine',
    pillar: 'Markets',
    line: 'Position size, liquidation price and 400 simulated futures for a leveraged strategy, before the market runs them for you.',
  },
  amm: {
    id: 'amm',
    ask: 'Is providing liquidity here income or a slow leak?',
    code: 'T-06',
    name: 'AMM Liquidity Lab',
    pillar: 'Markets',
    line: 'Should you provide liquidity to this pool? Slippage, impermanent loss and fee income on one page, full range or concentrated.',
  },
  unit: {
    id: 'unit',
    ask: 'Does every new customer make us money, and when?',
    code: 'T-07',
    name: 'Unit Economics Model',
    pillar: 'Growth',
    line: 'LTV, CAC payback and 36 months of cash for a subscription business, and the one lever worth pulling first.',
  },
  experiment: {
    id: 'experiment',
    ask: 'Is this test worth running, and did it win?',
    code: 'T-08',
    name: 'Experiment Designer',
    pillar: 'Growth',
    line: 'Plan an A/B test that can actually detect something, then read the result like a Bayesian, not a gambler.',
  },
  pipeline: {
    id: 'pipeline',
    ask: 'Will we hit the number this quarter?',
    code: 'T-09',
    name: 'Pipeline Forecaster',
    pillar: 'Growth',
    line: 'Will we hit the quarter? 4,000 simulated quarters from the live pipeline, and the deals that decide it.',
  },
  offer: {
    id: 'offer',
    ask: 'Will they read it, and what will they pay?',
    code: 'T-10',
    name: 'Offer Lab',
    pillar: 'Growth',
    line: 'Score the headline, price the offer. A deterministic copy analyser and a value-equation pricing model.',
  },
} satisfies Record<string, ToolMeta>

export type ToolId = keyof typeof META
export const TOOL_IDS = Object.keys(META) as ToolId[]

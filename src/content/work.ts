/**
 * The work. Four systems, one per discipline, each running live on this site.
 * Every number here was measured on the engines in src/projects — re-run them
 * and you get the same numbers.
 */
export type ProjectId = 'simulacra' | 'genesis' | 'faultlines' | 'crowd'
export type Discipline = 'Systems architecture' | 'Applied AI' | 'Markets & risk' | 'Pricing & sales'

export interface Work {
  id: ProjectId
  n: string
  discipline: Discipline
  name: string
  /** One sentence a buyer understands. */
  claim: string
  /** What you see when you open it. */
  see: string
  /** The proof, in numbers measured on this page. */
  proof: { k: string; v: string }[]
  /** Why a business pays for this. */
  why: string
  /** Under the hood, for the engineers. */
  how: string
}

export const WORK: Work[] = [
  {
    id: 'simulacra',
    n: '01',
    discipline: 'Systems architecture',
    name: 'Simulacra',
    claim: 'I find the outage before your users do.',
    see: 'A five-node database is tested in thousands of simulated universes until one of them breaks. The failure is shrunk to a few hundred events and replayed millisecond by millisecond, then fixed and re-proven.',
    proof: [
      { k: 'Universes per second', v: '~2,500' },
      { k: 'Failure rate before the fix', v: '1 in 130' },
      { k: 'After the fix', v: '0 in 20,000' },
    ],
    why: 'A stale read is a double-spend, a lost order, a ticket nobody can reproduce. Finding it on a laptop costs minutes; finding it in production costs customers.',
    how: 'Raft (elections, log replication, check-quorum) over a seeded network that delays, reorders, drops and partitions; a linearizability check on every read; delta-debugging to shrink; ReadIndex as the fix.',
  },
  {
    id: 'genesis',
    n: '02',
    discipline: 'Applied AI',
    name: 'Genesis',
    claim: 'A language model, born in your browser.',
    see: 'A transformer starts knowing nothing and learns to write in my voice in about a minute. You watch letters find their places in its memory, see where it looks, and then talk to it.',
    proof: [
      { k: 'Parameters, trained from zero', v: '60,799' },
      { k: 'Libraries used', v: '0' },
      { k: 'Gradient check', v: 'passes' },
    ],
    why: 'Anyone can call an API. Knowing what happens inside the model is how you choose the right one, evaluate it honestly and stop paying for capacity you do not need.',
    how: 'Token and position embeddings, two pre-norm transformer blocks with causal 4-head self-attention and GELU MLPs, cross-entropy, a hand-written backward pass checked numerically, Adam — in a Web Worker.',
  },
  {
    id: 'faultlines',
    n: '03',
    discipline: 'Markets & risk',
    name: 'Fault Lines',
    claim: 'Watch a market break. Then watch my risk engine hold it.',
    see: 'An order book traded by market makers, value buyers, momentum and a crowd of leveraged longs. One big seller sets off a liquidation cascade. Rewind: same market, same seller, same second — with the risk engine on.',
    proof: [
      { k: 'Median fall without the engine', v: '−22%' },
      { k: 'Median fall with the engine', v: '−12%' },
      { k: 'Forced liquidations avoided', v: '91%' },
    ],
    why: 'Exchanges, lenders and DeFi protocols lose their users in one bad hour. The rules that stop a cascade are cheap to write and priceless on the day.',
    how: 'Aggregated limit order book with price-time matching; agents with inventory skew, liquidity withdrawal, capital limits and liquidation prices. Volatility-scaled margin, sliced liquidations, price bands and a circuit breaker.',
  },
  {
    id: 'crowd',
    n: '04',
    discipline: 'Pricing & sales',
    name: 'The Crowd',
    claim: 'Two thousand buyers walk into your pricing page.',
    see: 'Simulated buyers from three segments choose a plan or walk away, live. Add an anchor, add a decoy, then let the optimizer climb the revenue surface while the crowd re-sorts itself.',
    proof: [
      { k: 'Revenue per visitor, before', v: '$18.70' },
      { k: 'After anchor, decoy, search', v: '$25.89' },
      { k: 'Lift', v: '+38%' },
    ],
    why: 'Pricing is the fastest lever a company has and the one it tests least. This turns an argument in a meeting into a number before you change a single page.',
    how: 'Segmented willingness-to-pay, multinomial-logit choice with an outside option, asymmetric-dominance and anchoring effects, coordinate search over a plan ladder, and a revenue surface.',
  },
]

export const work = (id: ProjectId) => WORK.find((w) => w.id === id)!

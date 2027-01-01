export type Readings = {
  legend: string;
  choices: [label: string, value: string, caption: string][];
};

// Short readings drawn from each project's own portfolio entry. The complete
// account stays visible while the reader switches between parts of the figure.
export const projectReadings: Record<string, Readings> = {
  "vigil-vision-memory": {
    legend: "What does VIGIL remember?",
    choices: [
      ["Entity recall", "Vector index", "Find an entity by semantic similarity."],
      ["Scene history", "Historical graphs", "Store objects, relations and motion events, with stochastic eviction."],
    ],
  },
  "vamp-tutor": {
    legend: "Which cards should match a die trigger?",
    choices: [
      ["With “dies”", "Keyword match", "“when this creature dies”"],
      ["Without “dies”", "Same mechanic", "“when this creature is put into the graveyard from the battlefield”"],
    ],
  },
  "unsloth-challenge": {
    legend: "Explore the fine-tuning puzzles",
    choices: [
      ["Kernels", "Triton", "Writing kernels for LLM fine-tuning."],
      ["Training", "Distributed training", "Splitting training work across devices."],
      ["Memory", "Memory efficiency", "Reducing the memory needed for fine-tuning."],
    ],
  },
  "tea-the-gathering": {
    legend: "Behind Tea the Gathering",
    choices: [
      ["On the site", "Tea experiences & products", "The brief: simple, warm, modern and a little zen."],
      ["In the kitchen", "An extra pair of hands", "“Sometimes I also help out in the kitchen.”"],
    ],
  },
  backsim: {
    legend: "What can a backtest model?",
    choices: [
      ["Execution price", "Slippage", "A trade can fill at a different price than expected."],
      ["Order size", "Partial fills", "Only part of an order may execute."],
      ["Collateral", "Margin calls", "A position may require additional collateral."],
    ],
  },
  "edh-battle-bot": {
    legend: "What does the pod track?",
    choices: [
      ["Game results", "Wins & losses", "Record Commander games in Telegram instead of coordinating a spreadsheet."],
      ["Win rates", "Leaderboards", "Compare the weekly standings with the all-time leaderboard."],
    ],
  },
  "airdrops-as-a-service": {
    legend: "See the campaign from each side",
    choices: [
      ["Protocol", "On-chain activity", "Target the users a protocol wants to reach."],
      ["Participant", "Eligibility & rewards", "Check whether you qualify for an airdrop and monitor rewards."],
    ],
  },
  "under-the-rock-news": {
    legend: "From RSS to a personal news feed",
    choices: [
      ["Collect", "RSS feeds", "BBC, CNA, MIT Tech Review and Bloomberg were among the sources."],
      ["Summarise", "BART", "Condense each article into a summary."],
      ["Filter", "GPT-4", "Score each story on actionability, long-term impact and uniqueness."],
    ],
  },
  "backtesting-passive-crypto-strategies": {
    legend: "Inspect the backtest",
    choices: [
      ["Token universe", "2000+ tokens", "A decade from Bitcoin’s launch, including tokens that went to zero."],
      ["Execution", "Liquidity filters", "The backtest also modelled slippage and position limits."],
      ["Result", "Equal-weight buy-and-hold", "It beat every strategy tested except holding BTC and ETH."],
    ],
  },
  "ethtokyo-2023": {
    legend: "Inside the resolver dashboard",
    choices: [
      ["Profit", "USD per transaction", "Measure profit for each resolver transaction."],
      ["Trading volume", "Intermediate swaps", "Remove double-counting to recover true trading volume."],
      ["Costs", "Gas", "Break down internal transactions and gas costs."],
    ],
  },
  "algo-trading-earnings-calls": {
    legend: "Inside the earnings trade",
    choices: [
      ["Prediction target", "Earnings surprises", "The difference between expected and reported earnings."],
      ["Prediction method", "Model ensemble", "Combine predictions from multiple models."],
    ],
  },
  "degen-crypto-jobs": {
    legend: "How big was the job board’s audience?",
    choices: [
      ["Telegram", "15k subscribers", "Distribution was one of the biggest challenges for the job board."],
      ["Website", "10k monthly visitors", "Usage analytics guided new features alongside search optimisation."],
    ],
  },
  "dreambooth-optimization": {
    legend: "Compare training requirements",
    choices: [
      ["Off the shelf", "24GB VRAM", "Training required rented 3090 instances."],
      ["Optimised", "12GB VRAM", "Training fit on 3080s, with a 35% cost reduction."],
    ],
  },
  marinachain: {
    legend: "What went into the estimate?",
    choices: [
      ["Satellite data", "AIS tracks", "Track vessel movements without relying on self-reported emissions."],
      ["Vessel specifications", "Engine type & capacity", "Combine the specification sheet with the vessel’s tracks to estimate CO₂ output."],
    ],
  },
  mindpointeye: {
    legend: "Compare the results",
    choices: [
      ["Object detection", "0.5 → 0.85 mAP", "YOLOX tiny performance across multiple datasets."],
      ["Dataset curation", "3–5× larger", "More diverse datasets after pruning near-duplicates and automating annotation."],
    ],
  },
  "post-quantum-cryptography": {
    legend: "What did the A*STAR internship cover?",
    choices: [
      ["Research focus", "FHE & MPC", "Applying fully homomorphic encryption and multiparty computation to deep learning."],
      ["Benchmarking", "SCALE-MAMBA", "One of the frameworks tested on deep learning tasks."],
    ],
  },
  "optoacoustic-mode-solver-for-lasers": {
    legend: "What limited the laser’s power?",
    choices: [
      ["Power loss", "Brillouin scattering", "Light scattered back along the fibre limits the power it can carry."],
      ["Fibre design", "Finite element solver", "Predict the scattering threshold for a given fibre geometry."],
    ],
  },
};

import { env } from "./env.js";

// Approximate per-1M-token USD pricing (input / output)
const LLM_RATES_PER_1M = {
  gemini: {
    default: { in: 0.1, out: 0.4 },
    "gemini-3.1-flash-lite": { in: 0.1, out: 0.4 },
    "gemini-2.5-flash": { in: 0.15, out: 0.6 },
    "gemini-2.5-pro": { in: 1.25, out: 10.0 },
  },
  groq: {
    default: { in: 0.15, out: 0.6 },
    "openai/gpt-oss-20b": { in: 0.1, out: 0.3 },
    "llama-3.3-70b-versatile": { in: 0.59, out: 0.79 },
  },
};

export function estimateTokens(textOrLength) {
  const chars =
    typeof textOrLength === "number"
      ? textOrLength
      : String(textOrLength || "").length;
  return Math.max(0, Math.ceil(chars / 4));
}

export function getLlmRates(provider = env.LLM_PROVIDER, model = "") {
  const providerRates = LLM_RATES_PER_1M[provider] || LLM_RATES_PER_1M.gemini;
  return providerRates[model] || providerRates.default;
}

export function calculateUsageCost({
  provider = env.LLM_PROVIDER,
  model = "",
  tokensIn = 0,
  tokensOut = 0,
  sandboxSeconds = 0,
}) {
  const rates = getLlmRates(provider, model);
  const llmCostUsd =
    (Math.max(0, tokensIn) / 1_000_000) * rates.in +
    (Math.max(0, tokensOut) / 1_000_000) * rates.out;
  const e2bCostUsd = Math.max(0, sandboxSeconds) * env.E2B_COST_PER_SECOND_USD;
  const rawCostUsd = llmCostUsd + e2bCostUsd;
  const profitUsd = rawCostUsd * env.SNAPBUILD_PROFIT_MARGIN;
  const totalCostUsd = rawCostUsd + profitUsd;
  const creditsCharged = Math.max(
    1,
    Math.ceil(totalCostUsd / env.CREDIT_VALUE_USD)
  );

  return {
    llmCostUsd: Number(llmCostUsd.toFixed(6)),
    e2bCostUsd: Number(e2bCostUsd.toFixed(6)),
    profitUsd: Number(profitUsd.toFixed(6)),
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    creditsCharged,
  };
}


import { query } from "../pool.js";

export async function getUserCredits(userId) {
  const { rows } = await query(
    `SELECT credits_balance, credits_used
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );
  return rows[0] || { credits_balance: 0, credits_used: 0 };
}

export async function chargeUserCredits({
  userId,
  projectId,
  provider,
  model,
  tokensIn,
  tokensOut,
  sandboxSeconds,
  llmCostUsd,
  e2bCostUsd,
  profitUsd,
  totalCostUsd,
  creditsCharged,
}) {
  const updated = await query(
    `UPDATE users
     SET credits_balance = GREATEST(0, credits_balance - $2),
         credits_used = credits_used + $2
     WHERE id = $1
     RETURNING credits_balance, credits_used`,
    [userId, creditsCharged]
  );

  await query(
    `INSERT INTO usage_logs (
       user_id, project_id, provider, model,
       llm_tokens_in, llm_tokens_out, sandbox_seconds,
       llm_cost_usd, e2b_cost_usd, profit_usd, total_cost_usd, credits_charged
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      userId,
      projectId,
      provider,
      model,
      Math.round(tokensIn || 0),
      Math.round(tokensOut || 0),
      Number((sandboxSeconds || 0).toFixed(2)),
      llmCostUsd,
      e2bCostUsd,
      profitUsd,
      totalCostUsd,
      creditsCharged,
    ]
  );

  return updated.rows[0] || { credits_balance: 0, credits_used: 0 };
}

export async function getRecentUsageByUser(userId, limit = 20) {
  const { rows } = await query(
    `SELECT id, project_id, provider, model,
            llm_tokens_in, llm_tokens_out, sandbox_seconds,
            llm_cost_usd, e2b_cost_usd, profit_usd, total_cost_usd,
            credits_charged, created_at
     FROM usage_logs
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [userId, Math.min(100, Math.max(1, limit))]
  );
  return rows;
}


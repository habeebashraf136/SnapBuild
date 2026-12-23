import { query } from "../pool.js";

export async function listProjectsByUser(userId) {
  const { rows } = await query(
    `SELECT id, user_id, title, initial_prompt, active_sandbox_id,
            deploy_url, deployed_at,
            context_summary, summarized_until, created_at, updated_at
     FROM projects
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [userId]
  );
  return rows;
}

export async function findProjectById(projectId) {
  const { rows } = await query(
    `SELECT id, user_id, title, initial_prompt, active_sandbox_id,
            deploy_url, deployed_at,
            context_summary, summarized_until, created_at, updated_at
     FROM projects
     WHERE id = $1
     LIMIT 1`,
    [projectId]
  );
  return rows[0] || null;
}

export async function createProject({ userId, title, initialPrompt }) {
  const { rows } = await query(
    `INSERT INTO projects (user_id, title, initial_prompt)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, title, initial_prompt, active_sandbox_id,
               deploy_url, deployed_at,
               context_summary, summarized_until, created_at, updated_at`,
    [userId, title, initialPrompt]
  );
  return rows[0];
}

export async function updateProjectSandbox(projectId, sandboxId) {
  const { rows } = await query(
    `UPDATE projects
     SET active_sandbox_id = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, user_id, title, initial_prompt, active_sandbox_id,
               deploy_url, deployed_at,
               context_summary, summarized_until, created_at, updated_at`,
    [projectId, sandboxId]
  );
  return rows[0] || null;
}

export async function updateProjectDeploy(projectId, deployUrl) {
  const { rows } = await query(
    `UPDATE projects
     SET deploy_url = $2, deployed_at = NOW(), updated_at = NOW()
     WHERE id = $1
     RETURNING id, user_id, title, initial_prompt, active_sandbox_id,
               deploy_url, deployed_at,
               context_summary, summarized_until, created_at, updated_at`,
    [projectId, deployUrl]
  );
  return rows[0] || null;
}

export async function touchProjectUpdatedAt(projectId) {
  await query(
    `UPDATE projects
     SET updated_at = NOW()
     WHERE id = $1`,
    [projectId]
  );
}

export async function updateProjectSummary(
  projectId,
  { contextSummary, summarizedUntil }
) {
  const { rows } = await query(
    `UPDATE projects
     SET context_summary = $2,
         summarized_until = $3,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, context_summary, summarized_until`,
    [projectId, contextSummary, summarizedUntil]
  );
  return rows[0] || null;
}

export async function updateProjectTitle(projectId, title) {
  const { rows } = await query(
    `UPDATE projects
     SET title = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, user_id, title, initial_prompt, active_sandbox_id,
               context_summary, summarized_until, created_at, updated_at`,
    [projectId, title]
  );
  return rows[0] || null;
}

export async function deleteProject(projectId) {
  const { rowCount } = await query(
    `DELETE FROM projects
     WHERE id = $1`,
    [projectId]
  );
  return rowCount > 0;
}


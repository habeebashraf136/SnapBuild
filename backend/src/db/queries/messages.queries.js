import { query } from "../pool.js";

export async function insertMessage({ projectId, role, type, content }) {
  const { rows } = await query(
    `INSERT INTO messages (project_id, role, type, content)
     VALUES ($1, $2, $3, $4::jsonb)
     RETURNING id, project_id, role, type, content, created_at`,
    [projectId, role, type, JSON.stringify(content)]
  );
  return rows[0];
}

export async function getMessagesByProject(projectId) {
  const { rows } = await query(
    `SELECT id, project_id, role, type, content, created_at
     FROM messages
     WHERE project_id = $1
     ORDER BY created_at ASC`,
    [projectId]
  );
  return rows;
}

export async function getMessagesAfter(projectId, afterTimestamp) {
  if (!afterTimestamp) {
    return getMessagesByProject(projectId);
  }

  const { rows } = await query(
    `SELECT id, project_id, role, type, content, created_at
     FROM messages
     WHERE project_id = $1 AND created_at > $2
     ORDER BY created_at ASC`,
    [projectId, afterTimestamp]
  );
  return rows;
}


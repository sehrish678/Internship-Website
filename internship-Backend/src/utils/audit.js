'use strict';
// `db` is the pool wrapper or a transaction client; passing the client keeps the log in the same transaction.
async function writeAudit(db, { actorId, action, entityType, entityId, metadata, ip }) {
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actorId || null, action, entityType || null, entityId || null, JSON.stringify(metadata || {}), ip || null]
  );
}

module.exports = { writeAudit };

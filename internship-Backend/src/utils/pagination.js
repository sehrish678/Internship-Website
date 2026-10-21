'use strict';

// Rows must include a `total` column produced by COUNT(*) OVER().
function toPage(rows, { page, limit }, mapRow) {
  const total = rows.length ? Number(rows[0].total) : 0;
  const items = rows.map((row) => {
    const { total: _total, ...rest } = row;
    return mapRow ? mapRow(rest) : rest;
  });
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

const offsetOf = ({ page, limit }) => (page - 1) * limit;
const likePattern = (s) => `%${String(s).replace(/[\\%_]/g, '\\$&')}%`;

module.exports = { toPage, offsetOf, likePattern };

// Reads ?page= and ?limit= safely. limit is capped at 100.
function parsePagination(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

// Query-string values can be arrays or objects; only accept plain strings.
function queryString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { parsePagination, queryString, escapeRegex };

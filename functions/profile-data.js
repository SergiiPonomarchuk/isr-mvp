'use strict';

// A profile can contain both a status row and one or more current roles.
function jobRows(post) {
  if (!Array.isArray(post)) return [];
  return post.filter(row => typeof row?.job === 'string' && row.job.trim()
    && !/^(child|toddler|student|retired|unemployed)$/i.test(row.job.trim()));
}

function relationType(value) {
  if (typeof value !== 'string') return value;
  const match = /^(mother|father|brother|sister|son|daughter)[\s_\u2010-\u2015-]*in[\s_\u2010-\u2015-]*l[ao]w$/i.exec(value.trim());
  return match ? match[1].toLowerCase() + '-in-law' : value;
}

function relations(rows) {
  return (rows || []).map(row => typeof row?.type === 'string'
    ? {...row, type: relationType(row.type)} : row);
}

module.exports = {jobRows, relationType, relations};

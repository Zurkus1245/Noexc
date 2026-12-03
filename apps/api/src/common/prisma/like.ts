// LIKE treats % and _ as wildcards: a query "%" must match a literal percent sign, not every row.
export const escapeLike = (term: string): string => term.replace(/[\\%_]/g, '\\$&');

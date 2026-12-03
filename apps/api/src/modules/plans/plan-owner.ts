// The owner of a plan version, a calendar entry or a workout log: a coach link, or the client without one (ADR 0014).
export type PlanOwner = { linkId: string } | { clientId: string };

// Own rows are filtered by both columns: an undefined linkId would drop the filter and reach every link's rows.
export const ownerWhere = (owner: PlanOwner) =>
  'linkId' in owner ? { linkId: owner.linkId } : { linkId: null, clientId: owner.clientId };

// One key per owner for maps built from query results; a link and a client id never collide.
export const ownerKey = (owner: PlanOwner): string => ('linkId' in owner ? `link:${owner.linkId}` : `client:${owner.clientId}`);

// The owner a stored row belongs to: its link when it has one, otherwise its client (CHECK in the migration).
export function ownerOf(row: { linkId: string | null; clientId: string | null }): PlanOwner {
  if (row.linkId !== null) return { linkId: row.linkId };
  if (row.clientId === null) throw new Error('a row without a link must name its client');
  return { clientId: row.clientId };
}

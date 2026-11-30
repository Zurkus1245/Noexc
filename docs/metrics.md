# Activation metrics

Source: table `ProductEvent` (ADR 0010). Rows hold ids, an event type and a timestamp only. Run the query with a read-only DB role.

| Type | Written when | userId | linkId |
|---|---|---|---|
| `invite_created` | coach creates an invite | coach | — |
| `invite_redeemed` | client redeems an invite; all mandatory consents are granted in the same request (BR-CONSENT-005) | client | new link |
| `first_set_logged` | first set on the link | client | link |
| `first_workout_completed` | first completed workout on the link | client | link |

A per-link event is written at most once (unique `(linkId, type)`). When an account is deleted, its events are deleted with it.

## Funnel by redemption week

```sql
SELECT date_trunc('week', r."occurredAt") AS week,
       count(*)                            AS redeemed,
       count(s."linkId")                   AS first_set,
       count(c."linkId")                   AS first_completed,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY s."occurredAt" - r."occurredAt") AS median_to_first_set
FROM "ProductEvent" r
LEFT JOIN "ProductEvent" s ON s."linkId" = r."linkId" AND s.type = 'first_set_logged'
LEFT JOIN "ProductEvent" c ON c."linkId" = r."linkId" AND c.type = 'first_workout_completed'
WHERE r.type = 'invite_redeemed'
GROUP BY 1
ORDER BY 1;
```

## Invites created vs redeemed

```sql
SELECT date_trunc('week', "occurredAt") AS week,
       count(*) FILTER (WHERE type = 'invite_created')  AS created,
       count(*) FILTER (WHERE type = 'invite_redeemed') AS redeemed
FROM "ProductEvent"
GROUP BY 1
ORDER BY 1;
```

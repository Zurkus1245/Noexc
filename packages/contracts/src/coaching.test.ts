import { describe, expect, it } from 'vitest';
import {
  CoachClientDetailSchema,
  CoachClientsQuerySchema,
  ClientFlagSchema,
  ClientLinksPageSchema,
  CoachClientSchema,
  SetClientFlagRequestSchema,
} from './coaching';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const OTHER_ID = '223e4567-e89b-42d3-a456-426614174000';
const CREATED_AT = '2026-11-01T10:00:00.000Z';

const link = {
  id: ID,
  coachId: OTHER_ID,
  clientId: ID,
  status: 'active',
  createdAt: CREATED_AT,
  endedAt: null,
  endedBy: null,
};

const clientLink = {
  id: ID,
  coachId: OTHER_ID,
  coachDisplayName: 'Coach',
  coachSpecializations: ['strength'],
  status: 'paused',
  createdAt: CREATED_AT,
};

describe('CoachClientDetailSchema', () => {
  it('accepts the link with the client profile', () => {
    const parsed = CoachClientDetailSchema.parse({
      link,
      client: { id: ID, displayName: 'Ada', timezone: 'Europe/Berlin' },
      flag: null,
    });

    expect(parsed.client.timezone).toBe('Europe/Berlin');
    expect(CoachClientSchema.parse(parsed.link)).toEqual(link);
  });

  it('rejects a client profile with an invalid timezone', () => {
    expect(
      CoachClientDetailSchema.safeParse({
        link,
        client: { id: ID, displayName: 'Ada', timezone: 'Mars/Olympus' },
      }).success,
    ).toBe(false);
  });
});

describe('ClientLinksPageSchema', () => {
  it('accepts a page of links with the coach display name and a next cursor', () => {
    expect(ClientLinksPageSchema.parse({ items: [clientLink], nextCursor: 'abc' })).toEqual({
      items: [clientLink],
      nextCursor: 'abc',
    });
  });

  it('accepts an empty last page', () => {
    expect(ClientLinksPageSchema.parse({ items: [], nextCursor: null })).toEqual({ items: [], nextCursor: null });
  });

  it('rejects the bare array shape', () => {
    expect(ClientLinksPageSchema.safeParse([clientLink]).success).toBe(false);
  });

  it('rejects the bare link shape without a coach display name', () => {
    expect(ClientLinksPageSchema.safeParse({ items: [link], nextCursor: null }).success).toBe(false);
  });

  it('maps an unknown status to unknown instead of failing', () => {
    const { items } = ClientLinksPageSchema.parse({
      items: [{ ...clientLink, status: 'archived' }],
      nextCursor: null,
    });

    expect(items[0]?.status).toBe('unknown');
  });
});

describe('client flag and coach client filters', () => {
  it('trims the flag and refuses an empty or over-long one', () => {
    expect(ClientFlagSchema.parse('  Колено  ')).toBe('Колено');
    expect(ClientFlagSchema.safeParse('   ').success).toBe(false);
    expect(ClientFlagSchema.safeParse('я'.repeat(81)).success).toBe(false);
  });

  it('accepts a null flag to clear it and rejects a missing text key', () => {
    expect(SetClientFlagRequestSchema.parse({ text: null })).toEqual({ text: null });
    expect(SetClientFlagRequestSchema.safeParse({}).success).toBe(false);
  });

  it('parses the list filters and rejects unknown statuses and empty searches', () => {
    expect(CoachClientsQuerySchema.parse({ status: 'paused', q: ' Анна ' })).toMatchObject({ status: 'paused', q: 'Анна' });
    expect(CoachClientsQuerySchema.safeParse({ status: 'ended' }).success).toBe(false);
    expect(CoachClientsQuerySchema.safeParse({ q: '   ' }).success).toBe(false);
    expect(CoachClientsQuerySchema.parse({})).toMatchObject({ limit: 20 });
  });

  it('keeps the coach detail flag nullable', () => {
    const detail = { link, client: { id: ID, displayName: 'Ada', timezone: 'Europe/Berlin' }, flag: null };
    expect(CoachClientDetailSchema.parse(detail).flag).toBeNull();
  });
});

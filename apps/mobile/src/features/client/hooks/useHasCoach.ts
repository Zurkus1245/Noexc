import { useMyLinks } from './useClientActions';

// A client has a coach while any of their links is not ended. Same rule as the profile badge; undefined until loaded.
export function useHasCoach(): boolean | undefined {
  const links = useMyLinks();
  if (links.data === undefined) return undefined;
  return links.data.pages.some((page) => page.items.some((link) => link.status !== 'ended'));
}

/**
 * Opens the site search from anywhere: a header button, the FAQ page's
 * search field, a keyboard shortcut. The search dialog (SearchHost, one per
 * layout) listens for this event, so a trigger needs no shared React state
 * and costs nothing until the search is first opened.
 */

export const OPEN_SEARCH_EVENT = "cd:open-search";

export type OpenSearchDetail = { query?: string; filter?: string };

export function openSearch(detail: OpenSearchDetail = {}): void {
  window.dispatchEvent(new CustomEvent<OpenSearchDetail>(OPEN_SEARCH_EVENT, { detail }));
}

/** Starts downloading the search before it is needed (hover, focus). */
export function warmSearch(): void {
  void import("@/components/search/search-dialog");
}

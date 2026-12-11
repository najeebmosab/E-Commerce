/**
 * One entry of a navigation. The shells list only pages that exist. An entry without a link is a
 * button: it opens something (such as "More"), and the component reports it as picked.
 */
export interface NavItem {
  id: string;
  /** Translation key. */
  label: string;
  /** Bootstrap Icons class. */
  icon: string;
  link?: string;
  /** Current only on exactly this address, not on the pages under it. */
  exact?: boolean;
  /** A count shown on the icon, such as the items in a cart. */
  badge?: number;
}

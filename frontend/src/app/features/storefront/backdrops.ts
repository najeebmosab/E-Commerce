import { Backdrop } from '../../shared/ui/display/product-stage';

const BACKDROPS: readonly Backdrop[] = ['sun', 'sky', 'sage', 'rose', 'stone'];

/** The same wall colour for the same product or category, wherever it appears. */
export function backdropOf(id: number): Backdrop {
  return BACKDROPS[id % BACKDROPS.length];
}

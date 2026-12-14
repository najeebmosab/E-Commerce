/** Uploaded pictures are also served narrower, on request (`?w=`). Other addresses are left as they are. */
const MEDIA = '/api/v1/media/';

/** The widths the server offers (`ImageLimits.ServedWidths`). */
const WIDTHS = [320, 480, 800] as const;

export const smallPicture = (url: string): string =>
  url.startsWith(MEDIA) ? `${url}?w=${WIDTHS[0]}` : url;

/**
 * What the browser may choose from, or nothing for a picture that is not an upload. `width` is that of the
 * stored picture; without it only the narrow copies are offered, for a tile that never needs more.
 */
export function pictureSet(url: string, width: number | null): string | null {
  if (!url.startsWith(MEDIA)) {
    return null;
  }
  const copies = WIDTHS.filter((w) => width === null || w < width).map(
    (w) => `${url}?w=${w} ${w}w`,
  );
  return [...copies, ...(width === null ? [] : [`${url} ${width}w`])].join(', ');
}

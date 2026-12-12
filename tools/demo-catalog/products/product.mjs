/**
 * One product: where it belongs, what it looks like, who makes it, its colours, starting price in ILS, size set,
 * then [name, description] in English, Arabic and Hebrew. `extra` changes how it is drawn.
 */
export const product = (sub, shape, brand, colours, price, sizes, en, ar, he, extra = {}) => ({
  sub, shape, brand, colours: colours.split(' '), price, sizes,
  name: { en: en[0], ar: ar[0], he: he[0] },
  description: { en: en[1], ar: ar[1], he: he[1] },
  ...extra,
});

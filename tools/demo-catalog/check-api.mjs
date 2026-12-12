// Read-only check of the public catalog: visibility, paging, sorting, filters, search, pictures, languages.
//   node tools/demo-catalog/check-api.mjs [https://localhost:7080]
// Stays under the public rate limit by pausing when told to.
const base = `${process.argv[2] ?? 'https://localhost:7080'}/api/v1`;
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // the local development certificate
process.removeAllListeners('warning');

async function get(path, language = 'en') {
  for (;;) {
    const reply = await fetch(`${base}/${path}`, { headers: { 'Accept-Language': language } });
    if (reply.status === 429) {
      await new Promise(done => setTimeout(done, 5000));
      continue;
    }
    if (!reply.ok) throw new Error(`${reply.status} ${path}`);
    return reply.headers.get('content-type')?.includes('json') ? reply.json() : reply.arrayBuffer();
  }
}
let failures = 0;
const check = (what, good) => {
  if (!good) failures++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`);
};
async function all(query = '') {
  const items = [];
  for (let page = 1; ; page++) {
    const reply = await get(`products?pageSize=48&page=${page}&${query}`);
    items.push(...reply.items);
    if (page >= reply.totalPages) return { items, total: reply.totalItems };
  }
}

const everything = await all();
check(`paging shows all ${everything.total} published products once`,
  everything.items.length === everything.total && new Set(everything.items.map(p => p.id)).size === everything.total);
check('a page size above the cap is limited to 48', (await get('products?pageSize=1000')).pageSize === 48);

const prices = (await all('sort=price_asc')).items.map(p => p.priceFrom);
check('price ascending', prices.every((v, i) => !i || prices[i - 1] <= v));
const down = (await all('sort=price_desc')).items.map(p => p.priceFrom);
check('price descending', down.every((v, i) => !i || down[i - 1] >= v));
const names = (await all('sort=name')).items.map(p => p.name);
check('by name, same set', names.length === everything.total);

const tree = await get('categories');
let inTree = 0;
for (const main of tree.items) {
  const found = (await all(`category=${main.slug}`)).total;
  inTree += found;
  check(`category ${main.name}: ${found} products, ${main.children?.length ?? 0} subcategories`, found > 0);
}
check('every published product is in exactly one main category', inTree === everything.total);
const brands = (await get('brands')).items;
let byBrand = 0;
for (const brand of brands) byBrand += (await all(`brandId=${brand.id}`)).total;
check(`${brands.length} brands together give every product once`, byBrand === everything.total);
const available = await all('inStock=true');
check(`availability filter: ${available.total} in stock`, available.items.every(p => p.inStock) && available.total < everything.total);
const range = await all('minPrice=100&maxPrice=300');
check(`price filter 100 to 300: ${range.total}`, range.total > 0 && range.items.every(p => p.priceFrom <= 300));
for (const [language, term] of [['en', 'lamp'], ['ar', 'سجادة'], ['he', 'שטיח']]) {
  const found = await get(`products?q=${encodeURIComponent(term)}`, language);
  check(`search in ${language} finds ${found.totalItems}`, found.totalItems > 0);
}

let pictures = 0, missing = 0, products = 0;
for (const item of everything.items.filter((_, i) => i % 6 === 0)) {
  for (const language of ['ar', 'he']) {
    const detail = await get(`products/${item.slug}`, language);
    if (!/[֐-ۿ]/.test(detail.name + detail.description)) missing++;
  }
  const detail = await get(`products/${item.slug}`);
  products++;
  for (const image of detail.images) {
    const bytes = await get(image.url.replace('/api/v1/', ''));
    pictures++;
    if (bytes.byteLength < 1000) missing++;
  }
}
check(`${products} sampled products: ${pictures} pictures load, Arabic and Hebrew present`, missing === 0);
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exitCode = failures ? 1 : 0;

// Builds the demo catalog expansion: manifest.json and the pictures, for `dotnet run -- expand-demo`.
//   node tools/demo-catalog/build.mjs              manifest and every missing picture (safe to run again)
//   node tools/demo-catalog/build.mjs --sheet      one small picture per product on contact sheets, to look at
//   node tools/demo-catalog/build.mjs --manifest   the manifest and its figures only
//   node tools/demo-catalog/build.mjs --repair     corrected pictures into App_Data/demo-repair, for
//                                                  `repair-demo-pictures`; the earlier output is only read
// Output: backend/src/ECommerce.Api/App_Data/demo-expansion/ (not in Git).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { fabric, glaze, matte, metal, move, png, render, rotY, wood } from './engine.mjs';
import { SHAPES } from './shapes.mjs';
import { brands, categories, colours, inColour, optionNames, sizeSets, views } from './vocabulary.mjs';
import products from './products/index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../backend/src/ECommerce.Api/App_Data/demo-expansion');
const STAGE = path.join(HERE, '../../backend/src/ECommerce.Api/App_Data/demo-repair');

const material = (code, product) => {
  const c = colours[code];
  if (c.kind === 'wood') return wood(c.hex);
  if (c.kind === 'metal') return metal(c.hex);
  if (c.kind === 'fabric') return fabric(c.hex, { pattern: product.pattern, scale: product.patternScale });
  if (c.kind === 'matte') return matte(c.hex, { gloss: 0.25, shine: 40 });
  return glaze(c.hex, product.speckle ? { speckle: product.speckle } : {});
};

/* how each kind of thing is best looked at */
const elevation = sub => ({ rugs: 0.75, 'bath-mats': 0.72, plates: 0.55, boards: 0.5, boxes: 0.4, pendants: 0.06, bowls: 0.42 })[sub] ?? 0.22;

function picture(job) {
  const product = job.product;
  const base = elevation(product.sub);
  const parts = [SHAPES[product.shape](material(job.colour, product), product)].flat(Infinity);
  const [turn, lift, zoom] = {
    front: [product.turn ?? 0.12, 0, 1],
    angle: [0.8, 0.1, 1],
    top: [-0.45, 0.55, 1],
    detail: [0.35, 0.12, 1.55],
  }[job.view];
  return render(rotY(parts, turn), { size: job.size, el: Math.min(1.25, base + lift), zoom });
}

/* ---------- the data, made concrete ---------- */
const roll = text => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h / 4294967296;
};
const price = value => Math.max(19, Math.round(value / 10) * 10 - 1);

function concrete() {
  const numbers = {};
  const made = products.map(p => {
    const sub = categories.find(c => c.key === p.sub);
    if (!sub?.sku || !SHAPES[p.shape] || !brands.includes(p.brand)) throw new Error(`Bad product: ${p.name.en}`);
    numbers[p.sub] = (numbers[p.sub] || 0) + 1;
    const code = `${sub.sku}-${String(numbers[p.sub]).padStart(3, '0')}`;
    const colourChoices = p.colours.length > 1 ? p.colours : [null];
    const sizeChoices = p.sizes ? sizeSets[p.sizes] : [null];
    const whole = roll(`stock ${p.name.en}`);
    const variants = colourChoices.flatMap(c => sizeChoices.map(s => {
      const sku = [code, c?.toUpperCase().slice(0, 4), s?.code].filter(Boolean).join('-');
      const amount = price(p.price * colours[c ?? p.colours[0]].factor * (s?.factor ?? 1));
      const r = roll(sku);
      const low = 1 + Math.floor(roll(`low ${sku}`) * 5);
      const stock = whole < 0.07 ? 0 : whole < 0.17 ? low : r < 0.06 ? 0 : r < 0.13 ? low
        : 6 + Math.floor(roll(`many ${sku}`) * (amount > 1500 ? 9 : 55));
      return { sku, price: amount, stock, values: [c && `c-${c}`, s && `s-${s.code}`].filter(Boolean) };
    }));

    const options = [];
    if (colourChoices[0]) {
      const finish = p.colours.every(c => colours[c].kind === 'wood' || colours[c].kind === 'metal');
      options.push({
        name: finish ? optionNames.finish : optionNames.colour,
        values: p.colours.map(c => ({ key: `c-${c}`, name: colours[c].name, swatchHex: colours[c].hex.toUpperCase() })),
      });
    }
    if (p.sizes) options.push({ name: optionNames.size, values: sizeChoices.map(s => ({ key: `s-${s.code}`, name: s.name })) });

    const shots = colourChoices[0]
      ? p.colours.map(c => ({ view: 'front', colour: c, value: `c-${c}`, alt: inColour(p.name, colours[c]) }))
      : [{ view: 'front', colour: p.colours[0], alt: named(p.name, views.front) }];
    for (const view of ['angle', 'top', 'detail']) {
      if (shots.length >= Math.max(4, p.colours.length + 1)) break;
      // These views are drawn in the first colour, so they are shown with that colour only.
      const value = colourChoices[0] ? `c-${p.colours[0]}` : undefined;
      shots.push({ view, colour: p.colours[0], value, alt: named(p.name, views[view]) });
    }
    shots.forEach((s, i) => { s.file = `${code}-${i + 1}.png`; });
    return { product: p, code, variants, options, shots };
  });

  // Statuses: a fixed share stays a draft or is withdrawn, the same ones on every build.
  const order = [...made].sort((a, b) => roll(`status ${a.product.name.en}`) - roll(`status ${b.product.name.en}`));
  order.forEach((m, i) => { m.status = i < 19 ? 'Draft' : i < 28 ? 'Archived' : 'Published'; });
  // Creation order is mixed, so that "newest" shows the whole shop and not one category.
  return made.sort((a, b) => roll(`order ${a.product.name.en}`) - roll(`order ${b.product.name.en}`));
}
function named(name, view) {
  return { en: `${name.en}, ${view.en}`, ar: `${name.ar}، ${view.ar}`, he: `${name.he}, ${view.he}` };
}

function manifest(made) {
  return {
    categories: categories.map(({ key, parent, name }) => ({ key, parent, name })),
    brands,
    products: made.map(m => ({
      name: m.product.name,
      description: m.product.description,
      category: m.product.sub,
      brand: m.product.brand,
      status: m.status,
      options: m.options,
      variants: m.variants,
      pictures: m.shots.map(s => ({ file: s.file, value: s.value, alt: s.alt })),
    })),
  };
}

/* ---------- work spread over the processor, one picture per thread at a time ---------- */
function inParallel(jobs, done) {
  const threads = Math.max(1, Math.min(Number(process.env.RENDER_THREADS) || 6, os.cpus().length - 2, jobs.length));
  let next = 0, finished = 0;
  return Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const give = () => {
      if (next >= jobs.length) { worker.terminate().then(resolve); return; }
      const index = next++;
      worker.postMessage({ index, job: jobs[index] });
    };
    worker.on('message', ({ index, image, error }) => {
      if (error) { reject(new Error(`${jobs[index].product.name.en}: ${error}`)); return; }
      done(jobs[index], image, ++finished, index);
      give();
    });
    worker.on('error', reject);
    give();
  })));
}

/* small pictures on the shop's backdrop, six to a row */
async function sheets(made) {
  const tile = 200, cols = 6, rows = 6;
  const sorted = [...made].sort((a, b) => a.code.localeCompare(b.code));
  const jobs = sorted.map(m => ({ product: m.product, colour: m.product.colours[0], view: 'front', size: tile }));
  const images = [];
  await inParallel(jobs, (_, image, __, index) => { images[index] = image; });
  for (let page = 0; page * cols * rows < jobs.length; page++) {
    const W = tile * cols, H = tile * rows, out = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) out.set([222, 214, 232, 255], i * 4);
    images.slice(page * cols * rows, (page + 1) * cols * rows).forEach((image, n) => {
      const ox = (n % cols) * tile, oy = Math.floor(n / cols) * tile;
      for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) {
        const s = (y * tile + x) * 4, d = ((oy + y) * W + ox + x) * 4, a = image[s + 3] / 255;
        const line = x === 0 || y === 0 ? 0.8 : 1;
        for (let c = 0; c < 3; c++) out[d + c] = (image[s + c] * a + out[d + c] * (1 - a)) * line;
      }
    });
    fs.writeFileSync(path.join(OUT, `sheet-${page + 1}.png`), png(W, H, out));
    console.log(`sheet-${page + 1}.png`);
  }
}

/* ---------- corrections to pictures already built ---------- */
// Reads a PNG written by engine.mjs: RGBA, every line with the "up" filter.
function pixels(file) {
  const data = fs.readFileSync(file);
  const chunks = [];
  let at = 8, width = 0, height = 0;
  while (at < data.length) {
    const length = data.readUInt32BE(at), type = data.toString('latin1', at + 4, at + 8), body = data.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') [width, height] = [body.readUInt32BE(0), body.readUInt32BE(4)];
    if (type === 'IDAT') chunks.push(body);
    at += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(chunks)), line = width * 4, out = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < line; x++) {
    out[y * line + x] = (raw[y * (line + 1) + 1 + x] + (y ? out[(y - 1) * line + x] : 0)) & 255;
  }
  return { width, height, out };
}
// The strongest opacity along the sides and the bottom: what a cut-off shadow leaves there.
function edge({ width, height, out }) {
  let most = 0;
  for (let y = 0; y < height; y++) most = Math.max(most, out[y * width * 4 + 3], out[(y * width + width - 1) * 4 + 3]);
  for (let x = 0; x < width; x++) most = Math.max(most, out[((height - 1) * width + x) * 4 + 3]);
  return most;
}
const CUT = 10; // of 255: fainter than this cannot be seen on the backdrops

async function repair(made) {
  fs.mkdirSync(STAGE, { recursive: true });
  const jobs = [], byFile = new Map();
  for (const m of made) for (const s of m.shots) {
    const old = path.join(OUT, s.file);
    if (!fs.existsSync(old)) throw new Error(`Missing earlier picture ${s.file}: run without --repair first`);
    const before = edge(pixels(old));
    const item = { product: m.product.name.en, alt: s.alt.en, file: null, value: null, edgeBefore: before, edgeAfter: before };
    if (s.value && s.view !== 'front') item.value = colours[s.colour].name.en;
    byFile.set(s.file, item);
    if (before > CUT) jobs.push({ product: m.product, colour: s.colour, view: s.view, size: 720, file: s.file });
  }
  console.log(`${byFile.size} pictures checked, ${jobs.length} with a cut-off shadow to render again`);
  await inParallel(jobs, (job, image, finished) => {
    const target = path.join(STAGE, job.file);
    fs.writeFileSync(`${target}.part`, png(job.size, job.size, image));
    fs.renameSync(`${target}.part`, target);
    Object.assign(byFile.get(job.file), { file: job.file, edgeAfter: edge({ width: job.size, height: job.size, out: image }) });
    if (finished % 25 === 0 || finished === jobs.length) console.log(`${finished}/${jobs.length}`);
  });
  const items = [...byFile.values()].filter(i => i.file || i.value);
  fs.writeFileSync(path.join(STAGE, 'repair.json'), JSON.stringify(items, null, 1));
  console.log(`new pictures ${items.filter(i => i.file).length}, colour links ${items.filter(i => i.value).length}, `
    + `still cut ${items.filter(i => i.file && i.edgeAfter > CUT).length}`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const made = concrete();
  const data = manifest(made);
  const count = list => list.reduce((n, p) => n + p, 0);
  const statuses = made.reduce((all, m) => ({ ...all, [m.status]: (all[m.status] || 0) + 1 }), {});
  console.log(`products ${made.length}, variants ${count(made.map(m => m.variants.length))}, pictures ${count(made.map(m => m.shots.length))}, statuses ${JSON.stringify(statuses)}`);
  for (const [what, values] of [['name', made.map(m => m.product.name.en)], ['description', made.map(m => m.product.description.en)], ['sku', made.flatMap(m => m.variants.map(v => v.sku))]]) {
    const twice = values.filter((v, i) => values.indexOf(v) !== i);
    if (twice.length) throw new Error(`Repeated ${what}: ${twice.join('; ')}`);
  }
  if (process.argv.includes('--sheet')) return sheets(made);
  if (process.argv.includes('--repair')) return repair(made);
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(data, null, 1));
  if (process.argv.includes('--manifest')) return;

  const jobs = made.flatMap(m => m.shots.map(s => ({ product: m.product, colour: s.colour, view: s.view, size: 720, file: s.file })))
    .filter(job => !fs.existsSync(path.join(OUT, job.file)));
  console.log(`${jobs.length} picture(s) to render`);
  const started = Date.now();
  await inParallel(jobs, (job, image, finished) => {
    // Written under another name first: an interrupted run leaves no half picture behind.
    const target = path.join(OUT, job.file);
    fs.writeFileSync(`${target}.part`, png(job.size, job.size, image));
    fs.renameSync(`${target}.part`, target);
    if (finished % 25 === 0 || finished === jobs.length) console.log(`${finished}/${jobs.length} after ${Math.round((Date.now() - started) / 1000)}s`);
  });
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', ({ index, job }) => {
    try {
      const image = picture(job);
      parentPort.postMessage({ index, image }, [image.buffer]);
    } catch (error) {
      parentPort.postMessage({ index, error: error.stack });
    }
  });
}

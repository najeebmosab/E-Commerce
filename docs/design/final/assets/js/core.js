/* Runtime and reusable components for the design prototype. Not production code.
   Pages register with UI.page(); components are plain functions that return HTML. */
window.UI = (() => {
  const LANGS = ['en', 'ar', 'he'];
  const params = new URLSearchParams(location.search);
  const stored = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const keep = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };
  const pick = (list, ...values) => values.find(v => list.includes(v)) || list[0];
  const lang = pick(LANGS, params.get('lang'), stored('tessel-lang'));
  const theme = pick(['light', 'dark'], params.get('theme'), stored('tessel-theme'));
  const rtl = lang !== 'en';
  const root = document.documentElement;
  root.lang = lang;
  root.dir = rtl ? 'rtl' : 'ltr';
  root.dataset.theme = theme;
  const state = params.get('state') || 'default';
  const TODAY = '2026-12-10';

  /* ---------- text and formatting ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strings = more => Object.assign(STRINGS, more);
  const t = (key, vars = {}) => {
    const entry = STRINGS[key];
    if (!entry) { console.error('Missing string: ' + key); return key; }
    return entry[LANGS.indexOf(lang)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  };
  const L = o => (typeof o === 'string' ? o : o[lang] || o.en);
  const listSep = lang === 'ar' ? '، ' : ', ';
  const amount = n => (n < 0 ? '−' : '') + '₪' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = n => `<bdi dir="ltr" class="money">${amount(n)}</bdi>`;
  const moneyText = n => `⁦${amount(n)}⁩`;
  const whole = n => `⁦₪${n.toLocaleString('en-US')}⁩`;
  const ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
  const locale = { en: 'en-GB', ar: 'ar-u-nu-latn', he: 'he-IL' }[lang];
  const date = (iso, o = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(new Date(iso));
  const longDate = iso => date(iso, { day: 'numeric', month: 'short', year: 'numeric' });

  /* ---------- mock database: seed plus whatever the visitor changed ---------- */
  const DB_KEY = 'tessel-final-db';
  const fresh = () => JSON.parse(JSON.stringify(SEED));
  let db;
  try { db = JSON.parse(stored(DB_KEY)) || fresh(); } catch { db = fresh(); }
  const save = () => keep(DB_KEY, JSON.stringify(db));
  const reset = () => { keep(DB_KEY, null); db = fresh(); UI.db = db; };

  const product = id => db.products.find(p => p.id === id);
  const variant = id => db.variants.find(v => v.id === id);
  const category = id => db.categories.find(c => c.id === id);
  const variantsOf = pid => db.variants.filter(v => v.product === pid);
  const stockOf = pid => variantsOf(pid).reduce((a, v) => a + v.stock, 0);
  const priceOf = pid => Math.min(...variantsOf(pid).map(v => v.price), product(pid).price);
  const optionOf = vid => {
    const [, key] = vid.split(':');
    if (!key) return null;
    const [c, s] = key.split('-');
    return { color: db.options.colors.find(x => x.id === c), size: db.options.sizes.find(x => x.id === s) };
  };
  const variantName = vid => { const o = optionOf(vid); return o ? `${L(o.color.name)} / ${L(o.size.name)}` : ''; };
  const variantImg = vid => optionOf(vid)?.color.img || product(variant(vid).product).img;
  const children = id => db.categories.filter(c => c.parent === id);
  const inCategory = (p, id) => p.category === id || category(p.category)?.parent === id;
  const published = () => db.products.filter(p => p.status === 'published');
  const lowStock = () => db.variants.filter(v => product(v.product).status !== 'archived' && v.stock <= db.settings.lowStock).sort((a, b) => a.stock - b.stock);
  const orderSubtotal = o => o.items.reduce((a, i) => a + i.price * i.qty, 0);
  const orderTotal = o => orderSubtotal(o) - o.discount + o.delivery;

  /* mock of the server calculation (BR-PRC-02, BR-PRC-06); integer agorot avoid float drift */
  const couponStatus = c => !c.active ? 'inactive' : c.start > TODAY ? 'scheduled' : c.end < TODAY ? 'expired' : c.limit && c.used >= c.limit ? 'used_up' : 'active';
  const checkCoupon = (code, subtotal) => {
    const c = db.coupons.find(x => x.code === String(code).trim().toUpperCase());
    if (!c) return { reason: 'unknown' };
    const s = couponStatus(c);
    if (s !== 'active') return { reason: s };
    if (c.min && subtotal < c.min) return { reason: 'min', coupon: c };
    return { ok: true, coupon: c };
  };
  const totals = (lines, code) => {
    const sub = lines.reduce((a, l) => a + Math.round(variant(l.variant).price * 100) * l.qty, 0);
    const found = code ? checkCoupon(code, sub / 100) : null;
    const c = found?.ok ? found.coupon : null;
    const off = c ? Math.min(sub, c.type === 'percent' ? Math.round(sub * c.value / 100) : c.value * 100) : 0;
    const s = db.settings;
    const delivery = !lines.length || sub - off >= s.freeOver * 100 ? 0 : s.deliveryFee * 100;
    const total = sub - off + delivery;
    return { subtotal: sub / 100, discount: off / 100, delivery: delivery / 100, total: total / 100, tax: Math.round(total * s.taxRate / (100 + s.taxRate)) / 100, coupon: c?.code || null };
  };

  /* ---------- links ---------- */
  const href = (page, extra = {}) => `${page}.html?${new URLSearchParams({ ...extra, lang, theme })}`;
  const here = (changes = {}) => {
    const q = new URLSearchParams(location.search);
    q.set('lang', lang); q.set('theme', theme);
    for (const [k, v] of Object.entries(changes)) v === null ? q.delete(k) : q.set(k, v);
    return '?' + q;
  };
  const go = (page, extra) => { location.href = href(page, extra); };

  /* ---------- icons: one family, one meaning per icon ---------- */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.900-3.900"/>',
    bag: '<path d="M6 8h12l1 12.500H5L6 8Z"/><path d="M9 10.500V7a3 3 0 0 1 6 0v3.500"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4.200 4-6.200 7.500-6.200s6.500 2 7.500 6.200"/>',
    shop: '<path d="M4 10.500 12 4l8 6.500V20h-5.500v-5.500h-5V20H4v-9.500Z"/>',
    shapes: '<circle cx="7" cy="7" r="3.500"/><path d="M14 3.500h6.500V10H14zM3.500 14H10v6.500H3.500z"/><path d="m17.200 13.500 3.800 7h-7.600l3.800-7Z"/>',
    globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5.500 5.500 5.500 11.500 0 17-5.500-5.500-5.500-11.500 0-17Z"/>',
    back: '<path d="M20 12H5M11 5.500 4.500 12l6.500 6.500"/>',
    arrow: '<path d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    edit: '<path d="M4 20h4.500L19.500 9 15 4.500 4 15.500V20ZM13 6.500l4.500 4.500"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    archive: '<path d="M3.500 4.500h17V9h-17zM5 9v10.500h14V9M9.500 13h5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500V13M12 16.500v.01" stroke-width="2.200"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.800 2.800L16.500 9.500"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01" stroke-width="2.200"/>',
    truck: '<path d="M2.500 6h11v10h-11zM13.500 10H18l3.500 3.500V16h-8"/><circle cx="7" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    cash: '<rect x="3" y="6.500" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6.500 9.500v.01M17.500 14.500v.01"/>',
    gauge: '<path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/>',
    package: '<path d="m4 7.500 8-4 8 4v9l-8 4-8-4v-9Z"/><path d="m4 7.500 8 4 8-4M12 11.500v9M8 5.500l8 4"/>',
    warehouse: '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7M7 16.500h10"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
    people: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.7-3.800 3.300-5.600 6.500-5.600s5.800 1.800 6.500 5.600M16 5.300a3.300 3.300 0 0 1 0 6.400M18.500 14.500c1.700.8 2.700 2.400 3 5"/>',
    ticket: '<path d="M3.500 6h17v4a2 2 0 0 0 0 4v4h-17v-4a2 2 0 0 0 0-4V6Z"/><path d="M14.500 7v2M14.500 11v2M14.500 15v2"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    storefront: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6c0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0Z"/><path d="M10 20v-5h4v5"/>',
    coins: '<ellipse cx="12" cy="6" rx="7.500" ry="2.800"/><path d="M4.500 6v6c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800V6M4.500 12v6c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800v-6"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/>',
    print: '<path d="M7 9V3.500h10V9M7 17H4V9h16v8h-3M7 14h10v6.500H7z"/>',
    pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11Z"/><circle cx="12" cy="10" r="2.300"/>',
    out: '<path d="M14 4.500H5v15h9M10 12h11M17 8l4 4-4 4"/>',
    lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  };
  const DIRECTIONAL = ['back', 'arrow', 'chevron', 'out'];
  const icon = name => `<svg class="icon ${DIRECTIONAL.includes(name) ? 'flip' : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

  /* ---------- brand ---------- */
  const logo = (page = 'home') => `<a class="logo" href="${href(page)}" dir="ltr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8a6 6 0 0 1 6-6h3v3a6 6 0 0 1-6 6H2V8ZM13 2h9v9h-9zM2 13h9v9H2zM22 16a6 6 0 0 1-6 6h-3v-3a6 6 0 0 1 6-6h3v3Z"/></svg><span>Tessel</span></a>`;
  const LOOK = {
    lamp: ['blue', '90%'], 'lamp-rust': ['sky', '90%'], 'lamp-ink': ['sun', '90%'], 'lamp-low': ['blue', '90%'], 'lamp-top': ['blue', '90%'],
    carafe: ['sky', '88%'], vase: ['rose', '86%'], mug: ['sun', '74%'], teapot: ['sage', '94%'], stool: ['stone', '96%'], bowl: ['sage', '92%'], mill: ['stone', '80%'], hero: ['sun', '100%'],
  };
  const img = (name, alt = '') => `<img src="../assets/img/${name}.png" alt="${esc(alt)}" draggable="false">`;
  const stage = (name, alt = '', cls = '') => `<span class="stage ${LOOK[name][0]} ${cls}" style="--fit:${LOOK[name][1]}">${img(name, alt)}</span>`;

  /* ---------- small components ---------- */
  const chip = (kind, text) => `<span class="chip ${kind}">${text}</span>`;
  const orderChip = s => chip(s, t('st_' + s));
  const payChip = (s, labelled) => chip(s, labelled ? `${t('payment_status')}: ${t('pay_' + s)}` : t('pay_' + s));
  const stockState = n => n === 0 ? 'out' : n <= db.settings.lowStock ? 'low' : 'ok';
  const stockText = n => n === 0 ? t('out_of_stock') : n <= db.settings.lowStock ? t('only_left', { n }) : t('in_stock');
  const stepper = (value, o = {}) => `<div class="stepper" role="group" aria-label="${esc(o.label || t('quantity'))}"><button type="button" data-act="${o.act || 'step'}" data-by="-1" ${o.id ? `data-id="${o.id}"` : ''} ${value <= 1 ? 'disabled' : ''} aria-label="${t('decrease')}">${icon('minus')}</button><output aria-live="polite">${value}</output><button type="button" data-act="${o.act || 'step'}" data-by="1" ${o.id ? `data-id="${o.id}"` : ''} ${o.max !== undefined && value >= o.max ? 'disabled' : ''} aria-label="${t('increase')}">${icon('plus')}</button></div>`;
  const notice = (kind, title, body = '', action = '') => `<div class="notice ${kind}" ${kind === 'danger' ? 'role="alert"' : 'role="status"'}>${icon(kind === 'ok' ? 'done' : kind === 'info' ? 'info' : 'alert')}<div><b>${title}</b>${body ? `<p>${body}</p>` : ''}</div>${action}</div>`;
  const empty = (iconName, title, body, action = '') => `<div class="empty">${`<span class="empty-mark">${icon(iconName)}</span>`}<h2>${title}</h2><p>${body}</p>${action}</div>`;
  const errorState = () => `<div class="empty" role="alert"><span class="empty-mark danger">${icon('alert')}</span><h2>${t('error_title')}</h2><p>${t('error_body')}</p><a class="btn primary" href="${here({ state: null })}">${t('retry')}</a></div>`;
  const bone = (cls = '') => `<span class="bone ${cls}"></span>`;
  const skeleton = kind => {
    const rep = (n, html) => Array.from({ length: n }, () => html).join('');
    const shapes = {
      grid: `<div class="grid">${rep(8, `<div class="sk-card">${bone('sk-shot')}${bone('sk-line')}${bone('sk-line short')}</div>`)}</div>`,
      list: `<div class="sk-list">${rep(6, `<div class="sk-row">${bone('sk-thumb')}<div>${bone('sk-line')}${bone('sk-line short')}</div></div>`)}</div>`,
      detail: `<div class="sk-detail">${bone('sk-hero')}<div>${bone('sk-title')}${bone('sk-line short')}${bone('sk-line')}${bone('sk-line')}${bone('sk-btn')}</div></div>`,
      form: `<div class="sk-form">${bone('sk-title')}${rep(4, `<div>${bone('sk-line short')}${bone('sk-input')}</div>`)}${bone('sk-btn')}</div>`,
      dash: `<div class="sk-form wide">${bone('sk-banner')}${bone('sk-hero')}<div class="sk-list">${rep(4, `<div class="sk-row">${bone('sk-thumb')}<div>${bone('sk-line')}${bone('sk-line short')}</div></div>`)}</div></div>`,
    };
    return `<div class="skeleton" aria-busy="true"><span class="sr-only" role="status">${t('loading')}</span>${shapes[kind]}</div>`;
  };
  const pager = (page, perPage, total, act = 'page') => {
    const pages = Math.max(1, Math.ceil(total / perPage));
    if (!total) return '';
    return `<nav class="pager" aria-label="pagination"><span>${t('showing', { a: (page - 1) * perPage + 1, b: Math.min(page * perPage, total), n: total })}</span>
      <span class="pager-btns"><button type="button" class="btn secondary" data-act="${act}" data-by="-1" ${page <= 1 ? 'disabled' : ''}>${t('prev')}</button><button type="button" class="btn secondary" data-act="${act}" data-by="1" ${page >= pages ? 'disabled' : ''}>${t('next')}</button></span></nav>`;
  };
  const searchBox = (id, label, value = '') => `<label class="search">${icon('search')}<span class="sr-only">${label}</span><input type="search" id="${id}" enterkeyhint="search" placeholder="${label}" value="${esc(value)}"></label>`;
  const chips = (act, items, current, label) => `<div class="filters" role="group" aria-label="${label}">${items.map(([v, n, count]) => `<button type="button" data-act="${act}" data-value="${v}" aria-pressed="${v === current}"><span>${n}</span>${count === undefined ? '' : ` <small>${count}</small>`}</button>`).join('')}</div>`;
  const tabs = (items, current, label) => `<nav class="tabs" aria-label="${label}">${items.map(([v, n, url]) => `<a href="${url}" ${v === current ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;

  /* one list component for every admin and account table: cards on phones, columns on desktop */
  const dataList = ({ cols, rows, label }) => `<div class="dl" style="--cols:${cols.map(c => c.w || 'minmax(0,1fr)').join(' ')}">
    <div class="dl-head" aria-hidden="true">${cols.map(c => `<span class="a-${c.area}">${c.hideLabel ? '' : c.label}</span>`).join('')}</div>
    <ul aria-label="${label}">${rows.map(r => `<li>${cols.map(c => `<div class="a-${c.area}" ${c.area === 'meta' ? `data-label="${c.label}"` : ''}>${c.cell(r)}</div>`).join('')}</li>`).join('')}</ul></div>`;

  const summary = (x, o = {}) => `<dl class="sum">
    <div><dt>${t('subtotal')}</dt><dd>${money(x.subtotal)}</dd></div>
    ${x.discount ? `<div class="off"><dt>${t('discount')}${x.coupon ? ` ${ltr(x.coupon)}` : ''}</dt><dd>${money(-x.discount)}</dd></div>` : ''}
    <div><dt>${t('delivery_h')}</dt><dd>${x.delivery ? money(x.delivery) : t('free')}</dd></div>
    <div class="grand"><dt>${t('total')}</dt><dd>${money(x.total)}</dd></div>
    <div class="fine"><dt>${t('vat_included', { rate: o.rate ?? db.settings.taxRate })}</dt><dd>${money(x.tax)}</dd></div>
  </dl>`;

  /* ---------- forms ---------- */
  let uid = 0;
  const field = o => {
    const id = o.id || `f-${o.name}-${++uid}`;
    const attrs = `id="${id}" name="${o.name}" ${o.dir ? `dir="${o.dir}"` : ''} ${o.lang ? `lang="${o.lang}"` : ''} ${o.auto ? `autocomplete="${o.auto}"` : ''} ${o.mode ? `inputmode="${o.mode}"` : ''} ${o.required ? 'required aria-required="true"' : ''} ${o.disabled ? 'disabled' : ''} aria-describedby="${id}-hint ${id}-err"`;
    let control;
    if (o.options) control = `<select ${attrs}>${o.options.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(o.value ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    else if (o.rows) control = `<textarea ${attrs} rows="${o.rows}">${esc(o.value)}</textarea>`;
    else control = `<input ${attrs} type="${o.type || 'text'}" value="${esc(o.value)}">`;
    if (o.type === 'password') control = `<span class="reveal">${control}<button type="button" class="icon-btn" data-act="reveal" aria-pressed="false" aria-label="${t('show_password')}">${icon('eye')}</button></span>`;
    return `<div class="field ${o.wide ? 'wide' : ''}"><label for="${id}">${o.label}${o.optional ? ` <span class="opt">(${t('optional')})</span>` : ''}</label>${control}<small id="${id}-hint">${o.hint || ''}</small><p class="err" id="${id}-err" hidden></p></div>`;
  };
  const check = o => `<label class="check"><input type="checkbox" name="${o.name}" ${o.checked ? 'checked' : ''} ${o.disabled ? 'disabled' : ''} ${o.value ? `value="${esc(o.value)}"` : ''}><span>${o.label}</span>${o.note ? `<small>${o.note}</small>` : ''}</label>`;
  const toggle = o => `<label class="switch"><span><b>${o.label}</b>${o.note ? `<small>${o.note}</small>` : ''}</span><input type="checkbox" role="switch" name="${o.name}" ${o.checked ? 'checked' : ''}></label>`;
  const radioCards = (name, items, current, label) => `<fieldset class="radios"><legend>${label}</legend>${items.map(i => `<label><input type="radio" name="${name}" value="${i.value}" ${i.value === current ? 'checked' : ''} ${i.disabled ? 'disabled' : ''}><span>${i.icon ? icon(i.icon) : ''}<span><b>${i.title}</b>${i.note ? `<small>${i.note}</small>` : ''}</span></span></label>`).join('')}</fieldset>`;

  /* rules: { fieldName: value => errorText | '' }. Shows inline errors and a focusable summary. */
  function validate(form, rules) {
    form.querySelector('.error-summary')?.remove();
    const bad = [];
    for (const [name, rule] of Object.entries(rules)) {
      const el = form.elements[name];
      if (!el) continue;
      const message = rule(String(el.value ?? '').trim(), form) || '';
      const box = el.closest('.field')?.querySelector('.err');
      el.setAttribute?.('aria-invalid', Boolean(message));
      if (box) { box.hidden = !message; box.innerHTML = message ? `${icon('alert')}<span>${message}</span>` : ''; }
      if (message) bad.push([el, message]);
    }
    if (!bad.length) return true;
    const sum = document.createElement('div');
    sum.className = 'error-summary';
    sum.setAttribute('role', 'alert');
    sum.tabIndex = -1;
    sum.innerHTML = `<b>${t('form_errors')}</b><ul>${bad.map(([el, m]) => `<li><a href="#${el.id}">${el.closest('.field')?.querySelector('label')?.firstChild.textContent.trim() || ''}: ${m}</a></li>`).join('')}</ul>`;
    (form.querySelector('[data-errors-here]') || form).prepend(sum);
    sum.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); form.querySelector(a.getAttribute('href')).focus(); } });
    sum.focus();
    return false;
  }
  const need = v => v ? '' : t('required');
  const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : t('bad_email');
  const isPhone = v => v.replace(/\D/g, '').length >= 9 ? '' : t('bad_phone');

  /* ---------- sheets and dialogs (bottom sheet on phones, centred on wide screens) ---------- */
  const sheet = (id, title, body, cls = '') => `<dialog class="sheet ${cls}" id="${id}" aria-labelledby="${id}-h">
    <div class="sheet-head"><h2 id="${id}-h">${title}</h2><button type="button" class="icon-btn" data-act="close" aria-label="${t('close')}">${icon('close')}</button></div>${body}</dialog>`;
  /* modal({title, body, submit, cancel, danger, cls, onSubmit}); onSubmit returning false keeps it open */
  function modal(o) {
    const opener = document.activeElement;
    const d = document.createElement('dialog');
    const id = 'm' + (++uid);
    d.className = `sheet modal ${o.cls || ''}`;
    d.setAttribute('aria-labelledby', id);
    d.innerHTML = `<div class="sheet-head"><h2 id="${id}">${o.title}</h2><button type="button" class="icon-btn" data-act="close" aria-label="${t('close')}">${icon('close')}</button></div>
      <form novalidate><div class="modal-body" data-errors-here>${o.body}</div>
      ${o.submit || o.cancel ? `<div class="modal-foot">${o.cancel ? `<button type="button" class="btn secondary" data-act="close">${o.cancel}</button>` : ''}${o.submit ? `<button class="btn ${o.danger ? 'danger' : 'primary'}">${o.submit}</button>` : ''}</div>` : ''}</form>`;
    document.body.append(d);
    d.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      if (o.onSubmit?.(e.target, d) !== false) d.close();
    });
    d.addEventListener('close', () => { const note = d.querySelector('.toast'); if (note) document.body.append(note); d.remove(); if (opener?.isConnected) opener.focus(); else document.querySelector('#main')?.focus(); });
    d.showModal();
    o.onOpen?.(d);
    return d;
  }
  const confirm = o => modal({ ...o, body: `<p>${o.body}</p>`, cancel: o.cancel || t('cancel'), cls: 'confirm-sheet' });

  let toastTimer;
  function toast(message, action) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    // a toast raised while a dialog is open must live in the top layer to be seen
    (document.querySelector('dialog[open]') || document.body).append(el);
    el.innerHTML = `<span>${message}</span>${action ? `<button type="button">${action.label}</button>` : ''}`;
    el.classList.toggle('has-action', Boolean(action));
    if (action) el.querySelector('button').onclick = () => { action.run(); el.classList.remove('show'); };
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), action ? 6000 : 2600);
  }
  /* a message that must survive navigation to the next page */
  const flash = message => { try { sessionStorage.setItem('tessel-flash', message); } catch { /* private mode */ } };

  /* ---------- cart ---------- */
  const cartCount = () => db.cart.reduce((a, l) => a + l.qty, 0);
  const paintCart = () => {
    const n = state === 'empty' && document.body.dataset.page === 'cart' ? 0 : cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(e => { e.textContent = n; e.hidden = !n; });
    document.querySelectorAll('[data-cart-link]').forEach(e => e.setAttribute('aria-label', t('cart_n', { n })));
  };
  function addToCart(vid, qty = 1) {
    const v = variant(vid), line = db.cart.find(l => l.variant === vid);
    const have = line?.qty || 0, add = Math.min(qty, v.stock - have);
    if (add <= 0) { toast(t(v.stock ? 'max_in_cart' : 'out_of_stock')); return false; }
    if (line) line.qty += add; else db.cart.push({ variant: vid, qty: add, seenPrice: v.price });
    save(); paintCart();
    toast(t('added'), { label: t('cart'), run: () => go('cart') });
    return true;
  }

  /* ---------- events ---------- */
  const actions = {};
  const on = (name, fn) => { actions[name] = fn; };
  document.addEventListener('click', e => {
    // only a tap outside the sheet's box (the backdrop) closes it, never a tap on its padding
    if (e.target.matches('dialog.sheet')) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    actions[el.dataset.act]?.(el, e);
  });
  on('close', el => el.closest('dialog').close());
  on('open', el => {
    const d = document.getElementById(el.dataset.target);
    d.showModal();
  });
  on('set-pref', el => { keep(el.dataset.key, el.dataset.value); });
  on('add', el => addToCart(el.dataset.id));
  on('reveal', el => {
    const input = el.previousElementSibling, show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.setAttribute('aria-pressed', show);
    el.setAttribute('aria-label', t(show ? 'hide_password' : 'show_password'));
  });

  const prefsSheet = () => sheet('prefs', t('prefs_h'), `<h3>${t('language')}</h3><div class="choice">${[['en', 'English'], ['ar', 'العربية'], ['he', 'עברית']].map(([v, n]) => `<a href="${here({ lang: v })}" data-act="set-pref" data-key="tessel-lang" data-value="${v}" lang="${v}" ${v === lang ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</div>
    <h3>${t('theme_h')}</h3><div class="choice">${['light', 'dark'].map(v => `<a href="${here({ theme: v })}" data-act="set-pref" data-key="tessel-theme" data-value="${v}" ${v === theme ? 'aria-current="true"' : ''}>${t(v)}</a>`).join('')}</div>`);
  const prefsButton = () => `<button type="button" class="icon-btn" data-act="open" data-target="prefs" aria-haspopup="dialog" aria-label="${t('prefs_h')}">${icon('globe')}</button>`;

  /* ---------- storefront shell ---------- */
  const mainCats = () => db.categories.filter(c => !c.parent && db.products.some(p => p.status === 'published' && inCategory(p, c.id)));
  const countIn = id => published().filter(p => inCategory(p, id)).length;
  const productCount = n => n === 1 ? t('one_product') : t('products_n', { n });
  const cartButton = () => `<a href="${href('cart')}" class="icon-btn" data-cart-link aria-label="${t('cart')}">${icon('bag')}<span class="badge" data-cart-count></span></a>`;
  const accountPage = () => db.session.signedIn ? 'orders' : 'auth';
  const storeHead = (activeCat, q = '') => `
    <header class="s-head"><div class="wrap s-head-in">
      ${logo()}
      <nav class="s-nav" aria-label="${t('categories_nav')}">${mainCats().map(c => `<a href="${href('products', { category: c.id })}" ${c.id === activeCat ? 'aria-current="true"' : ''}>${L(c.name)}</a>`).join('')}</nav>
      <form class="s-search" role="search" action="products.html">${icon('search')}<label class="sr-only" for="store-q">${t('search')}</label><input id="store-q" name="q" type="search" enterkeyhint="search" placeholder="${t('search_ph')}" value="${esc(q)}"><input type="hidden" name="lang" value="${lang}"><input type="hidden" name="theme" value="${theme}"></form>
      <div class="s-tools">${prefsButton()}<a class="icon-btn wide-only" href="${href(accountPage())}" aria-label="${t('account')}">${icon('user')}</a><span class="wide-only">${cartButton()}</span></div>
    </div></header>`;
  const backBar = (title, back) => `<header class="p-bar" id="pbar"><div class="p-bar-in">
      <a class="icon-btn" href="${back}" aria-label="${t('back')}">${icon('back')}</a>
      <span class="title" aria-hidden="true">${title}</span>${prefsButton()}${cartButton()}
    </div></header>`;
  const storeTabs = current => {
    const tab = (key, ic, label, url, extra = '') => `<a href="${url}" ${key === current ? 'aria-current="page"' : ''} ${extra}><span class="pill">${icon(ic)}${ic === 'bag' ? '<span class="badge" data-cart-count></span>' : ''}</span><span>${label}</span></a>`;
    return `<nav class="tabbar" aria-label="${t('shop_tab')}">
      ${tab('shop', 'shop', t('shop_tab'), href('home'))}
      <button type="button" data-act="open" data-target="cats" aria-haspopup="dialog" ${current === 'categories' ? 'aria-current="page"' : ''}><span class="pill">${icon('shapes')}</span><span>${t('categories')}</span></button>
      ${tab('cart', 'bag', t('cart'), href('cart'))}
      ${tab('account', 'user', t('account'), href(accountPage()))}
    </nav>`;
  };
  const catsSheet = () => sheet('cats', t('categories'), `<ul class="menu-list">${mainCats().map(c => `<li><a href="${href('products', { category: c.id })}">${stage(c.img)}<span>${L(c.name)}</span><small>${productCount(countIn(c.id))}</small></a></li>`).join('')}<li><a href="${href('products')}">${icon('shapes')}<span>${t('all_products')}</span></a></li></ul>`);
  const deliveryLine = () => t('delivery_flat', { fee: whole(db.settings.deliveryFee), over: whole(db.settings.freeOver) });
  const promise = () => `<ul class="promise">
    <li>${icon('truck')}<div><b>${t('delivery_h')}</b><span>${deliveryLine()}</span></div></li>
    <li>${icon('card')}<div><b>${t('payment_h')}</b><span>${t('payment_body')}</span></div></li></ul>`;
  const storeFoot = () => `<footer class="foot"><div class="wrap">
      <div>${logo()}<p>${t('demo_note')}</p></div>
      <div><h2>${t('contact_h')}</h2><p>${L(db.settings.store.address)}<br>${ltr(db.settings.store.phone)}<br>${ltr(db.settings.store.email)}</p></div>
      <div><a class="text-link" href="${href('admin-dashboard')}">${t('admin_link')}${icon('arrow')}</a></div>
    </div></footer>`;
  /* o: { head: 'search'|'bar'|'product', title, back, tab, cat, q, cls, dock } ; dock = fixed action bar content */
  const storeShell = (o, body) => `<div class="store ${o.cls || ''} ${o.head === 'bar' ? 'sub-page' : ''} ${o.dock ? 'has-dock' : ''} ${o.tab === false ? 'no-tabs' : ''}">
    ${o.head === 'search' || o.head === undefined ? storeHead(o.cat, o.q) : `${backBar(o.title, o.back || href('home'))}${storeHead(o.cat)}`}
    <main id="main" class="wrap" tabindex="-1">${body}</main>
    ${o.dock ? `<div class="dock" id="dock">${o.dock}</div>` : ''}
    ${o.footer === false ? '' : storeFoot()}${o.tab === false ? '' : storeTabs(o.tab)}${catsSheet()}${prefsSheet()}</div>`;

  /* ---------- admin shell ---------- */
  const NAV = [['dashboard', 'gauge'], ['products', 'package'], ['categories', 'shapes'], ['inventory', 'warehouse'], ['orders', 'receipt'], ['customers', 'people'], ['coupons', 'ticket'], ['settings', 'sliders']];
  const navLink = (key, current, pill) => `<a href="${href('admin-' + key)}" ${key === current ? 'aria-current="page"' : ''}>${pill ? `<span class="pill">${icon(NAV.find(n => n[0] === key)[1])}</span>` : icon(NAV.find(n => n[0] === key)[1])}<span>${t(key)}</span></a>`;
  const MAIN_TABS = ['dashboard', 'products', 'orders', 'inventory'];
  /* o: { current, title, actions, back, extra } */
  const adminShell = (o, body) => `<div class="admin ${o.current}-page">
    <aside class="side"><div class="side-in">${logo('admin-dashboard')}
      <nav aria-label="${t('admin_nav')}">${NAV.map(n => navLink(n[0], o.current)).join('')}</nav>
      <p class="side-demo">${t('demo_short')}</p>
      <a class="to-store" href="${href('home')}">${icon('storefront')}<span>${t('view_store')}</span></a>
    </div></aside>
    <div class="a-body">
      <header class="a-head">${o.back ? `<a class="icon-btn a-back" href="${o.back}" aria-label="${t('back')}">${icon('back')}</a>` : ''}<h1>${o.title}</h1>${o.actions || ''}${prefsButton()}</header>
      <main id="main" class="a-main" tabindex="-1"><p class="demo-line">${icon('info')}${t('demo_short')}</p>${body}</main>
    </div>
    <nav class="tabbar" aria-label="${t('admin_nav')}">
      ${MAIN_TABS.map(k => navLink(k, o.current, true)).join('')}
      <button type="button" data-act="open" data-target="more" aria-haspopup="dialog" ${MAIN_TABS.includes(o.current) ? '' : 'aria-current="page"'}><span class="pill">${icon('more')}</span><span>${t('more')}</span></button>
    </nav>
    ${o.extra || ''}
    ${sheet('more', t('more'), `<ul class="menu-list">${['categories', 'customers', 'coupons', 'settings'].map(k => `<li>${navLink(k, o.current)}</li>`).join('')}<li><a href="${href('home')}">${icon('storefront')}<span>${t('view_store')}</span></a></li></ul>`)}
    ${prefsSheet()}</div>`;

  /* ---------- sales chart: single series, with a table alternative ---------- */
  function salesChart(el) {
    let days = 7, table = false;
    const draw = () => {
      const data = db.sales.slice(-days);
      const total = data.reduce((a, d) => a + d.value, 0);
      const max = Math.ceil(Math.max(...data.map(d => d.value)) / 1000) * 1000;
      let plot;
      if (table) {
        plot = `<div class="chart-table" tabindex="0"><table><thead><tr><th>${t('date')}</th><th>${t('sales')}</th></tr></thead><tbody>${data.slice().reverse().map(d => `<tr><td>${date(d.date)}</td><td>${money(d.value)}</td></tr>`).join('')}</tbody></table></div>`;
      } else {
        const every = days === 7 ? 1 : 7;
        plot = `<div class="chart chart-bar d${days}">
          <div class="chart-y" aria-hidden="true">${[max, max / 2, 0].map(v => `<span><bdi dir="ltr">₪${v >= 1000 ? v / 1000 + 'k' : v}</bdi></span>`).join('')}</div>
          <div class="chart-plot"><div class="chart-grid" aria-hidden="true"><i></i><i></i><i></i></div>
            <ol class="chart-cols">${data.map((d, i) => `<li tabindex="0" aria-label="${date(d.date)}: ${amount(d.value)}"><span class="chart-mark" style="--v:${d.value / max}"></span><span class="chart-tip ${i > data.length * .65 ? 'end' : i < data.length * .35 ? 'start' : ''}" style="--v:${d.value / max}" aria-hidden="true">${date(d.date)} <b>${money(d.value)}</b></span></li>`).join('')}</ol>
          </div>
          <div class="chart-x" aria-hidden="true">${data.map((d, i) => `<span>${(data.length - 1 - i) % every === 0 ? `<em>${date(d.date, days === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}</em>` : ''}</span>`).join('')}</div>
        </div>`;
      }
      el.innerHTML = `<div class="chart-head"><div><h2>${t('daily_sales')}</h2><p class="chart-sum">${t('period_total', { total: moneyText(total), n: days })}</p></div>
        <div class="chart-controls"><div class="seg" role="group" aria-label="${t('daily_sales')}">${[7, 30].map(n => `<button type="button" data-days="${n}" aria-pressed="${n === days}">${t('days_n', { n })}</button>`).join('')}</div><button type="button" class="link-btn" data-table>${t(table ? 'show_chart' : 'show_table')}</button></div></div>${plot}`;
    };
    el.addEventListener('click', e => {
      const d = e.target.closest('[data-days]'), tb = e.target.closest('[data-table]');
      if (d) days = Number(d.dataset.days);
      if (tb) table = !table;
      if (d || tb) { draw(); el.querySelector(d ? `[data-days="${days}"]` : '[data-table]').focus(); }
    });
    draw();
  }

  /* ---------- pages ---------- */
  const pages = {};
  /* def: { render() -> html, mount(), title(), skeleton, frame(body) } ; frame wraps loading and error states */
  const page = (name, def) => { pages[name] = def; };
  function start() {
    const name = document.body.dataset.page;
    const def = pages[name];
    const app = document.getElementById('app');
    const html = state === 'loading' ? def.frame(skeleton(def.skeleton)) : state === 'error' ? def.frame(errorState()) : def.render();
    app.innerHTML = `<a class="skip" href="#main">${t('skip')}</a>` + html;
    // loading, error and empty views still need a page heading
    const main = document.getElementById('main');
    if (main && !app.querySelector('h1')) main.insertAdjacentHTML('afterbegin', `<h1 class="sr-only">${def.title()}</h1>`);
    if (state !== 'loading' && state !== 'error') def.mount?.();
    paintCart();
    // on phones the bar repeats the page title only after the large one has scrolled away
    const bar = document.querySelector('.sub-page .p-bar');
    if (bar) addEventListener('scroll', () => bar.classList.toggle('scrolled', scrollY > 72), { passive: true });
    document.title = `Tessel · ${def.title()}`;
    try {
      const message = sessionStorage.getItem('tessel-flash');
      if (message) { sessionStorage.removeItem('tessel-flash'); toast(message); }
    } catch { /* private mode */ }
  }

  return {
    LANGS, lang, rtl, theme, state, params, TODAY, db, save, reset, strings, t, L, esc, listSep, amount, money, moneyText, whole, ltr, date, longDate,
    product, variant, category, variantsOf, stockOf, priceOf, optionOf, variantName, variantImg, children, inCategory, published, lowStock, orderSubtotal, orderTotal, couponStatus, checkCoupon, totals,
    href, here, go, icon, logo, img, stage, chip, orderChip, payChip, stockState, stockText, stepper, notice, empty, errorState, skeleton, pager, searchBox, chips, tabs, dataList, summary,
    field, check, toggle, radioCards, validate, need, isEmail, isPhone, sheet, modal, confirm, toast, flash, cartCount, paintCart, addToCart, on,
    mainCats, countIn, productCount, deliveryLine, promise, storeShell, adminShell, prefsButton, salesChart, page, start,
  };
})();

UI.strings({
  all_products: ['All products', 'كل المنتجات', 'כל המוצרים'],
  show_password: ['Show password', 'إظهار كلمة المرور', 'הצגת הסיסמה'],
  hide_password: ['Hide password', 'إخفاء كلمة المرور', 'הסתרת הסיסמה'],
  daily_sales: ['Daily sales', 'المبيعات اليومية', 'מכירות יומיות'],
  days_n: ['{n} days', '{n} يوماً', '{n} ימים'],
  period_total: ['{total} in the last {n} days', '{total} خلال آخر {n} يوماً', '{total} ב־{n} הימים האחרונים'],
  show_table: ['Show as table', 'عرض كجدول', 'הצגה כטבלה'],
  show_chart: ['Show as chart', 'عرض كرسم بياني', 'הצגה כתרשים'],
  sales: ['Sales', 'المبيعات', 'מכירות'],
});

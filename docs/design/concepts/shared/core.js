/* Shared behaviour. Layout and styling live in each concept. */
window.UI = (() => {
  const LANGS = ['en', 'ar', 'he'];
  const params = new URLSearchParams(location.search);
  const stored = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const lang = LANGS.includes(params.get('lang')) ? params.get('lang') : LANGS.includes(stored('tessel-lang')) ? stored('tessel-lang') : 'en';
  let theme = ['light', 'dark'].includes(params.get('theme')) ? params.get('theme') : stored('tessel-theme') || 'light';
  const rtl = lang !== 'en';
  const root = document.documentElement;
  root.lang = lang;
  root.dir = rtl ? 'rtl' : 'ltr';
  root.dataset.theme = theme;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const t = (key, vars = {}) => {
    const s = (STRINGS[key] || [key])[LANGS.indexOf(lang)] ?? STRINGS[key][0];
    return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  };
  const L = obj => obj[lang] || obj.en;
  const amount = n => '₪' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = n => `<bdi dir="ltr" class="money">${amount(n)}</bdi>`;
  // plain-text version for use inside translated sentences
  const moneyText = n => `⁦${amount(n)}⁩`;
  const whole = n => `⁦₪${n.toLocaleString('en-US')}⁩`;
  const locale = { en: 'en-GB', ar: 'ar-u-nu-latn', he: 'he-IL' }[lang];
  const date = (iso, o = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(new Date(iso));
  const img = (name, alt = '', cls = '') => `<img src="../shared/img/${name}.png" alt="${esc(alt)}" class="${cls}" draggable="false">`;
  const product = id => DATA.products.find(p => p.id === id);
  const category = id => DATA.categories.find(c => c.id === id);
  const href = page => `${page}.html?lang=${lang}&theme=${theme}`;

  const PATHS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-4 3.6-6 7-6s6.200 2 7 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.5M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>',
    moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z"/>',
    grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    box: '<path d="m4 8 8-4 8 4v8l-8 4-8-4V8Z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
    tag: '<path d="M4 4h7l9 9-7 7-9-9V4Z"/><circle cx="8.500" cy="8.500" r="1.200"/>',
    layers: '<path d="m12 4 9 5-9 5-9-5 9-5Z"/><path d="m3 14 9 5 9-5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
    people: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.6-3.500 3-5.200 6-5.200s5.400 1.700 6 5.200"/><path d="M16 5.700a3 3 0 0 1 0 5.700M18 14.300c1.700.7 2.700 2.200 3 4.700"/>',
    ticket: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V6Z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.500 6.500l4 4"/>',
    archive: '<path d="M4 5h16v4H4zM5.500 9v10h13V9M10 13h4"/>',
    alert: '<path d="M12 4 2.500 20h19L12 4Z"/><path d="M12 10v4.500M12 17.300v.2"/>',
    check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.500" r="1.700"/><circle cx="17" cy="17.500" r="1.700"/>',
    card: '<path d="M3 6h18v12H3zM3 10h18M7 14.500h4"/>',
    pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11Z"/><circle cx="12" cy="10" r="2.300"/>',
  };
  const icon = (name, cls = '') => `<svg class="icon ${['chevron'].includes(name) ? 'flip' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;

  const ADMIN_NAV = [['dashboard', 'grid', 'dashboard'], ['products', 'box', 'products'], ['categories', 'layers'], ['inventory', 'tag'], ['orders', 'receipt'], ['customers', 'people'], ['coupons', 'ticket'], ['settings', 'sliders']]
    .map(([key, ic, page]) => ({ key, icon: ic, page }));
  const adminLinks = (current, withIcons = true) => ADMIN_NAV.map(n => n.page
    ? `<a href="${href(n.page)}" ${n.key === current ? 'aria-current="page"' : ''}>${withIcons ? icon(n.icon) : ''}<span>${t(n.key)}</span></a>`
    : `<a href="#" data-soon>${withIcons ? icon(n.icon) : ''}<span>${t(n.key)}</span></a>`).join('');

  const prefs = () => `<div class="prefs">
    <label class="lang"><span class="sr-only">${t('language')}</span>
      <select data-lang>${[['en', 'EN'], ['ar', 'عربي'], ['he', 'עברית']].map(([v, n]) => `<option value="${v}" ${v === lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <button type="button" class="theme-btn" data-theme-toggle aria-label="${t(theme === 'dark' ? 'light_mode' : 'dark_mode')}">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
  </div>`;

  function navigateWith(key, value) {
    const q = new URLSearchParams(location.search);
    q.set('lang', lang); q.set('theme', theme); q.set(key, value);
    location.search = q;
  }

  let toastTimer;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  let cartCount = 2;
  function addToCart(n = 1) {
    cartCount += n;
    document.querySelectorAll('[data-cart-count]').forEach(e => { e.textContent = cartCount; });
    toast(t('added'));
  }

  document.addEventListener('change', e => {
    if (e.target.matches('[data-lang]')) { store('tessel-lang', e.target.value); navigateWith('lang', e.target.value); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-theme-toggle]')) {
      theme = theme === 'dark' ? 'light' : 'dark';
      store('tessel-theme', theme);
      root.dataset.theme = theme;
      const b = e.target.closest('[data-theme-toggle]');
      b.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
      b.setAttribute('aria-label', t(theme === 'dark' ? 'light_mode' : 'dark_mode'));
      document.querySelectorAll('a[href*="theme="]').forEach(a => { a.href = a.getAttribute('href').replace(/theme=\w+/, `theme=${theme}`); });
      const q = new URLSearchParams(location.search); q.set('theme', theme);
      history.replaceState(null, '', '?' + q);
    }
    const soon = e.target.closest('[data-soon]');
    if (soon) { e.preventDefault(); toast(t('not_in_prototype')); }
    const add = e.target.closest('[data-add]');
    if (add) { e.preventDefault(); addToCart(); }
  });

  /* ----- product page: variant selection ----- */
  function variantPicker(onChange) {
    const state = { color: 'chalk', size: 's', qty: 1, shot: null };
    const F = DATA.featured;
    const view = () => {
      const color = F.colors.find(c => c.id === state.color);
      const size = F.sizes.find(s => s.id === state.size);
      const stock = F.stock[`${state.color}-${state.size}`];
      const shots = state.color === 'chalk' ? ['lamp', 'lamp-low', 'lamp-top'] : [color.img];
      return { ...state, color, size, stock, shots, shot: shots[state.shot ?? 0] || shots[0], shotIndex: state.shot ?? 0 };
    };
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-color],[data-size],[data-shot],[data-step]');
      if (!b) return;
      if (b.dataset.color) { state.color = b.dataset.color; state.shot = null; state.qty = 1; }
      if (b.dataset.size) { state.size = b.dataset.size; state.qty = 1; }
      if (b.dataset.shot) state.shot = Number(b.dataset.shot);
      if (b.dataset.step) state.qty = Math.max(1, Math.min(view().stock || 1, state.qty + Number(b.dataset.step)));
      onChange(view());
    });
    onChange(view());
  }
  const stockText = n => n === 0 ? t('out_of_stock') : n <= DATA.settings.lowStock ? t('only_left', { n }) : t('in_stock');
  const stockState = n => n === 0 ? 'out' : n <= DATA.settings.lowStock ? 'low' : 'ok';
  const vatLine = price => t('includes_vat', { tax: moneyText(Math.round(price * DATA.settings.taxRate / (100 + DATA.settings.taxRate) * 100) / 100), rate: DATA.settings.taxRate });
  const deliveryLine = () => t('delivery_flat', { fee: whole(DATA.settings.deliveryFee), over: whole(DATA.settings.freeOver) });
  const productCount = n => n === 1 ? t('one_product') : t('products_n', { n });
  const variantName = key => {
    if (!key) return '';
    const [c, s] = key.split('-');
    return `${L(DATA.featured.colors.find(x => x.id === c).name)} / ${L(DATA.featured.sizes.find(x => x.id === s).name)}`;
  };

  /* ----- sales chart (single series; table alternative) ----- */
  function salesChart(el, type = 'bar') {
    let days = type === 'line' ? 30 : 7, table = false;
    const draw = () => {
      const data = DATA.sales.slice(-days);
      const total = data.reduce((a, d) => a + d.value, 0);
      const max = Math.ceil(Math.max(...data.map(d => d.value)) / 1000) * 1000;
      const ticks = [max, max / 2, 0];
      const label = d => `${date(d.date)}: ${amount(d.value)}`;
      let plot;
      if (table) {
        plot = `<div class="chart-table" tabindex="0"><table><thead><tr><th>${t('date')}</th><th>${t('sales')}</th></tr></thead><tbody>${data.slice().reverse().map(d => `<tr><td>${date(d.date)}</td><td>${money(d.value)}</td></tr>`).join('')}</tbody></table></div>`;
      } else {
        const x = i => (i + .5) / data.length * 100, y = v => 100 - v / max * 100;
        const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.value)}`).join('');
        const marks = type === 'line'
          ? `<svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="chart-area" d="${line}L${x(data.length - 1)} 100L${x(0)} 100Z"/><path class="chart-stroke" d="${line}"/></svg>`
          : '';
        const every = days === 7 ? 1 : 7;
        plot = `<div class="chart chart-${type} d${days}">
          <div class="chart-y" aria-hidden="true">${ticks.map(v => `<span><bdi dir="ltr">₪${v >= 1000 ? v / 1000 + 'k' : v}</bdi></span>`).join('')}</div>
          <div class="chart-plot">
            <div class="chart-grid" aria-hidden="true"><i></i><i></i><i></i></div>
            ${marks}
            <ol class="chart-cols">${data.map((d, i) => `<li tabindex="0" aria-label="${label(d)}">
              <span class="chart-mark" style="--v:${d.value / max}"></span>
              ${type === 'block' && days === 7 ? `<span class="chart-val" style="--v:${d.value / max}" aria-hidden="true"><bdi dir="ltr">${(d.value / 1000).toFixed(1)}k</bdi></span>` : ''}
              <span class="chart-tip ${i > data.length * .65 ? 'end' : i < data.length * .35 ? 'start' : ''}" style="--v:${d.value / max}" aria-hidden="true">${date(d.date)} <b>${money(d.value)}</b></span>
            </li>`).join('')}</ol>
          </div>
          <div class="chart-x" aria-hidden="true">${data.map((d, i) => `<span>${(data.length - 1 - i) % every === 0 ? `<em>${date(d.date, days === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}</em>` : ''}</span>`).join('')}</div>
        </div>`;
      }
      el.innerHTML = `<div class="chart-head">
          <div><h2>${t('daily_sales')}</h2><p class="chart-sum">${t('period_total', { total: moneyText(total), n: days })}</p></div>
          <div class="chart-controls">
            <div class="seg" role="group" aria-label="${t('daily_sales')}">${[7, 30].map(n => `<button type="button" data-days="${n}" aria-pressed="${n === days}">${t('days_n', { n })}</button>`).join('')}</div>
            <button type="button" class="link-btn" data-table>${t(table ? 'show_chart' : 'show_table')}</button>
          </div>
        </div>${plot}`;
    };
    el.addEventListener('click', e => {
      const d = e.target.closest('[data-days]'), tb = e.target.closest('[data-table]');
      if (d) days = Number(d.dataset.days);
      if (tb) table = !table;
      if (d || tb) { draw(); el.querySelector(d ? `[data-days="${days}"]` : '[data-table]').focus(); }
    });
    draw();
  }

  /* ----- admin product list: filter, search, paging, editor, archive ----- */
  function productAdmin({ list, row, empty, pager, search, tabs, pageSize = 6 }) {
    const items = DATA.products.map(p => ({ ...p }));
    const state = { status: 'all', q: '', page: 1 };
    const editor = document.createElement('dialog');
    editor.className = 'editor';
    const confirmBox = document.createElement('dialog');
    confirmBox.className = 'confirm';
    document.body.append(editor, confirmBox);

    const draw = () => {
      const q = state.q.trim().toLowerCase();
      const match = items.filter(p => (state.status === 'all' || p.status === state.status)
        && (!q || [p.sku, ...Object.values(p.name)].some(s => s.toLowerCase().includes(q))));
      const pages = Math.max(1, Math.ceil(match.length / pageSize));
      state.page = Math.min(state.page, pages);
      const from = (state.page - 1) * pageSize;
      list.innerHTML = match.slice(from, from + pageSize).map(row).join('');
      list.closest('[data-list-wrap]').hidden = !match.length;
      empty.hidden = !!match.length;
      empty.innerHTML = `<h2>${t('no_results')}</h2><p>${t('no_results_hint')}</p><button type="button" class="btn secondary" data-clear>${t('clear_search')}</button>`;
      pager.hidden = !match.length;
      pager.innerHTML = `<span>${t('showing', { a: from + 1, b: Math.min(from + pageSize, match.length), n: match.length })}</span>
        <span class="pager-btns"><button type="button" class="btn secondary" data-page="-1" ${state.page === 1 ? 'disabled' : ''}>${t('prev')}</button>
        <button type="button" class="btn secondary" data-page="1" ${state.page === pages ? 'disabled' : ''}>${t('next')}</button></span>`;
      tabs.innerHTML = ['all', 'published', 'draft', 'archived'].map(s => `<button type="button" data-status="${s}" aria-pressed="${s === state.status}"><span>${t(s)}</span> <small>${items.filter(p => s === 'all' || p.status === s).length}</small></button>`).join('');
    };

    const openEditor = p => {
      const isLamp = p && p.id === 'lamp';
      const field = (label, value, o = {}) => `<label class="field ${o.wide ? 'wide' : ''}"><span>${label}</span><input ${o.dir ? `dir="${o.dir}" lang="${o.lang || 'en'}"` : ''} value="${esc(value)}">${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
      const variants = !p ? [] : isLamp
        ? Object.entries(DATA.featured.stock).map(([k, qty]) => ({ name: variantName(k), sku: `LMP-DUNE-${k.toUpperCase()}`, price: k.endsWith('l') ? 489 : 389, qty }))
        : [{ name: t('default_variant'), sku: p.sku, price: p.price, qty: p.stock }];
      editor.setAttribute('aria-label', t(p ? 'edit_product' : 'new_product'));
      editor.innerHTML = `<form method="dialog">
        <header class="editor-head"><div><h2>${t(p ? 'edit_product' : 'new_product')}</h2>${p ? `<p>${esc(L(p.name))}</p>` : ''}</div>
          <button class="icon-btn" value="cancel" aria-label="${t('close')}">${icon('close')}</button></header>
        <div class="editor-body">
          <div class="fields">
            ${field(t('name_en'), p?.name.en || '', { dir: 'ltr', wide: true })}
            ${field(t('name_ar'), p?.name.ar || '', { dir: 'rtl', lang: 'ar', hint: t('fallback_hint') })}
            ${field(t('name_he'), p?.name.he || '', { dir: 'rtl', lang: 'he', hint: t('fallback_hint') })}
            ${field(t('category'), p ? L(category(p.category).name) : '')}
            ${field(t('brand'), p?.brand || '')}
          </div>
          <h3>${t('images')}</h3>
          <div class="thumbs">${p ? (isLamp ? ['lamp', 'lamp-low', 'lamp-top'] : [p.img]).map((n, i) => `<figure>${img(n, L(p.name))}${i === 0 ? `<figcaption>${t('primary_image')}</figcaption>` : ''}</figure>`).join('') : ''}
            <button type="button" class="add-thumb" data-soon>${icon('plus')}<span>${t('add_image')}</span></button></div>
          <h3>${t('variants')}</h3>
          ${variants.length ? `<div class="variant-table" tabindex="0"><table><thead><tr><th>${t('variant')}</th><th>${t('sku')}</th><th>${t('price')}</th><th>${t('stock')}</th></tr></thead><tbody>
            ${variants.map(v => `<tr><td>${v.name}</td><td><bdi dir="ltr">${v.sku}</bdi></td><td>${money(v.price)}</td><td class="qty ${stockState(v.qty)}">${v.qty}</td></tr>`).join('')}</tbody></table></div>` : `<p>—</p>`}
        </div>
        <footer class="editor-foot"><button class="btn secondary" value="cancel">${t('cancel')}</button><button class="btn primary" value="save">${t('save')}</button></footer>
      </form>`;
      editor.returnValue = '';
      editor.showModal();
    };
    editor.addEventListener('close', () => { if (editor.returnValue === 'save') toast(t('saved')); });

    let archiving;
    const openArchive = p => {
      archiving = p;
      confirmBox.innerHTML = `<form method="dialog"><h2>${t('archive_title')}</h2><p>${esc(t('archive_body', { name: L(p.name) }))}</p>
        <div class="confirm-actions"><button class="btn secondary" value="cancel">${t('cancel')}</button><button class="btn danger" value="archive">${t('archive')}</button></div></form>`;
      confirmBox.returnValue = '';
      confirmBox.showModal();
    };
    confirmBox.addEventListener('close', () => {
      if (confirmBox.returnValue === 'archive') { archiving.status = 'archived'; draw(); toast(t('archived_done')); }
    });

    search.addEventListener('input', () => { state.q = search.value; state.page = 1; draw(); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-status],[data-page],[data-clear],[data-edit],[data-archive],[data-new]');
      if (!b) return;
      if (b.dataset.status) { state.status = b.dataset.status; state.page = 1; draw(); tabs.querySelector(`[data-status="${state.status}"]`).focus(); }
      else if (b.dataset.page) { state.page += Number(b.dataset.page); draw(); }
      else if (b.hasAttribute('data-clear')) { state.q = search.value = ''; state.status = 'all'; draw(); search.focus(); }
      else if (b.dataset.edit) openEditor(items.find(p => p.id === b.dataset.edit));
      else if (b.dataset.archive) openArchive(items.find(p => p.id === b.dataset.archive));
      else openEditor(null);
    });
    draw();
    if (params.get('editor')) openEditor(items.find(p => p.id === params.get('editor')));
  }

  const mount = (screens) => {
    const screen = document.body.dataset.screen;
    document.getElementById('app').innerHTML = `<a class="skip" href="#main">${t('skip')}</a>` + screens[screen].html();
    screens[screen].init?.();
    document.title = `Tessel · ${t(screen === 'home' ? 'home' : screen === 'product' ? 'product' : screen)} · ${document.body.dataset.concept}`;
  };

  return { lang, rtl, t, L, esc, money, moneyText, whole, amount, date, img, icon, href, product, category, adminLinks, prefs, toast, variantPicker, stockText, stockState, vatLine, deliveryLine, productCount, variantName, salesChart, productAdmin, mount };
})();

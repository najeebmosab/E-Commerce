/* Concept B Refined. Same mock data and behaviour as Concept B (../shared), new interface. */
(() => {
  /* ---------- strings the refined layout adds: [en, ar, he]. Arabic and Hebrew need native review. ---------- */
  Object.assign(STRINGS, {
    shop_tab: ['Shop', 'المتجر', 'חנות'],
    more: ['More', 'المزيد', 'עוד'],
    prefs_h: ['Language and theme', 'اللغة والمظهر', 'שפה וערכת נושא'],
    theme_h: ['Theme', 'المظهر', 'ערכת נושא'],
    light: ['Light', 'فاتح', 'בהירה'],
    dark: ['Dark', 'داكن', 'כהה'],
    back: ['Back', 'رجوع', 'חזרה'],
    description: ['Description', 'الوصف', 'תיאור'],
    specifications: ['Specifications', 'المواصفات', 'מפרט'],
    delivery_payment: ['Delivery and payment', 'التوصيل والدفع', 'משלוח ותשלום'],
    image_of: ['{a} of {b}', '{a} من {b}', '{a} מתוך {b}'],
    in_stock_n: ['{n} in stock', 'المتوفر: {n}', '{n} במלאי'],
    actions_for: ['Actions for {name}', 'إجراءات: {name}', 'פעולות: {name}'],
  });

  const { t, L, money, amount, img, href, product, category, esc, lang } = UI;
  const D = DATA, F = D.featured;
  const theme = () => document.documentElement.dataset.theme;
  const listSep = lang === 'ar' ? '، ' : ', ';

  /* ---------- one icon family, one meaning per icon ---------- */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.9-3.9"/>',
    bag: '<path d="M6 8h12l1 12.500H5L6 8Z"/><path d="M9 10.500V7a3 3 0 0 1 6 0v3.500"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4.200 4-6.200 7.500-6.200s6.500 2 7.500 6.200"/>',
    shop: '<path d="M4 10.500 12 4l8 6.500V20h-5.500v-5.500h-5V20H4v-9.500Z"/>',
    shapes: '<circle cx="7" cy="7" r="3.500"/><path d="M14 3.500h6.500V10H14zM3.500 14H10v6.500H3.500z"/><path d="m17.2 13.500 3.800 7h-7.600l3.800-7Z"/>',
    globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5.500 5.500 5.500 11.500 0 17-5.500-5.500-5.500-11.500 0-17Z"/>',
    back: '<path d="M20 12H5M11 5.500 4.500 12l6.500 6.500"/>',
    arrow: '<path d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    edit: '<path d="M4 20h4.500L19.500 9 15 4.500 4 15.500V20ZM13 6.500l4.500 4.500"/>',
    archive: '<path d="M3.500 4.500h17V9h-17zM5 9v10.500h14V9M9.500 13h5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500V13M12 16.500v.01" stroke-width="2.200"/>',
    truck: '<path d="M2.500 6h11v10h-11zM13.500 10H18l3.500 3.500V16h-8"/><circle cx="7" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    gauge: '<path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/>',
    package: '<path d="m4 7.500 8-4 8 4v9l-8 4-8-4v-9Z"/><path d="m4 7.500 8 4 8-4M12 11.500v9M8 5.500l8 4"/>',
    warehouse: '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7M7 16.500h10"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
    people: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.7-3.800 3.300-5.600 6.500-5.600s5.800 1.800 6.500 5.600M16 5.300a3.300 3.300 0 0 1 0 6.400M18.500 14.500c1.700.8 2.700 2.400 3 5"/>',
    ticket: '<path d="M3.500 6h17v4a2 2 0 0 0 0 4v4h-17v-4a2 2 0 0 0 0-4V6Z"/><path d="M14.500 7v2M14.500 11v2M14.500 15v2"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    storefront: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6c0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0 0 3-4.500 3-4.500 0Z"/><path d="M10 20v-5h4v5"/>',
    coins: '<ellipse cx="12" cy="6" rx="7.500" ry="2.800"/><path d="M4.500 6v6c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800V6M4.500 12v6c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800v-6"/>',
  };
  const icon = name => `<svg class="icon ${['back', 'arrow', 'chevron'].includes(name) ? 'flip' : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

  const logo = (page = 'home') => `<a class="logo" href="${href(page)}" dir="ltr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8a6 6 0 0 1 6-6h3v3a6 6 0 0 1-6 6H2V8ZM13 2h9v9h-9zM2 13h9v9H2zM22 16a6 6 0 0 1-6 6h-3v-3a6 6 0 0 1 6-6h3v3Z"/></svg><span>Tessel</span></a>`;

  /* each product keeps its own backdrop and relative size everywhere */
  const LOOK = {
    lamp: ['blue', '90%'], 'lamp-rust': ['sky', '90%'], 'lamp-ink': ['sun', '90%'], 'lamp-low': ['blue', '90%'], 'lamp-top': ['blue', '90%'],
    carafe: ['sky', '88%'], vase: ['rose', '86%'], mug: ['sun', '74%'], teapot: ['sage', '94%'], stool: ['stone', '96%'], bowl: ['sage', '92%'], mill: ['stone', '80%'],
  };
  const stage = (name, alt = '', cls = '') => `<span class="stage ${LOOK[name][0]} ${cls}" style="--fit:${LOOK[name][1]}">${img(name, alt)}</span>`;
  // a low-stock row must show the colour that is actually low
  const variantImg = (id, variant) => {
    const colour = variant && F.colors.find(c => c.id === variant.split('-')[0]);
    return colour ? colour.img : product(id).img;
  };

  /* ---------- sheets ---------- */
  const sheet = (id, title, body) => `<dialog class="sheet" id="${id}" aria-labelledby="${id}-h">
    <div class="sheet-head"><h2 id="${id}-h">${title}</h2><form method="dialog"><button class="icon-btn" aria-label="${t('close')}">${icon('close')}</button></form></div>${body}</dialog>`;
  const query = (key, value) => {
    const q = new URLSearchParams(location.search);
    q.set('lang', lang); q.set('theme', theme()); q.set(key, value);
    return '?' + q;
  };
  const prefsBody = () => `<h3>${t('language')}</h3><div class="choice">${[['en', 'English'], ['ar', 'العربية'], ['he', 'עברית']].map(([v, n]) => `<a href="${query('lang', v)}" data-set="tessel-lang" data-value="${v}" lang="${v}" ${v === lang ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</div>
    <h3>${t('theme_h')}</h3><div class="choice">${['light', 'dark'].map(v => `<a href="${query('theme', v)}" data-set="tessel-theme" data-value="${v}" ${v === theme() ? 'aria-current="true"' : ''}>${t(v)}</a>`).join('')}</div>`;
  const prefsButton = () => `<button type="button" class="icon-btn" data-open="prefs" aria-haspopup="dialog" aria-label="${t('prefs_h')}">${icon('globe')}</button>`;

  document.addEventListener('click', e => {
    const opener = e.target.closest('[data-open]');
    if (opener) {
      const d = document.getElementById(opener.dataset.open);
      if (opener.dataset.open === 'prefs') d.querySelector('[data-prefs]').innerHTML = prefsBody();
      d.showModal();
    }
    const set = e.target.closest('[data-set]');
    if (set) { try { localStorage.setItem(set.dataset.set, set.dataset.value); } catch { /* private mode */ } }
    // a tap on the backdrop, or on any action inside a sheet, closes it
    if (e.target.matches('dialog.sheet, dialog.confirm')) e.target.close();
    else if (e.target.closest('dialog.sheet [data-soon], dialog.sheet [data-edit], dialog.sheet [data-archive]')) e.target.closest('dialog').close();
  });

  /* =============== storefront =============== */
  const catLink = (c, active) => `<a href="#" data-soon ${c.id === active ? 'aria-current="true"' : ''}>${L(c.name)}</a>`;
  const cartButton = () => `<a href="#" class="icon-btn" data-soon aria-label="${t('cart')}">${icon('bag')}<span class="badge" data-cart-count>2</span></a>`;

  const storeHead = (active = '') => `
    <header class="s-head"><div class="wrap s-head-in">
      ${logo()}
      <nav class="s-nav" aria-label="${t('categories_nav')}">${D.categories.map(c => catLink(c, active)).join('')}</nav>
      <form class="s-search" role="search" onsubmit="return false">${icon('search')}<label class="sr-only" for="store-q">${t('search')}</label><input id="store-q" type="search" enterkeyhint="search" placeholder="${t('search_ph')}"></form>
      <div class="s-tools">${prefsButton()}<button type="button" class="icon-btn wide-only" data-soon aria-label="${t('account')}">${icon('user')}</button><span class="wide-only">${cartButton()}</span></div>
    </div></header>`;

  const storeTabs = () => `<nav class="tabbar" aria-label="${t('shop_tab')}">
    <a href="${href('home')}" ${document.body.dataset.screen === 'home' ? 'aria-current="page"' : ''}><span class="pill">${icon('shop')}</span><span>${t('shop_tab')}</span></a>
    <button type="button" data-open="cats" aria-haspopup="dialog"><span class="pill">${icon('shapes')}</span><span>${t('categories')}</span></button>
    <a href="#" data-soon><span class="pill">${icon('bag')}<span class="badge" data-cart-count>2</span></span><span>${t('cart')}</span></a>
    <a href="#" data-soon><span class="pill">${icon('user')}</span><span>${t('account')}</span></a>
  </nav>`;

  const storeSheets = () => sheet('cats', t('categories'), `<ul class="menu-list">${D.categories.map(c => `<li><a href="#" data-soon>${stage(c.img)}<span>${L(c.name)}</span><small>${UI.productCount(c.count)}</small></a></li>`).join('')}</ul>`)
    + sheet('prefs', t('prefs_h'), '<div data-prefs></div>');

  const promise = () => `<ul class="promise">
    <li>${icon('truck')}<div><b>${t('delivery_h')}</b><span>${UI.deliveryLine()}</span></div></li>
    <li>${icon('card')}<div><b>${t('payment_h')}</b><span>${t('payment_body')}</span></div></li>
  </ul>`;

  const storeFoot = () => `<footer class="foot"><div class="wrap">
      <div>${logo()}<p>${t('demo_note')}</p></div>
      <div><h2>${t('contact_h')}</h2><p>${L(D.settings.store.address)}<br><bdi dir="ltr">${D.settings.store.phone}</bdi><br><bdi dir="ltr">${D.settings.store.email}</bdi></p></div>
      <div><a class="text-link" href="${href('dashboard')}">${t('admin_link')}${icon('arrow')}</a></div>
    </div></footer>`;

  const card = (p, feature = false) => {
    const link = p.id === 'lamp' ? `href="${href('product')}"` : 'href="#" data-soon';
    const state = UI.stockState(p.stock);
    return `<article class="card ${feature ? 'feature' : ''}">
      <div class="shot">${stage(p.img)}<button type="button" class="quick" data-add ${p.stock ? '' : 'disabled'} aria-label="${t('add_to_cart')}: ${L(p.name)}">${icon('plus')}</button></div>
      <h3><a ${link}>${L(p.name)}</a></h3>
      <span class="card-brand"><bdi>${p.brand}</bdi></span>
      <div class="card-price"><strong>${money(p.price)}</strong>${state === 'ok' ? '' : `<span class="stock ${state}">${UI.stockText(p.stock)}</span>`}</div>
    </article>`;
  };

  const tag = (cls, id) => `<a class="still-tag ${cls}" ${id === 'lamp' ? `href="${href('product')}"` : 'href="#" data-soon'}><b>${money(product(id).price)}</b><span>${L(product(id).name)}</span></a>`;

  const home = {
    html: () => `<div class="store">${storeHead()}
    <main id="main" class="wrap">
      <section class="hero">
        <div class="hero-copy">
          <h1>${t('hero_title')}</h1>
          <p>${t('hero_body')}</p>
          <a class="btn primary" href="${href('product')}">${t('hero_cta')}${icon('arrow')}</a>
        </div>
        <div class="stage sun still">${img('hero', t('hero_body'))}${tag('lamp', 'lamp')}${tag('vase', 'vase')}</div>
      </section>
      <nav class="cat-row" aria-label="${t('shop_by_category')}">
        ${D.categories.map(c => `<a href="#" data-soon>${stage(c.img)}<span>${L(c.name)}<small>${UI.productCount(c.count)}</small></span></a>`).join('')}
      </nav>
      <section class="sec">
        <div class="sec-head"><h2>${t('new_arrivals')}</h2></div>
        <div class="grid">${['lamp', 'carafe', 'vase', 'mug', 'teapot', 'stool', 'bowl'].map((id, i) => card(product(id), i === 0)).join('')}</div>
        <a class="btn secondary block view-all" href="#" data-soon>${t('view_all')}${icon('arrow')}</a>
      </section>
      ${promise()}
    </main>${storeFoot()}${storeTabs()}${storeSheets()}</div>`,
  };

  const productScreen = {
    html: () => {
      const p = product('lamp');
      return `<div class="store product-page">
      <header class="p-bar" id="pbar"><div class="p-bar-in">
        <a class="icon-btn" href="${href('home')}" aria-label="${t('back')}">${icon('back')}</a>
        <span class="title" aria-hidden="true">${L(p.name)}</span>
        ${prefsButton()}${cartButton()}
      </div></header>
      ${storeHead('lighting')}
      <main id="main" class="wrap">
        <nav class="crumbs" aria-label="breadcrumb"><a href="${href('home')}">${t('home')}</a>${icon('chevron')}<a href="#" data-soon>${L(category('lighting').name)}</a>${icon('chevron')}<span aria-current="page">${L(p.name)}</span></nav>
        <div class="pdp">
          <section class="gallery" id="gallery" aria-label="${t('gallery')}"></section>
          <div class="buy-col">
            <div class="buy-head">
              <span class="card-brand"><bdi>${p.brand}</bdi></span>
              <h1>${L(p.name)}</h1>
              <div class="price-block" id="price" aria-live="polite"></div>
            </div>
            <div id="options"></div>
          </div>
          <div class="folds">
              <details open><summary>${t('description')}${icon('chevron')}</summary><div class="body"><p class="lede">${L(F.description)}</p></div></details>
              <details><summary>${t('specifications')}${icon('chevron')}</summary><div class="body"><dl class="specs">
                ${F.specs.map(([k, v]) => `<div><dt>${L(k)}</dt><dd>${L(v)}</dd></div>`).join('')}
                ${F.sizes.map(s => `<div><dt>${t('dimensions')} (${L(s.name)})</dt><dd><bdi dir="ltr">${s.dims}</bdi></dd></div>`).join('')}
              </dl></div></details>
              <details><summary>${t('delivery_payment')}${icon('chevron')}</summary><div class="body">${promise()}</div></details>
          </div>
        </div>
        <section class="sec"><div class="sec-head"><h2>${t('more_to_explore')}</h2></div><div class="rail">${['vase', 'carafe', 'stool', 'teapot'].map(id => card(product(id))).join('')}</div></section>
      </main>
      <div class="buybar" id="buybar"></div>
      ${storeFoot()}${storeSheets()}</div>`;
    },
    init: () => {
      const gallery = document.getElementById('gallery');
      const name = L(product('lamp').name);
      let shownColour;

      // swipeable gallery: scrolling is the gesture, the dots only report and jump
      const drawGallery = v => {
        const n = v.shots.length;
        gallery.classList.toggle('single', n === 1);
        gallery.innerHTML = `<div class="track" tabindex="0" role="group" aria-label="${t('gallery')}">${v.shots.map((s, i) => stage(s, `${name}${listSep}${L(v.color.name)} (${t('image_of', { a: i + 1, b: n })})`)).join('')}</div>
          ${n > 1 ? `<span class="count" aria-hidden="true">${t('image_of', { a: 1, b: n })}</span>` : ''}
          <div class="dots">${n > 1 ? v.shots.map((s, i) => `<button type="button" data-slide="${i}" aria-current="${i === 0}" aria-label="${t('view_n', { n: i + 1 })}">${matchMedia('(min-width: 64em)').matches ? img(s) : ''}</button>`).join('') : ''}</div>`;
        const track = gallery.querySelector('.track');
        track.addEventListener('scroll', () => {
          const i = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth + 8));
          gallery.querySelectorAll('[data-slide]').forEach((d, k) => d.setAttribute('aria-current', k === i));
          const c = gallery.querySelector('.count');
          if (c) c.textContent = t('image_of', { a: i + 1, b: n });
        }, { passive: true });
      };
      gallery.addEventListener('click', e => {
        const d = e.target.closest('[data-slide]');
        if (!d) return;
        const track = gallery.querySelector('.track');
        const dir = UI.rtl ? -1 : 1;
        track.scrollTo({ left: dir * Number(d.dataset.slide) * (track.clientWidth + 8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
      matchMedia('(min-width: 64em)').addEventListener('change', () => { shownColour = null; render(); });

      let current;
      const stepper = v => `<div class="stepper" role="group" aria-label="${t('quantity')}"><button type="button" data-step="-1" aria-label="${t('decrease')}">${icon('minus')}</button><output aria-live="polite">${v.qty}</output><button type="button" data-step="1" aria-label="${t('increase')}">${icon('plus')}</button></div>`;
      const addButton = v => `<button type="button" class="btn primary" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? `${icon('bag')}<span>${t('add_to_cart')}</span><bdi dir="ltr" class="amount">${amount(v.size.price * v.qty)}</bdi>` : t('out_of_stock')}</button>`;
      function render() {
        const v = current;
        const focused = document.activeElement?.closest('[data-color],[data-size],[data-step]');
        const holder = focused?.closest('#options, #buybar')?.id;
        const key = focused && Object.entries(focused.dataset)[0];
        if (shownColour !== v.color.id) { shownColour = v.color.id; drawGallery(v); }
        document.getElementById('price').innerHTML = `<p class="price">${money(v.size.price)}</p><p class="fine">${UI.vatLine(v.size.price)}</p>`;
        document.getElementById('options').innerHTML = `
          <div class="opt-head"><h2>${t('color')}</h2></div>
          <div class="swatches">${F.colors.map(c => `<button type="button" data-color="${c.id}" aria-pressed="${c.id === v.color.id}"><i style="--c:${c.hex}" aria-hidden="true"></i><span>${L(c.name)}</span></button>`).join('')}</div>
          <div class="opt-head"><h2>${t('size')}</h2><span><bdi dir="ltr">${v.size.dims}</bdi></span></div>
          <div class="sizes">${F.sizes.map(s => `<button type="button" data-size="${s.id}" aria-pressed="${s.id === v.size.id}"><b>${L(s.name)}</b><span>${money(s.price)}</span></button>`).join('')}</div>
          <p class="stock-line"><span class="stock ${UI.stockState(v.stock)}" role="status">${UI.stockText(v.stock)}</span></p>
          <div class="inline-buy">${stepper(v)}${addButton(v)}</div>`;
        document.getElementById('buybar').innerHTML = `<div class="buybar-row">${stepper(v)}${addButton(v)}</div>`;
        if (key) document.querySelector(`#${holder} [data-${key[0]}="${key[1]}"]`)?.focus({ preventScroll: true });
      }
      UI.variantPicker(v => { current = v; render(); });

      // the bar repeats the price only once the real one has scrolled away
      const priceEl = document.getElementById('price');
      new IntersectionObserver(([en]) => {
        const gone = !en.isIntersecting && en.boundingClientRect.top < 100;
        document.getElementById('buybar').classList.toggle('show-price', gone);
        document.getElementById('pbar').classList.toggle('scrolled', gone);
      }, { rootMargin: '-56px 0px 0px 0px' }).observe(priceEl);
      if (matchMedia('(min-width: 64em)').matches) document.querySelectorAll('.folds details').forEach((d, i) => { d.open = i < 2; });
    },
  };

  /* =============== admin =============== */
  const NAV = [['dashboard', 'gauge', 'dashboard'], ['products', 'package', 'products'], ['categories', 'shapes'], ['inventory', 'warehouse'], ['orders', 'receipt'], ['customers', 'people'], ['coupons', 'ticket'], ['settings', 'sliders']];
  const navLink = ([key, ic, page], current, pill) => `<a ${page ? `href="${href(page)}"` : 'href="#" data-soon'} ${key === current ? 'aria-current="page"' : ''}>${pill ? `<span class="pill">${icon(ic)}</span>` : icon(ic)}<span>${t(key)}</span></a>`;
  const byKey = k => NAV.find(n => n[0] === k);

  const adminShell = (current, title, actions, body, extra = '') => `
    <div class="admin ${current}-page">
      <aside class="side"><div class="side-in">
        ${logo('dashboard')}
        <nav aria-label="${t('admin_nav')}">${NAV.map(n => navLink(n, current)).join('')}</nav>
        <a class="to-store" href="${href('home')}">${icon('storefront')}<span>${t('view_store')}</span></a>
      </div></aside>
      <div class="a-body">
        <header class="a-head"><h1>${title}</h1>${actions}${prefsButton()}</header>
        <main id="main" class="a-main">${body}</main>
      </div>
      <nav class="tabbar" aria-label="${t('admin_nav')}">
        ${['dashboard', 'products', 'orders', 'inventory'].map(k => navLink(byKey(k), current, true)).join('')}
        <button type="button" data-open="more" aria-haspopup="dialog"><span class="pill">${icon('more')}</span><span>${t('more')}</span></button>
      </nav>
      ${extra}
      ${sheet('more', t('more'), `<ul class="menu-list">${['categories', 'customers', 'coupons', 'settings'].map(k => `<li>${navLink(byKey(k), current)}</li>`).join('')}<li><a href="${href('home')}">${icon('storefront')}<span>${t('view_store')}</span></a></li></ul>`)}
      ${sheet('prefs', t('prefs_h'), '<div data-prefs></div>')}
    </div>`;

  const chip = (kind, text) => `<span class="chip ${kind}">${text}</span>`;
  const shortDate = d => UI.date(d);

  const dashboard = {
    html: () => adminShell('dashboard', t('dashboard'), '', `<div class="dash">
      <div class="alert" role="note">${icon('alert')}<div><b>${t('refund_title')}</b><p>${t('refund_body')}</p></div><button type="button" class="btn" data-soon>${t('review_order')}</button></div>
      <dl class="kpis">
        <div class="main"><dt>${icon('coins')}${t('total_sales')}</dt><dd class="value num">${money(D.dashboard.totalSales)}</dd><dd class="note">${t('total_sales_note')}</dd></div>
        <div><dt>${icon('receipt')}${t('total_orders')}</dt><dd class="value num">${D.dashboard.totalOrders}</dd><dd class="note">${t('total_orders_note')}</dd></div>
        <div><dt>${icon('people')}${t('total_customers')}</dt><dd class="value num">${D.dashboard.totalCustomers}</dd><dd class="note">${t('total_customers_note')}</dd></div>
      </dl>
      <section class="block chart-block" id="chart"></section>
      <section class="block low-block">
        <div class="block-head"><h2>${t('low_stock')}</h2><p>${t('low_stock_note', { n: D.lowStock.length, t: D.settings.lowStock })}</p></div>
        <ul class="rows low-list">${D.lowStock.slice(0, 5).map(l => `<li>${stage(variantImg(l.id, l.variant))}<span><b>${L(product(l.id).name)}</b><small>${UI.variantName(l.variant)}</small></span>${chip(l.qty ? 'low' : 'out', l.qty ? t('units_left', { n: l.qty }) : t('out_of_stock'))}</li>`).join('')}</ul>
      </section>
      <section class="block orders-block">
        <div class="block-head"><h2>${t('recent_orders')}</h2></div>
        <ul class="rows order-cards">${D.orders.map(o => `<li>
          <a href="#" data-soon><b><bdi>${o.customer}</bdi></b><span class="sub"><bdi dir="ltr">${o.id}</bdi><span>${shortDate(o.date)}</span></span></a>
          <span class="amount">${money(o.total)}</span>
          <span class="states">${chip(o.status, t('st_' + o.status))}${chip(o.payment, `${t('payment_status')}: ${t('pay_' + o.payment)}`)}</span></li>`).join('')}</ul>
        <table class="orders-table">
          <thead><tr><th>${t('order')}</th><th>${t('customer')}</th><th>${t('order_status')}</th><th>${t('payment_status')}</th><th class="end">${t('total')}</th></tr></thead>
          <tbody>${D.orders.map(o => `<tr><td><a href="#" data-soon><bdi dir="ltr">${o.id}</bdi></a></td><td><bdi>${o.customer}</bdi><div class="sub">${shortDate(o.date)}</div></td><td>${chip(o.status, t('st_' + o.status))}</td><td>${chip(o.payment, t('pay_' + o.payment))}</td><td class="end">${money(o.total)}</td></tr>`).join('')}</tbody>
        </table>
      </section>
      <section class="block best-block">
        <div class="block-head"><h2>${t('best_sellers')}</h2></div>
        <ol class="rows best-list">${D.bestSellers.map(([id, n]) => `<li>${stage(product(id).img)}<span><b>${L(product(id).name)}</b><i style="--w:${n / D.bestSellers[0][1]}"></i></span><span class="sold">${t('units_sold', { n })}</span></li>`).join('')}</ol>
      </section>
    </div>`),
    init: () => UI.salesChart(document.getElementById('chart'), 'bar'),
  };

  const stockLabel = n => n === 0 ? t('out_of_stock') : n <= D.settings.lowStock ? t('only_left', { n }) : t('in_stock_n', { n });
  const variantsLabel = n => n > 1 ? t('variants_n', { n }) : t('one_variant');

  const products = {
    html: () => adminShell('products', t('products'),
      `<button type="button" class="btn secondary" data-soon>${t('manage_brands')}</button><button type="button" class="btn primary wide-only" data-new>${icon('plus')}<span>${t('add_product')}</span></button>`, `
      <div class="tools">
        <label class="search">${icon('search')}<span class="sr-only">${t('search_products')}</span><input type="search" id="q" enterkeyhint="search" placeholder="${t('search_products')}"></label>
        <div class="filters" role="group" aria-label="${t('filter_status')}" id="tabs"></div>
      </div>
      <div data-list-wrap>
        <div class="plist-head" aria-hidden="true"><span>${t('product')}</span><span class="h-sku">${t('sku')}</span><span class="h-cat">${t('category')}</span><span>${t('price')}</span><span>${t('stock')}</span><span>${t('status')}</span><span></span></div>
        <ul class="plist" id="list"></ul>
      </div>
      <div class="empty" id="empty" hidden></div>
      <div class="pager" id="pager"></div>`,
      `<button type="button" class="btn primary fab" data-new>${icon('plus')}<span>${t('add_product')}</span></button>${sheet('row-actions', '<span id="row-name"></span>', '<ul class="menu-list" id="row-menu"></ul>')}`),
    init: () => {
      UI.productAdmin({
        list: document.getElementById('list'), empty: document.getElementById('empty'), pager: document.getElementById('pager'),
        search: document.getElementById('q'), tabs: document.getElementById('tabs'),
        row: p => {
          const state = UI.stockState(p.stock), name = esc(L(p.name)), cat = L(category(p.category).name);
          return `<li data-row="${p.id}">
            ${stage(p.img, '', 'c-img')}
            <div class="c-name"><button type="button" data-edit="${p.id}">${name}</button><span class="brandline"><bdi>${p.brand}</bdi>${listSep}${variantsLabel(p.variants)}<span class="also">${listSep}${cat}${listSep}<bdi dir="ltr">${p.sku}</bdi></span></span></div>
            <div class="c-meta"><span>${cat}</span><bdi>${p.brand}</bdi><bdi dir="ltr">${p.sku}</bdi></div>
            <span class="c-sku"><bdi dir="ltr">${p.sku}</bdi></span>
            <span class="c-cat">${cat}</span>
            <span class="c-price">${money(p.price)}</span>
            <span class="c-stock ${state}"><span class="meter ${state}" aria-hidden="true"><i style="--w:${Math.min(1, p.stock / 50)}"></i></span><span>${stockLabel(p.stock)}</span></span>
            <span class="c-status">${chip(p.status, t(p.status))}</span>
            <span class="c-act">
              <button type="button" class="icon-btn mob" data-actions="${p.id}" data-status-now="${p.status}" aria-haspopup="dialog" aria-label="${t('actions_for', { name })}">${icon('more')}</button>
              <button type="button" class="icon-btn desk" data-edit="${p.id}" aria-label="${t('edit')}: ${name}">${icon('edit')}</button>
              ${p.status !== 'archived' ? `<button type="button" class="icon-btn desk" data-archive="${p.id}" aria-label="${t('archive')}: ${name}">${icon('archive')}</button>` : '<span class="icon-btn desk"></span>'}
            </span>
          </li>`;
        },
      });
      document.addEventListener('click', e => {
        const b = e.target.closest('[data-actions]');
        if (!b) return;
        const id = b.dataset.actions;
        document.getElementById('row-name').textContent = L(product(id).name);
        document.getElementById('row-menu').innerHTML = `<li><button type="button" data-edit="${id}">${icon('edit')}<span>${t('edit')}</span></button></li>
          ${b.dataset.statusNow !== 'archived' ? `<li><button type="button" class="danger-item" data-archive="${id}">${icon('archive')}<span>${t('archive')}</span></button></li>` : ''}`;
        document.getElementById('row-actions').showModal();
      });
      // phone layout shows variants as cards, so every cell needs its column name
      const label = () => document.querySelectorAll('.variant-table').forEach(w => {
        const heads = [...w.querySelectorAll('th')].map(th => th.textContent);
        w.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { td.dataset.label = heads[i]; }));
      });
      const editor = document.querySelector('dialog.editor');
      new MutationObserver(label).observe(editor, { childList: true });
      label();
    },
  };

  UI.mount({ home, product: productScreen, dashboard, products });
  document.title = `Tessel · ${document.querySelector('h1')?.textContent.trim()} · Concept B Refined`;
})();

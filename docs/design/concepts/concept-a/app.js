/* Concept A: Editorial Luxury. The store reads like a printed catalogue. */
(() => {
  const { t, L, money, img, icon, href, product, category, esc } = UI;
  const D = DATA;
  const published = D.products.filter(p => p.status === 'published');

  const storeHead = () => `
    <header class="mast">
      <div class="mast-row">
        <nav class="mast-cats" aria-label="${t('categories_nav')}">${D.categories.slice(0, 5).map(c => `<a href="#" data-soon>${L(c.name)}</a>`).join('')}</nav>
        <a class="wordmark" href="${href('home')}" dir="ltr">Tessel</a>
        <div class="mast-tools">
          <button type="button" class="icon-btn" data-soon aria-label="${t('search')}">${icon('search')}</button>
          ${UI.prefs()}
          <button type="button" class="icon-btn account" data-soon aria-label="${t('account')}">${icon('user')}</button>
          <a href="#" class="cart-link" data-soon>${t('cart')} (<span data-cart-count>2</span>)</a>
        </div>
      </div>
    </header>`;

  const storeFoot = () => `
    <footer class="foot">
      <div><p class="foot-mark" dir="ltr">Tessel</p><p>${t('demo_note')}</p></div>
      <div><h2>${t('delivery_h')}</h2><p>${UI.deliveryLine()}</p></div>
      <div><h2>${t('payment_h')}</h2><p>${t('payment_body')}</p></div>
      <div><h2>${t('contact_h')}</h2><p>${L(D.settings.store.address)}<br><bdi dir="ltr">${D.settings.store.phone}</bdi><br><bdi dir="ltr">${D.settings.store.email}</bdi></p>
        <a class="under" href="${href('dashboard')}">${t('admin_link')}</a></div>
    </footer>`;

  const plate = (p, cls = '') => `
    <article class="plate ${cls}">
      <a href="${p.id === 'lamp' ? href('product') : '#'}" ${p.id === 'lamp' ? '' : 'data-soon'}>
        <span class="plate-img">${img(p.img, L(p.name))}</span>
        <span class="plate-cap"><span class="plate-name">${L(p.name)}</span>${money(p.price)}</span>
        <span class="plate-sub"><bdi>${p.brand}</bdi>${p.stock <= D.settings.lowStock ? `<em class="${UI.stockState(p.stock)}">${UI.stockText(p.stock)}</em>` : ''}</span>
      </a>
    </article>`;

  const home = {
    html: () => `${storeHead()}
    <main id="main">
      <section class="spread">
        <div class="spread-text">
          <h1>${t('hero_title')}</h1>
          <p>${t('hero_body')}</p>
          <a class="btn primary" href="${href('product')}">${t('hero_cta')}</a>
        </div>
        <div class="spread-art">${img('hero', L(product('lamp').name))}</div>
      </section>

      <nav class="index" aria-label="${t('shop_by_category')}">
        <h2>${t('shop_by_category')}</h2>
        <ul>${D.categories.map(c => `<li><a href="#" data-soon><span>${L(c.name)}</span><small>${UI.productCount(c.count)}</small></a></li>`).join('')}</ul>
      </nav>

      <section class="arrivals">
        <div class="section-head"><h2>${t('new_arrivals')}</h2><a class="under" href="#" data-soon>${t('view_all')}</a></div>
        <div class="plates">
          ${plate(product('lamp'), 'big')}
          ${plate(product('carafe'))}
          ${plate(product('vase'))}
          ${plate(product('teapot'), 'wide')}
          ${plate(product('mug'))}
          ${plate(product('stool'))}
          ${plate(product('bowl'))}
        </div>
      </section>
    </main>${storeFoot()}`,
  };

  const F = D.featured;
  const productScreen = {
    html: () => `${storeHead()}
    <main id="main" class="pdp">
      <nav class="crumbs" aria-label="breadcrumb"><a href="${href('home')}">${t('home')}</a><span>/</span><a href="#" data-soon>${L(category('lighting').name)}</a><span>/</span><span aria-current="page">${L(product('lamp').name)}</span></nav>
      <div class="pdp-grid">
        <section class="pdp-gallery" aria-label="${t('gallery')}" id="gallery"></section>
        <section class="pdp-info">
          <p class="pdp-brand"><bdi>${product('lamp').brand}</bdi></p>
          <h1>${L(product('lamp').name)}</h1>
          <div id="price" aria-live="polite"></div>
          <p class="pdp-desc">${L(F.description)}</p>
          <div id="options"></div>
          <dl class="pdp-terms">
            <div><dt>${t('delivery_h')}</dt><dd>${UI.deliveryLine()}</dd></div>
            <div><dt>${t('payment_h')}</dt><dd>${t('payment_body')}</dd></div>
          </dl>
          <details open><summary>${t('details')}</summary><dl class="specs">
            ${F.specs.map(([k, v]) => `<div><dt>${L(k)}</dt><dd>${L(v)}</dd></div>`).join('')}
            ${F.sizes.map(s => `<div><dt>${t('dimensions')}, ${L(s.name)}</dt><dd><bdi dir="ltr">${s.dims}</bdi></dd></div>`).join('')}
          </dl></details>
        </section>
      </div>
      <section class="arrivals related">
        <div class="section-head"><h2>${t('more_to_explore')}</h2></div>
        <div class="plates four">${['vase', 'carafe', 'stool', 'teapot'].map(id => plate(product(id))).join('')}</div>
      </section>
    </main>${storeFoot()}`,
    init: () => UI.variantPicker(v => {
      const name = L(product('lamp').name);
      const focused = document.activeElement?.closest('[data-color],[data-size],[data-step],[data-shot]');
      const key = focused && Object.entries(focused.dataset)[0];
      document.getElementById('gallery').innerHTML = `
        <figure class="shot main">${img(v.shot, `${name}, ${L(v.color.name)}`)}</figure>
        ${v.shots.length > 1 ? `<div class="shot-row">${v.shots.map((s, i) => `<button type="button" class="shot" data-shot="${i}" aria-pressed="${i === v.shotIndex}" aria-label="${t('view_n', { n: i + 1 })}">${img(s)}</button>`).join('')}</div>` : ''}`;
      document.getElementById('price').innerHTML = `<p class="pdp-price">${money(v.size.price)}</p><p class="fine">${UI.vatLine(v.size.price)}</p>`;
      document.getElementById('options').innerHTML = `
        <fieldset><legend>${t('color')}: <b>${L(v.color.name)}</b></legend><div class="swatches">
          ${F.colors.map(c => `<button type="button" data-color="${c.id}" aria-pressed="${c.id === v.color.id}" style="--sw:${c.hex}"><span class="sr-only">${L(c.name)}</span></button>`).join('')}</div></fieldset>
        <fieldset><legend>${t('size')}</legend><div class="sizes">
          ${F.sizes.map(s => `<button type="button" data-size="${s.id}" aria-pressed="${s.id === v.size.id}"><span>${L(s.name)}</span><small><bdi dir="ltr">${s.dims}</bdi></small></button>`).join('')}</div></fieldset>
        <p class="stock ${UI.stockState(v.stock)}">${UI.stockText(v.stock)}</p>
        <div class="buy">
          <div class="stepper" role="group" aria-label="${t('quantity')}"><button type="button" data-step="-1" aria-label="${t('decrease')}">${icon('minus')}</button><output>${v.qty}</output><button type="button" data-step="1" aria-label="${t('increase')}">${icon('plus')}</button></div>
          <button type="button" class="btn primary" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? t('add_to_cart') : t('out_of_stock')}</button>
        </div>`;
      if (key) document.querySelector(`[data-${key[0]}="${key[1]}"]`)?.focus();
    }),
  };

  const adminShell = (current, body) => `
    <header class="desk-head">
      <a class="wordmark" href="${href('home')}" dir="ltr">Tessel</a>
      <nav aria-label="${t('admin_nav')}">${UI.adminLinks(current, false)}</nav>
      <div class="mast-tools"><a class="under view-store" href="${href('home')}">${t('view_store')}</a>${UI.prefs()}</div>
    </header>
    <main id="main" class="desk">${body}</main>`;

  const status = (kind, key) => `<span class="status ${kind}">${t(key)}</span>`;

  const dashboard = {
    html: () => adminShell('dashboard', `
      <div class="desk-title"><h1>${t('dashboard')}</h1><p>${UI.date(D.dashboard.today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      <aside class="notice" role="note">${icon('alert')}<div><strong>${t('refund_title')}</strong><span>${t('refund_body')}</span></div><a class="under" href="#" data-soon>${t('review_order')}</a></aside>
      <dl class="figures">
        <div><dt>${t('total_sales')}</dt><dd class="num">${money(D.dashboard.totalSales)}</dd><dd class="fine">${t('total_sales_note')}</dd></div>
        <div><dt>${t('total_orders')}</dt><dd class="num">${D.dashboard.totalOrders}</dd><dd class="fine">${t('total_orders_note')}</dd></div>
        <div><dt>${t('total_customers')}</dt><dd class="num">${D.dashboard.totalCustomers}</dd><dd class="fine">${t('total_customers_note')}</dd></div>
      </dl>
      <section class="chart-block" id="chart"></section>
      <div class="desk-cols">
        <section>
          <h2>${t('recent_orders')}</h2>
          <div class="scroll" tabindex="0"><table class="ledger">
            <thead><tr><th>${t('order')}</th><th>${t('customer')}</th><th>${t('order_status')}</th><th>${t('payment_status')}</th><th class="end">${t('total')}</th></tr></thead>
            <tbody>${D.orders.map(o => `<tr><td data-th="${t('order')}"><bdi dir="ltr">${o.id}</bdi><small>${UI.date(o.date)}</small></td><td data-th="${t('customer')}"><bdi>${o.customer}</bdi></td><td data-th="${t('order_status')}">${status(o.status, 'st_' + o.status)}</td><td data-th="${t('payment_status')}">${status(o.payment, 'pay_' + o.payment)}</td><td class="end" data-th="${t('total')}">${money(o.total)}</td></tr>`).join('')}</tbody>
          </table></div>
        </section>
        <div class="margin-col">
          <section>
            <h2>${t('low_stock')}</h2>
            <p class="fine">${t('low_stock_note', { n: D.lowStock.length, t: D.settings.lowStock })}</p>
            <ul class="rows">${D.lowStock.slice(0, 5).map(l => `<li>${img(product(l.id).img)}<span>${L(product(l.id).name)}<small>${UI.variantName(l.variant)}</small></span><b class="${UI.stockState(l.qty)}">${l.qty ? t('units_left', { n: l.qty }) : t('out_of_stock')}</b></li>`).join('')}</ul>
          </section>
          <section>
            <h2>${t('best_sellers')}</h2>
            <ol class="rows ranked">${D.bestSellers.map(([id, n], i) => `<li><i>${i + 1}</i>${img(product(id).img)}<span>${L(product(id).name)}</span><b>${t('units_sold', { n })}</b></li>`).join('')}</ol>
          </section>
        </div>
      </div>`),
    init: () => UI.salesChart(document.getElementById('chart'), 'line'),
  };

  const products = {
    html: () => adminShell('products', `
      <div class="desk-title"><h1>${t('products')}</h1>
        <div class="title-actions"><button type="button" class="btn secondary" data-soon>${t('manage_brands')}</button><button type="button" class="btn primary" data-new>${t('add_product')}</button></div></div>
      <div class="toolbar">
        <div class="tabs" role="group" aria-label="${t('filter_status')}" id="tabs"></div>
        <label class="search">${icon('search')}<span class="sr-only">${t('search_products')}</span><input type="search" id="q" placeholder="${t('search_products')}"></label>
      </div>
      <div data-list-wrap>
        <div class="cat-head" aria-hidden="true"><span>${t('product')}</span><span>${t('category')}</span><span>${t('price')}</span><span>${t('stock')}</span><span>${t('status')}</span><span></span></div>
        <ul class="catalogue" id="list"></ul>
      </div>
      <div class="empty" id="empty" hidden></div>
      <div class="pager" id="pager"></div>`),
    init: () => UI.productAdmin({
      list: document.getElementById('list'), empty: document.getElementById('empty'), pager: document.getElementById('pager'),
      search: document.getElementById('q'), tabs: document.getElementById('tabs'),
      row: p => `<li>
        <div class="c-name">${img(p.img)}<span><span class="serif">${esc(L(p.name))}</span><small><bdi dir="ltr">${p.sku}</bdi>, ${p.variants > 1 ? t('variants_n', { n: p.variants }) : t('one_variant')}</small></span></div>
        <div class="c-cat">${L(category(p.category).name)}<small><bdi>${p.brand}</bdi></small></div>
        <div class="c-price">${money(p.price)}</div>
        <div class="c-stock ${UI.stockState(p.stock)}">${p.stock === 0 ? t('out_of_stock') : p.stock <= D.settings.lowStock ? t('only_left', { n: p.stock }) : p.stock}</div>
        <div class="c-status">${status(p.status, p.status)}</div>
        <div class="c-act"><button type="button" class="icon-btn" data-edit="${p.id}" aria-label="${t('edit')}: ${esc(L(p.name))}">${icon('edit')}</button>${p.status !== 'archived' ? `<button type="button" class="icon-btn" data-archive="${p.id}" aria-label="${t('archive')}: ${esc(L(p.name))}">${icon('archive')}</button>` : '<span class="icon-btn"></span>'}</div>
      </li>`,
    }),
  };

  UI.mount({ home, product: productScreen, dashboard, products });
})();

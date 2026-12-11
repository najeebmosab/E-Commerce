/* Concept B: Modern Digital Commerce. Search first, dense, everything one step away. */
(() => {
  const { t, L, money, img, icon, href, product, category, esc } = UI;
  const D = DATA;

  const logo = () => `<a class="logo" href="${href('home')}" dir="ltr"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="9" height="9" rx="2"/><rect x="13" y="2" width="9" height="9" rx="4.500"/><rect x="2" y="13" width="9" height="9" rx="4.500"/><rect x="13" y="13" width="9" height="9" rx="2"/></svg><span>Tessel</span></a>`;

  const storeHead = (active = '') => `
    <header class="top">
      <div class="top-row wrap">
        ${logo()}
        <form class="searchbar" role="search" onsubmit="return false">${icon('search')}<label class="sr-only" for="store-q">${t('search')}</label><input id="store-q" type="search" placeholder="${t('search_ph')}"><button type="button" class="btn primary" data-soon>${t('search')}</button></form>
        <div class="top-tools">
          ${UI.prefs()}
          <button type="button" class="icon-btn account" data-soon aria-label="${t('account')}">${icon('user')}</button>
          <a href="#" class="cart-btn" data-soon aria-label="${t('cart')}">${icon('bag')}<span class="cart-label">${t('cart')}</span><b data-cart-count>2</b></a>
        </div>
      </div>
      <nav class="cats wrap" aria-label="${t('categories_nav')}">${D.categories.map(c => `<a href="#" data-soon ${c.id === active ? 'aria-current="true"' : ''}>${L(c.name)}</a>`).join('')}</nav>
    </header>`;

  const storeFoot = () => `
    <footer class="foot"><div class="wrap foot-grid">
      <div>${logo()}<p>${t('demo_note')}</p></div>
      <div><h2>${t('contact_h')}</h2><p>${L(D.settings.store.address)}<br><bdi dir="ltr">${D.settings.store.phone}</bdi><br><bdi dir="ltr">${D.settings.store.email}</bdi></p></div>
      <div><a class="text-link" href="${href('dashboard')}">${t('admin_link')}</a></div>
    </div></footer>`;

  const assurances = () => `<ul class="assure">
    <li>${icon('truck')}<div><b>${t('delivery_h')}</b><span>${UI.deliveryLine()}</span></div></li>
    <li>${icon('card')}<div><b>${t('payment_h')}</b><span>${t('payment_body')}</span></div></li>
  </ul>`;

  const card = p => `
    <article class="card">
      <a class="card-img" href="${p.id === 'lamp' ? href('product') : '#'}" ${p.id === 'lamp' ? '' : 'data-soon'} tabindex="-1" aria-hidden="true">${img(p.img)}</a>
      <div class="card-body">
        <span class="card-brand"><bdi>${p.brand}</bdi></span>
        <h3><a href="${p.id === 'lamp' ? href('product') : '#'}" ${p.id === 'lamp' ? '' : 'data-soon'}>${L(p.name)}</a></h3>
        <span class="stock ${UI.stockState(p.stock)}">${UI.stockText(p.stock)}</span>
        <div class="card-foot"><strong>${money(p.price)}</strong>
          <button type="button" class="add" data-add ${p.stock ? '' : 'disabled'} aria-label="${t('add_to_cart')}: ${L(p.name)}">${icon('plus')}</button></div>
      </div>
    </article>`;

  const home = {
    html: () => `${storeHead()}
    <main id="main" class="wrap">
      <section class="promo">
        <div class="promo-main">
          <div class="promo-text">
            <h1>${t('hero_title')}</h1>
            <p>${t('hero_body')}</p>
            <a class="btn invert" href="${href('product')}">${t('hero_cta')}</a>
          </div>
          ${img('lamp', L(product('lamp').name), 'promo-img')}
        </div>
        <div class="promo-side">
          ${['carafe', 'teapot'].map(id => `<a class="promo-tile" href="#" data-soon><div><b>${L(product(id).name)}</b><span>${money(product(id).price)}</span></div>${img(product(id).img)}</a>`).join('')}
        </div>
      </section>

      <nav class="cat-tiles" aria-label="${t('shop_by_category')}">
        ${D.categories.map(c => `<a href="#" data-soon>${img(c.img)}<span><b>${L(c.name)}</b><small>${UI.productCount(c.count)}</small></span></a>`).join('')}
      </nav>

      <section>
        <div class="section-head"><h2>${t('new_arrivals')}</h2><a class="text-link" href="#" data-soon>${t('view_all')}</a></div>
        <div class="grid">${['lamp', 'carafe', 'vase', 'mug', 'teapot', 'stool', 'bowl'].map(id => card(product(id))).join('')}
          <a class="more-card" href="#" data-soon><span>${t('view_all')}</span>${icon('chevron')}</a></div>
      </section>
      ${assurances()}
    </main>${storeFoot()}`,
  };

  const F = D.featured;
  const productScreen = {
    html: () => `${storeHead('lighting')}
    <main id="main" class="wrap">
      <nav class="crumbs" aria-label="breadcrumb"><a href="${href('home')}">${t('home')}</a>${icon('chevron')}<a href="#" data-soon>${L(category('lighting').name)}</a>${icon('chevron')}<span aria-current="page">${L(product('lamp').name)}</span></nav>
      <div class="pdp">
        <section class="viewer" aria-label="${t('gallery')}" id="gallery"></section>
        <section class="buybox">
          <span class="card-brand"><bdi>${product('lamp').brand}</bdi></span>
          <h1>${L(product('lamp').name)}</h1>
          <div id="price" aria-live="polite"></div>
          <div id="options"></div>
          ${assurances()}
        </section>
      </div>
      <section class="info">
        <div><h2>${t('details')}</h2><p>${L(F.description)}</p></div>
        <dl class="specs">
          ${F.specs.map(([k, v]) => `<div><dt>${L(k)}</dt><dd>${L(v)}</dd></div>`).join('')}
          ${F.sizes.map(s => `<div><dt>${t('dimensions')}, ${L(s.name)}</dt><dd><bdi dir="ltr">${s.dims}</bdi></dd></div>`).join('')}
        </dl>
      </section>
      <section><div class="section-head"><h2>${t('more_to_explore')}</h2></div><div class="grid">${['vase', 'carafe', 'stool', 'teapot'].map(id => card(product(id))).join('')}</div></section>
    </main>
    <div class="sticky-buy" id="sticky"></div>
    ${storeFoot()}`,
    init: () => UI.variantPicker(v => {
      const name = L(product('lamp').name);
      const focused = document.activeElement?.closest('[data-color],[data-size],[data-step],[data-shot]');
      const key = focused && Object.entries(focused.dataset)[0];
      document.getElementById('gallery').innerHTML = `
        <div class="rail">${v.shots.map((s, i) => `<button type="button" data-shot="${i}" aria-pressed="${i === v.shotIndex}" aria-label="${t('view_n', { n: i + 1 })}">${img(s)}</button>`).join('')}</div>
        <figure class="stage">${img(v.shot, `${name}, ${L(v.color.name)}`)}</figure>`;
      document.getElementById('price').innerHTML = `<p class="price">${money(v.size.price)}</p><p class="fine">${UI.vatLine(v.size.price)}</p>`;
      document.getElementById('options').innerHTML = `
        <h2 class="opt">${t('color')}<span>${L(v.color.name)}</span></h2>
        <div class="color-opts">${F.colors.map(c => `<button type="button" data-color="${c.id}" aria-pressed="${c.id === v.color.id}">${img(c.img)}<span>${L(c.name)}</span></button>`).join('')}</div>
        <h2 class="opt">${t('size')}<span><bdi dir="ltr">${v.size.dims}</bdi></span></h2>
        <div class="size-opts">${F.sizes.map(s => `<button type="button" data-size="${s.id}" aria-pressed="${s.id === v.size.id}"><b>${L(s.name)}</b><span>${money(s.price)}</span></button>`).join('')}</div>
        <p class="stock ${UI.stockState(v.stock)}">${UI.stockText(v.stock)}</p>
        <div class="buy">
          <div class="stepper" role="group" aria-label="${t('quantity')}"><button type="button" data-step="-1" aria-label="${t('decrease')}">${icon('minus')}</button><output>${v.qty}</output><button type="button" data-step="1" aria-label="${t('increase')}">${icon('plus')}</button></div>
          <button type="button" class="btn primary big" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? `${icon('bag')}${t('add_to_cart')}` : t('out_of_stock')}</button>
        </div>`;
      document.getElementById('sticky').innerHTML = `<div><strong>${money(v.size.price)}</strong><span>${L(v.color.name)}, ${L(v.size.name)}</span></div><button type="button" class="btn primary" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? t('add_to_cart') : t('out_of_stock')}</button>`;
      if (key) document.querySelector(`[data-${key[0]}="${key[1]}"]`)?.focus();
    }),
  };

  const adminShell = (current, title, actions, body) => `
    <div class="app">
      <aside class="side">
        ${logo()}
        <nav aria-label="${t('admin_nav')}">${UI.adminLinks(current)}</nav>
        <a class="side-store" href="${href('home')}">${icon('chevron')}<span>${t('view_store')}</span></a>
      </aside>
      <div class="app-main">
        <header class="bar"><h1>${title}</h1><div class="bar-tools">${UI.prefs()}${actions}</div></header>
        <main id="main">${body}</main>
      </div>
    </div>`;

  const chip = (kind, key) => `<span class="chip ${kind}">${t(key)}</span>`;

  const dashboard = {
    html: () => adminShell('dashboard', t('dashboard'), '', `
      <div class="alert" role="note">${icon('alert')}<div><b>${t('refund_title')}</b><span>${t('refund_body')}</span></div><button type="button" class="btn secondary" data-soon>${t('review_order')}</button></div>
      <dl class="kpis panel">
        <div><dt>${icon('receipt')}${t('total_sales')}</dt><dd class="num">${money(D.dashboard.totalSales)}</dd><dd class="fine">${t('total_sales_note')}</dd></div>
        <div><dt>${icon('box')}${t('total_orders')}</dt><dd class="num">${D.dashboard.totalOrders}</dd><dd class="fine">${t('total_orders_note')}</dd></div>
        <div><dt>${icon('people')}${t('total_customers')}</dt><dd class="num">${D.dashboard.totalCustomers}</dd><dd class="fine">${t('total_customers_note')}</dd></div>
      </dl>
      <div class="dash">
        <section class="panel chart-panel" id="chart"></section>
        <section class="panel low">
          <h2>${t('low_stock')}</h2><p class="fine">${t('low_stock_note', { n: D.lowStock.length, t: D.settings.lowStock })}</p>
          <ul>${D.lowStock.slice(0, 5).map(l => `<li>${img(product(l.id).img)}<span><b>${L(product(l.id).name)}</b><small>${UI.variantName(l.variant)}</small></span><em class="chip ${l.qty ? 'pending' : 'delivery_failed'}">${l.qty ? t('units_left', { n: l.qty }) : t('out_of_stock')}</em></li>`).join('')}</ul>
        </section>
        <section class="panel orders">
          <h2>${t('recent_orders')}</h2>
          <div class="scroll" tabindex="0"><table class="data">
            <thead><tr><th>${t('order')}</th><th>${t('customer')}</th><th>${t('date')}</th><th>${t('order_status')}</th><th>${t('payment_status')}</th><th class="end">${t('total')}</th></tr></thead>
            <tbody>${D.orders.map(o => `<tr><td class="o-id"><a href="#" data-soon><bdi dir="ltr">${o.id}</bdi></a></td><td class="o-cust"><bdi>${o.customer}</bdi></td><td class="o-date">${UI.date(o.date)}</td><td class="o-st">${chip(o.status, 'st_' + o.status)}</td><td class="o-pay">${chip(o.payment, 'pay_' + o.payment)}</td><td class="end o-total">${money(o.total)}</td></tr>`).join('')}</tbody>
          </table></div>
        </section>
        <section class="panel best">
          <h2>${t('best_sellers')}</h2>
          <ol>${D.bestSellers.map(([id, n]) => `<li>${img(product(id).img)}<span><b>${L(product(id).name)}</b><i style="--w:${n / D.bestSellers[0][1]}"></i></span><small>${t('units_sold', { n })}</small></li>`).join('')}</ol>
        </section>
      </div>`),
    init: () => UI.salesChart(document.getElementById('chart'), 'bar'),
  };

  const products = {
    html: () => adminShell('products', t('products'),
      `<button type="button" class="btn secondary brands" data-soon>${t('manage_brands')}</button><button type="button" class="btn primary" data-new>${icon('plus')}<span>${t('add_product')}</span></button>`, `
      <div class="panel table-panel">
        <div class="toolbar">
          <div class="segmented" role="group" aria-label="${t('filter_status')}" id="tabs"></div>
          <label class="filter">${icon('search')}<span class="sr-only">${t('search_products')}</span><input type="search" id="q" placeholder="${t('search_products')}"></label>
        </div>
        <div data-list-wrap><table class="data ptable">
          <thead><tr><th>${t('product')}</th><th>${t('sku')}</th><th>${t('category')}</th><th class="end">${t('price')}</th><th>${t('stock')}</th><th>${t('status')}</th><th><span class="sr-only">${t('actions')}</span></th></tr></thead>
          <tbody id="list"></tbody></table></div>
        <div class="empty" id="empty" hidden></div>
        <div class="pager" id="pager"></div>
      </div>`),
    init: () => UI.productAdmin({
      list: document.getElementById('list'), empty: document.getElementById('empty'), pager: document.getElementById('pager'),
      search: document.getElementById('q'), tabs: document.getElementById('tabs'),
      row: p => `<tr>
        <td class="p-name">${img(p.img)}<span><button type="button" data-edit="${p.id}">${esc(L(p.name))}</button><small class="sku-inline"><bdi dir="ltr">${p.sku}</bdi></small><small><bdi>${p.brand}</bdi>, ${p.variants > 1 ? t('variants_n', { n: p.variants }) : t('one_variant')}</small></span></td>
        <td class="p-sku"><bdi dir="ltr">${p.sku}</bdi></td>
        <td class="p-cat">${L(category(p.category).name)}</td>
        <td class="end p-price">${money(p.price)}</td>
        <td class="p-stock"><span class="meter ${UI.stockState(p.stock)}"><i style="--w:${Math.min(1, p.stock / 50)}"></i></span><span>${p.stock === 0 ? t('out_of_stock') : p.stock <= D.settings.lowStock ? t('only_left', { n: p.stock }) : p.stock}</span></td>
        <td class="p-status">${chip(p.status, p.status)}</td>
        <td class="p-act"><button type="button" class="icon-btn" data-edit="${p.id}" aria-label="${t('edit')}: ${esc(L(p.name))}">${icon('edit')}</button>${p.status !== 'archived' ? `<button type="button" class="icon-btn" data-archive="${p.id}" aria-label="${t('archive')}: ${esc(L(p.name))}">${icon('archive')}</button>` : '<span class="icon-btn"></span>'}</td>
      </tr>`,
    }),
  };

  UI.mount({ home, product: productScreen, dashboard, products });
})();

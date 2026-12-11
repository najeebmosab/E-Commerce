/* Concept C: Bold Contemporary. Posters, not panels: every product gets its own colour field. */
(() => {
  const { t, L, money, img, icon, href, product, category, esc } = UI;
  const D = DATA;
  const FIELD = { lamp: 'pink', 'lamp-ink': 'sky', carafe: 'sky', vase: 'butter', mug: 'butter', teapot: 'green', stool: 'sky', bowl: 'pink', mill: 'butter' };
  const VARIANT_FIELD = { chalk: 'green', rust: 'butter', ink: 'pink' };

  const mark = () => `<a class="mark" href="${href('home')}" dir="ltr">Tessel</a>`;

  const storeShell = body => `
    <div class="shell">
      <header class="spine">
        ${mark()}
        <nav aria-label="${t('shop')}">
          <a href="${href('home')}" ${document.body.dataset.screen === 'home' ? 'aria-current="page"' : ''}>${icon('grid')}<span>${t('shop')}</span></a>
          <a href="#" data-soon>${icon('search')}<span>${t('search')}</span></a>
          <a href="#" data-soon class="with-count">${icon('bag')}<span>${t('cart')}</span><b data-cart-count>2</b></a>
          <a href="#" data-soon>${icon('user')}<span>${t('account')}</span></a>
        </nav>
        ${UI.prefs()}
      </header>
      <div class="page">
        <div class="catbar">
          <nav aria-label="${t('categories_nav')}">${D.categories.map(c => `<a href="#" data-soon ${document.body.dataset.screen === 'product' && c.id === 'lighting' ? 'aria-current="true"' : ''}>${L(c.name)}</a>`).join('')}</nav>
          <label class="find">${icon('search')}<span class="sr-only">${t('search')}</span><input type="search" placeholder="${t('search_ph')}"></label>
        </div>
        <main id="main">${body}</main>
        <footer class="foot">
          <p class="foot-big" dir="ltr">Tessel</p>
          <div><h2>${t('contact_h')}</h2><p>${L(D.settings.store.address)}<br><bdi dir="ltr">${D.settings.store.phone}</bdi><br><bdi dir="ltr">${D.settings.store.email}</bdi></p></div>
          <div><p>${t('demo_note')}</p><a class="pill ghost" href="${href('dashboard')}">${t('admin_link')}</a></div>
        </footer>
      </div>
    </div>`;

  const tile = (id, cls = '') => {
    const p = product(id);
    const link = id === 'lamp' ? `href="${href('product')}"` : 'href="#" data-soon';
    return `<article class="tile ${FIELD[id]} ${cls}">
      <a ${link}>
        <span class="tile-name">${L(p.name)}</span>
        <span class="tile-img">${img(p.img)}</span>
        <span class="tile-foot"><span class="tag-price">${money(p.price)}</span>${p.stock <= D.settings.lowStock ? `<span class="flag">${UI.stockText(p.stock)}</span>` : ''}</span>
      </a>
    </article>`;
  };

  const home = {
    html: () => storeShell(`
      <section class="hero">
        <h1>${t('hero_title')}</h1>
        <div class="hero-art">${img('hero', L(product('lamp').name))}</div>
        <div class="hero-info">
          <p>${t('hero_body')}</p>
          <a class="pill solid" href="${href('product')}">${t('hero_cta')}</a>
        </div>
      </section>
      <ul class="band">
        <li>${icon('truck')}<span>${UI.deliveryLine()}</span></li>
        <li>${icon('card')}<span>${t('payment_body')}</span></li>
      </ul>
      <section class="block">
        <h2>${t('shop_by_category')}</h2>
        <div class="cat-wall">${D.categories.map((c, i) => `<a href="#" data-soon class="${['pink', 'butter', 'sky', 'green', 'ink'][i]}" style="--grow:${c.id === 'tableware' ? 1.7 : c.id === 'lighting' ? 1.3 : 1}">${img(c.img)}<b>${L(c.name)}</b><small>${UI.productCount(c.count)}</small></a>`).join('')}</div>
      </section>
      <section class="block">
        <div class="block-head"><h2>${t('new_arrivals')}</h2><a class="pill ghost" href="#" data-soon>${t('view_all')}</a></div>
        <div class="mosaic">
          ${tile('lamp', 'xl')}${tile('carafe')}${tile('vase')}${tile('teapot', 'wide')}
          ${tile('mug', 'third')}${tile('stool', 'third')}${tile('bowl', 'third')}
        </div>
      </section>`),
  };

  const F = D.featured;
  const productScreen = {
    html: () => storeShell(`
      <div class="pdp">
        <section class="field-art" id="gallery" aria-label="${t('gallery')}"></section>
        <section class="pdp-info">
          <nav class="crumbs" aria-label="breadcrumb"><a href="${href('home')}">${t('home')}</a>${icon('chevron')}<a href="#" data-soon>${L(category('lighting').name)}</a></nav>
          <h1>${L(product('lamp').name)}</h1>
          <p class="by"><bdi>${product('lamp').brand}</bdi></p>
          <div id="price" aria-live="polite"></div>
          <p class="lead">${L(F.description)}</p>
          <div id="options"></div>
          <ul class="terms"><li>${icon('truck')}<span>${UI.deliveryLine()}</span></li><li>${icon('card')}<span>${t('payment_body')}</span></li></ul>
        </section>
      </div>
      <section class="block spec-block">
        <h2>${t('details')}</h2>
        <dl>${F.specs.map(([k, v]) => `<div><dt>${L(k)}</dt><dd>${L(v)}</dd></div>`).join('')}${F.sizes.map(s => `<div><dt>${t('dimensions')}, ${L(s.name)}</dt><dd><bdi dir="ltr">${s.dims}</bdi></dd></div>`).join('')}</dl>
      </section>
      <section class="block">
        <h2>${t('more_to_explore')}</h2>
        <div class="mosaic">${['vase', 'carafe', 'stool', 'teapot'].map(id => tile(id)).join('')}</div>
      </section>`),
    init: () => UI.variantPicker(v => {
      const name = L(product('lamp').name);
      const focused = document.activeElement?.closest('[data-color],[data-size],[data-step],[data-shot]');
      const key = focused && Object.entries(focused.dataset)[0];
      const g = document.getElementById('gallery');
      g.className = `field-art ${VARIANT_FIELD[v.color.id]}`;
      g.innerHTML = `
        <p class="ghost-name" aria-hidden="true">${L(v.color.name)}</p>
        <figure>${img(v.shot, `${name}, ${L(v.color.name)}`)}</figure>
        ${v.shots.length > 1 ? `<div class="shots">${v.shots.map((s, i) => `<button type="button" data-shot="${i}" aria-pressed="${i === v.shotIndex}" aria-label="${t('view_n', { n: i + 1 })}">${img(s)}</button>`).join('')}</div>` : ''}`;
      document.getElementById('price').innerHTML = `<p class="price">${money(v.size.price)}</p><p class="vat">${UI.vatLine(v.size.price)}</p>`;
      document.getElementById('options').innerHTML = `
        <h2 class="opt">${t('color')}</h2>
        <div class="chips">${F.colors.map(c => `<button type="button" data-color="${c.id}" aria-pressed="${c.id === v.color.id}"><i style="background:${c.hex}"></i>${L(c.name)}</button>`).join('')}</div>
        <h2 class="opt">${t('size')}</h2>
        <div class="sizes">${F.sizes.map(s => `<button type="button" data-size="${s.id}" aria-pressed="${s.id === v.size.id}"><b>${L(s.name)}</b><span><bdi dir="ltr">${s.dims}</bdi></span></button>`).join('')}</div>
        <p class="stock ${UI.stockState(v.stock)}">${UI.stockText(v.stock)}</p>
        <div class="buy">
          <div class="stepper" role="group" aria-label="${t('quantity')}"><button type="button" data-step="-1" aria-label="${t('decrease')}">${icon('minus')}</button><output>${v.qty}</output><button type="button" data-step="1" aria-label="${t('increase')}">${icon('plus')}</button></div>
          <button type="button" class="pill solid huge" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? t('add_to_cart') : t('out_of_stock')}</button>
        </div>`;
      if (key) document.querySelector(`[data-${key[0]}="${key[1]}"]`)?.focus();
    }),
  };

  const adminShell = (current, title, actions, body) => `
    <div class="shell admin">
      <header class="spine">
        ${mark()}
        <nav aria-label="${t('admin_nav')}">${UI.adminLinks(current)}</nav>
        ${UI.prefs()}
      </header>
      <div class="page">
        <div class="admin-head"><h1>${title}</h1><div class="actions">${actions}<a class="pill ghost" href="${href('home')}">${t('view_store')}</a></div></div>
        <main id="main">${body}</main>
      </div>
    </div>`;

  const tag = (kind, key) => `<span class="tag ${kind}">${t(key)}</span>`;

  const dashboard = {
    html: () => adminShell('dashboard', t('dashboard'), '', `
      <div class="callout" role="note">${icon('alert')}<div><strong>${t('refund_title')}</strong><span>${t('refund_body')}</span></div><button type="button" class="pill butter-pill" data-soon>${t('review_order')}</button></div>
      <dl class="scores">
        <div class="butter sales"><dt>${t('total_sales')}</dt><dd class="num">${money(D.dashboard.totalSales)}</dd><dd>${t('total_sales_note')}</dd></div>
        <div class="green"><dt>${t('total_orders')}</dt><dd class="num">${D.dashboard.totalOrders}</dd><dd>${t('total_orders_note')}</dd></div>
        <div class="pink"><dt>${t('total_customers')}</dt><dd class="num">${D.dashboard.totalCustomers}</dd><dd>${t('total_customers_note')}</dd></div>
      </dl>
      <div class="dash">
        <section class="box chart-box" id="chart"></section>
        <section class="box low">
          <h2>${t('low_stock')}</h2><p class="sub">${t('low_stock_note', { n: D.lowStock.length, t: D.settings.lowStock })}</p>
          <ul>${D.lowStock.slice(0, 5).map(l => `<li><b class="${UI.stockState(l.qty)}">${l.qty}</b><span>${L(product(l.id).name)}<small>${l.variant ? UI.variantName(l.variant) : (l.qty ? '' : t('out_of_stock'))}</small></span><i class="${FIELD[l.id]}">${img(product(l.id).img)}</i></li>`).join('')}</ul>
        </section>
      </div>
      <section class="orders-block">
        <h2>${t('recent_orders')}</h2>
        <div class="order-head" aria-hidden="true"><span>${t('order')}</span><span>${t('customer')}</span><span>${t('order_status')}</span><span>${t('payment_status')}</span><span>${t('total')}</span></div>
        <ul class="orders">${D.orders.map(o => `<li><span class="o-id"><bdi dir="ltr">${o.id}</bdi><small>${UI.date(o.date)}</small></span><span class="o-cust"><bdi>${o.customer}</bdi></span><span class="o-st"><span class="sr-only">${t('order_status')}: </span>${tag(o.status, 'st_' + o.status)}</span><span class="o-pay"><span class="sr-only">${t('payment_status')}: </span>${tag(o.payment, 'pay_' + o.payment)}</span><strong class="o-total">${money(o.total)}</strong></li>`).join('')}</ul>
      </section>
      <section class="best">
        <h2>${t('best_sellers')}</h2>
        <ol>${D.bestSellers.map(([id, n], i) => `<li class="${FIELD[id]}"><b class="rank">${i + 1}</b>${img(product(id).img)}<span>${L(product(id).name)}</span><small>${t('units_sold', { n })}</small></li>`).join('')}</ol>
      </section>`),
    init: () => UI.salesChart(document.getElementById('chart'), 'block'),
  };

  const products = {
    html: () => adminShell('products', t('products'),
      `<button type="button" class="pill solid" data-new>${icon('plus')}${t('add_product')}</button><button type="button" class="pill ghost" data-soon>${t('manage_brands')}</button>`, `
      <div class="toolbar">
        <div class="filters" role="group" aria-label="${t('filter_status')}" id="tabs"></div>
        <label class="find">${icon('search')}<span class="sr-only">${t('search_products')}</span><input type="search" id="q" placeholder="${t('search_products')}"></label>
      </div>
      <div data-list-wrap><ul class="strips" id="list"></ul></div>
      <div class="empty" id="empty" hidden></div>
      <div class="pager" id="pager"></div>`),
    init: () => UI.productAdmin({
      list: document.getElementById('list'), empty: document.getElementById('empty'), pager: document.getElementById('pager'),
      search: document.getElementById('q'), tabs: document.getElementById('tabs'),
      row: p => {
        const filled = p.stock === 0 ? 0 : Math.max(1, Math.min(10, Math.round(p.stock / 5)));
        return `<li class="strip ${p.status}">
          <div class="strip-img ${FIELD[p.id]}">${img(p.img)}</div>
          <div class="strip-main">
            <div class="strip-top"><h2>${esc(L(p.name))}</h2>${tag(p.status, p.status)}</div>
            <p class="meta"><bdi dir="ltr">${p.sku}</bdi><span>${L(category(p.category).name)}</span><span><bdi>${p.brand}</bdi></span><span>${p.variants > 1 ? t('variants_n', { n: p.variants }) : t('one_variant')}</span></p>
            <div class="level ${UI.stockState(p.stock)}"><span class="blocks" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('')}</span><span>${t('stock')}: <b>${p.stock}</b></span></div>
            <div class="strip-foot"><strong>${money(p.price)}</strong>
              <span><button type="button" class="pill ghost small" data-edit="${p.id}" aria-label="${t('edit')}: ${esc(L(p.name))}">${t('edit')}</button>${p.status !== 'archived' ? `<button type="button" class="round" data-archive="${p.id}" aria-label="${t('archive')}: ${esc(L(p.name))}">${icon('archive')}</button>` : ''}</span></div>
          </div>
        </li>`;
      },
    }),
  };

  UI.mount({ home, product: productScreen, dashboard, products });
})();

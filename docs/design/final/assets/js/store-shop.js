/* PG-S01 Home, PG-S02 Products, PG-S03 Product details */
(() => {
  const U = UI, { t, L, money, esc, icon, stage, href } = U;

  U.strings({
    hero_title: ['Made for slow mornings', 'لصباحاتٍ على مهل', 'לבקרים בלי למהר'],
    hero_body: ['Stoneware, light and wood from small workshops, chosen to be used every day.', 'فخار وإنارة وخشب من ورش صغيرة، اختيرت لتُستعمل كل يوم.', 'קרמיקה, תאורה ועץ מסדנאות קטנות, שנבחרו לשימוש יומיומי.'],
    hero_cta: ['See the Dune lamp', 'تعرّف على مصباح ديون', 'לצפייה במנורת דיונה'],
    shop_by_category: ['Shop by category', 'تسوّق حسب القسم', 'קנייה לפי קטגוריה'],
    new_arrivals: ['New arrivals', 'وصل حديثاً', 'חדש בחנות'],
    view_all: ['View all products', 'عرض كل المنتجات', 'לכל המוצרים'],
    home_empty_h: ['The shelves are being filled', 'نجهّز الرفوف الآن', 'המדפים בהכנה'],
    home_empty_b: ['No products are published yet. Please come back soon.', 'لا توجد منتجات منشورة بعد. عُد إلينا قريباً.', 'עדיין לא פורסמו מוצרים. חזרו בקרוב.'],

    filters: ['Filters', 'التصفية', 'סינון'],
    filters_n: ['Filters ({n})', 'التصفية ({n})', 'סינון ({n})'],
    sort_by: ['Sort by', 'الترتيب', 'מיון'],
    sort_new: ['Newest', 'الأحدث', 'החדשים ביותר'],
    sort_low: ['Price: low to high', 'السعر: من الأدنى', 'מחיר: מהנמוך לגבוה'],
    sort_high: ['Price: high to low', 'السعر: من الأعلى', 'מחיר: מהגבוה לנמוך'],
    sort_name: ['Name', 'الاسم', 'שם'],
    any_category: ['All categories', 'كل الأقسام', 'כל הקטגוריות'],
    any_brand: ['All brands', 'كل العلامات', 'כל המותגים'],
    price_range: ['Price in ₪', 'السعر بالشيكل ₪', 'מחיר ב־₪'],
    price_min: ['From', 'من', 'מ־'],
    price_max: ['To', 'إلى', 'עד'],
    only_in_stock: ['In stock only', 'المتوفر فقط', 'רק מוצרים במלאי'],
    clear_all: ['Clear all', 'مسح الكل', 'ניקוי הכול'],
    show_results: ['Show results', 'عرض النتائج', 'הצגת תוצאות'],
    range_error: ['“To” must not be lower than “From”', 'يجب ألا تقل «إلى» عن «من»', 'הערך "עד" לא יכול להיות נמוך מ"מ־"'],
    no_results: ['No products match', 'لا توجد منتجات مطابقة', 'לא נמצאו מוצרים מתאימים'],
    no_results_hint: ['Try another word or remove a filter.', 'جرّب كلمة أخرى أو أزل أحد عوامل التصفية.', 'נסו מילה אחרת או הסירו מסנן.'],
    results_for: ['Results for “{q}”', 'نتائج البحث عن «{q}»', 'תוצאות עבור "{q}"'],
    remove_filter: ['Remove filter: {name}', 'إزالة التصفية: {name}', 'הסרת מסנן: {name}'],

    description: ['Description', 'الوصف', 'תיאור'],
    specifications: ['Specifications', 'المواصفات', 'מפרט'],
    delivery_payment: ['Delivery and payment', 'التوصيل والدفع', 'משלוח ותשלום'],
    dimensions: ['Dimensions', 'الأبعاد', 'מידות'],
    more_to_explore: ['Goes well with', 'يتناسق معه', 'משתלב היטב עם'],
    gallery: ['Product images', 'صور المنتج', 'תמונות המוצר'],
    view_n: ['View image {n}', 'عرض الصورة {n}', 'הצגת תמונה {n}'],
    image_of: ['{a} of {b}', '{a} من {b}', '{a} מתוך {b}'],
    unavailable_h: ['This product is not available', 'هذا المنتج غير متاح', 'המוצר אינו זמין'],
    unavailable_b: ['It may have been removed from the store. Past orders that include it keep their details.', 'ربما أُزيل من المتجر. تبقى تفاصيل الطلبات السابقة التي تتضمنه كما هي.', 'ייתכן שהוסר מהחנות. פרטי הזמנות קודמות שכוללות אותו נשמרים.'],
    browse_products: ['Browse products', 'تصفّح المنتجات', 'לעיון במוצרים'],
  });

  const card = (p, feature = false) => {
    const stock = U.stockOf(p.id), s = U.stockState(stock);
    const quick = U.variantsOf(p.id).find(v => v.stock > 0) || U.variantsOf(p.id)[0];
    return `<article class="card ${feature ? 'feature' : ''}">
      <div class="shot">${stage(p.img)}<button type="button" class="quick" data-act="add" data-id="${quick.id}" ${stock ? '' : 'disabled'} aria-label="${t('add_to_cart')}: ${esc(L(p.name))}">${icon('plus')}</button></div>
      <h3><a href="${href('product', { id: p.id })}">${L(p.name)}</a></h3>
      <span class="card-brand"><bdi>${p.brand}</bdi></span>
      <div class="card-price"><strong>${money(U.priceOf(p.id))}</strong>${s === 'ok' ? '' : `<span class="stock ${s}">${U.stockText(stock)}</span>`}</div>
    </article>`;
  };
  U.productCard = card;
  const newest = () => U.published().slice().sort((a, b) => b.added.localeCompare(a.added));

  /* ---------------- home ---------------- */
  const homeFrame = body => U.storeShell({ tab: 'shop' }, body);
  const tag = (cls, id) => `<a class="still-tag ${cls}" href="${href('product', { id })}"><b>${money(U.priceOf(id))}</b><span>${L(U.product(id).name)}</span></a>`;
  U.page('home', {
    title: () => t('home'), skeleton: 'grid', frame: homeFrame,
    render: () => homeFrame(U.state === 'empty'
      ? U.empty('package', t('home_empty_h'), t('home_empty_b'))
      : `<section class="hero">
          <div class="hero-copy"><h1>${t('hero_title')}</h1><p>${t('hero_body')}</p><a class="btn primary" href="${href('product', { id: 'lamp' })}">${t('hero_cta')}${icon('arrow')}</a></div>
          <div class="stage sun still">${U.img('hero', t('hero_body'))}${tag('lamp', 'lamp')}${tag('vase', 'vase')}</div>
        </section>
        <nav class="cat-row" aria-label="${t('shop_by_category')}">${U.mainCats().map(c => `<a href="${href('products', { category: c.id })}">${stage(c.img)}<span>${L(c.name)}<small>${U.productCount(U.countIn(c.id))}</small></span></a>`).join('')}</nav>
        <section class="sec"><div class="sec-head"><h2>${t('new_arrivals')}</h2></div>
          <div class="grid">${newest().slice(0, 7).map((p, i) => card(p, i === 0)).join('')}</div>
          <a class="btn secondary block view-all" href="${href('products')}">${t('view_all')}${icon('arrow')}</a></section>
        ${U.promise()}`),
  });

  /* ---------------- products ---------------- */
  const PER_PAGE = 6;
  const f = {
    q: U.params.get('q') || '', category: U.params.get('category') || '', brand: U.params.get('brand') || '',
    min: U.params.get('min') || '', max: U.params.get('max') || '', stock: U.params.get('stock') === '1',
    sort: U.params.get('sort') || 'new', page: Number(U.params.get('page')) || 1,
  };
  const activeCount = () => [f.category, f.brand, f.min || f.max, f.stock].filter(Boolean).length;
  const matches = () => {
    const q = f.q.trim().toLowerCase();
    const list = newest().filter(p =>
      (!q || Object.values(p.name).some(n => n.toLowerCase().includes(q)))
      && (!f.category || U.inCategory(p, f.category))
      && (!f.brand || p.brand === f.brand)
      && (!f.min || U.priceOf(p.id) >= Number(f.min))
      && (!f.max || U.priceOf(p.id) <= Number(f.max))
      && (!f.stock || U.stockOf(p.id) > 0));
    if (f.sort === 'low') list.sort((a, b) => U.priceOf(a.id) - U.priceOf(b.id));
    if (f.sort === 'high') list.sort((a, b) => U.priceOf(b.id) - U.priceOf(a.id));
    if (f.sort === 'name') list.sort((a, b) => L(a.name).localeCompare(L(b.name), U.lang));
    return list;
  };
  const categoryOptions = () => [['', t('any_category')], ...U.db.categories.filter(c => !c.parent).flatMap(c => [[c.id, L(c.name)], ...U.children(c.id).map(s => [s.id, '— ' + L(s.name)])])];
  const filterFields = prefix => `
    ${U.field({ id: prefix + 'category', name: 'category', label: t('category'), value: f.category, options: categoryOptions() })}
    ${U.field({ id: prefix + 'brand', name: 'brand', label: t('brand'), value: f.brand, options: [['', t('any_brand')], ...U.db.brands.filter(b => U.published().some(p => p.brand === b)).map(b => [b, b])] })}
    <fieldset class="range"><legend>${t('price_range')}</legend>
      ${U.field({ id: prefix + 'min', name: 'min', label: t('price_min'), value: f.min, mode: 'numeric', dir: 'ltr' })}
      ${U.field({ id: prefix + 'max', name: 'max', label: t('price_max'), value: f.max, mode: 'numeric', dir: 'ltr' })}</fieldset>
    ${U.check({ name: 'stock', label: t('only_in_stock'), checked: f.stock })}`;
  const readFilters = form => {
    const d = new FormData(form);
    f.category = d.get('category'); f.brand = d.get('brand'); f.min = d.get('min').replace(/[^\d.]/g, ''); f.max = d.get('max').replace(/[^\d.]/g, ''); f.stock = d.has('stock'); f.page = 1;
  };
  const rangeRule = { max: (v, form) => v && form.elements.min.value && Number(v) < Number(form.elements.min.value) ? t('range_error') : '' };

  function drawProducts() {
    const list = U.state === 'empty' ? [] : matches();
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    f.page = Math.min(f.page, pages);
    const active = [
      f.q && ['q', t('results_for', { q: esc(f.q) })],
      f.category && ['category', L(U.category(f.category).name)],
      f.brand && ['brand', f.brand],
      (f.min || f.max) && ['price', `<bdi dir="ltr">₪${f.min || 0} – ${f.max ? '₪' + f.max : '∞'}</bdi>`],
      f.stock && ['stock', t('only_in_stock')],
    ].filter(Boolean);
    document.getElementById('active-filters').innerHTML = active.length
      ? active.map(([k, label]) => `<button type="button" class="tag" data-act="drop-filter" data-key="${k}" aria-label="${t('remove_filter', { name: label.replace(/<[^>]+>/g, '') })}"><span>${label}</span>${icon('close')}</button>`).join('') + `<button type="button" class="link-btn" data-act="clear-filters">${t('clear_all')}</button>` : '';
    document.getElementById('count').textContent = U.productCount(list.length);
    document.getElementById('filter-label').textContent = activeCount() ? t('filters_n', { n: activeCount() }) : t('filters');
    document.getElementById('results').innerHTML = list.length
      ? `<div class="grid">${list.slice((f.page - 1) * PER_PAGE, f.page * PER_PAGE).map(p => card(p)).join('')}</div>${U.pager(f.page, PER_PAGE, list.length)}`
      : U.empty('search', t('no_results'), t('no_results_hint'), `<button type="button" class="btn secondary" data-act="clear-filters">${t('clear_all')}</button>`);
    if (U.state === 'default') history.replaceState(null, '', U.here({ q: f.q || null, category: f.category || null, brand: f.brand || null, min: f.min || null, max: f.max || null, stock: f.stock ? '1' : null, sort: f.sort === 'new' ? null : f.sort, page: f.page > 1 ? f.page : null }));
  }
  const syncSidebar = () => {
    const form = document.getElementById('side-filters');
    for (const k of ['category', 'brand', 'min', 'max']) form.elements[k].value = f[k];
    form.elements.stock.checked = f.stock;
  };

  const productsFrame = body => U.storeShell({ tab: 'shop', cat: f.category, q: f.q }, body);
  U.page('products', {
    title: () => t('products'), skeleton: 'grid', frame: productsFrame,
    render: () => productsFrame(`
      <div class="list-head"><h1>${f.category ? L(U.category(f.category).name) : t('all_products')}</h1><p id="count" role="status"></p></div>
      <div class="browse">
        <aside class="filter-side" aria-label="${t('filters')}"><form id="side-filters" novalidate data-errors-here>${filterFields('s-')}</form></aside>
        <div class="browse-main">
          <div class="toolbar">
            <button type="button" class="btn secondary filter-open" data-act="filters" aria-haspopup="dialog">${icon('sliders')}<span id="filter-label"></span></button>
            <label class="sort"><span>${t('sort_by')}</span><select id="sort">${['new', 'low', 'high', 'name'].map(s => `<option value="${s}" ${f.sort === s ? 'selected' : ''}>${t('sort_' + s)}</option>`).join('')}</select></label>
          </div>
          <div class="active-filters" id="active-filters"></div>
          <div id="results"></div>
        </div>
      </div>`),
    mount: () => {
      drawProducts();
      const side = document.getElementById('side-filters');
      side.addEventListener('submit', e => e.preventDefault());
      side.addEventListener('change', () => { if (U.validate(side, rangeRule)) { readFilters(side); drawProducts(); } });
      document.getElementById('sort').addEventListener('change', e => { f.sort = e.target.value; f.page = 1; drawProducts(); });
      U.on('filters', () => U.modal({
        title: t('filters'), body: filterFields('m-'), submit: t('show_results'),
        onSubmit: form => { if (!U.validate(form, rangeRule)) return false; readFilters(form); syncSidebar(); drawProducts(); },
      }));
      U.on('clear-filters', () => { Object.assign(f, { q: '', category: '', brand: '', min: '', max: '', stock: false, page: 1 }); document.getElementById('store-q').value = ''; syncSidebar(); drawProducts(); });
      U.on('drop-filter', el => {
        const k = el.dataset.key;
        if (k === 'price') f.min = f.max = ''; else if (k === 'stock') f.stock = false; else f[k] = '';
        if (k === 'q') document.getElementById('store-q').value = '';
        f.page = 1; syncSidebar(); drawProducts();
      });
      U.on('page', el => { f.page += Number(el.dataset.by); drawProducts(); document.getElementById('main').scrollIntoView(); });
    },
  });

  /* ---------------- product details ---------------- */
  const pid = U.state === 'soldout' ? 'bowl' : U.params.get('id') || 'lamp';
  const found = U.product(pid);
  const available = found && found.status === 'published' && U.state !== 'unavailable';
  const pick = { color: 'chalk', size: 's', qty: 1 };
  const currentVariant = () => U.variant(pid === 'lamp' ? `lamp:${pick.color}-${pick.size}` : pid);
  const shotsFor = () => pid !== 'lamp' ? [found.img] : pick.color === 'chalk' ? ['lamp', 'lamp-low', 'lamp-top'] : [U.db.options.colors.find(c => c.id === pick.color).img];
  const productFrame = body => U.storeShell({ head: 'product', tab: false, title: available ? L(found.name) : t('product'), cls: 'product-page' }, body);

  let shown;
  function drawGallery() {
    const gallery = document.getElementById('gallery'), shots = shotsFor(), n = shots.length;
    const colour = pid === 'lamp' ? U.listSep + L(U.db.options.colors.find(c => c.id === pick.color).name) : '';
    gallery.classList.toggle('single', n === 1);
    gallery.innerHTML = `<div class="track" tabindex="0" role="group" aria-label="${t('gallery')}">${shots.map((s, i) => stage(s, `${L(found.name)}${colour} (${t('image_of', { a: i + 1, b: n })})`)).join('')}</div>
      ${n > 1 ? `<span class="count" aria-hidden="true">${t('image_of', { a: 1, b: n })}</span>` : ''}
      <div class="dots">${n > 1 ? shots.map((s, i) => `<button type="button" data-act="slide" data-n="${i}" aria-current="${i === 0}" aria-label="${t('view_n', { n: i + 1 })}">${matchMedia('(min-width: 64em)').matches ? U.img(s) : ''}</button>`).join('') : ''}</div>`;
    const track = gallery.querySelector('.track');
    track.addEventListener('scroll', () => {
      const i = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth + 8));
      gallery.querySelectorAll('.dots button').forEach((d, k) => d.setAttribute('aria-current', k === i));
      const c = gallery.querySelector('.count');
      if (c) c.textContent = t('image_of', { a: i + 1, b: n });
    }, { passive: true });
  }
  function drawBuy() {
    const v = currentVariant(), opt = U.optionOf(v.id), key = v.id + (pid === 'lamp' ? pick.color : '');
    const focused = document.activeElement?.closest('[data-act="color"],[data-act="size"],[data-act="step"]');
    const holder = focused?.closest('#options, #buybar')?.id;
    const selector = focused && `#${holder} [data-act="${focused.dataset.act}"]${focused.dataset.value ? `[data-value="${focused.dataset.value}"]` : `[data-by="${focused.dataset.by}"]`}`;
    if (shown !== (pid === 'lamp' ? pick.color : pid)) { shown = pid === 'lamp' ? pick.color : pid; drawGallery(); }
    document.getElementById('price').innerHTML = `<p class="price">${money(v.price)}</p><p class="fine">${t('includes_vat', { tax: U.moneyText(Math.round(v.price * 100 * U.db.settings.taxRate / (100 + U.db.settings.taxRate)) / 100), rate: U.db.settings.taxRate })}</p>`;
    const add = `<button type="button" class="btn primary" data-act="buy" ${v.stock ? '' : 'disabled'}>${v.stock ? `${icon('bag')}<span>${t('add_to_cart')}</span><bdi dir="ltr" class="amount">${U.amount(v.price * pick.qty)}</bdi>` : t('out_of_stock')}</button>`;
    const step = U.stepper(pick.qty, { max: v.stock || 1 });
    document.getElementById('options').innerHTML = `${opt ? `
      <div class="opt-head"><h2>${t('color')}</h2></div>
      <div class="swatches">${U.db.options.colors.map(c => `<button type="button" data-act="color" data-value="${c.id}" aria-pressed="${c.id === pick.color}"><i style="--c:${c.hex}" aria-hidden="true"></i><span>${L(c.name)}</span></button>`).join('')}</div>
      <div class="opt-head"><h2>${t('size')}</h2><span><bdi dir="ltr">${opt.size.dims}</bdi></span></div>
      <div class="sizes">${U.db.options.sizes.map(s => `<button type="button" data-act="size" data-value="${s.id}" aria-pressed="${s.id === pick.size}"><b>${L(s.name)}</b><span>${money(s.price)}</span></button>`).join('')}</div>` : ''}
      <p class="stock-line"><span class="stock ${U.stockState(v.stock)}" role="status">${U.stockText(v.stock)}</span></p>
      <div class="inline-buy">${step}${add}</div>`;
    document.getElementById('buybar').innerHTML = `<div class="buybar-row">${step}${add}</div>`;
    if (selector) document.querySelector(selector)?.focus({ preventScroll: true });
    return key;
  }

  U.page('product', {
    title: () => available ? L(found.name) : t('product'), skeleton: 'detail', frame: productFrame,
    render: () => {
      if (!available) return productFrame(U.empty('package', t('unavailable_h'), t('unavailable_b'), `<a class="btn primary" href="${href('products')}">${t('browse_products')}</a>`));
      const p = found, cat = U.category(p.category);
      const specs = pid === 'lamp'
        ? [...U.db.specs.map(([k, v]) => [L(k), L(v)]), ...U.db.options.sizes.map(s => [`${t('dimensions')} (${L(s.name)})`, U.ltr(s.dims)])]
        : [[t('brand'), U.ltr(p.brand)], [t('category'), L(cat.name)], [t('sku'), U.ltr(p.sku)]];
      const related = U.published().filter(x => x.id !== pid).slice(0, 4);
      return productFrame(`
        <nav class="crumbs" aria-label="breadcrumb"><a href="${href('home')}">${t('home')}</a>${icon('chevron')}<a href="${href('products', { category: cat.id })}">${L(cat.name)}</a>${icon('chevron')}<span aria-current="page">${L(p.name)}</span></nav>
        <div class="pdp">
          <section class="gallery" id="gallery" aria-label="${t('gallery')}"></section>
          <div class="buy-col"><div class="buy-head"><span class="card-brand"><bdi>${p.brand}</bdi></span><h1>${L(p.name)}</h1><div class="price-block" id="price" aria-live="polite"></div></div><div id="options"></div></div>
          <div class="folds">
            <details open><summary>${t('description')}${icon('chevron')}</summary><div class="body"><p class="lede">${L(p.description)}</p></div></details>
            <details><summary>${t('specifications')}${icon('chevron')}</summary><div class="body"><dl class="specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div></details>
            <details><summary>${t('delivery_payment')}${icon('chevron')}</summary><div class="body">${U.promise()}</div></details>
          </div>
        </div>
        <section class="sec"><div class="sec-head"><h2>${t('more_to_explore')}</h2></div><div class="rail">${related.map(x => card(x)).join('')}</div></section>
        <div class="buybar" id="buybar"></div>`);
    },
    mount: () => {
      if (!available) return;
      drawBuy();
      U.on('color', el => { pick.color = el.dataset.value; pick.qty = 1; drawBuy(); });
      U.on('size', el => { pick.size = el.dataset.value; pick.qty = 1; drawBuy(); });
      U.on('step', el => { pick.qty = Math.max(1, Math.min(currentVariant().stock || 1, pick.qty + Number(el.dataset.by))); drawBuy(); });
      U.on('buy', () => U.addToCart(currentVariant().id, pick.qty));
      U.on('slide', el => {
        const track = document.querySelector('.track');
        track.scrollTo({ left: (U.rtl ? -1 : 1) * Number(el.dataset.n) * (track.clientWidth + 8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
      matchMedia('(min-width: 64em)').addEventListener('change', () => { shown = null; drawBuy(); });
      // the bar repeats the price only once the real one has scrolled away
      new IntersectionObserver(([en]) => {
        const gone = !en.isIntersecting && en.boundingClientRect.top < 100;
        document.getElementById('buybar').classList.toggle('show-price', gone);
        document.getElementById('pbar').classList.toggle('scrolled', gone);
      }, { rootMargin: '-56px 0px 0px 0px' }).observe(document.getElementById('price'));
      if (matchMedia('(min-width: 64em)').matches) document.querySelectorAll('.folds details').forEach((d, i) => { d.open = i < 2; });
    },
  });
})();

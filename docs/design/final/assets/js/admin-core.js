/* PG-A01 Dashboard, PG-A02 Products */
(() => {
  const U = UI, { t, L, money, esc, icon, stage, href } = U;

  U.strings({
    total_sales: ['Total sales', 'إجمالي المبيعات', 'סך המכירות'],
    total_sales_note: ['Paid orders that were not cancelled', 'الطلبات المدفوعة غير الملغاة', 'הזמנות ששולמו ולא בוטלו'],
    total_orders: ['Total orders', 'إجمالي الطلبات', 'סך ההזמנות'],
    total_orders_note: ['Excludes cancelled and unpaid', 'دون الملغاة وغير المدفوعة', 'ללא מבוטלות וממתינות לתשלום'],
    total_customers: ['Total customers', 'إجمالي الزبائن', 'סך הלקוחות'],
    total_customers_note: ['All customer accounts', 'جميع حسابات الزبائن', 'כל חשבונות הלקוחות'],
    low_stock: ['Low stock', 'مخزون منخفض', 'מלאי נמוך'],
    low_stock_note: ['{n} variants at {t} units or fewer', '{n} متغيرات بكمية {t} أو أقل', '{n} וריאציות עם {t} יחידות או פחות'],
    units_left: ['{n} left', 'المتبقي: {n}', 'נותרו {n}'],
    see_inventory: ['Open inventory', 'فتح المخزون', 'מעבר למלאי'],
    recent_orders: ['Recent orders', 'أحدث الطلبات', 'הזמנות אחרונות'],
    all_orders: ['All orders', 'كل الطلبات', 'כל ההזמנות'],
    best_sellers: ['Best sellers', 'الأكثر مبيعاً', 'הנמכרים ביותר'],
    units_sold: ['{n} sold', 'بيع منه: {n}', 'נמכרו {n}'],
    refund_title: ['Order {id} needs a refund', 'الطلب {id} يحتاج إلى استرداد', 'הזמנה {id} ממתינה להחזר'],
    refund_body: ['It was paid, then cancelled. Refund the customer, then record it.', 'دُفع ثم أُلغي. أعد المبلغ للزبون ثم سجّل ذلك.', 'ההזמנה שולמה ואז בוטלה. יש להחזיר את התשלום ולתעד זאת.'],
    review_order: ['Review order', 'مراجعة الطلب', 'בדיקת ההזמנה'],
    dash_empty_h: ['No sales yet', 'لا توجد مبيعات بعد', 'אין עדיין מכירות'],
    dash_empty_b: ['Publish a product and the first orders will appear here.', 'انشر منتجاً وستظهر أولى الطلبات هنا.', 'פרסמו מוצר וההזמנות הראשונות יופיעו כאן.'],

    add_product: ['Add product', 'إضافة منتج', 'הוספת מוצר'],
    manage_brands: ['Brands', 'العلامات', 'מותגים'],
    search_products: ['Search by name or SKU', 'ابحث بالاسم أو رمز SKU', 'חיפוש לפי שם או מק״ט'],
    filter_status: ['Filter by status', 'تصفية حسب الحالة', 'סינון לפי סטטוס'],
    published: ['Published', 'منشور', 'פורסם'],
    draft: ['Draft', 'مسودة', 'טיוטה'],
    archived: ['Archived', 'مؤرشف', 'בארכיון'],
    variants_n: ['{n} variants', 'عدد المتغيرات: {n}', '{n} וריאציות'],
    one_variant: ['1 variant', 'متغير واحد', 'וריאציה אחת'],
    archive: ['Archive', 'أرشفة', 'העברה לארכיון'],
    no_match: ['No products match', 'لا توجد منتجات مطابقة', 'לא נמצאו מוצרים מתאימים'],
    no_match_hint: ['Try another name or SKU, or clear the search.', 'جرّب اسماً أو رمزاً آخر، أو امسح البحث.', 'נסו שם או מק״ט אחר, או נקו את החיפוש.'],
    no_products_h: ['No products yet', 'لا توجد منتجات بعد', 'אין עדיין מוצרים'],
    no_products_b: ['Add your first product. It stays a draft until you publish it.', 'أضف منتجك الأول. يبقى مسودة حتى تنشره.', 'הוסיפו מוצר ראשון. הוא יישאר טיוטה עד לפרסום.'],
    edit_product: ['Edit product', 'تعديل المنتج', 'עריכת מוצר'],
    new_product: ['New product', 'منتج جديد', 'מוצר חדש'],
    name_en: ['Name in English', 'الاسم بالإنجليزية', 'שם באנגלית'],
    name_ar: ['Name in Arabic', 'الاسم بالعربية', 'שם בערבית'],
    name_he: ['Name in Hebrew', 'الاسم بالعبرية', 'שם בעברית'],
    fallback_hint: ['English is shown if left empty.', 'يظهر الاسم الإنجليزي إن تُرك فارغاً.', 'אם יישאר ריק יוצג השם באנגלית.'],
    choose: ['Choose…', 'اختر…', 'בחרו…'],
    no_brand: ['No brand', 'بلا علامة', 'ללא מותג'],
    description_en: ['Description in English', 'الوصف بالإنجليزية', 'תיאור באנגלית'],
    images: ['Images', 'الصور', 'תמונות'],
    add_image: ['Add image', 'إضافة صورة', 'הוספת תמונה'],
    primary_image: ['Primary', 'الرئيسية', 'ראשית'],
    alt_text: ['Describe the main image', 'صف الصورة الرئيسية', 'תיאור התמונה הראשית'],
    alt_hint: ['Read aloud by screen readers.', 'تقرؤه برامج قراءة الشاشة.', 'מוקרא על ידי קוראי מסך.'],
    image_rule: ['JPG, PNG or WebP, up to 5 MB.', 'JPG أو PNG أو WebP حتى 5 ميغابايت.', 'JPG, ‏PNG או WebP, עד 5MB.'],
    image_added: ['Image added (simulated)', 'أُضيفت الصورة (محاكاة)', 'התמונה נוספה (הדמיה)'],
    variants: ['Variants', 'المتغيرات', 'וריאציות'],
    variant: ['Variant', 'المتغير', 'וריאציה'],
    stock_readonly: ['Stock is changed in Inventory, so every change is recorded.', 'يُعدَّل المخزون من صفحة المخزون ليُسجَّل كل تغيير.', 'את המלאי משנים בעמוד המלאי, כדי שכל שינוי יתועד.'],
    sku_taken: ['Another variant already uses this SKU', 'يستخدم متغير آخر هذا الرمز', 'המק״ט כבר בשימוש בווריאציה אחרת'],
    price_positive: ['Enter a price above 0', 'أدخل سعراً أكبر من 0', 'יש להזין מחיר גדול מ־0'],
    needs_image: ['Add at least one image before publishing', 'أضف صورة واحدة على الأقل قبل النشر', 'יש להוסיף תמונה לפני הפרסום'],
    product_saved: ['Product saved (simulated)', 'حُفظ المنتج (محاكاة)', 'המוצר נשמר (הדמיה)'],
    archive_title: ['Archive this product?', 'أرشفة هذا المنتج؟', 'להעביר את המוצר לארכיון?'],
    archive_body: ['{name} will be removed from the store. Past orders keep their details.', 'سيُزال «{name}» من المتجر، وتبقى تفاصيل الطلبات السابقة كما هي.', '{name} יוסר מהחנות. פרטי הזמנות קודמות יישמרו.'],
    archived_done: ['Product archived (simulated)', 'أُرشف المنتج (محاكاة)', 'המוצר הועבר לארכיון (הדמיה)'],
    brands_h: ['Brands', 'العلامات التجارية', 'מותגים'],
    new_brand: ['New brand name', 'اسم علامة جديدة', 'שם מותג חדש'],
    add_brand: ['Add brand', 'إضافة علامة', 'הוספת מותג'],
    brand_exists: ['This brand already exists', 'هذه العلامة موجودة', 'המותג כבר קיים'],
    brand_used: ['Used by {n} products, so it cannot be deleted', 'تستخدمها {n} منتجات فلا يمكن حذفها', 'בשימוש ב־{n} מוצרים ולכן לא ניתן למחוק'],
  });

  /* ---------------- dashboard ---------------- */
  const dashFrame = body => U.adminShell({ current: 'dashboard', title: t('dashboard') }, body);
  U.page('admin-dashboard', {
    title: () => t('dashboard'), skeleton: 'dash', frame: dashFrame,
    render: () => {
      if (U.state === 'empty') return dashFrame(U.empty('gauge', t('dash_empty_h'), t('dash_empty_b'), `<a class="btn primary" href="${href('admin-products', { editor: 'new' })}">${t('add_product')}</a>`));
      const D = U.db.dashboard, low = U.lowStock();
      const owed = U.db.orders.find(o => o.payment === 'refund_required' || o.attempts.some(a => a.needsRefund && o.payment !== 'refunded'));
      const recent = U.db.orders.slice(0, 8);
      return dashFrame(`<div class="dash">
      ${owed ? `<div class="alert" role="note">${icon('alert')}<div><b>${t('refund_title', { id: `⁦${owed.id}⁩` })}</b><p>${t('refund_body')}</p></div><a class="btn" href="${href('admin-orders', { id: owed.id })}">${t('review_order')}</a></div>` : ''}
      <dl class="kpis">
        <div class="main"><dt>${icon('coins')}${t('total_sales')}</dt><dd class="value num">${money(D.totalSales)}</dd><dd class="note">${t('total_sales_note')}</dd></div>
        <div><dt>${icon('receipt')}${t('total_orders')}</dt><dd class="value num">${D.totalOrders}</dd><dd class="note">${t('total_orders_note')}</dd></div>
        <div><dt>${icon('people')}${t('total_customers')}</dt><dd class="value num">${D.totalCustomers}</dd><dd class="note">${t('total_customers_note')}</dd></div>
      </dl>
      <section class="block chart-block" id="chart"></section>
      <section class="block low-block">
        <div class="block-head"><h2>${t('low_stock')}</h2><p>${t('low_stock_note', { n: low.length, t: U.db.settings.lowStock })}</p></div>
        <ul class="rows low-list">${low.slice(0, 5).map(v => `<li>${stage(U.variantImg(v.id))}<span><b>${L(U.product(v.product).name)}</b><small>${U.variantName(v.id)}</small></span>${U.chip(v.stock ? 'low' : 'out', v.stock ? t('units_left', { n: v.stock }) : t('out_of_stock'))}</li>`).join('')}</ul>
        <a class="text-link" href="${href('admin-inventory', { filter: 'low' })}">${t('see_inventory')}${icon('arrow')}</a>
      </section>
      <section class="block orders-block">
        <div class="block-head"><h2>${t('recent_orders')}</h2><a class="text-link" href="${href('admin-orders')}">${t('all_orders')}${icon('arrow')}</a></div>
        <ul class="rows order-cards">${recent.map(o => `<li>
          <a href="${href('admin-orders', { id: o.id })}"><b><bdi>${o.customer}</bdi></b><span class="sub">${U.ltr(o.id)}<span>${U.date(o.date)}</span></span></a>
          <span class="amount">${money(U.orderTotal(o))}</span>
          <span class="states">${U.orderChip(o.status)}${U.payChip(o.payment, true)}</span></li>`).join('')}</ul>
        <table class="orders-table">
          <thead><tr><th>${t('order')}</th><th>${t('customer')}</th><th>${t('order_status')}</th><th>${t('payment_status')}</th><th class="end">${t('total')}</th></tr></thead>
          <tbody>${recent.map(o => `<tr><td><a href="${href('admin-orders', { id: o.id })}">${U.ltr(o.id)}</a></td><td><bdi>${o.customer}</bdi><div class="sub">${U.date(o.date)}</div></td><td>${U.orderChip(o.status)}</td><td>${U.payChip(o.payment)}</td><td class="end">${money(U.orderTotal(o))}</td></tr>`).join('')}</tbody>
        </table>
      </section>
      <section class="block best-block">
        <div class="block-head"><h2>${t('best_sellers')}</h2></div>
        <ol class="rows best-list">${U.db.bestSellers.map(([id, n]) => `<li>${stage(U.product(id).img)}<span><b>${L(U.product(id).name)}</b><i style="--w:${n / U.db.bestSellers[0][1]}"></i></span><span class="sold">${t('units_sold', { n })}</span></li>`).join('')}</ol>
      </section>
    </div>`);
    },
    mount: () => { const el = document.getElementById('chart'); if (el) U.salesChart(el); },
  });

  /* ---------------- products ---------------- */
  const PER_PAGE = 6;
  const f = { q: '', status: 'all', page: 1 };
  const items = () => U.state === 'empty' ? [] : U.db.products;
  const variantsLabel = n => n > 1 ? t('variants_n', { n }) : t('one_variant');
  const stockLabel = n => n === 0 ? t('out_of_stock') : n <= U.db.settings.lowStock ? t('only_left', { n }) : t('in_stock_n', { n });

  const row = p => {
    const stock = U.stockOf(p.id), s = U.stockState(stock), name = esc(L(p.name)), cat = L(U.category(p.category).name), count = U.variantsOf(p.id).length;
    return `<li>
      ${stage(p.img, '', 'c-img')}
      <div class="c-name"><button type="button" data-act="edit-product" data-id="${p.id}">${name}</button><span class="brandline"><bdi>${p.brand || t('no_brand')}</bdi>${U.listSep}${variantsLabel(count)}<span class="also">${U.listSep}${cat}${U.listSep}${U.ltr(p.sku)}</span></span></div>
      <div class="c-meta"><span>${cat}</span><bdi>${p.brand}</bdi>${U.ltr(p.sku)}</div>
      <span class="c-sku">${U.ltr(p.sku)}</span><span class="c-cat">${cat}</span>
      <span class="c-price">${money(U.priceOf(p.id))}</span>
      <span class="c-stock ${s}"><span class="meter ${s}" aria-hidden="true"><i style="--w:${Math.min(1, stock / 50)}"></i></span><span>${stockLabel(stock)}</span></span>
      <span class="c-status">${U.chip(p.status, t(p.status))}</span>
      <span class="c-act">
        <button type="button" class="icon-btn mob" data-act="row-actions" data-id="${p.id}" aria-haspopup="dialog" aria-label="${t('actions_for', { name })}">${icon('more')}</button>
        <button type="button" class="icon-btn desk" data-act="edit-product" data-id="${p.id}" aria-label="${t('edit')}: ${name}">${icon('edit')}</button>
        ${p.status !== 'archived' ? `<button type="button" class="icon-btn desk" data-act="archive-product" data-id="${p.id}" aria-label="${t('archive')}: ${name}">${icon('archive')}</button>` : '<span class="icon-btn desk"></span>'}
      </span></li>`;
  };

  function draw() {
    const q = f.q.trim().toLowerCase(), all = items();
    const match = all.filter(p => (f.status === 'all' || p.status === f.status)
      && (!q || [p.sku, ...U.variantsOf(p.id).map(v => v.sku), ...Object.values(p.name)].some(s => s.toLowerCase().includes(q))));
    f.page = Math.min(f.page, Math.max(1, Math.ceil(match.length / PER_PAGE)));
    document.getElementById('status-chips').innerHTML = U.chips('status-filter', ['all', 'published', 'draft', 'archived'].map(s => [s, t(s), all.filter(p => s === 'all' || p.status === s).length]), f.status, t('filter_status'));
    document.getElementById('results').innerHTML = match.length
      ? `<div class="plist-head" aria-hidden="true"><span>${t('product')}</span><span class="h-sku">${t('sku')}</span><span class="h-cat">${t('category')}</span><span>${t('price')}</span><span>${t('stock')}</span><span>${t('status')}</span><span></span></div>
         <ul class="plist">${match.slice((f.page - 1) * PER_PAGE, f.page * PER_PAGE).map(row).join('')}</ul>${U.pager(f.page, PER_PAGE, match.length)}`
      : all.length ? U.empty('search', t('no_match'), t('no_match_hint'), `<button type="button" class="btn secondary" data-act="clear-search">${t('clear_search')}</button>`)
      : U.empty('package', t('no_products_h'), t('no_products_b'), `<button type="button" class="btn primary" data-act="new-product">${t('add_product')}</button>`);
  }

  function openEditor(p) {
    const opener = document.activeElement;
    const d = document.createElement('dialog');
    d.className = 'editor';
    d.setAttribute('aria-labelledby', 'editor-h');
    const variants = p ? U.variantsOf(p.id) : [{ id: 'new', sku: '', price: '', stock: 0 }];
    const shots = p ? (p.id === 'lamp' ? ['lamp', 'lamp-low', 'lamp-top'] : [p.img]) : [];
    const cats = [['', t('choose')], ...U.db.categories.map(c => [c.id, (c.parent ? '— ' : '') + L(c.name)])];
    d.innerHTML = `<form novalidate>
      <header class="editor-head"><div><h2 id="editor-h">${t(p ? 'edit_product' : 'new_product')}</h2>${p ? `<p>${esc(L(p.name))}</p>` : ''}</div><button type="button" class="icon-btn" data-act="close" aria-label="${t('close')}">${icon('close')}</button></header>
      <div class="editor-body" data-errors-here>
        <div class="fields">
          ${U.field({ name: 'en', label: t('name_en'), value: p?.name.en, dir: 'ltr', lang: 'en', wide: true, required: true })}
          ${U.field({ name: 'ar', label: t('name_ar'), value: p?.name.ar, dir: 'rtl', lang: 'ar', hint: t('fallback_hint'), optional: true })}
          ${U.field({ name: 'he', label: t('name_he'), value: p?.name.he, dir: 'rtl', lang: 'he', hint: t('fallback_hint'), optional: true })}
          ${U.field({ name: 'category', label: t('category'), value: p?.category, options: cats, required: true })}
          ${U.field({ name: 'brand', label: t('brand'), value: p?.brand, options: [['', t('no_brand')], ...U.db.brands.map(b => [b, b])], optional: true })}
          ${U.field({ name: 'status', label: t('status'), value: p?.status || 'draft', options: ['draft', 'published', 'archived'].map(s => [s, t(s)]) })}
          ${U.field({ name: 'description', label: t('description_en'), value: p?.description.en, rows: 3, dir: 'ltr', lang: 'en', wide: true, optional: true })}
        </div>
        <h3>${t('images')}</h3>
        <div class="thumbs">${shots.map((n, i) => `<figure>${U.img(n, L(p.name))}${i === 0 ? `<figcaption>${t('primary_image')}</figcaption>` : ''}</figure>`).join('')}
          <button type="button" class="add-thumb" data-act="add-image">${icon('plus')}<span>${t('add_image')}</span></button></div>
        <p class="count-line">${t('image_rule')}</p>
        ${U.field({ name: 'alt', label: t('alt_text'), value: p?.name.en, dir: 'ltr', lang: 'en', hint: t('alt_hint') })}
        <h3>${t('variants')}</h3>
        <div class="variant-edit">${variants.map((v, i) => `<fieldset><legend>${v.id === 'new' ? t('default_variant') : U.variantName(v.id) || t('default_variant')}</legend>
          ${U.field({ name: `sku${i}`, label: t('sku'), value: v.sku, dir: 'ltr', required: true })}
          ${U.field({ name: `price${i}`, label: `${t('price')} (₪)`, value: v.price, dir: 'ltr', mode: 'decimal', required: true })}
          ${U.field({ name: `stock${i}`, label: t('stock'), value: v.stock, dir: 'ltr', disabled: true })}</fieldset>`).join('')}</div>
        <p class="count-line">${t('stock_readonly')}</p>
      </div>
      <footer class="editor-foot"><button type="button" class="btn secondary" data-act="close">${t('cancel')}</button><button class="btn primary">${t('save')}</button></footer>
    </form>`;
    document.body.append(d);
    const form = d.querySelector('form');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const rules = { en: U.need, category: U.need, status: v => v === 'published' && !shots.length ? t('needs_image') : '' };
      variants.forEach((v, i) => {
        rules[`sku${i}`] = value => !value ? t('required') : U.db.variants.some(o => o.id !== v.id && o.sku.toLowerCase() === value.toLowerCase()) || variants.some((_, j) => j < i && form.elements[`sku${j}`].value.toLowerCase() === value.toLowerCase()) ? t('sku_taken') : '';
        rules[`price${i}`] = value => Number(value) > 0 ? '' : t('price_positive');
      });
      if (!U.validate(form, rules)) return;
      const data = Object.fromEntries(new FormData(form));
      const target = p || { id: 'new-' + Date.now(), img: 'mill', added: U.TODAY, name: {}, description: {} };
      Object.assign(target, { category: data.category, brand: data.brand, status: data.status, sku: data.sku0.toUpperCase(), price: Number(data.price0) });
      target.name = { en: data.en, ar: data.ar, he: data.he };
      target.description = { ...target.description, en: data.description };
      if (!p) { U.db.products.unshift(target); U.db.variants.push({ id: target.id, product: target.id, sku: target.sku, price: target.price, stock: 0 }); }
      else variants.forEach((v, i) => { v.sku = data[`sku${i}`].toUpperCase(); v.price = Number(data[`price${i}`]); });
      U.save(); d.close(); draw(); U.toast(t('product_saved'));
    });
    d.addEventListener('close', () => { d.remove(); if (opener?.isConnected) opener.focus(); });
    d.showModal();
    return form;
  }

  const askArchive = p => U.confirm({
    title: t('archive_title'), body: esc(t('archive_body', { name: L(p.name) })), submit: t('archive'), danger: true,
    onSubmit: () => { p.status = 'archived'; U.save(); draw(); U.toast(t('archived_done')); },
  });

  const brandBody = () => `<ul class="brand-list">${U.db.brands.map(b => {
      const n = U.db.products.filter(p => p.brand === b).length;
      return `<li><span><bdi>${esc(b)}</bdi>${n ? `<small> · ${t('brand_used', { n })}</small>` : ''}</span><button type="button" class="icon-btn" data-act="delete-brand" data-value="${esc(b)}" ${n ? 'disabled' : ''} aria-label="${t('delete')}: ${esc(b)}">${icon('trash')}</button></li>`;
    }).join('')}</ul>${U.field({ name: 'brand', label: t('new_brand'), dir: 'ltr' })}`;
  const openBrands = () => U.modal({
    title: t('brands_h'), body: brandBody(), submit: t('add_brand'), cancel: t('close'),
    onSubmit: (form, d) => {
      if (!U.validate(form, { brand: v => !v ? t('required') : U.db.brands.some(b => b.toLowerCase() === v.toLowerCase()) ? t('brand_exists') : '' })) return false;
      U.db.brands.push(form.elements.brand.value.trim()); U.save();
      d.querySelector('.modal-body').innerHTML = brandBody();
      return false;
    },
  });

  const productsFrame = body => U.adminShell({
    current: 'products', title: t('products'),
    actions: `<button type="button" class="btn secondary" data-act="brands" aria-haspopup="dialog">${t('manage_brands')}</button><button type="button" class="btn primary wide-only" data-act="new-product">${icon('plus')}<span>${t('add_product')}</span></button>`,
    extra: U.sheet('row-sheet', '<span id="row-name"></span>', '<ul class="menu-list" id="row-menu"></ul>'),
  }, body);

  U.page('admin-products', {
    title: () => t('products'), skeleton: 'list', frame: productsFrame,
    render: () => productsFrame(`
      <div class="tools">
        <div class="tools-row">${U.searchBox('q', t('search_products'))}<button type="button" class="btn primary add-btn" data-act="new-product">${icon('plus')}<span>${t('add_product')}</span></button></div>
        <div id="status-chips"></div>
      </div>
      <div id="results"></div>`),
    mount: () => {
      draw();
      document.getElementById('q').addEventListener('input', e => { f.q = e.target.value; f.page = 1; draw(); });
      U.on('status-filter', el => { f.status = el.dataset.value; f.page = 1; draw(); document.querySelector(`[data-act="status-filter"][data-value="${f.status}"]`).focus(); });
      U.on('page', el => { f.page += Number(el.dataset.by); draw(); });
      U.on('clear-search', () => { f.q = ''; f.status = 'all'; document.getElementById('q').value = ''; draw(); document.getElementById('q').focus(); });
      U.on('new-product', () => openEditor(null));
      U.on('edit-product', el => { el.closest('dialog.sheet')?.close(); openEditor(U.product(el.dataset.id)); });
      U.on('archive-product', el => { el.closest('dialog.sheet')?.close(); askArchive(U.product(el.dataset.id)); });
      U.on('brands', openBrands);
      U.on('delete-brand', el => { U.db.brands = U.db.brands.filter(b => b !== el.dataset.value); U.save(); el.closest('.modal-body').innerHTML = brandBody(); });
      U.on('add-image', () => U.toast(t('image_added')));
      U.on('row-actions', el => {
        const p = U.product(el.dataset.id);
        document.getElementById('row-name').textContent = L(p.name);
        document.getElementById('row-menu').innerHTML = `<li><button type="button" data-act="edit-product" data-id="${p.id}">${icon('edit')}<span>${t('edit')}</span></button></li>
          ${p.status !== 'archived' ? `<li><button type="button" class="danger-item" data-act="archive-product" data-id="${p.id}">${icon('archive')}<span>${t('archive')}</span></button></li>` : ''}`;
        document.getElementById('row-sheet').showModal();
      });
      const editor = U.params.get('editor'), dialog = U.params.get('dialog');
      if (editor) openEditor(editor === 'new' ? null : U.product(editor));
      if (U.state === 'invalid') { const form = openEditor(null); form.elements.sku0.value = 'LMP-DUNE-CHALK-S'; form.elements.price0.value = '0'; form.requestSubmit(); }
      if (dialog === 'brands') openBrands();
      if (dialog === 'archive') askArchive(U.product('stool'));
    },
  });
})();

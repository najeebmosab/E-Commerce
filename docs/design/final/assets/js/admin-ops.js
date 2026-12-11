/* PG-A03 Categories, PG-A04 Inventory, PG-A05 Orders */
(() => {
  const U = UI, { t, L, money, esc, icon, stage, href } = U;

  U.strings({
    add_category: ['Add category', 'إضافة قسم', 'הוספת קטגוריה'],
    edit_category: ['Edit category', 'تعديل القسم', 'עריכת קטגוריה'],
    search_categories: ['Search categories', 'ابحث في الأقسام', 'חיפוש קטגוריות'],
    parent: ['Inside', 'ضمن', 'בתוך'],
    top_level: ['None (main category)', 'لا شيء (قسم رئيسي)', 'ללא (קטגוריה ראשית)'],
    two_levels: ['Categories have two levels: main and sub.', 'للأقسام مستويان: رئيسي وفرعي.', 'יש שתי רמות: ראשית ומשנית.'],
    stays_main: ['It has subcategories, so it stays a main category.', 'له أقسام فرعية، لذا يبقى رئيسياً.', 'יש לה תת־קטגוריות ולכן היא נשארת ראשית.'],
    name_en: ['Name in English', 'الاسم بالإنجليزية', 'שם באנגלית'],
    one_subcat: ['1 subcategory', 'قسم فرعي واحد', 'תת־קטגוריה אחת'],
    subcats_n: ['{n} subcategories', 'الأقسام الفرعية: {n}', '{n} תת־קטגוריות'],
    category_saved: ['Category saved (simulated)', 'حُفظ القسم (محاكاة)', 'הקטגוריה נשמרה (הדמיה)'],
    cannot_delete_h: ['This category is in use', 'هذا القسم مستخدم', 'הקטגוריה בשימוש'],
    cannot_delete_b: ['{name} holds {products} products and {subs} subcategories. Move them first, then delete it.', 'يضم «{name}» منتجات عددها {products} وأقساماً فرعية عددها {subs}. انقلها أولاً ثم احذفه.', 'בקטגוריה {name} יש {products} מוצרים ו־{subs} תת־קטגוריות. העבירו אותם ואז מחקו.'],
    got_it: ['Got it', 'حسناً', 'הבנתי'],
    delete_category_h: ['Delete this category?', 'حذف هذا القسم؟', 'למחוק את הקטגוריה?'],
    delete_category_b: ['{name} has no products. This cannot be undone.', 'لا يضم «{name}» أي منتجات. لا يمكن التراجع عن الحذف.', 'בקטגוריה {name} אין מוצרים. לא ניתן לבטל את המחיקה.'],
    category_deleted: ['Category deleted (simulated)', 'حُذف القسم (محاكاة)', 'הקטגוריה נמחקה (הדמיה)'],
    no_categories_h: ['No categories yet', 'لا توجد أقسام بعد', 'אין עדיין קטגוריות'],
    no_categories_b: ['Products need a category before they can be published.', 'يحتاج المنتج إلى قسم قبل نشره.', 'מוצר צריך קטגוריה לפני פרסום.'],

    search_stock: ['Search by name or SKU', 'ابحث بالاسم أو رمز SKU', 'חיפוש לפי שם או מק״ט'],
    stock_filter: ['Filter by stock', 'تصفية حسب المخزون', 'סינון לפי מלאי'],
    low_only: ['Low stock', 'منخفض', 'מלאי נמוך'],
    out_only: ['Out of stock', 'نافد', 'אזל'],
    available: ['Available', 'المتاح', 'זמין'],
    adjust: ['Adjust', 'تعديل', 'עדכון'],
    adjust_for: ['Adjust stock: {name}', 'تعديل المخزون: {name}', 'עדכון מלאי: {name}'],
    history: ['History', 'السجل', 'היסטוריה'],
    history_for: ['Stock history: {name}', 'سجل المخزون: {name}', 'היסטוריית מלאי: {name}'],
    change_by: ['Change by', 'مقدار التغيير', 'שינוי בכמות'],
    change_hint: ['Use a minus sign to remove stock, for example -2.', 'استخدم إشارة السالب للإنقاص، مثل -2.', 'להפחתה הקלידו מינוס, למשל ‎-2.'],
    reason_note: ['Reason', 'السبب', 'סיבה'],
    reason_hint: ['Required. It is kept in the history.', 'مطلوب، ويُحفظ في السجل.', 'חובה. נשמר בהיסטוריה.'],
    whole_number: ['Enter a whole number other than 0', 'أدخل عدداً صحيحاً غير الصفر', 'יש להזין מספר שלם שאינו 0'],
    below_zero: ['Stock cannot go below 0', 'لا يمكن أن يقل المخزون عن 0', 'המלאי לא יכול לרדת מתחת ל־0'],
    new_quantity: ['New quantity', 'الكمية الجديدة', 'כמות חדשה'],
    save_adjust: ['Save adjustment', 'حفظ التعديل', 'שמירת העדכון'],
    adjusted: ['Stock updated (simulated)', 'حُدِّث المخزون (محاكاة)', 'המלאי עודכן (הדמיה)'],
    reason_initial: ['Starting stock', 'المخزون الأولي', 'מלאי התחלתי'],
    reason_adjustment: ['Manual adjustment', 'تعديل يدوي', 'עדכון ידני'],
    reason_order: ['Order', 'طلب', 'הזמנה'],
    reason_cancellation: ['Cancelled order', 'طلب ملغى', 'ביטול הזמנה'],
    no_history: ['No changes recorded yet.', 'لا تغييرات مسجّلة بعد.', 'עדיין לא תועדו שינויים.'],
    nothing_low_h: ['Nothing is running low', 'لا شيء على وشك النفاد', 'אין מלאי שאוזל'],
    nothing_low_b: ['Every variant is above the threshold of {n}.', 'كل المتغيرات فوق الحد البالغ {n}.', 'כל הווריאציות מעל הסף של {n}.'],
    no_stock_match: ['Nothing matches', 'لا نتائج مطابقة', 'אין תוצאות'],

    search_orders: ['Search by order or customer', 'ابحث برقم الطلب أو الزبون', 'חיפוש לפי הזמנה או לקוח'],
    method: ['Method', 'طريقة الدفع', 'אמצעי'],
    orders_sample: ['Sample data: the latest {n} orders.', 'بيانات تجريبية: أحدث {n} طلباً.', 'נתוני הדגמה: {n} ההזמנות האחרונות.'],
    no_orders_h: ['No orders yet', 'لا توجد طلبات بعد', 'אין עדיין הזמנות'],
    no_orders_b: ['Orders appear here as soon as customers place them.', 'تظهر الطلبات هنا فور إنشائها.', 'הזמנות יופיעו כאן ברגע שיבוצעו.'],
    no_orders_match: ['No orders match', 'لا توجد طلبات مطابقة', 'לא נמצאו הזמנות'],
    start_processing: ['Start processing', 'بدء التجهيز', 'התחלת טיפול'],
    mark_shipped: ['Mark as shipped', 'تأكيد الشحن', 'סימון כנשלחה'],
    mark_delivered: ['Mark as delivered', 'تأكيد التسليم', 'סימון כנמסרה'],
    mark_failed: ['Delivery failed', 'فشل التسليم', 'המסירה נכשלה'],
    failed_confirm_h: ['Mark delivery as failed?', 'تسجيل فشل التسليم؟', 'לסמן שהמסירה נכשלה?'],
    failed_confirm_b: ['This is final. Stock is not returned automatically; adjust it in Inventory if the items come back.', 'هذا الإجراء نهائي. لا يعود المخزون تلقائياً، عدّله من صفحة المخزون إن عادت المنتجات.', 'הפעולה סופית. המלאי לא חוזר אוטומטית; אם הפריטים חוזרים, עדכנו אותו בעמוד המלאי.'],
    admin_cancel_b: ['Stock returns to inventory and any coupon use is released.', 'يعود المخزون ويُستعاد استخدام الكوبون.', 'המלאי חוזר והשימוש בקופון משתחרר.'],
    status_updated: ['Status updated (simulated)', 'حُدِّثت الحالة (محاكاة)', 'הסטטוס עודכן (הדמיה)'],
    final_state: ['This status is final.', 'هذه حالة نهائية.', 'זהו סטטוס סופי.'],
    next_step: ['Next step', 'الخطوة التالية', 'השלב הבא'],
    waiting_pay: ['Waiting for the customer to pay.', 'بانتظار أن يدفع الزبون.', 'ממתינים לתשלום מהלקוח.'],
    attempts_h: ['Payment attempts', 'محاولات الدفع', 'ניסיונות תשלום'],
    att_initiated: ['Started', 'بدأت', 'החל'],
    att_succeeded: ['Succeeded', 'نجحت', 'הצליח'],
    att_failed: ['Failed', 'فشلت', 'נכשל'],
    needs_refund: ['Needs refund', 'تحتاج استرداداً', 'נדרש החזר'],
    owed_h: ['A refund is owed', 'يوجد مبلغ مستحق للاسترداد', 'יש להחזיר תשלום'],
    owed_b: ['{total} was received after this order was cancelled. Refund it with the payment provider, then record it here.', 'استُلم {total} بعد إلغاء الطلب. أعده عبر مزوّد الدفع ثم سجّل ذلك هنا.', '{total} התקבלו לאחר ביטול ההזמנה. בצעו החזר אצל ספק התשלומים ותעדו כאן.'],
    mark_refunded: ['Record as refunded', 'تسجيل الاسترداد', 'תיעוד ההחזר'],
    refund_confirm_h: ['Record this refund?', 'تسجيل هذا الاسترداد؟', 'לתעד את ההחזר?'],
    refund_confirm_b: ['Only do this after the money has been returned. The app does not move money.', 'نفّذ ذلك بعد إعادة المال فقط. التطبيق لا يحوّل أي أموال.', 'לבצע רק אחרי שהכסף הוחזר. המערכת אינה מעבירה כספים.'],
    refund_recorded: ['Refund recorded (simulated)', 'سُجِّل الاسترداد (محاكاة)', 'ההחזר תועד (הדמיה)'],
  });

  /* ---------------- categories ---------------- */
  const cats = () => U.state === 'empty' ? [] : U.db.categories;
  const productsIn = id => U.db.products.filter(p => p.category === id).length;
  let catQuery = '';
  const catRow = c => {
    const subs = U.children(c.id).length, n = U.db.products.filter(p => U.inCategory(p, c.id)).length;
    return `<div class="tree-row">${stage(c.img)}<span><b>${esc(L(c.name))}</b><small>${[U.productCount(n), subs ? (subs === 1 ? t('one_subcat') : t('subcats_n', { n: subs })) : ''].filter(Boolean).join(U.listSep)}</small></span>
      <button type="button" class="icon-btn" data-act="edit-category" data-id="${c.id}" aria-label="${t('edit')}: ${esc(L(c.name))}">${icon('edit')}</button>
      <button type="button" class="icon-btn" data-act="delete-category" data-id="${c.id}" aria-label="${t('delete')}: ${esc(L(c.name))}">${icon('trash')}</button></div>`;
  };
  const drawCats = () => {
    const q = catQuery.toLowerCase();
    const hit = c => !q || Object.values(c.name).some(n => n.toLowerCase().includes(q));
    const tree = cats().filter(c => !c.parent).filter(c => hit(c) || U.children(c.id).some(hit));
    document.getElementById('results').innerHTML = tree.length
      ? `<ul class="tree">${tree.map(c => { const subs = U.children(c.id).filter(s => hit(c) || hit(s)); return `<li>${catRow(c)}${subs.length ? `<ul>${subs.map(s => `<li>${catRow(s)}</li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ul>`
      : cats().length ? U.empty('search', t('no_stock_match'), t('no_match_hint'))
      : U.empty('shapes', t('no_categories_h'), t('no_categories_b'), `<button type="button" class="btn primary" data-act="edit-category">${t('add_category')}</button>`);
  };
  const editCategory = c => {
    const hasSubs = c && U.children(c.id).length > 0;
    U.modal({
      title: t(c ? 'edit_category' : 'add_category'), submit: t('save'), cancel: t('cancel'),
      body: `${U.field({ name: 'en', label: t('name_en'), value: c?.name.en, dir: 'ltr', lang: 'en', required: true })}
        ${U.field({ name: 'ar', label: t('name_ar'), value: c?.name.ar, dir: 'rtl', lang: 'ar', optional: true })}
        ${U.field({ name: 'he', label: t('name_he'), value: c?.name.he, dir: 'rtl', lang: 'he', optional: true })}
        ${U.field({ name: 'parent', label: t('parent'), value: c?.parent || '', disabled: hasSubs, hint: t(hasSubs ? 'stays_main' : 'two_levels'), options: [['', t('top_level')], ...U.db.categories.filter(x => !x.parent && x.id !== c?.id).map(x => [x.id, L(x.name)])] })}`,
      onSubmit: form => {
        if (!U.validate(form, { en: U.need })) return false;
        const el = form.elements, target = c || { id: 'cat-' + Date.now(), img: 'bowl' };
        target.name = { en: el.en.value.trim(), ar: el.ar.value.trim(), he: el.he.value.trim() };
        target.parent = hasSubs ? null : el.parent.value || null;
        if (!c) U.db.categories.push(target);
        U.save(); drawCats(); U.toast(t('category_saved'));
      },
    });
  };
  const deleteCategory = c => {
    const n = U.db.products.filter(p => U.inCategory(p, c.id)).length, subs = U.children(c.id).length;
    if (n || subs) U.modal({ title: t('cannot_delete_h'), body: `<p>${esc(t('cannot_delete_b', { name: L(c.name), products: n, subs }))}</p>`, submit: t('got_it') });
    else U.confirm({ title: t('delete_category_h'), body: esc(t('delete_category_b', { name: L(c.name) })), submit: t('delete'), danger: true, onSubmit: () => { U.db.categories = U.db.categories.filter(x => x.id !== c.id); U.save(); drawCats(); U.toast(t('category_deleted')); } });
  };
  const catFrame = body => U.adminShell({ current: 'categories', title: t('categories'), actions: `<button type="button" class="btn primary wide-only" data-act="edit-category">${icon('plus')}<span>${t('add_category')}</span></button>` }, body);
  U.page('admin-categories', {
    title: () => t('categories'), skeleton: 'list', frame: catFrame,
    render: () => catFrame(`<div class="tools"><div class="tools-row">${U.searchBox('q', t('search_categories'))}<button type="button" class="btn primary add-btn" data-act="edit-category">${icon('plus')}<span>${t('add_category')}</span></button></div></div><div id="results" class="settings-body"></div>`),
    mount: () => {
      drawCats();
      document.getElementById('q').addEventListener('input', e => { catQuery = e.target.value.trim(); drawCats(); });
      U.on('edit-category', el => editCategory(U.category(el.dataset.id)));
      U.on('delete-category', el => deleteCategory(U.category(el.dataset.id)));
      const d = U.params.get('dialog');
      if (d === 'edit') editCategory(U.category('table-lamps'));
      if (d === 'blocked') deleteCategory(U.category('tableware'));
    },
  });

  /* ---------------- inventory ---------------- */
  const inv = { q: '', filter: ['low', 'out'].includes(U.params.get('filter')) ? U.params.get('filter') : 'all', page: 1 };
  const stockRows = () => U.db.variants.filter(v => U.product(v.product).status !== 'archived');
  const fullName = v => [L(U.product(v.product).name), U.variantName(v.id)].filter(Boolean).join(U.listSep);
  const inFilter = (v, key) => key === 'all' || (key === 'out' ? v.stock === 0 : v.stock <= U.db.settings.lowStock);
  function drawStock() {
    const all = U.state === 'empty' ? [] : stockRows(), q = inv.q.toLowerCase();
    const match = all.filter(v => inFilter(v, inv.filter) && (!q || [v.sku, ...Object.values(U.product(v.product).name)].some(s => s.toLowerCase().includes(q))));
    if (inv.filter !== 'all') match.sort((a, b) => a.stock - b.stock);
    inv.page = Math.min(inv.page, Math.max(1, Math.ceil(match.length / 8)));
    document.getElementById('stock-chips').innerHTML = U.chips('stock-filter', [['all', t('all'), all.length], ['low', t('low_only'), all.filter(v => inFilter(v, 'low')).length], ['out', t('out_only'), all.filter(v => inFilter(v, 'out')).length]], inv.filter, t('stock_filter'));
    document.getElementById('results').innerHTML = match.length ? U.dataList({
      label: t('inventory'),
      cols: [
        { area: 'media', label: '', w: '4rem', cell: v => stage(U.variantImg(v.id)) },
        { area: 'title', label: t('product'), w: 'minmax(0,2.5fr)', cell: v => `<b>${L(U.product(v.product).name)}</b><small>${U.variantName(v.id) || t('default_variant')}</small>` },
        { area: 'value', label: t('available'), w: 'minmax(0,.7fr)', cell: v => `<span class="num">${v.stock}</span>` },
        { area: 'chip', label: t('status'), w: 'minmax(0,1.2fr)', cell: v => U.chip(U.stockState(v.stock) === 'ok' ? 'published' : U.stockState(v.stock), U.stockText(v.stock)) },
        { area: 'meta', label: t('sku'), w: 'minmax(0,1.6fr)', cell: v => U.ltr(v.sku) },
        { area: 'act', label: '', w: '11rem', cell: v => `<button type="button" class="btn secondary" data-act="adjust" data-id="${v.id}" aria-label="${esc(t('adjust_for', { name: fullName(v) }))}">${t('adjust')}</button><button type="button" class="icon-btn" data-act="history" data-id="${v.id}" aria-label="${esc(t('history_for', { name: fullName(v) }))}">${icon('history')}</button>` },
      ],
      rows: match.slice((inv.page - 1) * 8, inv.page * 8),
    }) + U.pager(inv.page, 8, match.length)
      : inv.filter !== 'all' && !q ? U.empty('done', t('nothing_low_h'), t('nothing_low_b', { n: U.db.settings.lowStock }))
      : U.empty('search', t('no_stock_match'), t('no_match_hint'));
  }
  const adjust = v => {
    const d = U.modal({
      title: t('adjust'), submit: t('save_adjust'), cancel: t('cancel'),
      body: `<p><b>${fullName(v)}</b><br>${U.ltr(v.sku)}</p>
        ${U.field({ name: 'change', label: t('change_by'), mode: 'text', dir: 'ltr', hint: t('change_hint'), required: true })}
        <div class="preview" id="preview" aria-live="polite"><span>${t('new_quantity')}</span><span>${v.stock}</span></div>
        ${U.field({ name: 'note', label: t('reason_note'), hint: t('reason_hint'), required: true })}`,
      onSubmit: form => {
        const ok = U.validate(form, {
          change: x => !/^[+-]?\d+$/.test(x) || Number(x) === 0 ? t('whole_number') : v.stock + Number(x) < 0 ? t('below_zero') : '',
          note: U.need,
        });
        if (!ok) return false;
        const by = Number(form.elements.change.value);
        v.stock += by;
        U.db.movements.unshift({ variant: v.id, change: by, result: v.stock, reason: 'adjustment', ref: 'Admin', date: U.TODAY, note: form.elements.note.value.trim() });
        U.save(); drawStock(); U.toast(t('adjusted'));
      },
    });
    d.querySelector('[name="change"]').addEventListener('input', e => {
      const next = v.stock + (Number(e.target.value) || 0), box = d.querySelector('#preview');
      box.classList.toggle('bad', next < 0);
      box.lastElementChild.innerHTML = `<bdi dir="ltr">${v.stock} → ${next}</bdi>`;
    });
    return d;
  };
  const history = v => {
    const list = U.db.movements.filter(m => m.variant === v.id);
    U.modal({
      title: t('history'), cancel: t('close'),
      body: `<p><b>${fullName(v)}</b></p>${list.length ? `<ol class="history">${list.map(m => `<li><span class="delta ${m.change > 0 ? 'up' : 'down'}"><bdi dir="ltr">${m.change > 0 ? '+' : '−'}${Math.abs(m.change)}</bdi></span><span>${t('reason_' + m.reason)}<small>${m.ref.startsWith('TS-') ? U.ltr(m.ref) : esc(m.note)} ${U.date(m.date)}</small></span><span class="num">${m.result}</span></li>`).join('')}</ol>` : `<p>${t('no_history')}</p>`}`,
    });
  };
  const invFrame = body => U.adminShell({ current: 'inventory', title: t('inventory') }, body);
  U.page('admin-inventory', {
    title: () => t('inventory'), skeleton: 'list', frame: invFrame,
    render: () => invFrame(`<div class="tools">${U.searchBox('q', t('search_stock'))}<div id="stock-chips"></div></div><div id="results"></div>`),
    mount: () => {
      drawStock();
      document.getElementById('q').addEventListener('input', e => { inv.q = e.target.value.trim(); inv.page = 1; drawStock(); });
      U.on('stock-filter', el => { inv.filter = el.dataset.value; inv.page = 1; drawStock(); document.querySelector(`[data-act="stock-filter"][data-value="${inv.filter}"]`).focus(); });
      U.on('page', el => { inv.page += Number(el.dataset.by); drawStock(); });
      U.on('adjust', el => adjust(U.variant(el.dataset.id)));
      U.on('history', el => history(U.variant(el.dataset.id)));
      const d = U.params.get('dialog');
      if (d === 'adjust') adjust(U.variant('lamp:ink-s'));
      if (d === 'history') history(U.variant('mug'));
      if (U.state === 'invalid') { const m = adjust(U.variant('lamp:ink-s')); m.querySelector('[name="change"]').value = '-5'; m.querySelector('form').requestSubmit(); }
    },
  });

  /* ---------------- orders ---------------- */
  const ord = { q: '', status: 'all', page: 1 };
  const STATUSES = ['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'delivery_failed', 'cancelled'];
  const orders = () => U.state === 'empty' ? [] : U.db.orders;
  function drawOrders() {
    const all = orders(), q = ord.q.toLowerCase();
    const match = all.filter(o => (ord.status === 'all' || o.status === ord.status) && (!q || o.id.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q)));
    ord.page = Math.min(ord.page, Math.max(1, Math.ceil(match.length / 8)));
    document.getElementById('order-chips').innerHTML = U.chips('order-filter', [['all', t('all'), all.length], ...STATUSES.map(s => [s, t('st_' + s), all.filter(o => o.status === s).length])], ord.status, t('order_status'));
    document.getElementById('results').innerHTML = match.length ? U.dataList({
      label: t('orders'),
      cols: [
        { area: 'title', label: t('order'), w: 'minmax(0,1.6fr)', cell: o => `<a href="${href('admin-orders', { id: o.id })}">${U.ltr(o.id)}</a><small><bdi>${o.customer}</bdi></small>` },
        { area: 'value', label: t('total'), w: 'minmax(0,.9fr)', cell: o => money(U.orderTotal(o)) },
        { area: 'chip', label: t('order_status'), w: 'minmax(0,1.2fr)', cell: o => U.orderChip(o.status) },
        { area: 'chip', label: t('payment_status'), w: 'minmax(0,1.2fr)', cell: o => U.payChip(o.payment, !matchMedia('(min-width: 64em)').matches) },
        { area: 'meta', label: t('date'), w: 'minmax(0,.8fr)', cell: o => U.date(o.date) },
        { area: 'meta', label: t('method'), w: 'minmax(0,1.2fr)', cell: o => t('method_' + o.method) },
      ],
      rows: match.slice((ord.page - 1) * 8, ord.page * 8),
    }) + U.pager(ord.page, 8, match.length) + `<p class="count-line">${t('orders_sample', { n: all.length })}</p>`
      : all.length ? U.empty('search', t('no_orders_match'), t('no_match_hint'))
      : U.empty('receipt', t('no_orders_h'), t('no_orders_b'));
  }

  /* only the transitions in BR-ORD-02 are ever offered */
  const NEXT = { confirmed: [['processing', 'start_processing']], processing: [['shipped', 'mark_shipped']], shipped: [['delivered', 'mark_delivered'], ['delivery_failed', 'mark_failed']] };
  const owes = o => o.payment === 'refund_required';
  const orderDetail = o => `
    <div class="detail-head"><p>${t('placed_on', { date: U.longDate(o.date) })} ${U.ltr(o.time)}</p><div class="states">${U.orderChip(o.status)}${U.payChip(o.payment, true)}</div></div>
    ${owes(o) ? U.notice('danger', t('owed_h'), t('owed_b', { total: U.moneyText(U.orderTotal(o)) }), `<button type="button" class="btn danger" data-act="refund">${t('mark_refunded')}</button>`) : ''}
    ${U.timeline(o)}
    <div class="two-col">
      <div class="stack">
        <section class="panel"><h2>${t('items_h')}</h2>${U.miniLines(o.items)}${U.orderSum(o)}</section>
        <section class="panel"><h2>${t('attempts_h')}</h2>${o.attempts.length ? `<ul class="attempts">${o.attempts.map(a => `<li><span>${U.ltr(a.ref)}<small>${U.ltr(a.time)}</small></span><span>${money(a.amount)}</span><span>${U.chip(a.outcome === 'succeeded' ? 'paid' : a.outcome === 'failed' ? 'out' : 'pending', t('att_' + a.outcome))} ${a.needsRefund && o.payment !== 'refunded' ? U.chip('refund_required', t('needs_refund')) : ''}</span></li>`).join('')}</ul>` : `<p>${t('method_' + o.method)}</p>`}</section>
      </div>
      <aside class="side-panel">
        <section class="panel"><h2>${t('next_step')}</h2><div class="order-actions">
          ${(NEXT[o.status] || []).map(([to, label], i) => `<button type="button" class="btn ${i ? 'danger-outline' : 'primary'}" data-act="advance" data-value="${to}">${t(label)}</button>`).join('')}
          ${o.status === 'pending_payment' ? `<p>${t('waiting_pay')}</p>` : ''}
          ${U.canCancel(o) ? `<button type="button" class="btn danger-outline" data-act="admin-cancel">${t('cancel_order')}</button>` : ''}
          ${!U.canCancel(o) && !NEXT[o.status] ? `<p>${t('final_state')}</p>` : ''}
        </div></section>
        <section class="panel"><h2>${t('customer')}</h2><p>${U.addressText(o.address)}</p><h2>${t('payment_h')}</h2><p>${t('method_' + o.method)}</p></section>
        ${U.hasInvoice(o) ? `<a class="btn secondary block" href="${href('admin-orders', { id: o.id, view: 'invoice' })}">${icon('receipt')}<span>${t('view_invoice')}</span></a>` : ''}
      </aside>
    </div>`;

  const wanted = U.params.get('id');
  const current = () => U.db.orders.find(o => o.id === wanted);
  const redraw = message => { document.getElementById('order').innerHTML = orderDetail(current()); U.toast(message); document.getElementById('main').focus({ preventScroll: true }); };
  const advance = to => {
    const o = current();
    const apply = () => {
      o.status = to;
      if (to === 'delivered' && o.method === 'cod') o.payment = 'paid';
      if (to === 'delivery_failed') o.payment = o.payment === 'paid' ? 'refund_required' : 'voided';
      U.save(); redraw(t('status_updated'));
    };
    if (to === 'delivery_failed') U.confirm({ title: t('failed_confirm_h'), body: t('failed_confirm_b'), submit: t('mark_failed'), danger: true, onSubmit: apply });
    else apply();
  };
  const adminCancel = () => U.confirm({ title: t('cancel_h'), body: t('admin_cancel_b'), submit: t('cancel_order'), cancel: t('keep'), danger: true, onSubmit: () => { U.cancelOrder(current()); redraw(t('cancelled_done')); } });

  const ordersFrame = body => U.adminShell(wanted
    ? { current: 'orders', title: current() ? U.ltr(wanted) : t('orders'), back: href('admin-orders', U.params.get('view') ? { id: wanted } : {}) }
    : { current: 'orders', title: t('orders') }, body);
  U.page('admin-orders', {
    title: () => wanted ? t('order_n', { id: wanted }) : t('orders'), skeleton: 'list', frame: ordersFrame,
    render: () => {
      if (!wanted) return ordersFrame(`<div class="tools stacked">${U.searchBox('q', t('search_orders'))}<div id="order-chips" class="chip-scroll"></div></div><div id="results"></div>`);
      const o = current();
      if (!o) return ordersFrame(U.empty('receipt', t('not_found_h'), t('not_found_b'), `<a class="btn primary" href="${href('admin-orders')}">${t('all_orders')}</a>`));
      if (U.params.get('view') === 'invoice' && U.hasInvoice(o)) return ordersFrame(U.invoice(o));
      return ordersFrame(`<div id="order">${orderDetail(o)}</div>`);
    },
    mount: () => {
      if (!wanted) {
        drawOrders();
        document.getElementById('q').addEventListener('input', e => { ord.q = e.target.value.trim(); ord.page = 1; drawOrders(); });
        U.on('order-filter', el => { ord.status = el.dataset.value; ord.page = 1; drawOrders(); document.querySelector(`[data-act="order-filter"][data-value="${ord.status}"]`).focus(); });
        U.on('page', el => { ord.page += Number(el.dataset.by); drawOrders(); });
        return;
      }
      U.on('advance', el => advance(el.dataset.value));
      U.on('admin-cancel', adminCancel);
      U.on('refund', () => U.confirm({ title: t('refund_confirm_h'), body: t('refund_confirm_b'), submit: t('mark_refunded'), onSubmit: () => { const o = current(); o.payment = 'refunded'; U.save(); redraw(t('refund_recorded')); } }));
      if (U.params.get('dialog') === 'failed' && current()?.status === 'shipped') advance('delivery_failed');
    },
  });
})();

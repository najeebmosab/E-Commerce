/* PG-A06 Customers, PG-A07 Coupons, PG-A08 Settings */
(() => {
  const U = UI, { t, L, money, esc, icon, href } = U;

  U.strings({
    search_customers: ['Search by name or email', 'ابحث بالاسم أو البريد', 'חיפוש לפי שם או דוא״ל'],
    joined: ['Joined', 'تاريخ الانضمام', 'הצטרפות'],
    orders_count: ['Orders', 'الطلبات', 'הזמנות'],
    deactivated: ['Deactivated', 'معطّل', 'מושבת'],
    customers_sample: ['Sample data: {n} of {total} customers.', 'بيانات تجريبية: {n} من أصل {total} زبوناً.', 'נתוני הדגמה: {n} מתוך {total} לקוחות.'],
    no_customers_h: ['No customers yet', 'لا يوجد زبائن بعد', 'אין עדיין לקוחות'],
    no_customers_b: ['Accounts appear here after people register.', 'تظهر الحسابات هنا بعد التسجيل.', 'חשבונות יופיעו כאן לאחר הרשמה.'],
    no_customers_match: ['No customers match', 'لا يوجد زبائن مطابقون', 'לא נמצאו לקוחות'],
    deactivate: ['Deactivate account', 'تعطيل الحساب', 'השבתת החשבון'],
    reactivate: ['Reactivate account', 'إعادة تفعيل الحساب', 'הפעלה מחדש'],
    deactivate_h: ['Deactivate {name}?', 'تعطيل حساب {name}؟', 'להשבית את {name}?'],
    deactivate_b: ['They are signed out immediately and cannot sign in or order. Their order history stays.', 'يُسجَّل خروجه فوراً ولا يستطيع الدخول أو الطلب. يبقى سجل طلباته.', 'הלקוח ינותק מיד ולא יוכל להתחבר או להזמין. היסטוריית ההזמנות נשמרת.'],
    deactivated_done: ['Account deactivated (simulated)', 'عُطِّل الحساب (محاكاة)', 'החשבון הושבת (הדמיה)'],
    reactivated_done: ['Account reactivated (simulated)', 'أُعيد تفعيل الحساب (محاكاة)', 'החשבון הופעל (הדמיה)'],
    customer_orders: ['Their orders', 'طلبات الزبون', 'הזמנות הלקוח'],
    no_customer_orders: ['No orders yet.', 'لا توجد طلبات بعد.', 'אין עדיין הזמנות.'],
    no_passwords: ['Passwords are never visible to the store.', 'لا يطّلع المتجر على كلمات المرور.', 'החנות לעולם אינה רואה סיסמאות.'],
    deactivated_note_h: ['This account is deactivated', 'هذا الحساب معطّل', 'החשבון מושבת'],

    add_coupon: ['Add coupon', 'إضافة كوبون', 'הוספת קופון'],
    edit_coupon: ['Edit coupon', 'تعديل الكوبون', 'עריכת קופון'],
    search_coupons: ['Search by code', 'ابحث بالرمز', 'חיפוש לפי קוד'],
    code: ['Code', 'الرمز', 'קוד'],
    code_hint: ['Letters and numbers. Not case sensitive.', 'أحرف وأرقام، دون تمييز بين الكبيرة والصغيرة.', 'אותיות וספרות, ללא הבחנה בין גדולות לקטנות.'],
    code_bad: ['Use 3 to 20 letters or numbers', 'استخدم من 3 إلى 20 حرفاً أو رقماً', 'יש להשתמש ב־3 עד 20 אותיות או ספרות'],
    code_taken: ['This code already exists', 'هذا الرمز موجود', 'הקוד כבר קיים'],
    kind: ['Discount type', 'نوع الخصم', 'סוג ההנחה'],
    kind_percent: ['Percentage', 'نسبة مئوية', 'אחוזים'],
    kind_fixed: ['Fixed amount', 'مبلغ ثابت', 'סכום קבוע'],
    value: ['Value', 'القيمة', 'ערך'],
    percent_range: ['Enter a percentage from 1 to 100', 'أدخل نسبة من 1 إلى 100', 'יש להזין אחוז בין 1 ל־100'],
    amount_positive: ['Enter an amount above 0', 'أدخل مبلغاً أكبر من 0', 'יש להזין סכום גדול מ־0'],
    min_order: ['Minimum order (₪)', 'الحد الأدنى للطلب (₪)', 'מינימום הזמנה (₪)'],
    use_limit: ['Total uses allowed', 'عدد مرات الاستخدام المسموح', 'מספר שימושים מותר'],
    not_negative: ['Enter 0 or more', 'أدخل 0 أو أكثر', 'יש להזין 0 ומעלה'],
    positive_int: ['Enter a whole number above 0, or leave empty', 'أدخل عدداً صحيحاً أكبر من 0 أو اتركه فارغاً', 'יש להזין מספר שלם גדול מ־0 או להשאיר ריק'],
    starts: ['Starts', 'يبدأ', 'מתחיל'],
    ends: ['Ends', 'ينتهي', 'מסתיים'],
    ends_before: ['The end date is before the start date', 'تاريخ الانتهاء قبل تاريخ البدء', 'תאריך הסיום קודם לתאריך ההתחלה'],
    off_percent: ['{n}% off', 'خصم {n}%', '{n}% הנחה'],
    off_fixed: ['{n} off', 'خصم {n}', 'הנחה של {n}'],
    over: ['orders over {n}', 'للطلبات فوق {n}', 'בהזמנות מעל {n}'],
    used: ['Used', 'الاستخدام', 'שימושים'],
    valid: ['Valid', 'الصلاحية', 'תוקף'],
    cp_active: ['Active', 'فعّال', 'פעיל'],
    cp_scheduled: ['Scheduled', 'مجدول', 'מתוזמן'],
    cp_expired: ['Expired', 'منتهي', 'פג תוקף'],
    cp_used_up: ['Used up', 'مستنفد', 'נוצל במלואו'],
    cp_inactive: ['Inactive', 'غير فعّال', 'לא פעיל'],
    turn_off: ['Deactivate', 'تعطيل', 'השבתה'],
    turn_on: ['Activate', 'تفعيل', 'הפעלה'],
    turn_off_h: ['Deactivate {code}?', 'تعطيل {code}؟', 'להשבית את {code}?'],
    turn_off_b: ['Customers can no longer apply it. Past orders keep their discount.', 'لن يستطيع الزبائن استخدامه، وتحتفظ الطلبات السابقة بخصمها.', 'לקוחות לא יוכלו להשתמש בו. הזמנות קודמות שומרות את ההנחה.'],
    coupon_saved: ['Coupon saved (simulated)', 'حُفظ الكوبون (محاكاة)', 'הקופון נשמר (הדמיה)'],
    no_coupons_h: ['No coupons yet', 'لا توجد كوبونات بعد', 'אין עדיין קופונים'],
    no_coupons_b: ['Create one to run a promotion.', 'أنشئ كوبوناً لإطلاق عرض.', 'צרו קופון כדי להפעיל מבצע.'],
    no_coupons_match: ['No coupons match', 'لا توجد كوبونات مطابقة', 'לא נמצאו קופונים'],

    set_store: ['Store', 'المتجر', 'חנות'],
    set_inventory: ['Inventory', 'المخزون', 'מלאי'],
    set_shipping: ['Shipping', 'التوصيل', 'משלוח'],
    set_tax: ['Tax', 'الضريبة', 'מס'],
    set_notifications: ['Notifications', 'الإشعارات', 'התראות'],
    set_log: ['Activity log', 'سجل النشاط', 'יומן פעילות'],
    settings_sections: ['Settings sections', 'أقسام الإعدادات', 'אזורי ההגדרות'],
    store_name: ['Store name', 'اسم المتجر', 'שם החנות'],
    contact_email: ['Contact email', 'بريد التواصل', 'דוא״ל ליצירת קשר'],
    store_note: ['Shown in the store footer and on invoices.', 'يظهر في أسفل المتجر وعلى الفواتير.', 'מוצג בתחתית החנות ובחשבוניות.'],
    threshold: ['Low-stock threshold', 'حد المخزون المنخفض', 'סף מלאי נמוך'],
    threshold_hint: ['A variant at this quantity or below is marked low.', 'يُعدّ المتغير منخفضاً عند هذه الكمية أو أقل.', 'וריאציה בכמות זו או פחות תסומן כמלאי נמוך.'],
    whole_zero: ['Enter a whole number, 0 or more', 'أدخل عدداً صحيحاً من 0 فأكثر', 'יש להזין מספר שלם, 0 ומעלה'],
    fee: ['Delivery fee (₪)', 'رسوم التوصيل (₪)', 'דמי משלוח (₪)'],
    free_over: ['Free delivery from (₪)', 'توصيل مجاني ابتداءً من (₪)', 'משלוח חינם החל מ־(₪)'],
    free_hint: ['Compared with the subtotal after discount.', 'يُقارن بالمجموع بعد الخصم.', 'נבדק מול סכום הביניים לאחר הנחה.'],
    tax_rate: ['Tax rate (%)', 'نسبة الضريبة (%)', 'שיעור המס (%)'],
    tax_hint: ['Prices include tax. 18 is a demonstration value. Past orders keep their rate.', 'الأسعار شاملة الضريبة. 18 قيمة تجريبية، وتحتفظ الطلبات السابقة بنسبتها.', 'המחירים כוללים מס. 18 הוא ערך להדגמה. הזמנות קודמות שומרות את השיעור.'],
    rate_range: ['Enter a rate from 0 to 100', 'أدخل نسبة من 0 إلى 100', 'יש להזין שיעור בין 0 ל־100'],
    notify_intro: ['Customers receive these by email in their own language.', 'يتلقى الزبائن هذه الرسائل بالبريد وبلغتهم.', 'הלקוחות מקבלים הודעות אלו בדוא״ל בשפתם.'],
    n_confirmed: ['Order confirmed', 'تأكيد الطلب', 'ההזמנה אושרה'],
    n_shipped: ['Order shipped', 'شحن الطلب', 'ההזמנה נשלחה'],
    n_delivered: ['Order delivered', 'تسليم الطلب', 'ההזמנה נמסרה'],
    n_cancelled: ['Order cancelled', 'إلغاء الطلب', 'ההזמנה בוטלה'],
    settings_saved: ['Settings saved (simulated)', 'حُفظت الإعدادات (محاكاة)', 'ההגדרות נשמרו (הדמיה)'],
    nothing_saved: ['Nothing was saved. Fix the fields below.', 'لم يُحفظ شيء. صحّح الحقول أدناه.', 'דבר לא נשמר. תקנו את השדות.'],
    log_intro: ['Read only. Newest first.', 'للقراءة فقط، الأحدث أولاً.', 'לקריאה בלבד, מהחדש לישן.'],
    log_order_status: ['Changed order status', 'غيّر حالة طلب', 'שינוי סטטוס הזמנה'],
    log_stock: ['Adjusted stock', 'عدّل المخزون', 'עדכון מלאי'],
    log_coupon: ['Changed a coupon', 'عدّل كوبوناً', 'שינוי קופון'],
    log_price: ['Changed a price', 'غيّر سعراً', 'שינוי מחיר'],
    log_settings: ['Changed settings', 'غيّر الإعدادات', 'שינוי הגדרות'],
    log_customer: ['Changed customer status', 'غيّر حالة زبون', 'שינוי סטטוס לקוח'],
    no_log: ['Nothing has been recorded yet.', 'لم يُسجَّل شيء بعد.', 'עדיין לא תועד דבר.'],
  });

  /* ---------------- customers ---------------- */
  const cu = { q: '', page: 1 };
  const customers = () => U.state === 'empty' ? [] : U.db.customers;
  const stateChip = c => c.active ? U.chip('published', t('active')) : U.chip('out', t('deactivated'));
  const initials = name => name.split(' ').map(w => w[0]).slice(0, 2).join('');
  function drawCustomers() {
    const all = customers(), q = cu.q.toLowerCase();
    const match = all.filter(c => !q || c.name.toLowerCase().includes(q) || c.email.includes(q));
    cu.page = Math.min(cu.page, Math.max(1, Math.ceil(match.length / 8)));
    document.getElementById('results').innerHTML = match.length ? U.dataList({
      label: t('customers'),
      cols: [
        { area: 'media', label: '', w: '3rem', cell: c => `<span class="avatar" aria-hidden="true">${initials(c.name)}</span>` },
        { area: 'title', label: t('customer'), w: 'minmax(0,2.4fr)', cell: c => `<a href="${href('admin-customers', { id: c.id })}"><bdi>${c.name}</bdi></a><small>${U.ltr(c.email)}</small>` },
        { area: 'chip', label: t('status'), w: 'minmax(0,1fr)', cell: stateChip },
        { area: 'meta', label: t('orders_count'), w: 'minmax(0,.7fr)', cell: c => c.orderCount },
        { area: 'meta', label: t('joined'), w: 'minmax(0,1fr)', cell: c => U.longDate(c.joined) },
      ],
      rows: match.slice((cu.page - 1) * 8, cu.page * 8),
    }) + U.pager(cu.page, 8, match.length) + `<p class="count-line">${t('customers_sample', { n: all.length, total: U.db.dashboard.totalCustomers })}</p>`
      : all.length ? U.empty('search', t('no_customers_match'), t('no_match_hint'))
      : U.empty('people', t('no_customers_h'), t('no_customers_b'));
  }
  const customerId = U.params.get('id');
  const customer = () => U.db.customers.find(c => c.id === customerId);
  const customerDetail = c => {
    const list = U.db.orders.filter(o => o.customer === c.name);
    return `${c.active ? '' : U.notice('danger', t('deactivated_note_h'), t('deactivate_b'))}
      <div class="profile-head"><span class="avatar" aria-hidden="true">${initials(c.name)}</span><div><h2><bdi>${c.name}</bdi></h2>${stateChip(c)}</div></div>
      <div class="two-col">
        <section><h2 class="sec-title">${t('customer_orders')}</h2>${list.length ? U.dataList({
          label: t('customer_orders'),
          cols: [
            { area: 'title', label: t('order'), w: 'minmax(0,1fr)', cell: o => `<a href="${href('admin-orders', { id: o.id })}">${U.ltr(o.id)}</a><small>${U.date(o.date)}</small>` },
            { area: 'value', label: t('total'), w: 'minmax(0,1fr)', cell: o => money(U.orderTotal(o)) },
            { area: 'chip', label: t('order_status'), w: 'minmax(0,1.2fr)', cell: o => U.orderChip(o.status) },
            { area: 'chip', label: t('payment_status'), w: 'minmax(0,1.2fr)', cell: o => U.payChip(o.payment, !matchMedia('(min-width: 64em)').matches) },
          ],
          rows: list,
        }) : `<p>${t('no_customer_orders')}</p>`}</section>
        <aside class="side-panel">
          <section class="panel"><dl class="facts"><div><dt>${t('email')}</dt><dd>${U.ltr(c.email)}</dd></div><div><dt>${t('phone')}</dt><dd>${U.ltr(c.phone)}</dd></div><div><dt>${t('joined')}</dt><dd>${U.longDate(c.joined)}</dd></div><div><dt>${t('orders_count')}</dt><dd>${c.orderCount}</dd></div></dl><p class="count-line">${t('no_passwords')}</p></section>
          <button type="button" class="btn ${c.active ? 'danger-outline' : 'primary'} block" data-act="toggle-customer">${t(c.active ? 'deactivate' : 'reactivate')}</button>
        </aside>
      </div>`;
  };
  const setActive = (c, active) => { c.active = active; U.save(); document.getElementById('customer').innerHTML = customerDetail(c); U.toast(t(active ? 'reactivated_done' : 'deactivated_done')); };
  const toggleCustomer = () => {
    const c = customer();
    if (!c.active) setActive(c, true);
    else U.confirm({ title: t('deactivate_h', { name: c.name }), body: t('deactivate_b'), submit: t('deactivate'), danger: true, onSubmit: () => setActive(c, false) });
  };
  const customersFrame = body => U.adminShell(customerId ? { current: 'customers', title: t('customer'), back: href('admin-customers') } : { current: 'customers', title: t('customers') }, body);
  U.page('admin-customers', {
    title: () => t('customers'), skeleton: 'list', frame: customersFrame,
    render: () => {
      if (!customerId) return customersFrame(`<div class="tools">${U.searchBox('q', t('search_customers'))}</div><div id="results"></div>`);
      const c = customer();
      return customersFrame(c ? `<div id="customer">${customerDetail(c)}</div>` : U.empty('people', t('no_customers_match'), t('not_found_b'), `<a class="btn primary" href="${href('admin-customers')}">${t('customers')}</a>`));
    },
    mount: () => {
      if (!customerId) {
        drawCustomers();
        document.getElementById('q').addEventListener('input', e => { cu.q = e.target.value.trim(); cu.page = 1; drawCustomers(); });
        U.on('page', el => { cu.page += Number(el.dataset.by); drawCustomers(); });
        return;
      }
      U.on('toggle-customer', toggleCustomer);
      if (U.params.get('dialog') === 'deactivate' && customer()?.active) toggleCustomer();
    },
  });

  /* ---------------- coupons ---------------- */
  let couponQuery = '';
  const KIND = { active: 'published', scheduled: 'processing', expired: '', used_up: 'low', inactive: '' };
  const coupons = () => U.state === 'empty' ? [] : U.db.coupons;
  const offText = c => c.type === 'percent' ? t('off_percent', { n: c.value }) : t('off_fixed', { n: U.whole(c.value) });
  function drawCoupons() {
    const all = coupons(), match = all.filter(c => c.code.includes(couponQuery.toUpperCase()));
    document.getElementById('results').innerHTML = match.length ? U.dataList({
      label: t('coupons'),
      cols: [
        { area: 'title', label: t('code'), w: 'minmax(0,2fr)', cell: c => `<b class="coupon-code">${U.ltr(c.code)}</b><small>${[offText(c), c.min ? t('over', { n: U.whole(c.min) }) : ''].filter(Boolean).join(U.listSep)}</small>` },
        { area: 'chip', label: t('status'), w: 'minmax(0,1fr)', cell: c => U.chip(KIND[U.couponStatus(c)], t('cp_' + U.couponStatus(c))) },
        { area: 'meta', label: t('used'), w: 'minmax(0,.8fr)', cell: c => `<bdi dir="ltr">${c.used}${c.limit ? ' / ' + c.limit : ''}</bdi>` },
        { area: 'meta', label: t('valid'), w: 'minmax(0,1.8fr)', cell: c => `<bdi>${U.longDate(c.start)}</bdi> – <bdi>${U.longDate(c.end)}</bdi>` },
        { area: 'act', label: '', w: '11rem', cell: c => `<button type="button" class="btn secondary" data-act="toggle-coupon" data-id="${c.code}" aria-label="${t(c.active ? 'turn_off' : 'turn_on')}: ${c.code}">${t(c.active ? 'turn_off' : 'turn_on')}</button><button type="button" class="icon-btn" data-act="edit-coupon" data-id="${c.code}" aria-label="${t('edit')}: ${c.code}">${icon('edit')}</button>` },
      ],
      rows: match,
    }) : all.length ? U.empty('search', t('no_coupons_match'), t('no_match_hint'))
      : U.empty('ticket', t('no_coupons_h'), t('no_coupons_b'), `<button type="button" class="btn primary" data-act="edit-coupon">${t('add_coupon')}</button>`);
  }
  const editCoupon = c => U.modal({
    title: t(c ? 'edit_coupon' : 'add_coupon'), cls: 'wide-sheet', submit: t('save'), cancel: t('cancel'),
    body: `${U.field({ name: 'code', label: t('code'), value: c?.code, dir: 'ltr', hint: t('code_hint'), required: true, disabled: Boolean(c) })}
      <div class="fields">
        ${U.field({ name: 'type', label: t('kind'), value: c?.type || 'percent', options: [['percent', t('kind_percent')], ['fixed', t('kind_fixed')]] })}
        ${U.field({ name: 'value', label: t('value'), value: c?.value, dir: 'ltr', mode: 'decimal', required: true })}
        ${U.field({ name: 'min', label: t('min_order'), value: c?.min || '', dir: 'ltr', mode: 'decimal', optional: true })}
        ${U.field({ name: 'limit', label: t('use_limit'), value: c?.limit || '', dir: 'ltr', mode: 'numeric', optional: true })}
        ${U.field({ name: 'start', label: t('starts'), type: 'date', value: c?.start || U.TODAY, required: true })}
        ${U.field({ name: 'end', label: t('ends'), type: 'date', value: c?.end || '2027-01-31', required: true })}
      </div>`,
    onSubmit: form => {
      const el = form.elements;
      const ok = U.validate(form, {
        ...(c ? {} : { code: v => !/^[A-Za-z0-9]{3,20}$/.test(v) ? t('code_bad') : U.db.coupons.some(x => x.code === v.toUpperCase()) ? t('code_taken') : '' }),
        value: v => el.type.value === 'percent' ? (Number(v) >= 1 && Number(v) <= 100 ? '' : t('percent_range')) : (Number(v) > 0 ? '' : t('amount_positive')),
        min: v => !v || Number(v) >= 0 ? '' : t('not_negative'),
        limit: v => !v || (/^\d+$/.test(v) && Number(v) > 0) ? '' : t('positive_int'),
        start: U.need,
        end: v => !v ? t('required') : v < el.start.value ? t('ends_before') : '',
      });
      if (!ok) return false;
      const target = c || { code: el.code.value.toUpperCase(), used: 0, active: true };
      Object.assign(target, { type: el.type.value, value: Number(el.value.value), min: Number(el.min.value) || 0, limit: Number(el.limit.value) || null, start: el.start.value, end: el.end.value });
      if (!c) U.db.coupons.unshift(target);
      U.save(); drawCoupons(); U.toast(t('coupon_saved'));
    },
  });
  const toggleCoupon = c => {
    const apply = () => { c.active = !c.active; U.save(); drawCoupons(); U.toast(t('coupon_saved')); };
    if (c.active) U.confirm({ title: t('turn_off_h', { code: `⁦${c.code}⁩` }), body: t('turn_off_b'), submit: t('turn_off'), danger: true, onSubmit: apply });
    else apply();
  };
  const couponsFrame = body => U.adminShell({ current: 'coupons', title: t('coupons'), actions: `<button type="button" class="btn primary wide-only" data-act="edit-coupon">${icon('plus')}<span>${t('add_coupon')}</span></button>` }, body);
  U.page('admin-coupons', {
    title: () => t('coupons'), skeleton: 'list', frame: couponsFrame,
    render: () => couponsFrame(`<div class="tools"><div class="tools-row">${U.searchBox('q', t('search_coupons'))}<button type="button" class="btn primary add-btn" data-act="edit-coupon">${icon('plus')}<span>${t('add_coupon')}</span></button></div></div><div id="results"></div>`),
    mount: () => {
      drawCoupons();
      document.getElementById('q').addEventListener('input', e => { couponQuery = e.target.value.trim(); drawCoupons(); });
      U.on('edit-coupon', el => editCoupon(U.db.coupons.find(c => c.code === el.dataset.id)));
      U.on('toggle-coupon', el => toggleCoupon(U.db.coupons.find(c => c.code === el.dataset.id)));
      if (U.params.get('dialog') === 'new') editCoupon();
      if (U.state === 'invalid') {
        const d = editCoupon();
        d.querySelector('[name="code"]').value = 'SAVE30';
        d.querySelector('[name="value"]').value = '150';
        d.querySelector('[name="end"]').value = '2026-01-01';
        d.querySelector('form').requestSubmit();
      }
    },
  });

  /* ---------------- settings ---------------- */
  const SECTIONS = ['store', 'inventory', 'shipping', 'tax', 'notifications', 'log'];
  const section = SECTIONS.includes(U.params.get('section')) ? U.params.get('section') : 'store';
  const wholeNumber = v => /^\d+$/.test(v) ? '' : t('whole_zero');
  const money0 = v => v !== '' && Number(v) >= 0 ? '' : t('not_negative');
  const forms = {
    store: s => ({
      html: `<p class="count-line">${t('store_note')}</p>
        ${U.field({ name: 'name', label: t('store_name'), value: s.store.name, required: true })}
        ${U.field({ name: 'email', label: t('contact_email'), value: U.state === 'invalid' ? 'hello@tessel' : s.store.email, type: 'email', dir: 'ltr', required: true })}
        ${U.field({ name: 'phone', label: t('phone'), value: s.store.phone, type: 'tel', dir: 'ltr', required: true })}
        ${U.field({ name: 'address', label: t('address'), value: L(s.store.address), required: true })}`,
      rules: { name: U.need, email: U.isEmail, phone: U.isPhone, address: U.need },
      save: el => Object.assign(s.store, { name: el.name.value, email: el.email.value, phone: el.phone.value, address: { ...s.store.address, [U.lang]: el.address.value } }),
    }),
    inventory: s => ({
      html: U.field({ name: 'lowStock', label: t('threshold'), value: U.state === 'invalid' ? '2.5' : s.lowStock, dir: 'ltr', mode: 'numeric', hint: t('threshold_hint'), required: true }),
      rules: { lowStock: wholeNumber },
      save: el => { s.lowStock = Number(el.lowStock.value); },
    }),
    shipping: s => ({
      html: `${U.field({ name: 'deliveryFee', label: t('fee'), value: U.state === 'invalid' ? '-5' : s.deliveryFee, dir: 'ltr', mode: 'decimal', required: true })}
        ${U.field({ name: 'freeOver', label: t('free_over'), value: s.freeOver, dir: 'ltr', mode: 'decimal', hint: t('free_hint'), required: true })}`,
      rules: { deliveryFee: money0, freeOver: money0 },
      save: el => { s.deliveryFee = Number(el.deliveryFee.value); s.freeOver = Number(el.freeOver.value); },
    }),
    tax: s => ({
      html: U.field({ name: 'taxRate', label: t('tax_rate'), value: U.state === 'invalid' ? '101' : s.taxRate, dir: 'ltr', mode: 'decimal', hint: t('tax_hint'), required: true }),
      rules: { taxRate: v => v !== '' && Number(v) >= 0 && Number(v) <= 100 ? '' : t('rate_range') },
      save: el => { s.taxRate = Number(el.taxRate.value); },
    }),
    notifications: s => ({
      html: `<p class="count-line">${t('notify_intro')}</p>${Object.keys(s.notify).map(k => U.toggle({ name: k, label: t('n_' + k), checked: s.notify[k] }))
        .join('')}`,
      rules: {},
      save: el => Object.keys(s.notify).forEach(k => { s.notify[k] = el[k].checked; }),
    }),
  };
  const settingsBody = () => {
    if (section === 'log') {
      const log = U.state === 'empty' ? [] : U.db.activity;
      return `<p class="count-line">${t('log_intro')}</p>${log.length ? `<ol class="log">${log.map(e => `<li><b>${t('log_' + e.action)}</b><span><bdi>${esc(e.target)}</bdi></span><small><bdi>${e.actor}</bdi>${U.listSep}${U.longDate(e.date)} ${U.ltr(e.time)}</small></li>`).join('')}</ol>` : U.empty('history', t('set_log'), t('no_log'))}`;
    }
    const form = forms[section](U.db.settings);
    return `<form id="settings-form" novalidate data-errors-here>${U.state === 'success' ? U.notice('ok', t('settings_saved')) : ''}${form.html}<button class="btn primary">${t('save')}</button></form>`;
  };
  const settingsFrame = body => U.adminShell({ current: 'settings', title: t('settings') }, body);
  U.page('admin-settings', {
    title: () => t('settings'), skeleton: 'form', frame: settingsFrame,
    render: () => settingsFrame(`<div class="settings-layout">
      <nav class="settings-nav" aria-label="${t('settings_sections')}">${SECTIONS.map(k => `<a href="${U.here({ section: k, state: null })}" ${k === section ? 'aria-current="page"' : ''}>${t('set_' + k)}</a>`).join('')}</nav>
      <section class="settings-body" aria-labelledby="section-h"><h2 id="section-h" class="sec-title">${t('set_' + section)}</h2>${settingsBody()}</section></div>`),
    mount: () => {
      // the active tab may sit off screen on a narrow phone
      document.querySelector('.settings-nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      const el = document.getElementById('settings-form');
      if (!el) return;
      el.addEventListener('submit', e => {
        e.preventDefault();
        const form = forms[section](U.db.settings);
        if (!U.validate(el, form.rules)) { el.querySelector('.error-summary b').textContent = t('nothing_saved'); return; }
        form.save(el.elements); U.save(); U.toast(t('settings_saved'));
      });
      if (U.state === 'invalid') el.requestSubmit();
    },
  });
})();

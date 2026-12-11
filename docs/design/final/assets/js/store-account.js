/* PG-S06 My orders, PG-S07 My profile, PG-S08 Authentication */
(() => {
  const U = UI, { t, L, money, esc, icon, href } = U;

  U.strings({
    account_nav: ['Account sections', 'أقسام الحساب', 'אזורי החשבון'],
    orders_empty_h: ['No orders yet', 'لا توجد طلبات بعد', 'אין עדיין הזמנות'],
    orders_empty_b: ['When you place an order you can follow it here.', 'بعد أول طلب يمكنك متابعته هنا.', 'אחרי ההזמנה הראשונה תוכלו לעקוב אחריה כאן.'],
    signed_out_h: ['Sign in to see your account', 'سجّل الدخول لعرض حسابك', 'התחברו כדי לראות את החשבון'],
    signed_out_b: ['Your orders and addresses are private to you.', 'طلباتك وعناوينك خاصة بك.', 'ההזמנות והכתובות גלויות רק לכם.'],
    items_n: ['{n} items', 'عدد القطع: {n}', '{n} פריטים'],
    one_item: ['1 item', 'قطعة واحدة', 'פריט אחד'],
    placed_on: ['Placed {date}', 'تاريخ الطلب: {date}', 'הוזמנה ב־{date}'],
    progress: ['Order progress', 'مراحل الطلب', 'התקדמות ההזמנה'],
    tl_placed: ['Order placed', 'أُنشئ الطلب', 'ההזמנה בוצעה'],
    items_h: ['Items', 'المنتجات', 'פריטים'],
    cancel_order: ['Cancel order', 'إلغاء الطلب', 'ביטול ההזמנה'],
    cancel_h: ['Cancel this order?', 'إلغاء هذا الطلب؟', 'לבטל את ההזמנה?'],
    cancel_unpaid: ['Order {id} will be cancelled. Nothing has been charged.', 'سيُلغى الطلب {id}. لم يُخصم أي مبلغ.', 'הזמנה {id} תבוטל. לא בוצע חיוב.'],
    cancel_paid: ['Order {id} will be cancelled. You paid {total}; the store will arrange the refund.', 'سيُلغى الطلب {id}. دفعتَ {total}، وسيتولى المتجر إعادة المبلغ.', 'הזמנה {id} תבוטל. שילמתם {total}, והחנות תסדיר את ההחזר.'],
    cancelled_done: ['Order cancelled (simulated)', 'أُلغي الطلب (محاكاة)', 'ההזמנה בוטלה (הדמיה)'],
    pay_now: ['Pay now', 'ادفع الآن', 'לתשלום עכשיו'],
    pending_h: ['Waiting for payment', 'بانتظار الدفع', 'ממתינה לתשלום'],
    pending_b: ['We hold your items for 30 minutes. After that the order is cancelled automatically.', 'نحتفظ بمنتجاتك 30 دقيقة، ثم يُلغى الطلب تلقائياً.', 'הפריטים שמורים ל־30 דקות. לאחר מכן ההזמנה תבוטל אוטומטית.'],
    last_failed: ['The last payment attempt was declined. Nothing was charged.', 'رُفضت آخر محاولة دفع. لم يُخصم أي مبلغ.', 'ניסיון התשלום האחרון נדחה. לא בוצע חיוב.'],
    failed_delivery_h: ['We could not deliver this order', 'تعذّر توصيل هذا الطلب', 'לא הצלחנו למסור את ההזמנה'],
    failed_delivery_b: ['Contact the store at {phone} to sort it out.', 'تواصل مع المتجر على {phone} لمعالجة الأمر.', 'צרו קשר עם החנות בטלפון {phone}.'],
    cancelled_h: ['This order was cancelled', 'أُلغي هذا الطلب', 'ההזמנה בוטלה'],
    refund_pending_b: ['A refund is due. The store records it once it has been handled.', 'يستحق لك استرداد المبلغ، ويسجّله المتجر بعد تنفيذه.', 'מגיע לכם החזר. החנות תתעד אותו לאחר ביצועו.'],
    view_invoice: ['View invoice', 'عرض الفاتورة', 'צפייה בחשבונית'],
    invoice: ['Invoice', 'فاتورة', 'חשבונית'],
    invoice_demo: ['Demonstration document. It has no legal tax validity.', 'مستند تجريبي ليست له أي صلاحية ضريبية قانونية.', 'מסמך להדגמה בלבד, ללא תוקף חוקי לצורכי מס.'],
    invoice_cancelled: ['Cancelled', 'ملغاة', 'מבוטלת'],
    seller: ['Seller', 'البائع', 'המוכר'],
    billed_to: ['Billed to', 'العميل', 'לכבוד'],
    issued: ['Issued', 'تاريخ الإصدار', 'תאריך הפקה'],
    qty: ['Qty', 'الكمية', 'כמות'],
    unit: ['Unit price', 'سعر الوحدة', 'מחיר ליחידה'],
    line: ['Amount', 'المبلغ', 'סכום'],
    print: ['Print', 'طباعة', 'הדפסה'],
    not_found_h: ['We could not find that order', 'لم نعثر على هذا الطلب', 'ההזמנה לא נמצאה'],
    not_found_b: ['Check the link, or open it from your order list.', 'تحقّق من الرابط أو افتح الطلب من قائمة طلباتك.', 'בדקו את הקישור או פתחו מרשימת ההזמנות.'],

    tab_profile: ['Profile', 'البيانات', 'פרטים'],
    tab_password: ['Password', 'كلمة المرور', 'סיסמה'],
    tab_addresses: ['Addresses', 'العناوين', 'כתובות'],
    full_name: ['Full name', 'الاسم الكامل', 'שם מלא'],
    email_fixed: ['Email is your sign-in name.', 'البريد الإلكتروني هو اسم الدخول.', 'הדוא״ל משמש לכניסה.'],
    saved_ok: ['Changes saved (simulated)', 'حُفظت التغييرات (محاكاة)', 'השינויים נשמרו (הדמיה)'],
    current_password: ['Current password', 'كلمة المرور الحالية', 'סיסמה נוכחית'],
    new_password: ['New password', 'كلمة المرور الجديدة', 'סיסמה חדשה'],
    confirm_password: ['Repeat new password', 'أعد كتابة كلمة المرور', 'הקלידו שוב את הסיסמה'],
    password_rule: ['At least 8 characters.', '8 أحرف على الأقل.', 'לפחות 8 תווים.'],
    password_short: ['Use at least 8 characters', 'استخدم 8 أحرف على الأقل', 'יש להשתמש ב־8 תווים לפחות'],
    password_mismatch: ['The passwords do not match', 'كلمتا المرور غير متطابقتين', 'הסיסמאות אינן תואמות'],
    change_password: ['Change password', 'تغيير كلمة المرور', 'החלפת סיסמה'],
    password_done: ['Password changed (simulated)', 'تغيّرت كلمة المرور (محاكاة)', 'הסיסמה הוחלפה (הדמיה)'],
    add_address: ['Add address', 'إضافة عنوان', 'הוספת כתובת'],
    edit_address: ['Edit address', 'تعديل العنوان', 'עריכת כתובת'],
    save_address_btn: ['Save address', 'حفظ العنوان', 'שמירת הכתובת'],
    is_default: ['Default', 'الافتراضي', 'ברירת מחדל'],
    make_default: ['Set as default', 'تعيين كافتراضي', 'הגדרה כברירת מחדל'],
    delete_address_h: ['Delete this address?', 'حذف هذا العنوان؟', 'למחוק את הכתובת?'],
    delete_address_b: ['Past orders keep the address they were sent to.', 'تحتفظ الطلبات السابقة بالعنوان الذي أُرسلت إليه.', 'הזמנות קודמות שומרות את הכתובת שאליה נשלחו.'],
    no_address_h: ['No saved addresses', 'لا توجد عناوين محفوظة', 'אין כתובות שמורות'],
    no_address_b: ['Add one to check out faster.', 'أضف عنواناً لإتمام الشراء أسرع.', 'הוסיפו כתובת לתשלום מהיר יותר.'],
    address_label: ['Name this address', 'اسم العنوان', 'שם לכתובת'],

    login_h: ['Welcome back', 'أهلاً بعودتك', 'טוב לראות אתכם שוב'],
    register_h: ['Create your account', 'أنشئ حسابك', 'יצירת חשבון'],
    forgot_h: ['Reset your password', 'استعادة كلمة المرور', 'איפוס סיסמה'],
    forgot_b: ['Enter your email and we will send a link that works once, for one hour.', 'أدخل بريدك وسنرسل رابطاً يعمل مرة واحدة ولمدة ساعة.', 'הזינו דוא״ל ונשלח קישור חד־פעמי שתקף לשעה.'],
    reset_h: ['Choose a new password', 'اختر كلمة مرور جديدة', 'בחרו סיסמה חדשה'],
    password: ['Password', 'كلمة المرور', 'סיסמה'],
    forgot_link: ['Forgot password?', 'نسيت كلمة المرور؟', 'שכחתם סיסמה?'],
    no_account: ['New here?', 'جديد هنا؟', 'חדשים כאן?'],
    have_account: ['Already have an account?', 'لديك حساب؟', 'כבר יש לכם חשבון?'],
    create_account: ['Create an account', 'إنشاء حساب', 'יצירת חשבון'],
    create_btn: ['Create account', 'إنشاء الحساب', 'יצירת החשבון'],
    send_link: ['Send reset link', 'إرسال رابط الاستعادة', 'שליחת קישור'],
    set_password: ['Set new password', 'حفظ كلمة المرور', 'שמירת הסיסמה'],
    back_signin: ['Back to sign in', 'العودة لتسجيل الدخول', 'חזרה לכניסה'],
    bad_login: ['Email or password is incorrect', 'البريد أو كلمة المرور غير صحيحة', 'הדוא״ל או הסיסמה שגויים'],
    limited_h: ['Too many attempts', 'محاولات كثيرة', 'יותר מדי ניסיונות'],
    limited_b: ['Wait 15 minutes, or reset your password.', 'انتظر 15 دقيقة، أو استعد كلمة المرور.', 'המתינו 15 דקות או אפסו את הסיסמה.'],
    deactivated_h: ['This account is deactivated', 'هذا الحساب معطّل', 'החשבון הושבת'],
    deactivated_b: ['Contact the store at {email} if you think this is a mistake.', 'راسل المتجر على {email} إن رأيت أن ذلك خطأ.', 'אם לדעתכם זו טעות, כתבו אל {email}.'],
    sent_h: ['Check your email', 'تفقّد بريدك', 'בדקו את הדוא״ל'],
    sent_b: ['If an account exists for that address, a reset link is on its way.', 'إن وُجد حساب بهذا البريد فسيصلك رابط الاستعادة.', 'אם קיים חשבון בכתובת זו, קישור לאיפוס בדרך אליכם.'],
    expired_h: ['This link no longer works', 'لم يعد هذا الرابط صالحاً', 'הקישור אינו תקף'],
    expired_b: ['Reset links work once and expire after an hour.', 'رابط الاستعادة يُستخدم مرة واحدة وتنتهي صلاحيته بعد ساعة.', 'קישור לאיפוס תקף לשימוש אחד ולמשך שעה.'],
    new_link: ['Request a new link', 'طلب رابط جديد', 'בקשת קישור חדש'],
    reset_done_h: ['Password changed', 'تغيّرت كلمة المرور', 'הסיסמה הוחלפה'],
    reset_done_b: ['Other sessions were signed out. Sign in with the new password.', 'سُجّل خروج الجلسات الأخرى. سجّل الدخول بكلمة المرور الجديدة.', 'שאר החיבורים נותקו. התחברו עם הסיסמה החדשה.'],
    email_taken: ['An account already uses this email', 'يوجد حساب بهذا البريد', 'כבר קיים חשבון עם הדוא״ל הזה'],
    merged: ['Signed in. Your cart came with you (simulated).', 'تم الدخول وانتقلت سلتك معك (محاكاة).', 'התחברתם והסל עבר איתכם (הדמיה).'],
    signed_in_ok: ['Signed in (simulated)', 'تم تسجيل الدخول (محاكاة)', 'התחברתם (הדמיה)'],
    signed_out_ok: ['Signed out (simulated)', 'تم تسجيل الخروج (محاكاة)', 'התנתקתם (הדמיה)'],
    checkout_return: ['Sign in to finish your order. Your cart is saved.', 'سجّل الدخول لإتمام طلبك. سلتك محفوظة.', 'התחברו כדי להשלים את ההזמנה. הסל שמור.'],
    demo_login: ['Demo: any password of 8 characters works. Use admin@tessel.example for the admin.', 'تجريبي: أي كلمة مرور من 8 أحرف تعمل. استخدم admin@tessel.example للإدارة.', 'הדגמה: כל סיסמה בת 8 תווים תעבוד. לניהול: admin@tessel.example.'],
    auth_art: ['A dome lamp, a vase and a carafe on a warm backdrop', 'مصباح ومزهرية وإبريق على خلفية دافئة', 'מנורה, אגרטל וקנקן על רקע חם'],
  });

  const accountTabs = current => U.tabs([
    ['orders', t('my_orders'), href('orders')], ['profile', t('my_profile'), href('profile')],
  ], current, t('account_nav'));
  const signOut = () => `<button type="button" class="link-btn quiet" data-act="sign-out">${icon('out')}<span>${t('sign_out')}</span></button>`;
  const accountFrame = (current, title, body, back) => U.storeShell({ head: 'bar', title, tab: 'account', back },
    back ? body : `<div class="account-head"><h1 class="page-title">${title}</h1>${signOut()}</div>${accountTabs(current)}${body}`);
  const signedOut = (current, title) => accountFrame(current, title, U.empty('lock', t('signed_out_h'), t('signed_out_b'), `<a class="btn primary" href="${href('auth')}">${t('sign_in')}</a>`));
  const isOut = () => U.state === 'signedout' || !U.db.session.signedIn;
  U.on('sign-out', () => { U.db.session.signedIn = false; U.save(); U.flash(t('signed_out_ok')); U.go('home'); });

  /* ---------------- shared order pieces (also used by the admin) ---------------- */
  const FLOW = ['placed', 'confirmed', 'processing', 'shipped', 'delivered'];
  U.timeline = o => {
    let steps = FLOW, reached = { pending_payment: 0, confirmed: 1, processing: 2, shipped: 3, delivered: 4 }[o.status];
    if (o.status === 'cancelled') { steps = ['placed', 'cancelled']; reached = 1; }
    if (o.status === 'delivery_failed') { steps = ['placed', 'confirmed', 'processing', 'shipped', 'delivery_failed']; reached = 4; }
    const bad = o.status === 'cancelled' || o.status === 'delivery_failed';
    return `<ol class="timeline" aria-label="${t('progress')}">${steps.map((s, i) => `<li class="${i <= reached ? 'done' : ''} ${bad && i === reached ? 'bad' : ''}" ${i === reached ? 'aria-current="step"' : ''}><i aria-hidden="true">${i <= reached ? icon(bad && i === reached ? 'close' : 'check') : ''}</i><span>${s === 'placed' ? t('tl_placed') : t('st_' + s)}</span></li>`).join('')}</ol>`;
  };
  /* an invoice exists once an order has been confirmed (BR-PRC-07) */
  U.hasInvoice = o => !['pending_payment', 'cancelled'].includes(o.status);
  U.canCancel = o => ['pending_payment', 'confirmed', 'processing'].includes(o.status);
  U.cancelOrder = o => {
    o.status = 'cancelled';
    o.payment = o.payment === 'paid' && U.orderTotal(o) > 0 ? 'refund_required' : 'voided';
    o.items.forEach(i => { U.variant(i.variant).stock += i.qty; });
    U.save();
  };
  const taxOf = total => Math.round(total * 100 * 18 / 118) / 100;
  U.orderSum = o => U.summary({ subtotal: U.orderSubtotal(o), discount: o.discount, coupon: o.coupon, delivery: o.delivery, total: U.orderTotal(o), tax: taxOf(U.orderTotal(o)) }, { rate: 18 });
  U.invoice = o => {
    const s = U.db.settings.store;
    return `<div class="invoice-tools"><button type="button" class="btn secondary" data-act="print">${icon('print')}<span>${t('print')}</span></button></div>
    <article class="invoice">
      <header><div><h2>${t('invoice')} <bdi dir="ltr">INV-2026-${o.id.slice(3).padStart(5, '0')}</bdi></h2><p>${t('invoice_demo')}</p></div>${o.status === 'cancelled' ? U.chip('out', t('invoice_cancelled')) : ''}</header>
      <div class="invoice-parties"><div><h3>${t('seller')}</h3><p>${s.name}<br>${L(s.address)}<br>${U.ltr(s.email)}</p></div>
        <div><h3>${t('billed_to')}</h3><p>${U.addressText(o.address)}</p></div>
        <div><h3>${t('issued')}</h3><p>${U.longDate(o.date)}<br>${t('order_n', { id: `⁦${o.id}⁩` })}</p></div></div>
      <table><thead><tr><th>${t('product')}</th><th>${t('qty')}</th><th>${t('unit')}</th><th>${t('line')}</th></tr></thead>
        <tbody>${o.items.map(i => `<tr><td>${L(U.product(U.variant(i.variant).product).name)}<small>${U.variantName(i.variant)} ${U.ltr(U.variant(i.variant).sku)}</small></td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.price * i.qty)}</td></tr>`).join('')}</tbody></table>
      ${U.orderSum(o)}
    </article>`;
  };
  U.on('print', () => print());

  /* ---------------- my orders ---------------- */
  const mine = () => U.state === 'empty' ? [] : U.db.orders.filter(o => o.customer === U.db.session.customer);
  const wanted = U.params.get('id');
  const current = () => mine().find(o => o.id === wanted);
  const itemCount = o => { const n = o.items.reduce((a, i) => a + i.qty, 0); return n === 1 ? t('one_item') : t('items_n', { n }); };

  const orderList = () => !mine().length
    ? U.empty('receipt', t('orders_empty_h'), t('orders_empty_b'), `<a class="btn primary" href="${href('products')}">${t('browse_products')}</a>`)
    : `<ul class="order-list">${mine().map(o => `<li><a href="${href('orders', { id: o.id })}">
        <span class="thumbs-stack" aria-hidden="true">${o.items.slice(0, 3).map(i => U.stage(U.variantImg(i.variant), '', 'thumb')).join('')}</span>
        <span class="ol-main"><b>${t('order_n', { id: `⁦${o.id}⁩` })}</b><small>${U.longDate(o.date)}${U.listSep}${itemCount(o)}</small></span>
        <strong>${money(U.orderTotal(o))}</strong>
        <span class="ol-states">${U.orderChip(o.status)}${U.payChip(o.payment, true)}</span>
        ${icon('chevron')}</a></li>`).join('')}</ul>`;

  const detail = o => {
    const banner = o.status === 'pending_payment' ? U.notice('warn', t('pending_h'), `${o.attempts.at(-1)?.outcome === 'failed' ? t('last_failed') + ' ' : ''}${t('pending_b')}`, `<a class="btn primary" href="${href('checkout', { state: 'payment', order: o.id })}">${t('pay_now')}</a>`)
      : o.status === 'delivery_failed' ? U.notice('danger', t('failed_delivery_h'), t('failed_delivery_b', { phone: `⁦${U.db.settings.store.phone}⁩` }))
      : o.status === 'cancelled' ? U.notice('info', t('cancelled_h'), o.payment === 'refund_required' ? t('refund_pending_b') : '') : '';
    return `<div class="detail-head"><div><h1 class="page-title">${t('order_n', { id: `⁦${o.id}⁩` })}</h1><p>${t('placed_on', { date: U.longDate(o.date) })}</p></div><div class="states">${U.orderChip(o.status)}${U.payChip(o.payment, true)}</div></div>
      ${banner}${U.timeline(o)}
      <div class="two-col">
        <div><section class="panel"><h2>${t('items_h')}</h2>${U.miniLines(o.items)}${U.orderSum(o)}</section></div>
        <aside class="side-panel">
          <section class="panel"><h2>${t('address')}</h2><p>${U.addressText(o.address)}</p><h2>${t('payment_h')}</h2><p>${t('method_' + o.method)}</p></section>
          <div class="stack">
            ${U.hasInvoice(o) ? `<a class="btn secondary block" href="${href('orders', { id: o.id, view: 'invoice' })}">${icon('receipt')}<span>${t('view_invoice')}</span></a>` : ''}
            ${U.canCancel(o) ? `<button type="button" class="btn danger-outline block" data-act="cancel-order">${t('cancel_order')}</button>` : ''}
          </div>
        </aside>
      </div>`;
  };

  const ordersFrame = body => accountFrame('orders', t('my_orders'), body);
  const askCancel = () => {
    const o = current();
    U.confirm({
      title: t('cancel_h'), body: t(o.payment === 'paid' ? 'cancel_paid' : 'cancel_unpaid', { id: `⁦${o.id}⁩`, total: U.moneyText(U.orderTotal(o)) }),
      submit: t('cancel_order'), cancel: t('keep'), danger: true,
      onSubmit: () => { U.cancelOrder(o); document.getElementById('main').innerHTML = detail(o); U.toast(t('cancelled_done')); },
    });
  };
  U.page('orders', {
    title: () => t('my_orders'), skeleton: 'list', frame: ordersFrame,
    render: () => {
      if (isOut()) return signedOut('orders', t('my_orders'));
      if (!wanted) return ordersFrame(orderList());
      const o = current();
      if (!o) return accountFrame('orders', t('my_orders'), U.empty('receipt', t('not_found_h'), t('not_found_b'), `<a class="btn primary" href="${href('orders')}">${t('my_orders')}</a>`), href('orders'));
      if (U.params.get('view') === 'invoice' && U.hasInvoice(o)) return accountFrame('orders', t('invoice'), U.invoice(o), href('orders', { id: o.id }));
      return accountFrame('orders', t('order_n', { id: `⁦${o.id}⁩` }), detail(o), href('orders'));
    },
    mount: () => {
      U.on('cancel-order', askCancel);
      if (U.params.get('dialog') === 'cancel' && current() && U.canCancel(current())) askCancel();
    },
  });

  /* ---------------- my profile ---------------- */
  const tab = ['password', 'addresses'].includes(U.params.get('tab')) ? U.params.get('tab') : 'profile';
  const addresses = () => U.state === 'empty' ? [] : U.db.addresses;
  const profileBody = () => {
    const s = U.db.session;
    if (tab === 'profile') return `<form class="panel narrow" id="profile-form" novalidate data-errors-here>
      ${U.state === 'success' ? U.notice('ok', t('saved_ok')) : ''}
      ${U.field({ name: 'name', label: t('full_name'), value: s.customer, auto: 'name', required: true })}
      ${U.field({ name: 'email', label: t('email'), value: U.state === 'invalid' ? 'maya.cohen@' : s.email, type: 'email', auto: 'email', dir: 'ltr', hint: t('email_fixed'), required: true })}
      ${U.field({ name: 'phone', label: t('phone'), value: U.state === 'invalid' ? '052' : s.phone, type: 'tel', auto: 'tel', dir: 'ltr', required: true })}
      <button class="btn primary">${t('save')}</button></form>`;
    if (tab === 'password') return `<form class="panel narrow" id="password-form" novalidate data-errors-here>
      ${U.field({ name: 'current', label: t('current_password'), type: 'password', auto: 'current-password', dir: 'ltr', required: true })}
      ${U.field({ name: 'next', label: t('new_password'), type: 'password', auto: 'new-password', dir: 'ltr', hint: t('password_rule'), required: true })}
      ${U.field({ name: 'again', label: t('confirm_password'), type: 'password', auto: 'new-password', dir: 'ltr', required: true })}
      <button class="btn primary">${t('change_password')}</button></form>`;
    if (!addresses().length) return U.empty('pin', t('no_address_h'), t('no_address_b'), `<button type="button" class="btn primary" data-act="edit-address">${t('add_address')}</button>`);
    return `<ul class="address-grid">${addresses().map(a => `<li class="panel"><div class="address-top"><h2>${esc(L(a.label))}</h2>${a.isDefault ? U.chip('processing', t('is_default')) : ''}</div><p>${U.addressText(a)}</p>
      <div class="address-actions"><button type="button" class="btn secondary" data-act="edit-address" data-id="${a.id}">${t('edit')}</button>
      ${a.isDefault ? '' : `<button type="button" class="link-btn" data-act="default-address" data-id="${a.id}">${t('make_default')}</button>`}
      <button type="button" class="icon-btn" data-act="delete-address" data-id="${a.id}" aria-label="${t('delete')}: ${esc(L(a.label))}">${icon('trash')}</button></div></li>`).join('')}</ul>
      <button type="button" class="btn primary add-wide" data-act="edit-address">${icon('plus')}<span>${t('add_address')}</span></button>`;
  };
  const profileFrame = body => accountFrame('profile', t('my_profile'), body);
  const redrawProfile = () => { document.getElementById('profile').innerHTML = profileBody(); wireProfile(); };
  function wireProfile() {
    const p = document.getElementById('profile-form'), w = document.getElementById('password-form');
    p?.addEventListener('submit', e => {
      e.preventDefault();
      if (!U.validate(p, { name: U.need, email: U.isEmail, phone: U.isPhone })) return;
      Object.assign(U.db.session, { customer: U.db.session.customer, email: p.elements.email.value, phone: p.elements.phone.value });
      U.save(); U.toast(t('saved_ok'));
    });
    w?.addEventListener('submit', e => {
      e.preventDefault();
      if (!U.validate(w, { current: U.need, next: v => v.length >= 8 ? '' : t('password_short'), again: v => v === w.elements.next.value ? '' : t('password_mismatch') })) return;
      w.reset(); U.toast(t('password_done'));
    });
  }
  U.page('profile', {
    title: () => t('my_profile'), skeleton: 'form', frame: profileFrame,
    render: () => isOut() ? signedOut('profile', t('my_profile')) : profileFrame(`
      <nav class="seg-tabs" aria-label="${t('my_profile')}">${['profile', 'password', 'addresses'].map(k => `<a href="${U.here({ tab: k, state: null })}" ${k === tab ? 'aria-current="page"' : ''}>${t('tab_' + k)}</a>`).join('')}</nav>
      <div id="profile">${profileBody()}</div>`),
    mount: () => {
      if (isOut()) return;
      wireProfile();
      if (U.state === 'invalid') document.getElementById('profile-form')?.requestSubmit();
      U.on('edit-address', el => {
        const a = U.db.addresses.find(x => x.id === el.dataset.id);
        U.modal({
          title: t(a ? 'edit_address' : 'add_address'), cls: 'wide-sheet', submit: t('save_address_btn'), cancel: t('cancel'),
          body: U.field({ name: 'label', label: t('address_label'), value: a ? L(a.label) : '', required: true }) + U.addressFields(a || {}),
          onSubmit: form => {
            if (!U.validate(form, { label: U.need, ...U.addressRules })) return false;
            const d = Object.fromEntries(new FormData(form));
            if (a) Object.assign(a, d); else U.db.addresses.push({ ...d, id: 'a' + Date.now(), isDefault: !U.db.addresses.length });
            U.save(); redrawProfile(); U.toast(t('saved_ok'));
          },
        });
      });
      U.on('default-address', el => { U.db.addresses.forEach(a => { a.isDefault = a.id === el.dataset.id; }); U.save(); redrawProfile(); U.toast(t('saved_ok')); });
      U.on('delete-address', el => U.confirm({
        title: t('delete_address_h'), body: t('delete_address_b'), submit: t('delete'), danger: true,
        onSubmit: () => {
          U.db.addresses = U.db.addresses.filter(a => a.id !== el.dataset.id);
          if (U.db.addresses.length && !U.db.addresses.some(a => a.isDefault)) U.db.addresses[0].isDefault = true;
          U.save(); redrawProfile();
        },
      }));
    },
  });

  /* ---------------- authentication (also the admin sign-in) ---------------- */
  const view = ['register', 'forgot', 'reset'].includes(U.params.get('view')) ? U.params.get('view') : 'login';
  const returning = U.params.get('return') === 'checkout';
  const to = v => href('auth', { view: v, ...(returning ? { return: 'checkout' } : {}) });
  const message = (kind, title, body, action) => `<div class="auth-message"><span class="result-mark ${kind}">${icon(kind === 'ok' ? 'done' : 'alert')}</span><h1>${title}</h1><p>${body}</p>${action}</div>`;
  const authForm = () => {
    if (U.state === 'sent') return message('ok', t('sent_h'), t('sent_b'), `<a class="btn primary block" href="${to('login')}">${t('back_signin')}</a>`);
    if (U.state === 'expired') return message('danger', t('expired_h'), t('expired_b'), `<a class="btn primary block" href="${to('forgot')}">${t('new_link')}</a>`);
    if (U.state === 'success') return message('ok', t('reset_done_h'), t('reset_done_b'), `<a class="btn primary block" href="${to('login')}">${t('sign_in')}</a>`);
    const top = `${returning ? U.notice('info', t('checkout_return')) : ''}
      ${U.state === 'limited' ? U.notice('danger', t('limited_h'), t('limited_b')) : ''}
      ${U.state === 'deactivated' ? U.notice('danger', t('deactivated_h'), t('deactivated_b', { email: `⁦${U.db.settings.store.email}⁩` })) : ''}`;
    const email = U.field({ name: 'email', label: t('email'), type: 'email', auto: 'email', dir: 'ltr', value: U.state === 'invalid' ? 'maya.cohen@' : '', required: true });
    const password = (name, label, auto, hint) => U.field({ name, label, type: 'password', auto, dir: 'ltr', hint, required: true });
    const disabled = U.state === 'limited' ? 'disabled' : '';
    const bodies = {
      login: [t('login_h'), `${email}${password('password', t('password'), 'current-password')}<a class="text-link" href="${to('forgot')}">${t('forgot_link')}</a><button class="btn primary block" ${disabled}>${t('sign_in')}</button><p class="switch-view">${t('no_account')} <a class="text-link" href="${to('register')}">${t('create_account')}</a></p><p class="fine">${t('demo_login')}</p>`],
      register: [t('register_h'), `${U.field({ name: 'name', label: t('full_name'), auto: 'name', required: true })}${email}${password('password', t('password'), 'new-password', t('password_rule'))}<button class="btn primary block">${t('create_btn')}</button><p class="switch-view">${t('have_account')} <a class="text-link" href="${to('login')}">${t('sign_in')}</a></p>`],
      forgot: [t('forgot_h'), `<p>${t('forgot_b')}</p>${email}<button class="btn primary block">${t('send_link')}</button><p class="switch-view"><a class="text-link" href="${to('login')}">${t('back_signin')}</a></p>`],
      reset: [t('reset_h'), `${password('password', t('new_password'), 'new-password', t('password_rule'))}${password('again', t('confirm_password'), 'new-password')}<button class="btn primary block">${t('set_password')}</button>`],
    };
    return `<h1>${bodies[view][0]}</h1>${top}<form id="auth-form" novalidate data-errors-here>${bodies[view][1]}</form>`;
  };
  const authFrame = body => U.storeShell({ head: 'bar', title: t('account'), tab: 'account', footer: false, cls: 'auth-page' },
    `<div class="auth"><div class="stage sun auth-art">${U.img('hero', t('auth_art'))}</div><div class="auth-box">${body}</div></div>`);

  U.page('auth', {
    title: () => t(view === 'login' ? 'sign_in' : view + '_h'), skeleton: 'form', frame: authFrame,
    render: () => authFrame(authForm()),
    mount: () => {
      const form = document.getElementById('auth-form');
      if (!form) return;
      let failures = 0;
      form.addEventListener('submit', e => {
        e.preventDefault();
        const rules = {
          name: U.need, email: v => U.isEmail(v) || (view === 'register' && U.db.customers.some(c => c.email === v.toLowerCase()) ? t('email_taken') : ''),
          password: v => view === 'login' ? (v.length >= 8 ? '' : t('bad_login')) : (v.length >= 8 ? '' : t('password_short')),
          again: v => v === form.elements.password.value ? '' : t('password_mismatch'),
        };
        if (!U.validate(form, rules)) {
          if (view === 'login' && ++failures >= 3) location.href = U.here({ state: 'limited' });
          return;
        }
        if (view === 'forgot') { location.href = U.here({ state: 'sent' }); return; }
        if (view === 'reset') { location.href = U.here({ state: 'success' }); return; }
        const mail = form.elements.email.value.toLowerCase();
        if (mail === 'admin@tessel.example') { U.go('admin-dashboard'); return; }
        if (U.db.customers.some(c => c.email === mail && !c.active)) { location.href = U.here({ state: 'deactivated' }); return; }
        U.db.session.signedIn = true; U.save();
        U.flash(t(returning ? 'merged' : 'signed_in_ok'));
        U.go(returning ? 'checkout' : 'orders');
      });
      if (U.state === 'invalid') {
        if (form.elements.password) form.elements.password.value = '123';
        form.requestSubmit();
      }
    },
  });
})();

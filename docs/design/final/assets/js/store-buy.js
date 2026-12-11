/* PG-S04 Shopping cart, PG-S05 Checkout */
(() => {
  const U = UI, { t, L, money, esc, icon, stage, href } = U;

  U.strings({
    cart_empty_h: ['Your cart is empty', 'سلتك فارغة', 'הסל ריק'],
    cart_empty_b: ['Things you add will wait for you here.', 'ستجد هنا ما تضيفه.', 'מה שתוסיפו יחכה כאן.'],
    browse_products: ['Browse products', 'تصفّح المنتجات', 'לעיון במוצרים'],
    summary_h: ['Order summary', 'ملخص الطلب', 'סיכום ההזמנה'],
    to_checkout: ['Check out', 'إتمام الشراء', 'להמשך לתשלום'],
    keep_shopping: ['Keep shopping', 'متابعة التسوق', 'להמשיך לקנות'],
    each: ['{price} each', 'سعر القطعة {price}', '{price} ליחידה'],
    removed_item: ['{name} removed', 'أُزيل «{name}»', '{name} הוסר'],
    remove_item: ['Remove {name}', 'إزالة «{name}»', 'הסרת {name}'],
    guest_note: ['You will sign in before paying. Your cart comes with you.', 'ستسجّل الدخول قبل الدفع، وتنتقل سلتك معك.', 'לפני התשלום תתבקשו להתחבר. הסל יעבור איתכם.'],
    price_changed_h: ['A price changed since you added it', 'تغيّر سعر منذ أضفته', 'מחיר השתנה מאז שהוספתם'],
    price_changed_b: ['{name} is now {now} (was {was}).', 'سعر «{name}» الآن {now} (كان {was}).', '{name} עולה כעת {now} (במקום {was}).'],
    capped_h: ['We lowered a quantity', 'خفّضنا إحدى الكميات', 'הקטנו כמות'],
    capped_b: ['Only {n} of {name} are available.', 'المتوفر من «{name}»: {n} فقط.', 'זמינות רק {n} יחידות של {name}.'],
    blocked_h: ['Remove the unavailable item to check out', 'أزل المنتج غير المتوفر لإتمام الشراء', 'כדי להמשיך יש להסיר את הפריט שאינו זמין'],
    free_left: ['Add {amount} more for free delivery', 'أضف {amount} لتحصل على توصيل مجاني', 'הוסיפו {amount} לקבלת משלוח חינם'],
    free_reached: ['Delivery is free for this order', 'التوصيل مجاني لهذا الطلب', 'המשלוח להזמנה זו חינם'],

    step_address: ['Address', 'العنوان', 'כתובת'],
    step_payment: ['Payment', 'الدفع', 'תשלום'],
    step_review: ['Review', 'المراجعة', 'סקירה'],
    steps: ['Checkout steps', 'خطوات إتمام الشراء', 'שלבי התשלום'],
    step_of: ['Step {a} of {b}', 'الخطوة {a} من {b}', 'שלב {a} מתוך {b}'],
    deliver_to: ['Deliver to', 'التوصيل إلى', 'משלוח אל'],
    new_address: ['A new address', 'عنوان جديد', 'כתובת חדשה'],
    recipient: ['Recipient name', 'اسم المستلم', 'שם הנמען'],
    city: ['City', 'المدينة', 'עיר'],
    street: ['Street and number', 'الشارع والرقم', 'רחוב ומספר'],
    building: ['Building or apartment', 'المبنى أو الشقة', 'בניין או דירה'],
    postal: ['Postal code', 'الرمز البريدي', 'מיקוד'],
    notes: ['Delivery notes', 'ملاحظات للتوصيل', 'הערות למשלוח'],
    save_address: ['Save this address to my account', 'احفظ هذا العنوان في حسابي', 'לשמור את הכתובת בחשבון'],
    continue_payment: ['Continue to payment', 'المتابعة إلى الدفع', 'להמשך לתשלום'],
    continue_review: ['Review order', 'مراجعة الطلب', 'לסקירת ההזמנה'],
    pay_with: ['Pay with', 'طريقة الدفع', 'אמצעי תשלום'],
    card_note: ['A test payment page. No real money moves.', 'صفحة دفع تجريبية. لا تنتقل أي أموال حقيقية.', 'עמוד תשלום לבדיקה. לא עובר כסף אמיתי.'],
    cod_note: ['Pay the courier when it arrives.', 'ادفع لعامل التوصيل عند الاستلام.', 'משלמים לשליח בעת הקבלה.'],
    coupon: ['Coupon code', 'رمز الكوبون', 'קוד קופון'],
    coupon_hint: ['One coupon per order. Try WELCOME10.', 'كوبون واحد لكل طلب. جرّب WELCOME10.', 'קופון אחד להזמנה. נסו WELCOME10.'],
    coupon_applied: ['{code} applied: you save {amount}', 'طُبِّق {code}: وفّرت {amount}', '{code} הופעל: חסכתם {amount}'],
    coupon_remove: ['Remove coupon', 'إزالة الكوبون', 'הסרת הקופון'],
    c_unknown: ['No coupon has this code', 'لا يوجد كوبون بهذا الرمز', 'אין קופון עם הקוד הזה'],
    c_inactive: ['This coupon is not active', 'هذا الكوبون غير فعّال', 'הקופון אינו פעיל'],
    c_scheduled: ['This coupon has not started yet', 'لم يبدأ هذا الكوبون بعد', 'הקופון עדיין לא התחיל'],
    c_expired: ['This coupon has expired', 'انتهت صلاحية هذا الكوبون', 'תוקף הקופון פג'],
    c_used_up: ['This coupon has been fully used', 'استُنفدت مرات استخدام هذا الكوبون', 'מכסת השימושים בקופון נגמרה'],
    c_min: ['This coupon needs an order of {amount} or more', 'يتطلب هذا الكوبون طلباً بقيمة {amount} على الأقل', 'הקופון דורש הזמנה של {amount} לפחות'],
    items_h: ['Items', 'المنتجات', 'פריטים'],
    change: ['Change', 'تغيير', 'שינוי'],
    place_order: ['Place order', 'تأكيد الطلب', 'ביצוע ההזמנה'],
    place_and_pay: ['Place order and pay', 'تأكيد الطلب والدفع', 'הזמנה ותשלום'],
    placing: ['Placing your order…', 'جارٍ إرسال طلبك…', 'ההזמנה נשלחת…'],
    signin_first_h: ['Sign in to check out', 'سجّل الدخول لإتمام الشراء', 'התחברו כדי להמשיך לתשלום'],
    signin_first_b: ['Your cart is saved and will be waiting after you sign in.', 'سلتك محفوظة وستجدها بعد تسجيل الدخول.', 'הסל שמור ויחכה לכם אחרי ההתחברות.'],
    create_account: ['Create an account', 'إنشاء حساب', 'יצירת חשבון'],
    changed_h: ['Your total changed', 'تغيّر المبلغ الإجمالي', 'הסכום לתשלום השתנה'],
    changed_b: ['A price was updated while you were checking out. No order was placed. The new total is {total}.', 'حُدِّث أحد الأسعار أثناء إتمام الشراء. لم يُنشأ أي طلب. المبلغ الجديد {total}.', 'מחיר עודכן בזמן התשלום. לא נוצרה הזמנה. הסכום החדש הוא {total}.'],
    accept_total: ['Review new total', 'مراجعة المبلغ الجديد', 'לסקירת הסכום החדש'],
    sandbox_h: ['Sandbox payment', 'دفع تجريبي', 'תשלום בסביבת בדיקה'],
    sandbox_b: ['This stands in for the payment provider’s page. No card details are asked for and no money moves.', 'تمثّل هذه الشاشة صفحة مزوّد الدفع. لا تُطلب بيانات بطاقة ولا تنتقل أي أموال.', 'המסך מדמה את עמוד ספק התשלומים. לא מתבקשים פרטי כרטיס ולא עובר כסף.'],
    amount_due: ['Amount due', 'المبلغ المستحق', 'סכום לתשלום'],
    sim_success: ['Simulate successful payment', 'محاكاة دفع ناجح', 'הדמיית תשלום מוצלח'],
    sim_fail: ['Simulate declined payment', 'محاكاة دفع مرفوض', 'הדמיית תשלום שנדחה'],
    failed_h: ['The payment did not go through', 'لم تتم عملية الدفع', 'התשלום לא עבר'],
    failed_b: ['Nothing was charged. Order {id} is held for 30 minutes so you can try again.', 'لم يُخصم أي مبلغ. نحتفظ بالطلب {id} مدة 30 دقيقة لتعيد المحاولة.', 'לא בוצע חיוב. הזמנה {id} שמורה ל־30 דקות כדי שתוכלו לנסות שוב.'],
    try_payment: ['Try payment again', 'إعادة محاولة الدفع', 'לנסות לשלם שוב'],
    view_order: ['View order', 'عرض الطلب', 'צפייה בהזמנה'],
    thanks_h: ['Thank you. Your order is confirmed', 'شكراً لك. تم تأكيد طلبك', 'תודה. ההזמנה אושרה'],
    thanks_b: ['Order {id}. A confirmation email would be sent to {email}.', 'الطلب {id}. تُرسل رسالة تأكيد إلى {email}.', 'הזמנה {id}. הודעת אישור תישלח אל {email}.'],
    zero_h: ['Nothing to pay', 'لا يوجد مبلغ للدفع', 'אין צורך בתשלום'],
    zero_b: ['A coupon covers the whole order, so the payment step is skipped.', 'يغطي الكوبون كامل الطلب، لذا تُتخطّى خطوة الدفع.', 'הקופון מכסה את כל ההזמנה, ולכן שלב התשלום מדולג.'],
    nothing_checkout_h: ['There is nothing to check out', 'لا يوجد ما تشتريه بعد', 'אין מה לשלם עדיין'],
  });

  const lineName = vid => L(U.product(U.variant(vid).product).name);
  const lineThumb = vid => stage(U.variantImg(vid), '', 'thumb');

  /* ---------------- cart ---------------- */
  const issueLines = () => [{ variant: 'lamp:chalk-s', qty: 1, seenPrice: 369 }, { variant: 'lamp:ink-s', qty: 2, seenPrice: 389, wanted: 4 }, { variant: 'bowl', qty: 1, seenPrice: 129 }];
  let demo = U.state === 'issues' ? issueLines() : null;
  const lines = () => U.state === 'empty' ? [] : demo || U.db.cart;
  const usable = () => lines().filter(l => U.variant(l.variant).stock > 0);

  function cartBody() {
    const list = lines();
    if (!list.length) return U.empty('bag', t('cart_empty_h'), t('cart_empty_b'), `<a class="btn primary" href="${href('products')}">${t('browse_products')}</a>`);
    const x = U.totals(usable());
    const blocked = list.some(l => U.variant(l.variant).stock === 0);
    const changed = list.find(l => l.seenPrice !== U.variant(l.variant).price);
    const capped = list.find(l => l.wanted);
    const left = U.db.settings.freeOver - x.subtotal;
    return `
      ${blocked ? U.notice('danger', t('blocked_h')) : ''}
      ${changed ? U.notice('warn', t('price_changed_h'), t('price_changed_b', { name: lineName(changed.variant), now: U.moneyText(U.variant(changed.variant).price), was: U.moneyText(changed.seenPrice) })) : ''}
      ${capped ? U.notice('warn', t('capped_h'), t('capped_b', { name: lineName(capped.variant), n: U.variant(capped.variant).stock })) : ''}
      <div class="two-col">
        <ul class="lines">${list.map(l => {
          const v = U.variant(l.variant), out = v.stock === 0, name = lineName(l.variant);
          return `<li class="${out ? 'unavailable' : ''}">${lineThumb(l.variant)}
            <div class="line-info"><a href="${href('product', { id: v.product })}">${name}</a>
              <small>${U.variantName(v.id)}</small>
              <small>${t('each', { price: U.moneyText(v.price) })}</small>
              ${out ? `<span class="stock out">${t('out_of_stock')}</span>` : v.stock <= U.db.settings.lowStock ? `<span class="stock low">${U.stockText(v.stock)}</span>` : ''}</div>
            <strong class="line-total">${out ? '' : money(v.price * l.qty)}</strong>
            <div class="line-actions">${out ? '' : U.stepper(l.qty, { act: 'line-qty', id: v.id, max: v.stock, label: `${t('quantity')}: ${name}` })}
              <button type="button" class="link-btn quiet" data-act="line-remove" data-id="${v.id}" aria-label="${t('remove_item', { name: esc(name) })}">${icon('trash')}<span>${t('remove')}</span></button></div></li>`;
        }).join('')}</ul>
        <aside class="panel side-panel">
          <h2>${t('summary_h')}</h2>
          <div class="free-meter"><p>${left > 0 ? t('free_left', { amount: U.moneyText(left) }) : t('free_reached')}</p><span class="meter" aria-hidden="true"><i style="--w:${Math.min(1, x.subtotal / U.db.settings.freeOver)}"></i></span></div>
          ${U.summary(x)}
          <div class="wide-only-block">${checkoutLink(blocked, x)}</div>
          ${U.db.session.signedIn ? '' : `<p class="fine">${t('guest_note')}</p>`}
          <a class="text-link" href="${href('products')}">${t('keep_shopping')}${icon('arrow')}</a>
        </aside>
      </div>`;
  }
  const checkoutLink = (blocked, x) => blocked
    ? `<button type="button" class="btn primary block" disabled>${t('to_checkout')}</button>`
    : `<a class="btn primary block" href="${href(U.db.session.signedIn ? 'checkout' : 'auth', U.db.session.signedIn ? {} : { return: 'checkout' })}">${t('to_checkout')}${icon('arrow')}</a>`;
  const cartDock = () => {
    if (!lines().length) return '';
    const x = U.totals(usable()), blocked = lines().some(l => U.variant(l.variant).stock === 0);
    return `<div class="dock-total"><small>${t('total')}</small><b>${money(x.total)}</b></div>${checkoutLink(blocked, x)}`;
  };
  const drawCart = () => {
    document.getElementById('cart').innerHTML = cartBody();
    const dock = document.getElementById('dock');
    if (dock) { dock.innerHTML = cartDock(); dock.hidden = !lines().length; }
    U.paintCart();
  };
  const cartFrame = body => U.storeShell({ head: 'bar', title: t('cart'), tab: 'cart', dock: U.state === 'loading' || U.state === 'error' ? '' : ' ' }, `<h1 class="page-title">${t('cart')}</h1>${body}`);

  U.page('cart', {
    title: () => t('cart'), skeleton: 'list', frame: cartFrame,
    render: () => cartFrame('<div id="cart"></div>'),
    mount: () => {
      drawCart();
      U.on('line-qty', el => {
        const l = lines().find(x => x.variant === el.dataset.id);
        l.qty = Math.max(1, Math.min(U.variant(l.variant).stock, l.qty + Number(el.dataset.by)));
        if (!demo) U.save();
        drawCart();
        document.querySelector(`[data-act="line-qty"][data-id="${l.variant}"][data-by="${el.dataset.by}"]:not(:disabled), [data-act="line-qty"][data-id="${l.variant}"]:not(:disabled)`)?.focus();
      });
      U.on('line-remove', el => {
        const list = lines(), i = list.findIndex(x => x.variant === el.dataset.id), [gone] = list.splice(i, 1);
        if (!demo) U.save();
        drawCart();
        document.getElementById('main').focus({ preventScroll: true });
        U.toast(t('removed_item', { name: lineName(gone.variant) }), { label: t('undo'), run: () => { list.splice(i, 0, gone); if (!demo) U.save(); drawCart(); } });
      });
    },
  });

  /* ---------------- checkout ---------------- */
  const STEPS = ['address', 'payment', 'review'];
  const order = { step: U.params.get('step') || 'address', address: 'a1', method: 'card', coupon: '', placed: null };
  if (!STEPS.includes(order.step)) order.step = 'address';
  if (U.state === 'zero') order.step = 'review';
  const checkoutLines = () => U.db.cart.length ? U.db.cart : [{ variant: 'lamp:chalk-s', qty: 1 }, { variant: 'mug', qty: 1 }];
  const x = () => {
    const base = U.totals(checkoutLines(), order.coupon);
    return U.state === 'zero' ? { subtotal: base.subtotal, discount: base.subtotal, delivery: 0, total: 0, tax: 0, coupon: 'GIFT100' } : base;
  };
  const savedAddress = () => U.db.addresses.find(a => a.id === order.address) || order.custom;
  const addressText = a => `${esc(a.name)}<br>${esc(L(a.street))}${a.building ? U.listSep + U.ltr(a.building) : ''}<br>${esc(L(a.city))}${a.postal ? ' ' + U.ltr(a.postal) : ''}<br>${U.ltr(a.phone)}`;
  U.addressText = addressText;
  const addressFields = (a = {}) => `<div class="fields">
      ${U.field({ name: 'name', label: t('recipient'), value: a.name, auto: 'name', required: true })}
      ${U.field({ name: 'phone', label: t('phone'), value: a.phone, type: 'tel', auto: 'tel', dir: 'ltr', required: true })}
      ${U.field({ name: 'city', label: t('city'), value: a.city ? L(a.city) : '', auto: 'address-level2', required: true })}
      ${U.field({ name: 'street', label: t('street'), value: a.street ? L(a.street) : '', auto: 'street-address', required: true })}
      ${U.field({ name: 'building', label: t('building'), value: a.building, required: true })}
      ${U.field({ name: 'postal', label: t('postal'), value: a.postal, auto: 'postal-code', mode: 'numeric', dir: 'ltr', optional: true })}
      ${U.field({ name: 'notes', label: t('notes'), value: a.notes, rows: 2, wide: true, optional: true })}
    </div>`;
  const addressRules = { name: U.need, phone: U.isPhone, city: U.need, street: U.need, building: U.need };
  U.addressFields = addressFields;
  U.addressRules = addressRules;

  const stepNav = () => `<nav aria-label="${t('steps')}"><ol class="steps">${STEPS.map((s, i) => {
    const at = STEPS.indexOf(order.step);
    return `<li class="${i < at ? 'done' : ''}" ${i === at ? 'aria-current="step"' : ''}>${i < at ? `<button type="button" data-act="goto-step" data-value="${s}">` : '<span>'}<i aria-hidden="true">${i < at ? icon('check') : i + 1}</i><b>${t('step_' + s)}</b>${i < at ? '</button>' : '</span>'}</li>`;
  }).join('')}</ol></nav>`;

  const miniLines = list => `<ul class="mini-lines">${list.map(l => `<li>${lineThumb(l.variant)}<span><b>${lineName(l.variant)}</b><small>${[U.variantName(l.variant), `<bdi dir="ltr">× ${l.qty}</bdi>`].filter(Boolean).join(U.listSep)}</small></span>${money((l.price ?? U.variant(l.variant).price) * l.qty)}</li>`).join('')}</ul>`;
  U.miniLines = miniLines;

  function stepBody() {
    if (order.step === 'address') return `<form id="step-form" novalidate data-errors-here>
      ${U.radioCards('address', [...U.db.addresses.map(a => ({ value: a.id, title: L(a.label), note: `${esc(L(a.street))}${U.listSep}${esc(L(a.city))}` })), { value: 'new', title: t('new_address'), icon: 'plus' }], order.address, t('deliver_to'))}
      <div id="new-address" ${order.address === 'new' ? '' : 'hidden'}>${addressFields(order.custom ? { ...order.custom } : {})}${U.check({ name: 'remember', label: t('save_address') })}</div>
      <button class="btn primary next-step">${t('continue_payment')}${icon('arrow')}</button></form>`;
    if (order.step === 'payment') return `<form id="step-form" novalidate data-errors-here>
      ${U.radioCards('method', [{ value: 'card', title: t('method_card'), note: t('card_note'), icon: 'card' }, { value: 'cod', title: t('method_cod'), note: t('cod_note'), icon: 'cash' }], order.method, t('pay_with'))}
      <div class="coupon">${U.field({ id: 'coupon', name: 'coupon', label: t('coupon'), value: order.coupon, hint: t('coupon_hint'), dir: 'ltr', optional: true })}<button type="button" class="btn secondary" data-act="apply-coupon">${t('apply')}</button></div>
      <div id="coupon-result" role="status">${order.coupon ? couponDone() : ''}</div>
      <button class="btn primary next-step">${t('continue_review')}${icon('arrow')}</button></form>`;
    const a = savedAddress() || U.db.addresses[0];
    return `<div>
      ${U.state === 'zero' ? U.notice('ok', t('zero_h'), t('zero_b')) : ''}
      <section class="review-block"><div><h2>${t('deliver_to')}</h2><button type="button" class="link-btn" data-act="goto-step" data-value="address">${t('change')}</button></div><p>${addressText(a)}</p></section>
      ${U.state === 'zero' ? '' : `<section class="review-block"><div><h2>${t('pay_with')}</h2><button type="button" class="link-btn" data-act="goto-step" data-value="payment">${t('change')}</button></div><p>${t('method_' + order.method)}</p></section>`}
      <section class="review-block"><div><h2>${t('items_h')}</h2><a class="link-btn" href="${href('cart')}">${t('change')}</a></div>${miniLines(checkoutLines())}</section>
      <button type="button" class="btn primary next-step" data-act="place">${t(order.method === 'card' && U.state !== 'zero' ? 'place_and_pay' : 'place_order')}</button></div>`;
  }
  const couponDone = () => `<p class="applied">${icon('done')}<span>${t('coupon_applied', { code: order.coupon, amount: U.moneyText(x().discount) })}</span><button type="button" class="link-btn" data-act="drop-coupon">${t('coupon_remove')}</button></p>`;

  const checkoutShell = body => U.storeShell({ head: 'bar', title: t('checkout'), back: href('cart'), tab: false, cls: 'checkout-page', footer: false }, body);
  function drawCheckout(focus) {
    const total = x();
    document.getElementById('checkout').innerHTML = `${stepNav()}
      <p class="sr-only" role="status">${t('step_of', { a: STEPS.indexOf(order.step) + 1, b: 3 })}</p>
      <div class="two-col">
        <div class="step-body">${stepBody()}</div>
        <aside class="side-panel">
          <details class="panel summary-fold" ${matchMedia('(min-width: 64em)').matches || order.step === 'review' ? 'open' : ''}>
            <summary><span>${t('summary_h')}</span><b>${money(total.total)}</b>${icon('chevron')}</summary>
            ${order.step === 'review' ? '' : miniLines(checkoutLines())}${U.summary(total)}
          </details>
        </aside>
      </div>`;
    const form = document.getElementById('step-form');
    form?.addEventListener('submit', e => {
      e.preventDefault();
      if (order.step === 'address') {
        order.address = form.elements.address.value;
        if (order.address === 'new') {
          if (!U.validate(form, addressRules)) return;
          const d = Object.fromEntries(new FormData(form));
          order.custom = d;
          if (d.remember) { const id = 'a' + Date.now(); U.db.addresses.push({ ...d, id, label: d.city, isDefault: false }); order.address = id; U.save(); }
        }
        order.step = 'payment';
      } else {
        order.method = form.elements.method.value;
        if (form.elements.coupon.value.trim() && !applyCoupon(form)) return;
        order.step = 'review';
      }
      drawCheckout(true);
    });
    form?.addEventListener('change', e => { if (e.target.name === 'address') document.getElementById('new-address').hidden = e.target.value !== 'new'; });
    if (focus) { document.getElementById('main').focus({ preventScroll: true }); scrollTo(0, 0); }
  }
  function applyCoupon(form) {
    const code = form.elements.coupon.value.trim().toUpperCase();
    const result = U.checkCoupon(code, U.totals(checkoutLines()).subtotal);
    const ok = U.validate(form, { coupon: () => !code || result.ok ? '' : t('c_' + result.reason, { amount: U.moneyText(result.coupon?.min || 0) }) });
    order.coupon = ok && code ? code : '';
    drawCoupon();
    return ok;
  }
  function drawCoupon() {
    const box = document.getElementById('coupon-result');
    if (!box) return;
    box.innerHTML = order.coupon ? couponDone() : '';
    document.querySelector('.summary-fold .sum').outerHTML = U.summary(x());
    document.querySelector('.summary-fold summary b').innerHTML = money(x().total);
  }

  /* simulated server: creates the order, takes stock, empties the cart */
  function createOrder() {
    const total = x(), items = checkoutLines().map(l => ({ variant: l.variant, qty: l.qty, price: U.variant(l.variant).price }));
    const id = 'TS-' + (Math.max(...U.db.orders.map(o => Number(o.id.slice(3)))) + 1);
    const free = total.total === 0;
    const o = { id, customer: U.db.session.customer, date: U.TODAY, time: '12:00', items, delivery: total.delivery, discount: total.discount, coupon: total.coupon,
      status: free || order.method === 'cod' ? 'confirmed' : 'pending_payment', payment: free ? 'paid' : 'pending', method: order.method, address: { ...(savedAddress() || U.db.addresses[0]) }, attempts: [] };
    U.db.orders.unshift(o);
    items.forEach(i => { const v = U.variant(i.variant); v.stock = Math.max(0, v.stock - i.qty); });
    U.db.cart = [];
    U.save(); U.paintCart();
    return o;
  }

  const orderOr = id => U.db.orders.find(o => o.id === (U.params.get('order') || id)) || U.db.orders.find(o => o.id === id);
  const result = (kind, title, body, extra, actions) => `<div class="result ${kind}"><span class="result-mark">${icon(kind === 'ok' ? 'done' : kind === 'info' ? 'lock' : 'alert')}</span><h1>${title}</h1><p>${body}</p>${extra}<div class="result-actions">${actions}</div></div>`;
  const orderFacts = o => `<div class="panel">
      <dl class="facts"><div><dt>${t('order_status')}</dt><dd>${U.orderChip(o.status)}</dd></div><div><dt>${t('payment_status')}</dt><dd>${U.payChip(o.payment)}</dd></div><div><dt>${t('pay_with')}</dt><dd>${t('method_' + o.method)}</dd></div><div><dt>${t('deliver_to')}</dt><dd>${addressText(o.address)}</dd></div></dl>
      ${miniLines(o.items)}${U.summary({ subtotal: U.orderSubtotal(o), discount: o.discount, coupon: o.coupon, delivery: o.delivery, total: U.orderTotal(o), tax: Math.round(U.orderTotal(o) * 100 * 18 / 118) / 100 }, { rate: 18 })}</div>`;
  const successView = o => result('ok', t('thanks_h'), t('thanks_b', { id: `⁦${o.id}⁩`, email: `⁦${U.db.session.email}⁩` }), orderFacts(o),
    `<a class="btn primary" href="${href('orders', { id: o.id })}">${t('view_order')}</a><a class="btn secondary" href="${href('products')}">${t('keep_shopping')}</a>`);
  const paymentView = o => result('info', t('sandbox_h'), t('sandbox_b'), `<div class="panel due"><span>${t('amount_due')}</span><b>${money(U.orderTotal(o))}</b><small>${t('order_n', { id: `⁦${o.id}⁩` })}</small></div>`,
    `<button type="button" class="btn primary" data-act="pay" data-id="${o.id}" data-ok="1">${t('sim_success')}</button><button type="button" class="btn secondary" data-act="pay" data-id="${o.id}">${t('sim_fail')}</button>`);
  const failedView = o => result('danger', t('failed_h'), t('failed_b', { id: `⁦${o.id}⁩` }), '',
    `<button type="button" class="btn primary" data-act="repay" data-id="${o.id}">${t('try_payment')}</button><a class="btn secondary" href="${href('orders', { id: o.id })}">${t('view_order')}</a>`);
  const show = html => { document.getElementById('main').innerHTML = html; document.getElementById('main').focus({ preventScroll: true }); scrollTo(0, 0); };

  U.page('checkout', {
    title: () => t('checkout'), skeleton: 'form', frame: checkoutShell,
    render: () => {
      if (U.state === 'guest') return checkoutShell(U.empty('lock', t('signin_first_h'), t('signin_first_b'), `<a class="btn primary" href="${href('auth', { return: 'checkout' })}">${t('sign_in')}</a><a class="btn secondary" href="${href('auth', { view: 'register', return: 'checkout' })}">${t('create_account')}</a>`));
      if (U.state === 'empty') return checkoutShell(U.empty('bag', t('nothing_checkout_h'), t('cart_empty_b'), `<a class="btn primary" href="${href('products')}">${t('browse_products')}</a>`));
      if (U.state === 'payment') return checkoutShell(paymentView(orderOr('TS-1049')));
      if (U.state === 'failed') return checkoutShell(failedView(orderOr('TS-1049')));
      if (U.state === 'success') return checkoutShell(successView({ ...orderOr('TS-1045'), status: 'confirmed' }));
      if (U.state === 'changed') return checkoutShell(result('warn', t('changed_h'), t('changed_b', { total: U.moneyText(x().total + 20) }), '', `<a class="btn primary" href="${U.here({ state: null, step: 'review' })}">${t('accept_total')}</a><a class="btn secondary" href="${href('cart')}">${t('cart')}</a>`));
      if (!U.db.session.signedIn) return checkoutShell(U.empty('lock', t('signin_first_h'), t('signin_first_b'), `<a class="btn primary" href="${href('auth', { return: 'checkout' })}">${t('sign_in')}</a>`));
      return checkoutShell(`<h1 class="page-title">${t('checkout')}</h1><div id="checkout"></div>`);
    },
    mount: () => {
      if (document.getElementById('checkout')) drawCheckout();
      U.on('goto-step', el => { order.step = el.dataset.value; drawCheckout(true); });
      U.on('apply-coupon', el => applyCoupon(el.closest('form')));
      U.on('drop-coupon', () => { order.coupon = ''; document.getElementById('coupon').value = ''; drawCoupon(); document.getElementById('coupon').focus(); });
      U.on('place', el => {
        el.disabled = true;           // one order per attempt (BR-CHK-05)
        el.textContent = t('placing');
        setTimeout(() => {
          const o = createOrder();
          show(o.status === 'pending_payment' ? paymentView(o) : successView(o));
        }, 600);
      });
      U.on('pay', el => {
        const o = U.db.orders.find(i => i.id === el.dataset.id), ok = Boolean(el.dataset.ok);
        o.attempts.push({ ref: 'SBX-' + (90500 + o.attempts.length), outcome: ok ? 'succeeded' : 'failed', amount: U.orderTotal(o), time: '12:02', needsRefund: false });
        if (ok) { o.status = 'confirmed'; o.payment = 'paid'; }
        U.save();
        show(ok ? successView(o) : failedView(o));
      });
      U.on('repay', el => show(paymentView(U.db.orders.find(i => i.id === el.dataset.id))));
    },
  });
})();

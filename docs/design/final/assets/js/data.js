/* Mock data for the final design prototype. Everything here is fictitious.
   One data set feeds the store and the admin, so numbers agree across pages. */
window.SEED = (() => {
  const L = (en, ar, he) => ({ en, ar, he });

  /* two levels only (BR-CAT-02) */
  const categories = [
    { id: 'lighting', parent: null, img: 'lamp', name: L('Lighting', 'الإنارة', 'תאורה') },
    { id: 'table-lamps', parent: 'lighting', img: 'lamp', name: L('Table lamps', 'مصابيح الطاولة', 'מנורות שולחן') },
    { id: 'tableware', parent: null, img: 'mug', name: L('Tableware', 'أدوات المائدة', 'כלי שולחן') },
    { id: 'mugs', parent: 'tableware', img: 'mug', name: L('Mugs and teapots', 'الأكواب والأباريق', 'ספלים וקנקנים') },
    { id: 'bowls', parent: 'tableware', img: 'bowl', name: L('Bowls', 'الأوعية', 'קערות') },
    { id: 'kitchen', parent: null, img: 'carafe', name: L('Kitchen', 'المطبخ', 'מטבח') },
    { id: 'decor', parent: null, img: 'vase', name: L('Decor', 'الديكور', 'עיצוב הבית') },
    { id: 'vases', parent: 'decor', img: 'vase', name: L('Vases', 'المزهريات', 'אגרטלים') },
    { id: 'furniture', parent: null, img: 'stool', name: L('Furniture', 'الأثاث', 'רהיטים') },
    { id: 'textiles', parent: null, img: 'bowl', name: L('Textiles', 'المنسوجات', 'טקסטיל') },
  ];

  const brands = ['Atelier Noor', 'Kiln Nine', 'Mitbach', 'Etz Studio', 'Loom House'];

  const desc = {
    lamp: L('A hand-glazed stoneware lamp with a deep dome that throws warm light downward, onto the table and away from your eyes.', 'مصباح من الفخار المزجّج يدوياً، بقبّة عميقة توجّه ضوءاً دافئاً نحو الطاولة وبعيداً عن عينيك.', 'מנורת קרמיקה בזיגוג ידני, עם כיפה עמוקה שמפזרת אור חם כלפי השולחן ולא אל העיניים.'),
    carafe: L('A speckled stoneware dripper and carafe that brews two unhurried cups.', 'مقطّر وإبريق من الفخار المرقّط يكفيان لفنجانين على مهل.', 'מטפטף וקנקן מקרמיקה מנוקדת, לשתי כוסות בנחת.'),
    vase: L('A ribbed vase in a soft sage glaze, tall enough for a few long stems.', 'مزهرية مضلّعة بطلاء بلون المريمية، تتسع لبضع سيقان طويلة.', 'אגרטל מצולע בזיגוג ירוק מרווה, בגובה שמתאים לכמה גבעולים ארוכים.'),
    mug: L('A heavy cobalt mug with a wide handle that keeps coffee warm.', 'كوب أزرق متين بمقبض عريض يحفظ دفء القهوة.', 'ספל כחול כבד עם ידית רחבה ששומר על חום הקפה.'),
    teapot: L('A one-litre teapot in a saffron glaze with a drip-free spout.', 'إبريق شاي سعة لتر بطلاء زعفراني وفوهة لا تقطر.', 'קנקן תה של ליטר בזיגוג זעפרן עם פיה שאינה מטפטפת.'),
    stool: L('A solid oak stool with three turned legs, finished with natural oil.', 'مقعد من خشب البلوط المصمت بثلاث أرجل مخروطة وطلاء زيت طبيعي.', 'שרפרף אלון מלא עם שלוש רגליים חרוטות, בגימור שמן טבעי.'),
    bowl: L('A wide serving bowl with a matte basalt glaze.', 'وعاء تقديم واسع بطلاء بازلتي غير لامع.', 'קערת הגשה רחבה בזיגוג בזלת מט.'),
    mill: L('A walnut pepper mill with a ceramic grinder.', 'مطحنة فلفل من خشب الجوز بآلية طحن خزفية.', 'מטחנת פלפל מעץ אגוז עם מנגנון קרמי.'),
  };

  const p = (id, img, sku, name, category, brand, price, status, added) =>
    ({ id, img, sku, name, category, brand, price, status, added, description: desc[img] || desc.lamp });
  const products = [
    p('lamp', 'lamp', 'LMP-DUNE', L('Dune dome lamp', 'مصباح ديون القبّة', 'מנורת כיפה דיונה'), 'table-lamps', 'Atelier Noor', 389, 'published', '2026-12-08'),
    p('carafe', 'carafe', 'KIT-POUR', L('Speckled pour-over set', 'طقم تقطير القهوة المرقّط', 'סט חליטה מנוקד'), 'kitchen', 'Kiln Nine', 189, 'published', '2026-12-06'),
    p('vase', 'vase', 'DCR-RIB', L('Ribbed sage vase', 'مزهرية مضلّعة بلون المريمية', 'אגרטל מצולע ירוק מרווה'), 'vases', 'Kiln Nine', 149, 'published', '2026-12-04'),
    p('mug', 'mug', 'TBL-COB', L('Cobalt stoneware mug', 'كوب فخار أزرق كوبالت', 'ספל קרמיקה כחול קובלט'), 'mugs', 'Mitbach', 59, 'published', '2026-12-02'),
    p('teapot', 'teapot', 'TBL-SAFF', L('Saffron teapot', 'إبريق شاي زعفراني', 'קנקן תה בגוון זעפרן'), 'mugs', 'Mitbach', 240, 'published', '2026-11-28'),
    p('stool', 'stool', 'FUR-OAK3', L('Three-leg oak stool', 'مقعد بلوط بثلاث أرجل', 'שרפרף אלון תלת-רגלי'), 'furniture', 'Etz Studio', 420, 'published', '2026-11-20'),
    p('bowl', 'bowl', 'TBL-BAS', L('Basalt serving bowl', 'وعاء تقديم بازلتي', 'קערת הגשה בזלת'), 'bowls', 'Kiln Nine', 129, 'published', '2026-11-12'),
    p('mill', 'mill', 'KIT-MILL', L('Walnut pepper mill', 'مطحنة فلفل من خشب الجوز', 'מטחנת פלפל מעץ אגוז'), 'kitchen', 'Etz Studio', 115, 'draft', '2026-12-09'),
    p('lamp-ink', 'lamp-ink', 'LMP-MIDN', L('Midnight dome lamp', 'مصباح القبّة الليلي', 'מנורת כיפה חצות'), 'table-lamps', 'Atelier Noor', 359, 'archived', '2026-09-01'),
  ];

  /* the lamp has two options (DEC-016); every other product has one default variant */
  const options = {
    colors: [
      { id: 'chalk', hex: '#e9e3d6', img: 'lamp', name: L('Chalk', 'طباشيري', 'גיר') },
      { id: 'rust', hex: '#9c4a2f', img: 'lamp-rust', name: L('Rust', 'صدئي', 'חלודה') },
      { id: 'ink', hex: '#262c38', img: 'lamp-ink', name: L('Ink', 'حبري', 'דיו') },
    ],
    sizes: [
      { id: 's', price: 389, name: L('Small', 'صغير', 'קטן'), dims: '32 × 34 cm' },
      { id: 'l', price: 489, name: L('Large', 'كبير', 'גדול'), dims: '42 × 45 cm' },
    ],
  };
  const v = (id, product, sku, price, stock) => ({ id, product, sku, price, stock });
  const variants = [
    ...[['chalk-s', 9], ['chalk-l', 6], ['rust-s', 5], ['rust-l', 0], ['ink-s', 2], ['ink-l', 1]]
      .map(([k, n]) => v(`lamp:${k}`, 'lamp', `LMP-DUNE-${k.toUpperCase()}`, k.endsWith('l') ? 489 : 389, n)),
    v('carafe', 'carafe', 'KIT-POUR', 189, 41),
    v('vase', 'vase', 'DCR-RIB', 149, 4),
    v('mug', 'mug', 'TBL-COB', 59, 112),
    v('teapot', 'teapot', 'TBL-SAFF', 240, 18),
    v('stool', 'stool', 'FUR-OAK3', 420, 7),
    v('bowl', 'bowl', 'TBL-BAS', 129, 0),
    v('mill', 'mill', 'KIT-MILL', 115, 3),
    v('lamp-ink', 'lamp-ink', 'LMP-MIDN', 359, 0),
  ];

  const specs = [
    [L('Material', 'الخامة', 'חומר'), L('Glazed stoneware', 'فخار حجري مزجّج', 'קרמיקה מזוגגת')],
    [L('Bulb', 'المصباح الكهربائي', 'נורה'), L('E27, up to 40 W, not included', 'E27 حتى 40 واط، غير مرفق', 'E27, עד 40 ואט, לא כלולה')],
    [L('Cable', 'السلك', 'כבל'), L('1.8 m woven cotton, inline switch', 'قطن منسوج 1.8 م مع مفتاح', 'כותנה ארוגה 1.8 מ׳ עם מתג')],
    [L('Care', 'العناية', 'טיפול'), L('Wipe with a soft dry cloth', 'يُمسح بقطعة قماش جافة ناعمة', 'ניגוב במטלית רכה ויבשה')],
  ];

  const settings = {
    store: { name: 'Tessel', email: 'hello@tessel.example', phone: '+972 4 555 0142', address: L('12 HaNamal Street, Haifa', 'شارع هنمال 12، حيفا', 'רחוב הנמל 12, חיפה') },
    lowStock: 5, deliveryFee: 30, freeOver: 300, taxRate: 18,
    notify: { confirmed: true, shipped: true, delivered: true, cancelled: true },
  };

  /* orders keep a snapshot of price, delivery and address (BR-ORD-05).
     total = items - discount + delivery. */
  const haifa = { name: 'Maya Cohen', phone: '+972 52 555 0188', city: L('Haifa', 'حيفا', 'חיפה'), street: L('7 Allenby Street', 'شارع اللنبي 7', 'רחוב אלנבי 7'), building: '12', postal: '3309001', notes: '' };
  /* each customer has their own delivery address and phone */
  const book = {
    'Maya Cohen': haifa,
    'Lina Haddad': { phone: '+972 54 555 0121', city: L('Nazareth', 'الناصرة', 'נצרת'), street: L('18 Paulus VI Street', 'شارع بولس السادس 18', 'רחוב פאולוס השישי 18'), building: '4', postal: '1610001' },
    'Noam Levi': { phone: '+972 50 555 0164', city: L('Tel Aviv', 'تل أبيب', 'תל אביב'), street: L('31 Florentin Street', 'شارع فلورنتين 31', 'רחוב פלורנטין 31'), building: '9', postal: '6605027' },
    'Yousef Khoury': { phone: '+972 53 555 0175', city: L('Haifa', 'حيفا', 'חיפה'), street: L('5 Ben Gurion Avenue', 'جادة بن غوريون 5', 'שדרות בן גוריון 5'), building: '2', postal: '3502007' },
    'Rami Nassar': { phone: '+972 52 555 0109', city: L('Acre', 'عكا', 'עכו'), street: L('12 Salah al-Din Street', 'شارع صلاح الدين 12', 'רחוב צלאח א-דין 12'), building: '1', postal: '2430201' },
    'Tamar Mizrahi': { phone: '+972 54 555 0147', city: L('Jerusalem', 'القدس', 'ירושלים'), street: L('44 Emek Refaim Street', 'شارع عيمق رفائيم 44', 'רחוב עמק רפאים 44'), building: '6', postal: '9310523' },
    'Sara Mansour': { phone: '+972 50 555 0133', city: L('Haifa', 'حيفا', 'חיפה'), street: L('9 Abbas Street', 'شارع عباس 9', 'רחוב עבאס 9'), building: '15', postal: '3303309' },
    'Eitan Bar': { phone: '+972 52 555 0192', city: L('Beersheba', 'بئر السبع', 'באר שבע'), street: L('27 Rager Boulevard', 'جادة راغر 27', 'שדרות רגר 27'), building: '8', postal: '8410101' },
  };
  const address = name => ({ ...haifa, ...book[name], name });
  const o = (id, customer, date, time, items, delivery, status, payment, method, extra = {}) => ({
    id, customer, date, time, items: items.map(([variant, qty, price]) => ({ variant, qty, price })), delivery,
    discount: 0, coupon: null, status, payment, method, address: address(customer), attempts: [], ...extra,
  });
  const attempt = (ref, outcome, amount, time, needsRefund = false) => ({ ref, outcome, amount, time, needsRefund });
  const orders = [
    o('TS-1049', 'Maya Cohen', '2026-12-10', '11:42', [['teapot', 1, 240], ['mug', 1, 59]], 30, 'pending_payment', 'pending', 'card', { attempts: [attempt('SBX-90412', 'failed', 329, '11:43')] }),
    o('TS-1048', 'Lina Haddad', '2026-12-10', '10:18', [['lamp:chalk-s', 1, 389]], 0, 'pending_payment', 'pending', 'card', { attempts: [attempt('SBX-90398', 'initiated', 389, '10:19')] }),
    o('TS-1047', 'Noam Levi', '2026-12-10', '09:51', [['carafe', 1, 189], ['teapot', 1, 240], ['mug', 2, 59]], 0, 'confirmed', 'paid', 'card', { attempts: [attempt('SBX-90371', 'succeeded', 547, '09:52')] }),
    o('TS-1046', 'Yousef Khoury', '2026-12-10', '08:07', [['carafe', 1, 189]], 30, 'confirmed', 'pending', 'cod'),
    o('TS-1045', 'Maya Cohen', '2026-12-09', '19:30', [['stool', 1, 420]], 0, 'processing', 'paid', 'card', { attempts: [attempt('SBX-90201', 'failed', 420, '19:31'), attempt('SBX-90202', 'succeeded', 420, '19:33')] }),
    o('TS-1044', 'Rami Nassar', '2026-12-09', '13:04', [['mug', 2, 59]], 30, 'shipped', 'pending', 'cod'),
    o('TS-1043', 'Tamar Mizrahi', '2026-12-08', '17:22', [['lamp:chalk-l', 1, 489], ['carafe', 1, 189]], 0, 'delivered', 'paid', 'card', { attempts: [attempt('SBX-89940', 'succeeded', 678, '17:23')] }),
    o('TS-1042', 'Sara Mansour', '2026-12-08', '09:15', [['teapot', 1, 240]], 30, 'cancelled', 'refund_required', 'card', { attempts: [attempt('SBX-89877', 'succeeded', 270, '09:48', true)] }),
    o('TS-1041', 'Eitan Bar', '2026-12-07', '12:40', [['vase', 1, 149]], 30, 'delivery_failed', 'voided', 'cod'),
    o('TS-1038', 'Maya Cohen', '2026-11-24', '16:05', [['vase', 1, 149], ['mug', 4, 59]], 0, 'delivered', 'paid', 'cod', { discount: 30, coupon: 'SAVE30' }),
    o('TS-1031', 'Maya Cohen', '2026-11-10', '10:12', [['bowl', 1, 129]], 30, 'delivery_failed', 'voided', 'cod'),
    o('TS-1027', 'Maya Cohen', '2026-11-02', '20:48', [['mug', 2, 59]], 30, 'cancelled', 'voided', 'card'),
  ];

  const c = (id, name, email, phone, joined, orders, active = true) => ({ id, name, email, phone, joined, orderCount: orders, active });
  const customers = [
    c('c1', 'Maya Cohen', 'maya.cohen@example.com', '+972 52 555 0188', '2026-08-14', 5),
    c('c2', 'Lina Haddad', 'lina.haddad@example.com', '+972 54 555 0121', '2026-12-10', 1),
    c('c3', 'Noam Levi', 'noam.levi@example.com', '+972 50 555 0164', '2026-10-02', 1),
    c('c4', 'Yousef Khoury', 'yousef.khoury@example.com', '+972 53 555 0175', '2026-11-18', 1),
    c('c5', 'Rami Nassar', 'rami.nassar@example.com', '+972 52 555 0109', '2026-07-30', 1),
    c('c6', 'Tamar Mizrahi', 'tamar.mizrahi@example.com', '+972 54 555 0147', '2026-09-09', 1),
    c('c7', 'Sara Mansour', 'sara.mansour@example.com', '+972 50 555 0133', '2026-06-21', 1),
    c('c8', 'Eitan Bar', 'eitan.bar@example.com', '+972 52 555 0192', '2026-05-03', 1),
    c('c9', 'Dana Shapiro', 'dana.shapiro@example.com', '+972 54 555 0116', '2026-04-17', 0, false),
  ];

  const coupon = (code, type, value, min, limit, used, start, end, active = true) => ({ code, type, value, min, limit, used, start, end, active });
  const coupons = [
    coupon('WELCOME10', 'percent', 10, 100, 200, 41, '2026-10-01', '2027-03-31'),
    coupon('SAVE30', 'fixed', 30, 200, null, 87, '2026-09-01', '2027-01-31'),
    coupon('WINTER20', 'percent', 20, 300, 100, 0, '2027-01-01', '2027-02-28'),
    coupon('SUMMER15', 'percent', 15, 0, null, 212, '2026-06-01', '2026-08-31'),
    coupon('FIRST50', 'fixed', 50, 250, 50, 50, '2026-09-01', '2027-01-31'),
    coupon('FRIENDS', 'percent', 25, 0, 20, 3, '2026-11-01', '2026-12-31', false),
  ];

  /* daily sales, newest last. The last three days equal the paid orders above. */
  const daily = [920, 1410, 1180, 640, 1530, 2240, 1090, 1320, 1760, 1505, 870, 1980, 2655, 1440, 1210, 1690, 1135, 760, 2075, 2890, 1580, 1345, 1920, 1240, 2089, 1635, 980, 678, 420, 547];
  const sales = daily.map((value, i) => ({ date: new Date(Date.UTC(2026, 11, 10 - (daily.length - 1 - i))).toISOString().slice(0, 10), value }));

  const dashboard = { totalSales: 86420, totalOrders: 312, totalCustomers: 188, today: '2026-12-10' };
  const bestSellers = [['mug', 214], ['carafe', 86], ['bowl', 61], ['lamp', 48], ['teapot', 33]];

  const m = (variant, change, result, reason, ref, date, note = '') => ({ variant, change, result, reason, ref, date, note });
  const movements = [
    m('mug', -1, 112, 'order', 'TS-1049', '2026-12-10'),
    m('mug', -2, 113, 'order', 'TS-1047', '2026-12-10'),
    m('mug', -2, 115, 'order', 'TS-1044', '2026-12-09'),
    m('mug', -4, 117, 'order', 'TS-1038', '2026-11-24'),
    m('mug', 2, 121, 'cancellation', 'TS-1027', '2026-11-02'),
    m('mug', -2, 119, 'order', 'TS-1027', '2026-11-02'),
    m('mug', 121, 121, 'initial', 'Admin', '2026-09-01'),
    m('vase', -1, 4, 'order', 'TS-1041', '2026-12-07'),
    m('vase', -1, 5, 'order', 'TS-1038', '2026-11-24'),
    m('vase', 6, 6, 'initial', 'Admin', '2026-09-01'),
    m('lamp:rust-l', -1, 0, 'adjustment', 'Admin', '2026-12-05', 'Cracked in storage'),
    m('lamp:rust-l', 1, 1, 'initial', 'Admin', '2026-09-01'),
    m('bowl', -1, 0, 'order', 'TS-1031', '2026-11-10'),
    m('bowl', 1, 1, 'initial', 'Admin', '2026-09-01'),
  ];

  const g = (actor, action, target, date, time) => ({ actor, action, target, date, time });
  const activity = [
    g('Admin', 'order_status', 'TS-1045', '2026-12-10', '08:20'),
    g('Admin', 'stock', 'LMP-DUNE-RUST-L', '2026-12-05', '15:02'),
    g('Admin', 'coupon', 'FRIENDS', '2026-12-03', '11:14'),
    g('Admin', 'price', 'KIT-POUR', '2026-12-01', '09:47'),
    g('Admin', 'settings', 'shipping', '2026-11-28', '17:31'),
    g('Admin', 'customer', 'Dana Shapiro', '2026-11-20', '10:05'),
  ];

  const addresses = [
    { id: 'a1', label: L('Home', 'المنزل', 'בית'), isDefault: true, ...haifa },
    { id: 'a2', label: L('Work', 'العمل', 'עבודה'), isDefault: false, name: 'Maya Cohen', phone: '+972 52 555 0188', city: L('Haifa', 'حيفا', 'חיפה'), street: L('2 HaAtzmaut Road', 'شارع هعتسماؤوت 2', 'דרך העצמאות 2'), building: '3', postal: '3303322', notes: '' },
  ];

  return {
    categories, brands, products, options, variants, specs, settings, orders, customers, coupons, sales, dashboard, bestSellers, movements, activity, addresses,
    cart: [{ variant: 'lamp:chalk-s', qty: 1, seenPrice: 389 }, { variant: 'mug', qty: 1, seenPrice: 59 }],
    session: { signedIn: true, customer: 'Maya Cohen', email: 'maya.cohen@example.com', phone: '+972 52 555 0188' },
  };
})();

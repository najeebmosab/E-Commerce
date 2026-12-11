/* Mock data shared by all three concepts. All values are fictitious. */
window.DATA = (() => {
  const L = (en, ar, he) => ({ en, ar, he });
  const categories = [
    { id: 'lighting', img: 'lamp', name: L('Lighting', 'الإنارة', 'תאורה') },
    { id: 'tableware', img: 'mug', name: L('Tableware', 'أدوات المائدة', 'כלי שולחן') },
    { id: 'kitchen', img: 'carafe', name: L('Kitchen', 'المطبخ', 'מטבח') },
    { id: 'decor', img: 'vase', name: L('Decor', 'الديكور', 'עיצוב הבית') },
    { id: 'furniture', img: 'stool', name: L('Furniture', 'الأثاث', 'רהיטים') },
  ];
  const p = (id, img, sku, name, category, brand, price, stock, variants, status) =>
    ({ id, img, sku, name, category, brand, price, stock, variants, status });
  const products = [
    p('lamp', 'lamp', 'LMP-DUNE', L('Dune dome lamp', 'مصباح ديون القبّة', 'מנורת כיפה דיונה'), 'lighting', 'Atelier Noor', 389, 23, 6, 'published'),
    p('carafe', 'carafe', 'KIT-POUR', L('Speckled pour-over set', 'طقم تقطير القهوة المرقّط', 'סט חליטה מנוקד'), 'kitchen', 'Kiln Nine', 189, 41, 1, 'published'),
    p('vase', 'vase', 'DCR-RIB', L('Ribbed sage vase', 'مزهرية مضلّعة بلون المريمية', 'אגרטל מצולע ירוק מרווה'), 'decor', 'Kiln Nine', 149, 4, 1, 'published'),
    p('mug', 'mug', 'TBL-COB', L('Cobalt stoneware mug', 'كوب فخار أزرق كوبالت', 'ספל קרמיקה כחול קובלט'), 'tableware', 'Mitbach', 59, 112, 1, 'published'),
    p('teapot', 'teapot', 'TBL-SAFF', L('Saffron teapot', 'إبريق شاي زعفراني', 'קנקן תה בגוון זעפרן'), 'tableware', 'Mitbach', 240, 18, 1, 'published'),
    p('stool', 'stool', 'FUR-OAK3', L('Three-leg oak stool', 'مقعد بلوط بثلاث أرجل', 'שרפרף אלון תלת-רגלי'), 'furniture', 'Etz Studio', 420, 7, 1, 'published'),
    p('bowl', 'bowl', 'TBL-BAS', L('Basalt serving bowl', 'وعاء تقديم بازلتي', 'קערת הגשה בזלת'), 'tableware', 'Kiln Nine', 129, 0, 1, 'published'),
    p('mill', 'mill', 'KIT-MILL', L('Walnut pepper mill', 'مطحنة فلفل من خشب الجوز', 'מטחנת פלפל מעץ אגוז'), 'kitchen', 'Etz Studio', 115, 3, 1, 'draft'),
    p('lamp-ink', 'lamp-ink', 'LMP-MIDN', L('Midnight dome lamp', 'مصباح القبّة الليلي', 'מנורת כיפה חצות'), 'lighting', 'Atelier Noor', 359, 0, 1, 'archived'),
  ];

  const featured = {
    id: 'lamp',
    description: L(
      'A hand-glazed stoneware lamp with a deep dome that throws warm light downward, onto the table and away from your eyes.',
      'مصباح من الفخار المزجّج يدوياً، بقبّة عميقة توجّه ضوءاً دافئاً نحو الطاولة وبعيداً عن عينيك.',
      'מנורת קרמיקה בזיגוג ידני, עם כיפה עמוקה שמפזרת אור חם כלפי השולחן ולא אל העיניים.'),
    colors: [
      { id: 'chalk', hex: '#e9e3d6', img: 'lamp', name: L('Chalk', 'طباشيري', 'גיר') },
      { id: 'rust', hex: '#9c4a2f', img: 'lamp-rust', name: L('Rust', 'صدئي', 'חלודה') },
      { id: 'ink', hex: '#262c38', img: 'lamp-ink', name: L('Ink', 'حبري', 'דיו') },
    ],
    sizes: [
      { id: 's', price: 389, name: L('Small', 'صغير', 'קטן'), dims: '32 × 34 cm' },
      { id: 'l', price: 489, name: L('Large', 'كبير', 'גדול'), dims: '42 × 45 cm' },
    ],
    stock: { 'chalk-s': 9, 'chalk-l': 6, 'rust-s': 5, 'rust-l': 0, 'ink-s': 2, 'ink-l': 1 },
    specs: [
      [L('Material', 'الخامة', 'חומר'), L('Glazed stoneware', 'فخار حجري مزجّج', 'קרמיקה מזוגגת')],
      [L('Bulb', 'المصباح الكهربائي', 'נורה'), L('E27, up to 40 W, not included', 'E27 حتى 40 واط، غير مرفق', 'E27, עד 40 ואט, לא כלולה')],
      [L('Cable', 'السلك', 'כבל'), L('1.8 m woven cotton, inline switch', 'قطن منسوج 1.8 م مع مفتاح', 'כותנה ארוגה 1.8 מ׳ עם מתג')],
      [L('Care', 'العناية', 'טיפול'), L('Wipe with a soft dry cloth', 'يُمسح بقطعة قماش جافة ناعمة', 'ניגוב במטלית רכה ויבשה')],
    ],
  };

  const settings = {
    taxRate: 18, deliveryFee: 30, freeOver: 300, lowStock: 5,
    store: { name: 'Tessel', email: 'hello@tessel.example', phone: '+972 4 555 0142', address: L('12 HaNamal Street, Haifa', 'شارع هنمال 12، حيفا', 'רחוב הנמל 12, חיפה') },
  };

  const o = (id, customer, date, total, status, payment, method) => ({ id, customer, date, total, status, payment, method });
  const orders = [
    o('TS-1048', 'Lina Haddad', '2026-12-10', 389, 'pending_payment', 'pending', 'card'),
    o('TS-1047', 'Noam Levi', '2026-12-10', 566, 'confirmed', 'paid', 'card'),
    o('TS-1046', 'Yousef Khoury', '2026-12-10', 219, 'confirmed', 'pending', 'cod'),
    o('TS-1045', 'Maya Cohen', '2026-12-09', 420, 'processing', 'paid', 'card'),
    o('TS-1044', 'Rami Nassar', '2026-12-09', 148, 'shipped', 'pending', 'cod'),
    o('TS-1043', 'Tamar Mizrahi', '2026-12-08', 678, 'delivered', 'paid', 'card'),
    o('TS-1042', 'Sara Mansour', '2026-12-08', 270, 'cancelled', 'refund_required', 'card'),
    o('TS-1041', 'Eitan Bar', '2026-12-07', 177, 'delivery_failed', 'voided', 'cod'),
  ];

  const daily30 = [920, 1410, 1180, 640, 1530, 2240, 1090, 1320, 1760, 1505, 870, 1980, 2655, 1440, 1210, 1690, 1135, 760, 2075, 2890, 1580, 1345, 1920, 1240, 2089, 1635, 980, 2410, 3128, 1876].slice(-30);
  const sales = daily30.map((v, i) => {
    const d = new Date(Date.UTC(2026, 11, 10 - (daily30.length - 1 - i)));
    return { date: d.toISOString().slice(0, 10), value: v };
  });

  const dashboard = { totalSales: 86420, totalOrders: 312, totalCustomers: 188, today: '2026-12-10' };
  const bestSellers = [['mug', 214], ['carafe', 86], ['bowl', 61], ['lamp', 48], ['teapot', 33]];
  // variant-level, quantity <= threshold, lowest first
  const lowStock = [
    { id: 'bowl', variant: null, qty: 0 },
    { id: 'lamp', variant: 'rust-l', qty: 0 },
    { id: 'lamp', variant: 'ink-l', qty: 1 },
    { id: 'lamp', variant: 'ink-s', qty: 2 },
    { id: 'mill', variant: null, qty: 3 },
    { id: 'vase', variant: null, qty: 4 },
    { id: 'lamp', variant: 'rust-s', qty: 5 },
  ];

  categories.forEach(c => { c.count = products.filter(p => p.category === c.id && p.status === 'published').length; });

  return { categories, products, featured, settings, orders, sales, dashboard, bestSellers, lowStock };
})();

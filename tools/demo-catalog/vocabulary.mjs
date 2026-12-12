// The words and choices the products share, in English, Arabic and Hebrew.
const t = (en, ar, he) => ({ en, ar, he });
const colour = (kind, hex, name, factor = 1) => ({ kind, hex, name, factor });

export const colours = {
  chalk: colour('glaze', '#e8e2d6', t('Chalk', 'طباشيري', 'גיר')),
  sand: colour('glaze', '#cdb48c', t('Sand', 'رملي', 'חול')),
  sage: colour('glaze', '#86997f', t('Sage', 'مريمية', 'מרווה')),
  ink: colour('glaze', '#2b3242', t('Ink', 'حبري', 'דיו')),
  rust: colour('glaze', '#a24e30', t('Rust', 'صدئي', 'חלודה')),
  cobalt: colour('glaze', '#2f4a8a', t('Cobalt', 'أزرق كوبالت', 'כחול קובלט')),
  saffron: colour('glaze', '#c8912f', t('Saffron', 'زعفراني', 'זעפרן')),
  blush: colour('glaze', '#d9a99a', t('Blush', 'وردي هادئ', 'ורוד עדין')),
  forest: colour('glaze', '#3c5a48', t('Forest', 'أخضر غامق', 'ירוק יער')),
  terracotta: colour('glaze', '#b8694a', t('Terracotta', 'طيني', 'טרקוטה')),

  oak: colour('wood', '#c29564', t('Oak', 'بلوط', 'אלון')),
  walnut: colour('wood', '#7a4a2c', t('Walnut', 'جوز', 'אגוז'), 1.15),
  ash: colour('wood', '#d8bd93', t('Ash', 'دردار', 'מילה')),
  olivewood: colour('wood', '#a9793f', t('Olive wood', 'خشب الزيتون', 'עץ זית'), 1.1),

  brass: colour('metal', '#c9a45c', t('Brass', 'نحاس أصفر', 'פליז'), 1.12),
  steel: colour('metal', '#c3c7cc', t('Steel', 'فولاذ', 'פלדה')),
  copper: colour('metal', '#c07a54', t('Copper', 'نحاس أحمر', 'נחושת'), 1.15),
  black: colour('matte', '#24272e', t('Black', 'أسود', 'שחור')),
  white: colour('matte', '#e9e6df', t('White', 'أبيض', 'לבן')),

  oat: colour('fabric', '#d8cbb0', t('Oat', 'بيج شوفاني', 'שיבולת שועל')),
  clay: colour('fabric', '#b06a4a', t('Clay', 'طيني محمر', 'חמרה')),
  moss: colour('fabric', '#6f7d52', t('Moss', 'أخضر طحلبي', 'ירוק טחב')),
  indigo: colour('fabric', '#3a4a7c', t('Indigo', 'نيلي', 'אינדיגו')),
  graphite: colour('fabric', '#4a4d55', t('Graphite', 'رمادي داكن', 'גרפיט')),
  mustard: colour('fabric', '#c29431', t('Mustard', 'خردلي', 'חרדל')),
  rose: colour('fabric', '#c58a86', t('Dusty rose', 'وردي ترابي', 'ורוד מאובק')),
  teal: colour('fabric', '#3f7a7a', t('Teal', 'أزرق مخضر', 'טורקיז עמוק')),
};

const sizes = (...list) => list.map(([code, name, factor]) => ({ code, name, factor }));
const cm = (w, h, factor) => [`${w}X${h}`, t(`${w} × ${h} cm`, `${w} × ${h} سم`, `${w} × ${h} ס״מ`), factor];
const across = (d, factor) => [`${d}CM`, t(`${d} cm`, `${d} سم`, `${d} ס״מ`), factor];

export const sizeSets = {
  sl: sizes(['S', t('Small', 'صغير', 'קטן'), 1], ['L', t('Large', 'كبير', 'גדול'), 1.35]),
  sml: sizes(['S', t('Small', 'صغير', 'קטן'), 1], ['M', t('Medium', 'وسط', 'בינוני'), 1.25], ['L', t('Large', 'كبير', 'גדול'), 1.55]),
  set: sizes(['SET2', t('Set of 2', 'طقم من قطعتين', 'סט של 2'), 1], ['SET4', t('Set of 4', 'طقم من 4 قطع', 'סט של 4'), 1.85]),
  litre: sizes(['1L', t('1 litre', 'لتر واحد', 'ליטר'), 1], ['2L', t('2 litres', 'لتران', '2 ליטר'), 1.3], ['4L', t('4 litres', '4 لترات', '4 ליטר'), 1.65]),
  pan: sizes(across(24, 1), across(28, 1.25)),
  drop: sizes(across(30, 1), across(45, 1.4)),
  cushion: sizes(cm(45, 45, 1), cm(60, 60, 1.35)),
  throw: sizes(cm(130, 170, 1), cm(170, 210, 1.4)),
  rug: sizes(cm(120, 170, 1), cm(160, 230, 1.7), cm(200, 290, 2.6)),
  runner: sizes(cm(70, 200, 1), cm(70, 300, 1.45)),
  towel: sizes(cm(50, 90, 1), cm(70, 140, 1.9), cm(100, 150, 2.5)),
  mat: sizes(cm(50, 80, 1), cm(60, 100, 1.3)),
  seats: sizes(['4S', t('Seats 4', 'يتسع لأربعة', '4 מקומות'), 1], ['6S', t('Seats 6', 'يتسع لستة', '6 מקומות'), 1.3]),
  wide: sizes(cm(100, 35, 1), cm(140, 35, 1.3)),
};

export const optionNames = {
  colour: t('Colour', 'اللون', 'צבע'),
  finish: t('Finish', 'التشطيب', 'גימור'),
  size: t('Size', 'المقاس', 'מידה'),
};

/** Alternative text: the product's name, then what the picture shows. */
export const views = {
  front: t('front view', 'منظر أمامي', 'מבט מלפנים'),
  angle: t('seen from the side', 'منظر من الجانب', 'מבט מהצד'),
  top: t('seen from above', 'منظر من الأعلى', 'מבט מלמעלה'),
  detail: t('close-up', 'لقطة مقرّبة', 'תקריב'),
};
export const inColour = (name, c) => ({
  en: `${name.en} in ${c.name.en.toLowerCase()}`,
  ar: `${name.ar} باللون ${c.name.ar}`,
  he: `${name.he} בצבע ${c.name.he}`,
});

export const brands = [
  'Atelier Noor', 'Kiln Nine', 'Mitbach', 'Etz Studio', 'Loom House',
  'Olive & Clay', 'Havn Atelier', 'Stonewick', 'Copperline', 'Nimbus Loom',
  'Sela Home', 'Harbor & Pine', 'Qasr Living', 'Tamar Works', 'Marbel Lab',
];

/** The English name matches the existing demo categories, so those are reused. */
const category = (key, parent, sku, en, ar, he) => ({ key, parent, sku, name: t(en, ar, he) });
export const categories = [
  category('lighting', null, null, 'Lighting', 'الإنارة', 'תאורה'),
  category('tableware', null, null, 'Tableware', 'أدوات المائدة', 'כלי שולחן'),
  category('decor', null, null, 'Decor', 'الديكور', 'עיצוב הבית'),
  category('kitchen', null, null, 'Kitchen', 'المطبخ', 'מטבח'),
  category('furniture', null, null, 'Furniture', 'الأثاث', 'רהיטים'),
  category('textiles', null, null, 'Textiles', 'المنسوجات', 'טקסטיל'),
  category('storage', null, null, 'Storage', 'التخزين', 'אחסון'),
  category('bathroom', null, null, 'Bathroom', 'الحمّام', 'אמבטיה'),

  category('table-lamps', 'lighting', 'LTL', 'Table lamps', 'مصابيح الطاولة', 'מנורות שולחן'),
  category('floor-lamps', 'lighting', 'LFL', 'Floor lamps', 'المصابيح الأرضية', 'מנורות עמידה'),
  category('pendants', 'lighting', 'LPD', 'Pendant lights', 'المصابيح المعلّقة', 'מנורות תלויות'),
  category('mugs', 'tableware', 'TMG', 'Mugs and teapots', 'الأكواب والأباريق', 'ספלים וקנקנים'),
  category('bowls', 'tableware', 'TBW', 'Bowls', 'الأوعية', 'קערות'),
  category('plates', 'tableware', 'TPL', 'Plates and platters', 'الصحون وأطباق التقديم', 'צלחות ומגשי הגשה'),
  category('vases', 'decor', 'DVS', 'Vases', 'المزهريات', 'אגרטלים'),
  category('candles', 'decor', 'DCH', 'Candle holders', 'حوامل الشموع', 'פמוטים'),
  category('planters', 'decor', 'DPL', 'Planters', 'أحواض النباتات', 'אדניות ועציצים'),
  category('cookware', 'kitchen', 'KCW', 'Cookware', 'أواني الطهي', 'כלי בישול'),
  category('boards', 'kitchen', 'KBU', 'Boards and utensils', 'ألواح وأدوات المطبخ', 'קרשים וכלי עזר'),
  category('canisters', 'kitchen', 'KCN', 'Canisters and jars', 'المرطبانات وعلب الحفظ', 'צנצנות וכלי אחסון'),
  category('chairs', 'furniture', 'FCH', 'Chairs and stools', 'الكراسي والمقاعد', 'כיסאות ושרפרפים'),
  category('tables', 'furniture', 'FTB', 'Tables', 'الطاولات', 'שולחנות'),
  category('shelving', 'furniture', 'FSH', 'Shelving and cabinets', 'الرفوف والخزائن', 'מדפים וארונות'),
  category('cushions', 'textiles', 'TCU', 'Cushions', 'الوسائد', 'כריות נוי'),
  category('throws', 'textiles', 'TTH', 'Throws and blankets', 'الأغطية والبطانيات', 'שמיכות וכיסויים'),
  category('rugs', 'textiles', 'TRG', 'Rugs', 'السجاد', 'שטיחים'),
  category('baskets', 'storage', 'SBS', 'Baskets', 'السلال', 'סלים'),
  category('boxes', 'storage', 'SBX', 'Boxes and trays', 'الصناديق والصواني', 'קופסאות ומגשים'),
  category('racks', 'storage', 'SRK', 'Racks and stands', 'الحوامل والعلّاقات', 'מתקנים ומעמדים'),
  category('towels', 'bathroom', 'BTW', 'Towels', 'المناشف', 'מגבות'),
  category('bath-accessories', 'bathroom', 'BAC', 'Bathroom accessories', 'إكسسوارات الحمّام', 'אביזרי אמבטיה'),
  category('bath-mats', 'bathroom', 'BMT', 'Bath mats', 'دعّاسات الحمّام', 'שטיחוני אמבטיה'),
];

/* Live component catalog: the same functions the pages use, shown side by side. */
(() => {
  const U = UI, { t, icon } = U;
  const section = (title, html) => `<section><h2>${title}</h2>${html}</section>`;
  const row = (...items) => `<div class="row">${items.join('')}</div>`;
  const swatch = name => `<span class="swatch"><i style="background:var(${name})"></i><bdi dir="ltr">${name}</bdi></span>`;
  // image paths in shared components are relative to pages/
  const fix = html => html.replace(/\.\.\/assets\//g, 'assets/').replace(/href="(?!#|\?)([\w-]+\.html)/g, 'href="pages/$1');

  const render = () => `<main id="main" class="cat">
    <div class="row" style="justify-content:space-between"><h1>Component catalog</h1>${U.prefsButton()}</div>
    <p>Names and usage are documented in COMPONENT_CATALOG.md.</p>
    ${section('Colour tokens', row(...['--bg', '--surface-2', '--ink', '--muted', '--line', '--brand', '--brand-soft', '--ok', '--ok-soft', '--warn', '--warn-soft', '--danger', '--danger-soft', '--kpi', '--rail'].map(swatch)))}
    ${section('Studio backdrops', row(...['mug', 'carafe', 'bowl', 'vase', 'stool', 'lamp'].map(n => U.stage(n, '', 'demo'))))}
    ${section('Type', `<h1>Made for slow mornings</h1><h1 lang="ar" dir="rtl">لصباحاتٍ على مهل</h1><h1 lang="he" dir="rtl">לבקרים בלי למהר</h1><p>Body text in Instrument Sans, IBM Plex Sans Arabic and IBM Plex Sans Hebrew. Prices use ${U.money(1234.5)}.</p>`)}
    ${section('Buttons', row(`<button class="btn primary">Primary</button>`, `<button class="btn secondary">Secondary</button>`, `<button class="btn danger">Destructive</button>`, `<button class="btn danger-outline">Destructive, quiet</button>`, `<button class="btn primary" disabled>Disabled</button>`, `<button class="icon-btn" aria-label="${t('edit')}">${icon('edit')}</button>`, `<button class="link-btn">Link button</button>`))}
    ${section('Forms', `<form class="narrow" id="demo-form" novalidate data-errors-here>
      ${U.field({ name: 'a', label: 'Text field', hint: 'Helper text sits under the field.' })}
      ${U.field({ name: 'b', label: 'Select', options: [['1', 'First option'], ['2', 'Second option']] })}
      ${U.field({ name: 'c', label: 'Password', type: 'password', dir: 'ltr' })}
      ${U.field({ name: 'd', label: 'Multi-line', rows: 2, optional: true })}
      ${U.field({ name: 'e', label: 'Disabled', value: 'Read only value', disabled: true })}
      ${U.check({ name: 'f', label: 'Checkbox' })}
      ${U.toggle({ name: 'g', label: 'Switch', note: 'For settings that are on or off', checked: true })}
      ${U.radioCards('h', [{ value: 'x', title: 'Radio card', note: 'With a short explanation', icon: 'card' }, { value: 'y', title: 'Second choice', icon: 'cash' }], 'x', 'Choice')}
      <button class="btn primary">Show validation</button></form>`)}
    ${section('Search, filters, tabs, selectors', `${U.searchBox('cat-q', 'Search')}${U.chips('noop', [['a', 'All', 9], ['b', 'Published', 7], ['c', 'Draft', 1]], 'a', 'Filter')}${U.tabs([['a', t('my_orders'), '#'], ['b', t('my_profile'), '#']], 'a', 'Tabs')}${row(U.stepper(2, { act: 'noop' }), '<button type="button" class="tag"><span>Active filter</span>' + icon('close') + '</button>')}`)}
    ${section('Status indicators', row(...['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'delivery_failed', 'cancelled'].map(U.orderChip)) + row(...['pending', 'paid', 'voided', 'refund_required', 'refunded'].map(s => U.payChip(s))) + row(...[0, 3, 20].map(n => `<span class="stock ${U.stockState(n)}">${U.stockText(n)}</span>`)))}
    ${section('Alerts and toasts', ['info', 'ok', 'warn', 'danger'].map(k => U.notice(k, `Notice: ${k}`, 'One sentence that says what happened and what to do.')).join('') + row('<button type="button" class="btn secondary" data-act="demo-toast">Show toast</button>'))}
    ${section('Dialogs and bottom sheets', row('<button type="button" class="btn secondary" data-act="demo-modal">Form dialog</button>', '<button type="button" class="btn secondary" data-act="demo-confirm">Confirmation</button>'))}
    ${section('Product cards', `<div class="grid">${['lamp', 'vase', 'bowl'].map(id => U.productCard(U.product(id))).join('')}</div>`)}
    ${section('Data list: table on desktop, cards on phones', U.dataList({ label: 'Orders', cols: [
      { area: 'title', label: t('order'), w: 'minmax(0,2fr)', cell: o => `<b>${U.ltr(o.id)}</b><small>${o.customer}</small>` },
      { area: 'value', label: t('total'), cell: o => U.money(U.orderTotal(o)) },
      { area: 'chip', label: t('status'), cell: o => U.orderChip(o.status) },
      { area: 'meta', label: t('date'), cell: o => U.date(o.date) }], rows: U.db.orders.slice(0, 3) }) + U.pager(1, 3, 12, 'noop'))}
    ${section('Order summary and progress', `<div class="narrow">${U.summary(U.totals(U.db.cart))}</div>${U.timeline(U.db.orders.find(o => o.id === 'TS-1045'))}`)}
    ${section('Sales chart', '<div class="block chart-block" id="chart"></div>')}
    ${section('Empty, error and loading', U.empty('bag', 'Empty state', 'Says what is missing and offers the next step.', '<button class="btn primary">Next step</button>') + U.errorState() + U.skeleton('list'))}
  </main>${U.storeShell({ tab: false, footer: false }, '').match(/<dialog[\s\S]*<\/dialog>/)[0]}`;

  U.page('components', {
    title: () => 'Component catalog', skeleton: 'list', frame: b => b,
    render: () => fix(render()),
    mount: () => {
      U.salesChart(document.getElementById('chart'));
      const form = document.getElementById('demo-form');
      form.addEventListener('submit', e => { e.preventDefault(); U.validate(form, { a: U.need, d: () => 'Example of an inline error' }); });
      U.on('demo-toast', () => U.toast('Saved (simulated)'));
      U.on('demo-modal', () => U.modal({ title: 'Form dialog', body: U.field({ name: 'n', label: t('name'), required: true }), submit: t('save'), cancel: t('cancel'), onSubmit: f => U.validate(f, { n: U.need }) }));
      U.on('demo-confirm', () => U.confirm({ title: 'Delete this item?', body: 'This cannot be undone.', submit: t('delete'), danger: true }));
    },
  });
  UI.start();
})();

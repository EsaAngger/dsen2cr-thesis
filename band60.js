(() => {
  const nav = document.getElementById('nav');
  const app = document.getElementById('app');
  if (!nav || !app) return;

  const labels = {
    DATARANTINGGI: 'Dataran tinggi dan hutan',
    'LAHAN TERBUKA': 'Lahan terbuka',
    'PESISIR DAN LAUT': 'Pesisir dan laut',
    SAWAHKEBUN: 'Sawah dan kebun',
    'URBAN DENSE': 'Perkotaan'
  };
  const classes = ['LIGHT', 'MEDIUM', 'HARD'];

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function dropdown(title, all, options) {
    const label = element('label', title + ' ');
    const select = element('select');
    select.add(new Option(all, ''));
    for (const [value, text] of options) select.add(new Option(text, value));
    label.append(select);
    return { label, select };
  }

  const button = element('button', 'Band 60 m');
  button.type = 'button';
  const oldButton = [...nav.querySelectorAll('button, a')].find(node =>
    /^(galeri\s+)?band\s+60\s*m$/i.test(node.textContent.trim())
  );
  if (oldButton) oldButton.replaceWith(button);
  else nav.append(button);

  button.addEventListener('click', async () => {
    for (const item of nav.querySelectorAll('button')) {
      item.classList.toggle('active', item === button);
    }

    const section = element('section');
    const status = element('p', 'Memuat panel B1, B9, dan B10…');
    section.append(element('h2', 'Galeri Band Sentinel-2 dengan Resolusi Asli 60 m'), status);
    app.replaceChildren(section);

    try {
      const response = await fetch('./band-60m/index.html');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const gallery = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (!section.isConnected) return;

      const panels = [];
      for (const figure of gallery.querySelectorAll('figure')) {
        const caption = figure.querySelector('figcaption');
        const image = figure.querySelector('img[src]');
        if (!caption || !image) continue;
        const [category, site, cloud] = caption.textContent.split('|').map(value => value.trim());
        if (!category || !site || !classes.includes(cloud)) continue;
        const src = new URL(image.getAttribute('src'), response.url);
        if (src.origin === window.location.origin) panels.push({ category, site, cloud, src: src.href });
      }
      if (!panels.length) throw new Error('Panel B1/B9/B10 tidak ditemukan.');

      const categories = [...new Set(panels.map(panel => panel.category))];
      const land = dropdown('Tutupan lahan', 'Semua kategori',
        categories.map(value => [value, labels[value] || value]));
      const cloud = dropdown('Kelas awan', 'Semua awan', classes.map(value => [value, value]));
      const filters = element('div');
      filters.className = 'card';
      filters.style.cssText = 'display:flex;flex-wrap:wrap;gap:1rem';
      filters.append(land.label, cloud.label);

      const count = element('p');
      count.setAttribute('aria-live', 'polite');
      const results = element('div');
      status.replaceWith(filters, count, results);

      function render() {
        const visible = panels.filter(panel =>
          (!land.select.value || panel.category === land.select.value) &&
          (!cloud.select.value || panel.cloud === cloud.select.value)
        );

        count.textContent = visible.length + ' panel';
        results.replaceChildren();
        if (!visible.length) results.append(element('p', 'Tidak ada panel untuk pilihan ini.'));

        for (const panel of visible) {
          const card = element('article');
          card.className = 'card';
          const title = panel.site.replaceAll('_', ' ') + ' · ' + panel.cloud;
          const link = element('a');
          link.href = panel.src;
          link.target = '_blank';
          link.rel = 'noopener';
          const image = element('img');
          image.src = panel.src;
          image.alt = 'Panel B1, B9, B10 — ' + title;
          image.loading = 'lazy';
          image.style.cssText = 'display:block;max-width:100%;height:auto';
          link.append(image);
          card.append(element('h3', title), link);
          results.append(card);
        }
      }

      land.select.addEventListener('change', render);
      cloud.select.addEventListener('change', render);
      render();
    } catch (error) {
      if (section.isConnected) status.textContent = 'Panel gagal dimuat. ' + error.message;
    }
  });
})();

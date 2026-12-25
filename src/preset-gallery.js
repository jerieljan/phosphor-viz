import './preset-gallery.css';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function createPresetGallery({ presets, trigger, getCurrentIndex, selectPreset, onClose }) {
  const dialog = document.getElementById('preset-gallery');
  const search = document.getElementById('gallery-search');
  const modelFilter = document.getElementById('gallery-model');
  const content = document.getElementById('gallery-content');
  const groupList = document.getElementById('gallery-groups');
  const empty = document.getElementById('gallery-empty');
  const status = document.getElementById('gallery-status');
  const template = document.getElementById('gallery-card-template');
  const groups = new Map();
  const buttons = [];
  let currentButton;

  function buildGallery() {
    for (const [index, preset] of presets.entries()) {
      if (!groups.has(preset.model)) {
        const section = document.createElement('section');
        const heading = document.createElement('h2');
        const list = document.createElement('ul');
        section.className = 'gallery-group';
        heading.textContent = preset.model;
        list.className = 'gallery-grid';
        list.setAttribute('role', 'list');
        section.append(heading, list);
        groupList.append(section);
        modelFilter.add(new Option(preset.model, preset.model));
        groups.set(preset.model, { section, list, cards: [] });
      }
      const group = groups.get(preset.model);
      const item = template.content.firstElementChild.cloneNode(true);
      const button = item.querySelector('button');
      const image = item.querySelector('img');
      const description = item.querySelector('.gallery-preview-description');
      const name = item.querySelector('.gallery-card-name');
      const date = item.querySelector('.gallery-card-date');
      const time = date.querySelector('time');
      const thinking = item.querySelector('.gallery-card-thinking');
      const added = dateFormat.format(new Date(preset.added));
      const previewName = preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

      name.id = `gallery-name-${index}`;
      name.textContent = preset.name;
      date.id = `gallery-date-${index}`;
      time.dateTime = preset.added;
      time.textContent = added;
      thinking.id = `gallery-thinking-${index}`;
      thinking.textContent = `${preset.thinking} thinking`;
      description.id = `gallery-description-${index}`;
      description.textContent = preset.description;
      image.alt = '';
      image.addEventListener('error', () => {
        image.hidden = true;
        description.hidden = false;
      });
      image.src = `${import.meta.env.BASE_URL}previews/${previewName}.webp`;

      button.setAttribute('aria-labelledby', name.id);
      button.setAttribute('aria-describedby', `${date.id} ${thinking.id} ${description.id}`);
      button.addEventListener('click', () => {
        selectPreset(index);
        dialog.close();
      });

      buttons.push(button);
      const searchText = `${preset.name} ${preset.model} ${thinking.textContent} ${added} ${preset.added}`.toLowerCase();
      group.cards.push({ item, searchText });
      group.list.append(item);
    }
  }

  function filterGallery() {
    const query = search.value.trim().toLowerCase().split(/\s+/);
    const selectedModel = modelFilter.value;
    let total = 0;
    for (const [model, { section, cards }] of groups) {
      const matchesModel = !selectedModel || selectedModel === model;
      let matches = 0;
      for (const { item, searchText } of cards) {
        const visible = matchesModel && query.every((term) => searchText.includes(term));
        item.hidden = !visible;
        if (visible) matches++;
      }
      section.hidden = matches === 0;
      total += matches;
    }
    empty.hidden = total > 0;
    status.textContent = total === 0 ? empty.textContent : `${total} ${total === 1 ? 'visualization' : 'visualizations'} found`;
    content.scrollTop = 0;
  }

  trigger.addEventListener('click', () => {
    if (!groups.size) buildGallery();
    search.value = '';
    modelFilter.value = '';
    currentButton?.removeAttribute('aria-current');
    currentButton = buttons[getCurrentIndex()];
    currentButton?.setAttribute('aria-current', 'true');
    dialog.showModal();
    filterGallery();
    currentButton?.scrollIntoView({ block: 'nearest' });
  });
  search.addEventListener('input', filterGallery);
  modelFilter.addEventListener('change', filterGallery);
  dialog.addEventListener('close', () => {
    trigger.focus({ preventScroll: true });
    onClose();
  });
  let pressedBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (pressedBackdrop && event.target === dialog) dialog.close();
    pressedBackdrop = false;
  });

  return dialog;
}

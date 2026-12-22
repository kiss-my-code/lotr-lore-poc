const COPY_FEEDBACK_MS = 2000;
const timers = new WeakMap();

const report = (button, tip, copied) => {
  clearTimeout(timers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');
  tip.textContent = '';
  button.setAttribute(copied ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    tip.textContent = copied ? 'Copied' : 'Copy failed';
  });
  timers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      tip.textContent = '';
    }, COPY_FEEDBACK_MS),
  );
};

const addCopyButton = (block) => {
  const code = block.querySelector('code') ?? block;
  const wrapper = document.createElement('span');
  wrapper.className = 'copy';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-button';
  const firstLine = code.innerText.trim().split('\n')[0];
  button.setAttribute('aria-label', `Copy: ${firstLine.length > 60 ? `${firstLine.slice(0, 60)}…` : firstLine}`);
  button.innerHTML = '<span class="icon" aria-hidden="true"></span>';
  const tip = document.createElement('span');
  tip.className = 'tip';
  tip.setAttribute('role', 'status');
  wrapper.append(button, tip);
  block.classList.add('copyable');
  block.prepend(wrapper);
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.innerText.trim());
      report(button, tip, true);
    } catch {
      report(button, tip, false);
    }
  });
};

document.querySelectorAll('pre.shell').forEach(addCopyButton);

const THEME_COLORS = { dark: '#1F1812', light: '#F4E9D0' };
const DEFAULT_SCHEME = 'dark';
const schemeMeta = document.querySelector('meta[name="color-scheme"]');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

const applyScheme = (scheme) => {
  schemeMeta.content = scheme;
  themeColorMeta.content = THEME_COLORS[scheme];
  document.dispatchEvent(new CustomEvent('color-scheme-change', { detail: scheme }));
};

const storeScheme = (scheme) => {
  try {
    if (scheme === DEFAULT_SCHEME) localStorage.removeItem('color-scheme');
    else localStorage.setItem('color-scheme', scheme);
  } catch {
    return;
  }
};

themeColorMeta.content = THEME_COLORS[schemeMeta.content];
document.querySelector('.color-scheme-toggle').addEventListener('click', () => {
  const next = schemeMeta.content === 'light' ? 'dark' : 'light';
  storeScheme(next);
  applyScheme(next);
});
addEventListener('storage', (event) => {
  if (event.key === 'color-scheme') applyScheme(event.newValue ?? DEFAULT_SCHEME);
});

const stepsKey = (slug) => `steps:${slug}`;

const readSteps = (slug) => {
  try {
    return JSON.parse(localStorage.getItem(stepsKey(slug))) ?? { done: [], total: 0 };
  } catch {
    return { done: [], total: 0 };
  }
};

const writeSteps = (slug, steps) => {
  try {
    localStorage.setItem(stepsKey(slug), JSON.stringify(steps));
  } catch {
    return;
  }
};

const chapter = document.querySelector('main[data-chapter]');
if (chapter) {
  const slug = chapter.dataset.chapter;
  const items = [...chapter.querySelectorAll('ol.steps > li')];
  if (items.length > 0) {
    const done = new Set(readSteps(slug).done);
    const sections = [...new Set(items.map((item) => item.closest('.your-turn')).filter(Boolean))];
    const save = () => {
      writeSteps(slug, { done: [...done], total: items.length });
      sections.forEach((section) => {
        const own = items.filter((item) => item.closest('.your-turn') === section);
        section.classList.toggle('complete', own.every((item) => done.has(items.indexOf(item))));
      });
    };
    items.forEach((item, index) => {
      const number = [...item.parentElement.children].indexOf(item) + 1;
      const check = document.createElement('button');
      check.type = 'button';
      check.className = 'step-check';
      check.textContent = String(number);
      check.setAttribute('aria-label', `Step ${number} done`);
      const sync = () => {
        check.setAttribute('aria-pressed', String(done.has(index)));
        item.classList.toggle('done', done.has(index));
      };
      check.addEventListener('click', () => {
        if (done.has(index)) done.delete(index);
        else done.add(index);
        sync();
        save();
      });
      sync();
      item.prepend(check);
      item.parentElement.classList.add('checkable');
    });
    save();
  }
}

const doorKeys = document.querySelector('.door-keys');
if (doorKeys) {
  const openDoorOfHash = () => {
    const door = doorKeys.querySelector(`input[value="${CSS.escape(location.hash.slice(1))}"]`);
    if (door) door.checked = true;
  };
  doorKeys.addEventListener('change', (event) => history.replaceState(null, '', `#${event.target.value}`));
  addEventListener('hashchange', openDoorOfHash);
  openDoorOfHash();
}

document.querySelectorAll('[data-progress]').forEach((badge) => {
  const { done, total } = readSteps(badge.dataset.progress);
  if (total === 0) return;
  badge.textContent = `${done.length} of ${total} steps done`;
  badge.classList.toggle('complete', done.length === total);
  badge.hidden = false;
});

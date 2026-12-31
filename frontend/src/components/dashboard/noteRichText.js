const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'del',
  'ol',
  'ul',
  'li',
  'a',
  'blockquote',
  'pre',
  'code',
  'hr',
  'sub',
  'sup',
  'span',
]);

const VOID_TAGS = new Set(['br', 'hr']);

const DISCARD_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'template',
  'textarea',
  'svg',
  'math',
]);

const BLOCK_CONTAINER_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'ol',
  'ul',
  'li',
  'blockquote',
  'pre',
  'hr',
]);

const CHECKBOX_UNCHECKED = '☐';
const CHECKBOX_CHECKED = '☑';
const CHECKLIST_PREFIX_PATTERN = /^\s*([☐☑])\s*/u;

const FONT_SIZE_BY_LEGACY_LEVEL = {
  '1': '10px',
  '2': '13px',
  '3': '16px',
  '4': '18px',
  '5': '24px',
  '6': '32px',
  '7': '48px',
};
export const NOTE_EDITOR_FONT_FAMILIES = [
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Arial Black, sans-serif', label: 'Arial Black' },
  { value: 'Arial Narrow, sans-serif', label: 'Arial Narrow' },
  { value: 'Aptos, sans-serif', label: 'Aptos' },
  { value: 'Calibri, sans-serif', label: 'Calibri' },
  { value: 'Cambria, serif', label: 'Cambria' },
  { value: 'Candara, sans-serif', label: 'Candara' },
  { value: 'Comic Sans MS, cursive', label: 'Comic Sans MS' },
  { value: 'Consolas, monospace', label: 'Consolas' },
  { value: 'Constantia, serif', label: 'Constantia' },
  { value: 'Corbel, sans-serif', label: 'Corbel' },
  { value: 'Courier New, monospace', label: 'Courier New' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Impact, sans-serif', label: 'Impact' },
  { value: 'Lucida Console, monospace', label: 'Lucida Console' },
  { value: 'Segoe UI, sans-serif', label: 'Segoe UI' },
  { value: 'Segoe Script, cursive', label: 'Segoe Script' },
  { value: 'Tahoma, sans-serif', label: 'Tahoma' },
  { value: 'Times New Roman, serif', label: 'Times New Roman' },
  { value: 'Trebuchet MS, sans-serif', label: 'Trebuchet MS' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  // ZIP journal & handwritten writing fonts
  { value: 'Lora, Georgia, serif', label: 'Lora' },
  { value: 'Inter, system-ui, sans-serif', label: 'Inter' },
  { value: 'Cormorant Garamond, Georgia, serif', label: 'Cormorant' },
  { value: 'Playfair Display, Georgia, serif', label: 'Playfair Display' },
  { value: 'EB Garamond, Georgia, serif', label: 'EB Garamond' },
  { value: 'Crimson Pro, Georgia, serif', label: 'Crimson Pro' },
  { value: 'Alegreya, Georgia, serif', label: 'Alegreya' },
  { value: 'Caveat, Segoe Script, cursive', label: 'Caveat (handwritten)' },
  { value: 'Dancing Script, cursive', label: 'Dancing Script' },
  { value: 'Patrick Hand, cursive', label: 'Patrick Hand' },
  { value: 'Courier Prime, Courier New, monospace', label: 'Courier Prime (typewriter)' },
];
export const NOTE_EDITOR_FONT_SIZES = [
  '8px', '9px', '10px', '11px', '12px', '14px', '16px', '18px',
  '20px', '22px', '24px', '26px', '28px', '36px', '48px', '72px',
];

export const NOTE_EDITOR_INK_COLORS = [
  { value: '#3a2a27', label: 'Espresso' },
  { value: '#c0507a', label: 'Dusty Pink' },
  { value: '#d9776a', label: 'Peach Coral' },
  { value: '#d6a22f', label: 'Butter Gold' },
  { value: '#6f9a58', label: 'Sage Green' },
  { value: '#4f9a9a', label: 'Soft Teal' },
  { value: '#6d5bb5', label: 'Lavender Ink' },
  { value: '#8a8a8a', label: 'Warm Gray' },
];

export const NOTE_EDITOR_HIGHLIGHT_COLORS = [
  { value: '#fde3a7', label: 'Butter Cream' },
  { value: '#fbc4cf', label: 'Blush Pink' },
  { value: '#cfe8b8', label: 'Sage Mint' },
  { value: '#c4e4ea', label: 'Morning Mist' },
  { value: '#dccdf3', label: 'Pastel Lavender' },
  { value: '#fde1d2', label: 'Soft Peach' },
];

export const NOTE_EDITOR_ALIGNMENTS = ['left', 'center', 'right'];

export const EMOJI_GROUPS = [
  {
    id: 'faces',
    icon: '😊',
    label: 'Faces',
    list: '😊 😄 😁 🥰 😍 🤗 😌 😉 😎 🥳 🤩 😇 🙂 😴 🥱 🤔 😅 😂 🥹 😢 😭 😤 😔 🫶 🙈 😺 🤭'.split(' '),
  },
  {
    id: 'love',
    icon: '💖',
    label: 'Hearts',
    list: '❤️ 🩷 🧡 💛 💚 💙 💜 🤍 💖 💗 💓 💕 💞 💝 💘 ✨ 💫 ⭐ 🌟 🎀 💌 🫧 🌈 ☁️'.split(' '),
  },
  {
    id: 'nature',
    icon: '🌸',
    label: 'Nature',
    list: '🌸 🌷 🌹 🌺 🌼 🌻 💐 🪻 🪷 🌿 🍀 🍃 🍂 🍁 🌱 🌳 🌙 ☀️ 🌤️ ⛅ 🌧️ ❄️ 🦋 🐝 🐞 🐇 🐱 🐶'.split(' '),
  },
  {
    id: 'food',
    icon: '☕',
    label: 'Cozy',
    list: '☕ 🍵 🧋 🍰 🧁 🍪 🍓 🍒 🍑 🍋 🍯 🥐 🍞 🍫 🍩 🥛 🕯️ 🧸 🛋️ 🧶 🧦 🏡 🪟 📖'.split(' '),
  },
  {
    id: 'things',
    icon: '📝',
    label: 'Notes',
    list: '📝 📖 📚 ✏️ 🖊️ 🖋️ 🎨 📷 🎧 🎶 🎬 📌 📎 📅 ⏰ 💡 🔮 🪄 🧚 🏰 🦄 🎁 ✅ 🔖'.split(' '),
  },
];

export const EMOJI_CATEGORIES = [
  {
    id: 'moods',
    label: 'Moods',
    items: [
      { emoji: '😊', keywords: 'happy smile warm calm' },
      { emoji: '🥰', keywords: 'love heart happy' },
      { emoji: '✨', keywords: 'sparkle magic star' },
      { emoji: '💭', keywords: 'thought dream cloud' },
      { emoji: '☕', keywords: 'coffee tea cozy morning' },
      { emoji: '🌙', keywords: 'moon night sleep' },
      { emoji: '😌', keywords: 'peaceful relaxed' },
      { emoji: '🥳', keywords: 'celebrate party' },
    ],
  },
  {
    id: 'journal',
    label: 'Journal',
    items: [
      { emoji: '📝', keywords: 'note write memo' },
      { emoji: '📖', keywords: 'book read journal' },
      { emoji: '✒️', keywords: 'pen quill ink write' },
      { emoji: '📌', keywords: 'pin remember reminder' },
      { emoji: '🎀', keywords: 'bow ribbon pink' },
      { emoji: '📷', keywords: 'photo polaroid camera' },
      { emoji: '💌', keywords: 'letter mail love note' },
      { emoji: '🗓️', keywords: 'calendar planner schedule' },
    ],
  },
  {
    id: 'nature',
    label: 'Nature',
    items: [
      { emoji: '🌸', keywords: 'blossom flower pink' },
      { emoji: '🌷', keywords: 'tulip flower spring' },
      { emoji: '🌼', keywords: 'daisy flower yellow' },
      { emoji: '🌿', keywords: 'leaf botanical sage' },
      { emoji: '☀️', keywords: 'sun morning bright' },
      { emoji: '☁️', keywords: 'cloud sky soft' },
      { emoji: '🦋', keywords: 'butterfly flutter' },
      { emoji: '🍓', keywords: 'berry fruit sweet' },
    ],
  },
  {
    id: 'symbols',
    label: 'Symbols',
    items: [
      { emoji: '✅', keywords: 'done check task complete' },
      { emoji: '⭐', keywords: 'star favorite highlight' },
      { emoji: '🩷', keywords: 'pink heart love' },
      { emoji: '💜', keywords: 'purple heart magic' },
      { emoji: '💡', keywords: 'idea lightbulb' },
      { emoji: '🎯', keywords: 'goal focus target' },
      { emoji: '🔔', keywords: 'bell alert reminder' },
      { emoji: '✦', keywords: 'sparkle ornament' },
    ],
  },
];

/** @param {string} [query] @param {string} [categoryId] @returns {Array<{emoji: string, keywords: string[], category: string}>} */
export function filterEmojis(query = '', categoryId = 'all') {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const groups =
    categoryId === 'all'
      ? EMOJI_CATEGORIES
      : EMOJI_CATEGORIES.filter((cat) => cat.id === categoryId);

  const items = [];
  for (const cat of groups) {
    for (const entry of cat.items) {
      if (
        !needle ||
        entry.emoji.includes(needle) ||
        entry.keywords.includes(needle) ||
        cat.label.toLowerCase().includes(needle)
      ) {
        items.push({ ...entry, category: cat.label });
      }
    }
  }
  return items;
}

const SAFE_FONT_FAMILIES = new Map(
  NOTE_EDITOR_FONT_FAMILIES.flatMap(({ value }) => [
    [value.toLowerCase(), value],
    [value.split(',')[0].trim().toLowerCase(), value],
  ])
);
SAFE_FONT_FAMILIES.set('inter variable, system-ui, sans-serif', 'Inter, system-ui, sans-serif');
SAFE_FONT_FAMILIES.set('inter variable', 'Inter, system-ui, sans-serif');

const SAFE_FONT_SIZES = new Set([
  ...NOTE_EDITOR_FONT_SIZES,
  // Keep prior editor sizes accepted so previously saved notes retain styling.
  ...Object.values(FONT_SIZE_BY_LEGACY_LEVEL),
]);

const SAFE_INK_COLORS = new Set([
  ...NOTE_EDITOR_INK_COLORS.map((item) => item.value),
  '#3b2a27',
  '#624d47',
  '#6d5953',
  '#b88424',
  '#5e8750',
  '#d6a22f',
  '#6f9a58',
  '#8a8a8a',
]);

const SAFE_HIGHLIGHT_COLORS = new Set(
  NOTE_EDITOR_HIGHLIGHT_COLORS.map((item) => item.value)
);

function normalizeColorValue(rawValue) {
  if (typeof rawValue !== 'string') return '';
  const trimmed = rawValue.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;

  const rgbMatch = trimmed.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/);
  if (!rgbMatch) return '';

  const channels = rgbMatch.slice(1).map((n) => Number.parseInt(n, 10));
  if (channels.some((n) => n < 0 || n > 255)) return '';

  return `#${channels.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

function sanitizeInlineSpanStyle(rawStyle) {
  if (typeof rawStyle !== 'string') return '';

  const allowed = new Map();
  for (const declaration of rawStyle.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator < 0) continue;

    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (property === 'font-family') {
      const normalized = value
        .replace(/['"]/g, '')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const safeFamily = SAFE_FONT_FAMILIES.get(normalized);
      if (safeFamily) allowed.set('font-family', safeFamily);
    } else if (property === 'font-size' && SAFE_FONT_SIZES.has(value)) {
      allowed.set('font-size', value);
    } else if (property === 'color') {
      const normalizedColor = normalizeColorValue(value);
      if (SAFE_INK_COLORS.has(normalizedColor)) {
        allowed.set('color', normalizedColor);
      }
    } else if (property === 'background-color') {
      const normalizedHighlight = normalizeColorValue(value);
      if (SAFE_HIGHLIGHT_COLORS.has(normalizedHighlight)) {
        allowed.set('background-color', normalizedHighlight);
      }
    }
  }

  return [...allowed].map(([property, value]) => `${property}: ${value}`).join('; ');
}

function sanitizeBlockStyle(rawStyle) {
  if (typeof rawStyle !== 'string') return '';
  for (const declaration of rawStyle.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator < 0) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim().toLowerCase();
    if (property === 'text-align' && NOTE_EDITOR_ALIGNMENTS.includes(value)) {
      return `text-align: ${value}`;
    }
  }
  return '';
}

function escapeHtmlText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(value) {
  return escapeHtmlText(value).replace(/"/g, '&quot;');
}

function decodeHtmlEntities(value) {
  return String(value).replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g,
    (match, entity) => {
      switch (entity) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        case 'nbsp':
          return '\u00a0';
        default:
          if (entity.startsWith('#x') || entity.startsWith('#X')) {
            const code = Number.parseInt(entity.slice(2), 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
          }
          if (entity.startsWith('#')) {
            const code = Number.parseInt(entity.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
          }
          return match;
      }
    }
  );
}

/** @param {string} rawUrl @returns {boolean} */
export function isSafeLinkUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//')) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** @param {string} rawUrl @returns {string} */
export function normalizeSafeLinkUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  let candidate = rawUrl.trim();
  if (!candidate) return '';

  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate) && !candidate.startsWith('//')) {
    candidate = `https://${candidate}`;
  }

  return isSafeLinkUrl(candidate) ? candidate : '';
}

function parseAttributes(attrString) {
  const attrs = {};
  const attrRegex = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match;
  while ((match = attrRegex.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const rawValue = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = decodeHtmlEntities(rawValue);
  }
  return attrs;
}

function parseHtmlToTree(html) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  const tokenRegex = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g;
  let match;
  let discardDepth = 0;

  while ((match = tokenRegex.exec(html)) !== null) {
    const [fullMatch, tagNameRaw, attrString = '', textContent] = match;

    if (fullMatch.startsWith('<!--')) {
      continue;
    }

    if (textContent !== undefined) {
      if (discardDepth === 0) {
        stack[stack.length - 1].children.push({
          type: 'text',
          value: decodeHtmlEntities(textContent),
        });
      }
      continue;
    }

    const isClosing = fullMatch.startsWith('</');
    const tag = tagNameRaw.toLowerCase();

    if (isClosing) {
      if (discardDepth > 0) {
        if (DISCARD_CONTENT_TAGS.has(tag)) {
          discardDepth -= 1;
        }
        continue;
      }

      for (let i = stack.length - 1; i >= 1; i -= 1) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    if (discardDepth > 0) {
      if (DISCARD_CONTENT_TAGS.has(tag) && !fullMatch.endsWith('/>')) {
        discardDepth += 1;
      }
      continue;
    }

    if (DISCARD_CONTENT_TAGS.has(tag)) {
      if (!fullMatch.endsWith('/>')) {
        discardDepth += 1;
      }
      continue;
    }

    const node = {
      type: 'element',
      tag,
      attrs: parseAttributes(attrString),
      children: [],
    };
    stack[stack.length - 1].children.push(node);

    const isSelfClosing =
      VOID_TAGS.has(tag) ||
      fullMatch.endsWith('/>') ||
      ['img', 'input', 'meta', 'link', 'source', 'wbr'].includes(tag);

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function getNodePlainText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return ' ';
  return (node.children || []).map(getNodePlainText).join('');
}

function stripChecklistPrefixFromChildren(children) {
  let foundMarker = false;
  let checked = false;

  function visit(nodes) {
    const next = [];
    for (const child of nodes) {
      if (foundMarker) {
        next.push(child);
        continue;
      }

      if (child.type === 'text') {
        const match = child.value.match(CHECKLIST_PREFIX_PATTERN);
        if (match) {
          foundMarker = true;
          checked = match[1] === CHECKBOX_CHECKED;
          const stripped = child.value.slice(match[0].length);
          if (stripped) {
            next.push({ type: 'text', value: stripped });
          }
          continue;
        }
        next.push(child);
        continue;
      }

      if (child.type === 'element') {
        const updatedChildren = visit(child.children);
        next.push({ ...child, children: updatedChildren });
        continue;
      }

      next.push(child);
    }
    return next;
  }

  const nextChildren = visit(children);
  return {
    foundMarker,
    checked,
    children: nextChildren,
  };
}

function hasBlockChild(nodes) {
  return nodes.some(
    (node) => node.type === 'element' && BLOCK_CONTAINER_TAGS.has(node.tag)
  );
}

function serializeTreeForMode(nodes, { mode }) {
  return nodes.map((node) => serializeNode(node, mode)).join('');
}

function serializeNode(node, mode) {
  if (node.type === 'text') {
    return escapeHtmlText(node.value);
  }

  const rawTag = node.tag;

  if (rawTag === 'font') {
    const styles = [];
    const face = sanitizeInlineSpanStyle(`font-family: ${node.attrs?.face || ''}`);
    const size = FONT_SIZE_BY_LEGACY_LEVEL[node.attrs?.size || ''];
    if (face) styles.push(face);
    if (size) styles.push(`font-size: ${size}`);
    const inner = serializeTreeForMode(node.children, { mode });
    return styles.length
      ? `<span style="${escapeHtmlAttr(styles.join('; '))}">${inner}</span>`
      : inner;
  }

  if (rawTag === 'mark') {
    const inner = serializeTreeForMode(node.children, { mode });
    const safeStyle = sanitizeInlineSpanStyle(node.attrs?.style || '');
    return safeStyle
      ? `<span style="${escapeHtmlAttr(safeStyle)}">${inner}</span>`
      : inner;
  }

  if (rawTag === 'div') {
    const inner = serializeTreeForMode(node.children, { mode });
    if (!inner && node.children.length === 0) return '';
    return hasBlockChild(node.children) ? inner : `<p>${inner}</p>`;
  }

  if (rawTag === 'a') {
    const href = node.attrs?.href || '';
    const inner = serializeTreeForMode(node.children, { mode });
    if (!isSafeLinkUrl(href)) {
      return inner;
    }
    return `<a href="${escapeHtmlAttr(href.trim())}">${inner}</a>`;
  }

  if (rawTag === 'span') {
    const inner = serializeTreeForMode(node.children, { mode });
    const safeStyle = sanitizeInlineSpanStyle(node.attrs?.style || '');
    return safeStyle
      ? `<span style="${escapeHtmlAttr(safeStyle)}">${inner}</span>`
      : inner;
  }

  if (!ALLOWED_TAGS.has(rawTag)) {
    if (['img', 'input', 'meta', 'link', 'source', 'wbr'].includes(rawTag)) {
      return '';
    }
    return serializeTreeForMode(node.children, { mode });
  }

  const tag = rawTag === 'b' ? 'strong' : rawTag === 'i' ? 'em' : rawTag;

  if (VOID_TAGS.has(tag)) {
    return `<${tag}>`;
  }

  if (tag === 'ul') {
    const isChecklistList =
      mode === 'editor' || mode === 'tiptap'
        ? node.attrs?.['data-checklist'] === 'true' ||
          node.attrs?.['data-type'] === 'taskList' ||
          node.children.some(
            (child) =>
              child.type === 'element' &&
              child.tag === 'li' &&
              (child.attrs?.['data-checklist-item'] === 'true' ||
                child.attrs?.['data-type'] === 'taskItem' ||
                CHECKLIST_PREFIX_PATTERN.test(getNodePlainText(child)))
          )
        : node.attrs?.['data-checklist'] === 'true' ||
          node.attrs?.['data-type'] === 'taskList';

    const serializedItems = node.children
      .map((child) => {
        if (child.type === 'element' && child.tag === 'li') {
          return serializeListItem(child, mode, isChecklistList);
        }
        return serializeNode(child, mode);
      })
      .join('');

    if (mode === 'tiptap' && isChecklistList) {
      return `<ul data-type="taskList">${serializedItems}</ul>`;
    }
    if (mode === 'editor' && isChecklistList) {
      return `<ul data-checklist="true">${serializedItems}</ul>`;
    }
    return `<ul>${serializedItems}</ul>`;
  }

  if (tag === 'li') {
    return serializeListItem(node, mode, false);
  }

  const inner = serializeTreeForMode(node.children, { mode });
  if (tag === 'p' || tag === 'h1' || tag === 'h2' || tag === 'h3') {
    const blockStyle = sanitizeBlockStyle(node.attrs?.style || '');
    return blockStyle
      ? `<${tag} style="${escapeHtmlAttr(blockStyle)}">${inner}</${tag}>`
      : `<${tag}>${inner}</${tag}>`;
  }
  return `<${tag}>${inner}</${tag}>`;
}

function serializeListItem(node, mode, parentIsChecklist) {
  const explicitChecklist = node.attrs?.['data-checklist-item'] === 'true';
  const isTipTapTaskItem = node.attrs?.['data-type'] === 'taskItem';
  const explicitChecked =
    node.attrs?.['data-checked'] === 'true' || node.attrs?.checked === 'true';
  const taskContentContainer = isTipTapTaskItem
    ? node.children.find((child) => child.type === 'element' && child.tag === 'div')
    : null;
  const taskContent = isTipTapTaskItem
    ? taskContentContainer?.children ||
      node.children.filter(
        (child) => !(child.type === 'element' && child.tag === 'label')
      )
    : node.children;
  const stripped = stripChecklistPrefixFromChildren(taskContent);

  const isChecklistItem =
    explicitChecklist || isTipTapTaskItem || parentIsChecklist || stripped.foundMarker;

  const cleanChildren = stripped.foundMarker ? stripped.children : taskContent;
  let inner = serializeTreeForMode(cleanChildren, { mode });

  if (mode === 'tiptap' && isChecklistItem) {
    const hasParagraph = cleanChildren.some(
      (child) => child.type === 'element' && child.tag === 'p'
    );
    if (!hasParagraph) inner = `<p>${inner}</p>`;
    return `<li data-type="taskItem" data-checked="${
      explicitChecked || stripped.checked ? 'true' : 'false'
    }">${inner || '<p></p>'}</li>`;
  }

  if (isTipTapTaskItem) {
    const paragraphMatch = inner.match(/^<p>([\s\S]*)<\/p>$/);
    if (paragraphMatch) inner = paragraphMatch[1];
  }

  if (!isChecklistItem) {
    return `<li>${inner}</li>`;
  }

  const isChecked =
    isTipTapTaskItem || explicitChecklist ? explicitChecked : stripped.checked;

  if (mode === 'editor') {
    return `<li data-checklist-item="true" data-checked="${
      isChecked ? 'true' : 'false'
    }">${inner}</li>`;
  }

  const marker = isChecked ? CHECKBOX_CHECKED : CHECKBOX_UNCHECKED;
  return inner ? `<li>${marker} ${inner}</li>` : `<li>${marker}</li>`;
}

/** @param {string} rawHtml @returns {string} */
export function sanitizeRichHtml(rawHtml) {
  if (typeof rawHtml !== 'string' || rawHtml.trim().length === 0) {
    return '';
  }
  const tree = parseHtmlToTree(rawHtml);
  return serializeTreeForMode(tree.children, { mode: 'save' });
}

/** @param {string} rawContent @returns {string} */
export function prepareHtmlForEditor(rawContent) {
  if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
    return '<p><br></p>';
  }

  const looksLikeHtml = /<\/?[a-zA-Z][^>]*>/.test(rawContent);
  if (!looksLikeHtml) {
    const paragraphs = rawContent
      .split(/\r?\n/)
      .map((line) => (line ? `<p>${escapeHtmlText(line)}</p>` : '<p><br></p>'))
      .join('');
    return paragraphs || '<p><br></p>';
  }

  const tree = parseHtmlToTree(rawContent);
  const prepared = serializeTreeForMode(tree.children, { mode: 'editor' });
  return prepared || '<p><br></p>';
}

/** @param {string} rawContent @returns {string} */
export function prepareHtmlForTipTap(rawContent) {
  if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
    return '<p></p>';
  }

  const looksLikeHtml = /<\/?[a-zA-Z][^>]*>/.test(rawContent);
  const normalized = looksLikeHtml
    ? rawContent
    : rawContent
        .split(/\r?\n/)
        .map((line) => (line ? `<p>${escapeHtmlText(line)}</p>` : '<p></p>'))
        .join('');
  const tree = parseHtmlToTree(normalized);
  return serializeTreeForMode(tree.children, { mode: 'tiptap' }) || '<p></p>';
}

/** @param {string} editorHtml @returns {string} */
export function serializeTipTapHtml(editorHtml) {
  if (typeof editorHtml !== 'string' || editorHtml.trim().length === 0) return '';
  const tree = parseHtmlToTree(editorHtml);
  const serialized = serializeTreeForMode(tree.children, { mode: 'save' }).trim();
  if (!serialized) return '';

  const textOnly = getNodePlainText(parseHtmlToTree(serialized))
    .replace(/\u00a0/g, ' ')
    .trim();
  const hasMeaningfulMarkup = /<(hr|a|li)\b/i.test(serialized);
  return textOnly || hasMeaningfulMarkup ? serialized : '';
}

/** @param {string} editorHtml @returns {string} */
export function serializeEditorHtml(editorHtml) {
  return serializeTipTapHtml(editorHtml);
}

/**
 * @typedef {{ title: string, content: string }} NoteDraft
 * @typedef {{ ok: true, error: '', payload: NoteDraft } | { ok: false, error: string, payload: null }} NoteDraftValidation
 */
/** @param {NoteDraft} draft @returns {NoteDraftValidation} */
export function validateNoteDraft({ title, content }) {
  const trimmedTitle = typeof title === 'string' ? title.trim() : '';
  if (!trimmedTitle) {
    return {
      ok: false,
      error: 'Please enter a title.',
      payload: null,
    };
  }

  if (trimmedTitle.length > 200) {
    return {
      ok: false,
      error: 'Title must be 200 characters or fewer.',
      payload: null,
    };
  }

  const serializedContent = serializeEditorHtml(content);
  return {
    ok: true,
    error: '',
    payload: {
      title: trimmedTitle,
      content: serializedContent,
    },
  };
}

/** @param {string | number} existingNoteId @param {NoteDraft} draft @param {(id: string | number, payload: NoteDraft) => Promise<unknown>} updateNoteFn */
export async function saveExistingNoteDraft(existingNoteId, draft, updateNoteFn) {
  const validation = validateNoteDraft(draft);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  return updateNoteFn(existingNoteId, validation.payload);
}

/** @param {NoteDraft} draft @param {(payload: NoteDraft) => Promise<unknown>} createNoteFn */
export async function saveNewNoteDraft(draft, createNoteFn) {
  const validation = validateNoteDraft(draft);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  return createNoteFn(validation.payload);
}

/** @param {(() => void) | undefined} onCancel */
export function cancelNoteDraft(onCancel) {
  if (typeof onCancel === 'function') onCancel();
}

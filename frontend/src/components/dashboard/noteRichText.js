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
];
export const NOTE_EDITOR_FONT_SIZES = [
  '8px', '9px', '10px', '11px', '12px', '14px', '16px', '18px',
  '20px', '22px', '24px', '26px', '28px', '36px', '48px', '72px',
];

const SAFE_FONT_FAMILIES = new Map(
  NOTE_EDITOR_FONT_FAMILIES.flatMap(({ value }) => [
    [value.toLowerCase(), value],
    [value.split(',')[0].trim().toLowerCase(), value],
  ])
);
const SAFE_FONT_SIZES = new Set([
  ...NOTE_EDITOR_FONT_SIZES,
  // Keep prior editor sizes accepted so previously saved notes retain styling.
  ...Object.values(FONT_SIZE_BY_LEGACY_LEVEL),
]);

function sanitizeInlineFontStyle(rawStyle) {
  if (typeof rawStyle !== 'string') return '';

  const allowed = new Map();
  for (const declaration of rawStyle.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator < 0) continue;

    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (property === 'font-family') {
      const normalized = value
        .replace(/^(['"])(.*)\1$/, '$2')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const safeFamily = SAFE_FONT_FAMILIES.get(normalized);
      if (safeFamily) allowed.set('font-family', safeFamily);
    } else if (property === 'font-size' && SAFE_FONT_SIZES.has(value)) {
      allowed.set('font-size', value);
    }
  }

  return [...allowed].map(([property, value]) => `${property}: ${value}`).join('; ');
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
    const face = sanitizeInlineFontStyle(`font-family: ${node.attrs?.face || ''}`);
    const size = FONT_SIZE_BY_LEGACY_LEVEL[node.attrs?.size || ''];
    if (face) styles.push(face);
    if (size) styles.push(`font-size: ${size}`);
    const inner = serializeTreeForMode(node.children, { mode });
    return styles.length
      ? `<span style="${escapeHtmlAttr(styles.join('; '))}">${inner}</span>`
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
    const safeStyle = sanitizeInlineFontStyle(node.attrs?.style || '');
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

export function sanitizeRichHtml(rawHtml) {
  if (typeof rawHtml !== 'string' || rawHtml.trim().length === 0) {
    return '';
  }
  const tree = parseHtmlToTree(rawHtml);
  return serializeTreeForMode(tree.children, { mode: 'save' });
}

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

export function serializeEditorHtml(editorHtml) {
  return serializeTipTapHtml(editorHtml);
}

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

export async function saveExistingNoteDraft(existingNoteId, draft, updateNoteFn) {
  const validation = validateNoteDraft(draft);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  return updateNoteFn(existingNoteId, validation.payload);
}

export async function saveNewNoteDraft(draft, createNoteFn) {
  const validation = validateNoteDraft(draft);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  return createNoteFn(validation.payload);
}

export function cancelNoteDraft(onCancel) {
  if (typeof onCancel === 'function') onCancel();
}

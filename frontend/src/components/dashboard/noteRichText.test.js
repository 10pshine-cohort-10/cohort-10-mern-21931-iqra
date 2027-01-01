import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import {
  cancelNoteDraft,
  EMOJI_CATEGORIES,
  filterEmojis,
  isSafeLinkUrl,
  NOTE_EDITOR_ALIGNMENTS,
  NOTE_EDITOR_FONT_FAMILIES,
  NOTE_EDITOR_FONT_SIZES,
  NOTE_EDITOR_HIGHLIGHT_COLORS,
  NOTE_EDITOR_INK_COLORS,
  normalizeSafeLinkUrl,
  prepareHtmlForTipTap,
  prepareHtmlForEditor,
  saveNewNoteDraft,
  sanitizeRichHtml,
  saveExistingNoteDraft,
  serializeEditorHtml,
  serializeTipTapHtml,
  validateNoteDraft,
} from './noteRichText.js';
import { buildChecklistHtml, resolveNoteNotebookId } from './notebookHelpers.js';

test('prepareHtmlForEditor preserves rich HTML formatting without flattening to plain text', () => {
  const originalHtml =
    '<h1>Weekly Plan</h1><h2>Reading</h2><h3>Today</h3><p>Focus on <strong>writing</strong>, <em>reading</em>, and <u>reviewing</u> at <a href="https://example.com/docs">docs</a>.</p><ol><li>First step</li><li>Second step</li></ol><ul><li>Bullet item</li></ul>';

  const editorHtml = prepareHtmlForEditor(originalHtml);
  assert.equal(editorHtml, originalHtml);

  const savedHtml = serializeEditorHtml(editorHtml);
  assert.equal(savedHtml, originalHtml);
});

test('new note creation validates and saves rich-text content without flattening', async () => {
  const payloads = [];
  const result = await saveNewNoteDraft(
    {
      title: '  Styled note  ',
      content: '<h2>Ideas</h2><p><strong>Bold</strong> and <u>underlined</u>.</p>',
    },
    async (payload) => {
      payloads.push(payload);
      return { id: 'new-1', ...payload };
    }
  );

  assert.equal(result.id, 'new-1');
  assert.deepEqual(payloads, [
    {
      title: 'Styled note',
      content: '<h2>Ideas</h2><p><strong>Bold</strong> and <u>underlined</u>.</p>',
    },
  ]);
});

test('canceling the editor invokes its cancel callback exactly once', () => {
  let cancelCalls = 0;

  cancelNoteDraft(() => {
    cancelCalls += 1;
  });

  assert.equal(cancelCalls, 1);
});

test('font family and font size are preserved only for the supported safe values', () => {
  assert.deepEqual(NOTE_EDITOR_FONT_SIZES, [
    '8px', '9px', '10px', '11px', '12px', '14px', '16px', '18px',
    '20px', '22px', '24px', '26px', '28px', '36px', '48px', '72px',
  ]);
  const styled =
    '<p><span style="font-family: Georgia, serif; font-size: 24px">Large serif</span></p>';
  assert.equal(serializeEditorHtml(prepareHtmlForEditor(styled)), styled);
  assert.equal(
    serializeEditorHtml('<font face="Arial" size="5">Legacy styled text</font>'),
    '<span style="font-family: Arial, sans-serif; font-size: 24px">Legacy styled text</span>'
  );
  assert.equal(
    serializeEditorHtml('<span style="font-size: 13px">Previously saved size</span>'),
    '<span style="font-size: 13px">Previously saved size</span>'
  );
  assert.equal(
    sanitizeRichHtml('<span style="font-family: system-ui; font-size: 999px; color: red">Text</span>'),
    'Text'
  );
  assert.equal(
    sanitizeRichHtml('<span style="font-family: Segoe Script, cursive; font-size: 14px">Accent</span>'),
    '<span style="font-family: Segoe Script, cursive; font-size: 14px">Accent</span>'
  );

  for (const { value } of NOTE_EDITOR_FONT_FAMILIES) {
    const formatted = `<span style="font-family: ${value}">Text</span>`;
    assert.equal(sanitizeRichHtml(formatted), formatted, `${value} should be supported`);
  }

  for (const size of NOTE_EDITOR_FONT_SIZES) {
    const formatted = `<span style="font-size: ${size}">Text</span>`;
    assert.equal(sanitizeRichHtml(formatted), formatted, `${size} should be supported`);
  }

  for (const unsupportedStyle of [
    'font-family: Arial, serif',
    'font-family: system-ui, sans-serif',
    'font-size: 15px',
    'font-size: 72.5px',
    'font-size: 100px',
  ]) {
    assert.equal(
      sanitizeRichHtml(`<span style="${unsupportedStyle}">Text</span>`),
      'Text',
      `${unsupportedStyle} should be rejected`
    );
  }
});

test('TipTap adapters preserve heading, inline, font, link, and list formatting', () => {
  const saved =
    '<h1>Title</h1><h2>Section</h2><h3>Detail</h3><p><strong>Bold</strong> <em>italic</em> <u>underline</u> <s>strike</s> <span style="font-family: Georgia, serif; font-size: 14px">styled</span> <a href="https://example.com">link</a></p><ul><li>One</li></ul><ol><li>First</li><li>Second</li></ol>';
  const tipTapHtml = prepareHtmlForTipTap(saved);
  assert.match(tipTapHtml, /<h1>Title<\/h1>/);
  assert.match(tipTapHtml, /<u>underline<\/u>/);
  assert.match(tipTapHtml, /<s>strike<\/s>/);
  assert.match(tipTapHtml, /font-size: 14px/);
  assert.match(tipTapHtml, /<ol><li>First<\/li><li>Second<\/li><\/ol>/);
  assert.equal(serializeTipTapHtml(tipTapHtml), saved);
});

test('TipTap checklist adapters retain checked and unchecked task states', () => {
  const legacy = buildChecklistHtml([
    { text: 'Unchecked task', done: false },
    { text: 'Checked task', done: true },
  ]);
  const tipTapHtml = prepareHtmlForTipTap(legacy);
  assert.match(tipTapHtml, /data-type="taskList"/);
  assert.match(tipTapHtml, /data-checked="false"/);
  assert.match(tipTapHtml, /data-checked="true"/);
  assert.equal(
    serializeTipTapHtml(tipTapHtml),
    `<ul><li>${'\u2610'} Unchecked task</li><li>${'\u2611'} Checked task</li></ul>`
  );
});

test('TipTap task-item HTML saves its real checkbox state and rich task text', () => {
  const editorHtml =
    '<ul data-type="taskList" data-checklist="true"><li data-type="taskItem" data-checklist-item="true" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p><strong>Finished</strong> task</p></div></li><li data-type="taskItem" data-checklist-item="true" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Open task</p></div></li></ul>';

  assert.equal(
    serializeTipTapHtml(editorHtml),
    `<ul><li>${'\u2611'} <strong>Finished</strong> task</li><li>${'\u2610'} Open task</li></ul>`
  );
});

test('prepareHtmlForEditor and serializeEditorHtml convert and preserve checklists with checked and unchecked states', () => {
  const checklistHtml = buildChecklistHtml([
    { text: 'Buy watercolor paper', done: false },
    { text: 'Send review notes', done: true },
  ]);

  const editorHtml = prepareHtmlForEditor(checklistHtml);
  assert.equal(
    editorHtml,
    '<ul data-checklist="true"><li data-checklist-item="true" data-checked="false">Buy watercolor paper</li><li data-checklist-item="true" data-checked="true">Send review notes</li></ul>'
  );

  // Toggle first item to checked and add rich formatting inside item text
  const editedInDom =
    '<ul data-checklist="true"><li data-checklist-item="true" data-checked="true">Buy <b>watercolor</b> paper</li><li data-checklist-item="true" data-checked="true">Send review notes</li><li data-checklist-item="true" data-checked="false">Pack pens</li></ul>';

  const saved = serializeEditorHtml(editedInDom);
  assert.equal(
    saved,
    '<ul><li>☑ Buy <strong>watercolor</strong> paper</li><li>☑ Send review notes</li><li>☐ Pack pens</li></ul>'
  );

  // Re-opening saved HTML restores exact checklist states cleanly
  const reopened = prepareHtmlForEditor(saved);
  assert.equal(
    reopened,
    '<ul data-checklist="true"><li data-checklist-item="true" data-checked="true">Buy <strong>watercolor</strong> paper</li><li data-checklist-item="true" data-checked="true">Send review notes</li><li data-checklist-item="true" data-checked="false">Pack pens</li></ul>'
  );
});

test('Planner notebook mapping does not convert regular notes into checklists', async () => {
  const validNotebookIds = new Set(['notes', 'planner']);
  const noteNotebookMap = { regular: 'planner', checklist: 'planner' };
  const regularNote = {
    id: 'regular',
    title: 'Planner reflection',
    content: '<p>Remember to <strong>review</strong> the week.</p>',
  };
  const checklistNote = {
    id: 'checklist',
    title: 'Planner tasks',
    content: buildChecklistHtml([
      { text: 'Send notes', done: false },
      { text: 'Review plan', done: true },
    ]),
  };

  assert.equal(
    resolveNoteNotebookId(regularNote.id, noteNotebookMap, validNotebookIds),
    'planner'
  );
  assert.equal(
    resolveNoteNotebookId(checklistNote.id, noteNotebookMap, validNotebookIds),
    'planner'
  );

  const editedRegular = serializeEditorHtml(
    prepareHtmlForEditor(regularNote.content)
  );
  assert.equal(editedRegular, regularNote.content);
  assert.doesNotMatch(editedRegular, /[\u2610\u2611]|data-checklist/u);

  const editedChecklist = serializeEditorHtml(
    prepareHtmlForEditor(checklistNote.content)
  );
  assert.match(editedChecklist, /\u2610 Send notes/u);
  assert.match(editedChecklist, /\u2611 Review plan/u);
});

test('mixed rich text and checklist content round-trips cleanly', () => {
  const mixed =
    '<h2>Trip Prep</h2><p>Checklist for <em>Saturday</em>:</p><ul><li>☐ Passport</li><li>☑ Camera</li></ul><p>Details at <a href="https://folio.example.org">itinerary</a>.</p>';

  const editorHtml = prepareHtmlForEditor(mixed);
  const saved = serializeEditorHtml(editorHtml);
  assert.equal(saved, mixed);
});

test('sanitization strips dangerous scripts, attributes, and unsafe link protocols', () => {
  const dirty =
    '<h2 onclick="alert(1)">Title</h2><script>steal()</script><p style="color:red">Hello <a href="javascript:alert(1)">bad</a> and <a href="https://safe.example.com" target="_blank">good</a></p>';

  assert.equal(
    sanitizeRichHtml(dirty),
    '<h2>Title</h2><p>Hello bad and <a href="https://safe.example.com">good</a></p>'
  );
  assert.equal(isSafeLinkUrl('https://example.com'), true);
  assert.equal(isSafeLinkUrl('http://example.com/a?b=1'), true);
  assert.equal(isSafeLinkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeLinkUrl('//evil.example.com'), false);
  assert.equal(normalizeSafeLinkUrl('example.com/page'), 'https://example.com/page');
  assert.equal(normalizeSafeLinkUrl('javascript:alert(1)'), '');
});

test('browser contentEditable div blocks and empty editor normalize cleanly on save', () => {
  const browserDivHtml = '<div>Line one</div><div><b>Line two</b></div>';
  assert.equal(
    serializeEditorHtml(browserDivHtml),
    '<p>Line one</p><p><strong>Line two</strong></p>'
  );

  assert.equal(serializeEditorHtml('<p><br></p><div><br></div>'), '');
});

test('saveExistingNoteDraft updates the existing note ID without creating a duplicate', async () => {
  const savedNote = {
    id: '42',
    title: 'Original Title',
    content: '<p>Original <strong>content</strong></p>',
  };

  let updateCalls = 0;
  const updatedPayload = [];

  const updateNoteFn = async (id, payload) => {
    updateCalls += 1;
    updatedPayload.push({ id, payload });
    return {
      ...savedNote,
      ...payload,
    };
  };

  // Saving updates the existing note ID
  const result = await saveExistingNoteDraft(
    savedNote.id,
    {
      title: '  Updated Title  ',
      content: '<h2>Updated</h2><p>Saved <i>rich</i> note.</p>',
    },
    updateNoteFn
  );

  assert.equal(updateCalls, 1);
  assert.deepEqual(updatedPayload, [
    {
      id: '42',
      payload: {
        title: 'Updated Title',
        content: '<h2>Updated</h2><p>Saved <em>rich</em> note.</p>',
      },
    },
  ]);
  assert.equal(result.id, '42');
  assert.equal(result.title, 'Updated Title');

  const invalid = validateNoteDraft({ title: '   ', content: '<p>Hi</p>' });
  assert.equal(invalid.ok, false);
});

test('extended editor ink colors, pastel highlights, alignment, and ZIP writing fonts round-trip safely', () => {
  const styledHtml =
    '<h2 style="text-align: center">Journal <span style="font-family: Caveat, Segoe Script, cursive; color: rgb(192, 80, 122); background-color: rgb(253, 227, 167); font-size: 20px">Entry</span></h2><p style="text-align: right"><span style="font-family: Playfair Display, Georgia, serif; color: #5e8750">Evening thoughts</span> ✨</p>';

  const editorHtml = prepareHtmlForTipTap(styledHtml);
  const savedHtml = serializeTipTapHtml(editorHtml);

  assert.equal(
    savedHtml,
    '<h2 style="text-align: center">Journal <span style="font-family: Caveat, Segoe Script, cursive; color: #c0507a; background-color: #fde3a7; font-size: 20px">Entry</span></h2><p style="text-align: right"><span style="font-family: Playfair Display, Georgia, serif; color: #5e8750">Evening thoughts</span> ✨</p>'
  );

  // Unsupported/arbitrary inline styles and colors must still be stripped cleanly
  const unsafe =
    '<p style="text-align: justify; position: fixed"><span style="color: red; background-color: lime; font-family: EvilFont">Test</span></p>';
  assert.equal(sanitizeRichHtml(unsafe), '<p>Test</p>');

  const fontValues = NOTE_EDITOR_FONT_FAMILIES.map((item) => item.value);
  for (const zipFont of [
    'Lora, Georgia, serif',
    'Cormorant Garamond, Georgia, serif',
    'Playfair Display, Georgia, serif',
    'Caveat, Segoe Script, cursive',
    'Courier Prime, Courier New, monospace',
  ]) {
    assert.ok(fontValues.includes(zipFont), `Missing font ${zipFont}`);
  }
  assert.ok(NOTE_EDITOR_INK_COLORS.some((item) => item.value === '#c0507a'));
  assert.ok(NOTE_EDITOR_HIGHLIGHT_COLORS.some((item) => item.value === '#fde3a7'));
  assert.deepEqual(NOTE_EDITOR_ALIGNMENTS, ['left', 'center', 'right']);
});

test('emoji catalog filters accurately by keyword and category', () => {
  assert.deepEqual(
    EMOJI_CATEGORIES.map((category) => category.id),
    ['moods', 'journal', 'nature', 'symbols']
  );
  const all = filterEmojis('');
  assert.equal(all.length, 32);

  const sparkleHits = filterEmojis('sparkle');
  assert.ok(sparkleHits.some((item) => item.emoji === '✨'));

  const natureHits = filterEmojis('tulip', 'nature');
  assert.deepEqual(
    natureHits.map((item) => item.emoji),
    ['🌷']
  );

  assert.deepEqual(filterEmojis('definitely-no-emoji-match'), []);
});

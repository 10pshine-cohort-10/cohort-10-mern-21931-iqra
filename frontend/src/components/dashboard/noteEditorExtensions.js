import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
  TextStyle,
} from '@tiptap/extension-text-style';
import { NOTE_EDITOR_ALIGNMENTS } from './noteRichText';

/** @typedef {'left' | 'center' | 'right'} NoteTextAlignment */

export const TextAlign = Extension.create({
  name: 'textAlign',
  addGlobalAttributes() {
    return [
      {
        types: ['heading', 'paragraph'],
        attributes: {
          textAlign: {
            default: 'left',
            parseHTML: (element) => {
              const align = element.style?.textAlign;
              return NOTE_EDITOR_ALIGNMENTS.includes(align) ? align : 'left';
            },
            renderHTML: (attributes) => {
              if (!attributes.textAlign || attributes.textAlign === 'left') {
                return {};
              }
              return { style: `text-align: ${attributes.textAlign}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      /** @param {NoteTextAlignment} alignment */
      setTextAlign:
        (alignment) =>
        ({ commands }) => {
          if (!NOTE_EDITOR_ALIGNMENTS.includes(alignment)) return false;
          return ['heading', 'paragraph'].every((nodeType) =>
            commands.updateAttributes(nodeType, { textAlign: alignment })
          );
        },
    };
  },
});

export const EDITOR_EXTENSIONS = [
  StarterKit.configure({
    link: false,
    underline: false,
    heading: { levels: [1, 2, 3] },
  }),
  Link.configure({
    openOnClick: false,
    autolink: false,
    protocols: ['http', 'https'],
    HTMLAttributes: { rel: 'noopener noreferrer' },
  }),
  Underline,
  TextStyle,
  Color.configure({ types: ['textStyle'] }),
  BackgroundColor.configure({ types: ['textStyle'] }),
  FontFamily.configure({ types: ['textStyle'] }),
  FontSize.configure({ types: ['textStyle'] }),
  TextAlign,
  TaskList.configure({ HTMLAttributes: { 'data-checklist': 'true' } }),
  TaskItem.configure({
    nested: false,
    HTMLAttributes: { 'data-checklist-item': 'true' },
  }),
];

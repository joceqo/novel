import {
  EditorRoot,
  EditorContent,
  type JSONContent,
  StarterKit,
  Placeholder,
  TiptapLink,
  TiptapImage,
  TiptapUnderline,
  TaskList,
  TaskItem,
  HorizontalRule,
  CodeBlockLowlight,
  MarkdownExtension,
  createLowlight,
  common,
} from 'novel'
import { useState } from 'react'

const lowlight = createLowlight(common)

const extensions = [
  StarterKit,
  Placeholder,
  TiptapLink,
  TiptapImage,
  TiptapUnderline,
  TaskList,
  TaskItem,
  HorizontalRule,
  CodeBlockLowlight.configure({
    lowlight,
  }),
  MarkdownExtension,
]

const defaultContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Welcome to Novel Editor' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'This is a Notion-style WYSIWYG editor built with Tiptap. Start typing to see the magic happen!',
        },
      ],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Try the following:',
        },
      ],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Type ' },
                { type: 'text', marks: [{ type: 'code' }], text: '/' },
                { type: 'text', text: ' for commands' },
              ],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Select text to see formatting options' },
              ],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Use ' },
                { type: 'text', marks: [{ type: 'bold' }], text: 'markdown' },
                { type: 'text', text: ' shortcuts like **bold** or _italic_' },
              ],
            },
          ],
        },
      ],
    },
  ],
}

export default function Editor() {
  const [content, setContent] = useState<JSONContent>(defaultContent)

  return (
    <div style={{
      border: '1px solid #e5e7eb',
      borderRadius: '8px',
      minHeight: '400px',
      backgroundColor: '#fff'
    }}>
      <EditorRoot>
        <EditorContent
          extensions={extensions}
          initialContent={content}
          onUpdate={({ editor }) => {
            const json = editor.getJSON()
            setContent(json)
          }}
        />
      </EditorRoot>
    </div>
  )
}

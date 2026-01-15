import {
  EditorRoot,
  EditorContent,
  EditorCommand,
  EditorCommandEmpty,
  EditorCommandList,
  EditorCommandItem,
  type JSONContent,
  EditorBubble,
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
  Mermaid,
  Youtube,
  Twitter,
  MultiFileEditor,
  TranscriptionCapture,
  createLowlight,
  common,
  // Node Handle components (replaces GlobalDragHandle)
  NodeHandle,
  AddButton,
  DragButton,
} from 'novel'
import { useState, useMemo } from 'react'
import { slashCommand, suggestionItems } from './slash-command'
import { createTauriTranscriber } from '../lib/tauri-transcribe'

const lowlight = createLowlight(common)

const defaultContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Novel Desktop' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Welcome to Novel Desktop - a native editor with whisper.cpp transcription.',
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
                { type: 'text', text: 'Use ' },
                { type: 'text', marks: [{ type: 'code' }], text: '/voice' },
                { type: 'text', text: ' for native transcription (medium model, GPU accelerated)' },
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
      ],
    },
  ],
}

export default function Editor() {
  const [content, setContent] = useState<JSONContent>(defaultContent)
  const [darkMode, setDarkMode] = useState(false)

  // Create the Tauri transcriber - memoized to avoid recreating on each render
  const tauriTranscriber = useMemo(() => createTauriTranscriber(), [])

  // Memoize extensions to include the Tauri transcriber
  const extensions = useMemo(() => [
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
    Mermaid,
    Youtube,
    Twitter,
    MultiFileEditor.configure({
      defaultTemplate: 'react',
    }),
    TranscriptionCapture.configure({
      whisperModel: 'medium',
      // Use native whisper.cpp via Tauri instead of browser Whisper
      transcribe: tauriTranscriber,
      captureQuality: 0.8,
      captureMaxWidth: 1920,
    }),
    slashCommand,
  ], [tauriTranscriber])

  return (
    <div>
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        marginBottom: '12px',
      }}>
        <button
          onClick={() => setDarkMode(!darkMode)}
          style={{
            padding: '8px 16px',
            borderRadius: '8px',
            border: darkMode ? '1px solid #374151' : '1px solid #e5e7eb',
            backgroundColor: darkMode ? '#1f2937' : '#fff',
            color: darkMode ? '#f3f4f6' : '#1f2937',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 500,
            transition: 'all 0.2s',
            boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = darkMode ? '#374151' : '#f3f4f6'
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = darkMode ? '#1f2937' : '#fff'
          }}
        >
          {darkMode ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>

      <div
        className={darkMode ? 'dark' : ''}
        style={{
          border: darkMode ? '1px solid #374151' : '1px solid #e5e7eb',
          borderRadius: '8px',
          minHeight: '500px',
          backgroundColor: darkMode ? '#1f2937' : '#fff',
          boxShadow: darkMode
            ? '0 1px 3px 0 rgb(0 0 0 / 0.3)'
            : '0 1px 3px 0 rgb(0 0 0 / 0.1)',
          transition: 'all 0.2s',
        }}
      >
        <EditorRoot>
          <EditorContent
            extensions={extensions}
            initialContent={content}
            onUpdate={({ editor }) => {
              const json = editor.getJSON()
              setContent(json)
            }}
            editorProps={{
              attributes: {
                class: 'prose prose-lg focus:outline-none max-w-full',
                style: darkMode ? 'color: #f3f4f6;' : 'color: #1f2937;',
              },
            }}
          >
            <EditorCommand
              className="slash-command"
              style={{
                zIndex: 50,
                height: 'auto',
                maxHeight: '330px',
                overflowY: 'auto',
                borderRadius: '8px',
                border: darkMode ? '1px solid #374151' : '1px solid #e5e7eb',
                backgroundColor: darkMode ? '#1f2937' : '#fff',
                padding: '8px',
                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.3)',
              }}
            >
              <EditorCommandEmpty
                style={{
                  padding: '8px',
                  color: darkMode ? '#9ca3af' : '#6b7280',
                }}
              >
                No results
              </EditorCommandEmpty>
              <EditorCommandList>
                {suggestionItems.map((item) => (
                  <EditorCommandItem
                    value={item.title}
                    onCommand={(val) => item.command?.(val)}
                    className="slash-command-item"
                    style={{
                      display: 'flex',
                      width: '100%',
                      alignItems: 'center',
                      gap: '8px',
                      borderRadius: '6px',
                      padding: '8px',
                      fontSize: '14px',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s',
                      color: darkMode ? '#f3f4f6' : '#1f2937',
                    }}
                    key={item.title}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = darkMode ? '#374151' : '#f3f4f6'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        height: '40px',
                        width: '40px',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '6px',
                        border: darkMode ? '1px solid #374151' : '1px solid #e5e7eb',
                        backgroundColor: darkMode ? '#111827' : '#fff',
                        flexShrink: 0,
                      }}
                    >
                      {item.icon}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 500 }}>{item.title}</p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: '12px',
                          color: darkMode ? '#9ca3af' : '#6b7280',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.description}
                      </p>
                    </div>
                  </EditorCommandItem>
                ))}
              </EditorCommandList>
            </EditorCommand>

            <EditorBubble
              className={`flex rounded-lg p-1 shadow-lg ${darkMode ? 'bg-gray-800 border border-gray-700' : 'bg-white border border-gray-200'}`}
            >
              <span className="text-xs text-gray-400">Select text for options</span>
            </EditorBubble>

            {/* Node Handle - shows plus and drag buttons next to hovered blocks */}
            <NodeHandle offsetX={48}>
              <AddButton />
              <DragButton />
            </NodeHandle>
          </EditorContent>
        </EditorRoot>
      </div>
    </div>
  )
}

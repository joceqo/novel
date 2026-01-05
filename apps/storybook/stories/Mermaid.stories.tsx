import type { Meta, StoryObj } from "@storybook/react";
import { EditorContent, EditorRoot, type JSONContent, Mermaid, Placeholder, StarterKit } from "novel";

const starterExtensions = [
  StarterKit.configure({
    codeBlock: false,
  }),
  Placeholder,
  Mermaid,
];

const initialContent: JSONContent = {
  type: "doc",
  content: [
    {
      type: "mermaid",
      content: [
        {
          type: "text",
          text: "graph TD\n  A[User visits site] --> B{Logged in?}\n  B -->|Yes| C[Show dashboard]\n  B -->|No| D[Redirect to login]\n  C --> E[Render widgets]\n  D --> F[Prompt SSO]\n",
        },
      ],
    },
  ],
};

function MermaidDemo() {
  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <EditorRoot>
        <EditorContent
          className="mermaid-story-editor"
          extensions={starterExtensions}
          initialContent={initialContent}
          editorProps={{
            attributes: {
              class: "mermaid-story-body",
            },
          }}
        />
      </EditorRoot>
      <style>{`
        .mermaid-story-editor .novel-mermaid {
          border: 1px solid #3a3a3a;
          border-radius: 4px;
          background: #1e1e1e;
          margin: 16px 0;
          overflow: hidden;
          color: #d4d4d4;
        }
        .mermaid-story-editor .novel-mermaid-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          background: #252525;
          border-bottom: 1px solid #3a3a3a;
        }
        .mermaid-story-editor .novel-mermaid-title {
          font-size: 14px;
          font-weight: 500;
          color: #a0a0a0;
        }
        .mermaid-story-editor .novel-mermaid-view-controls {
          display: flex;
          gap: 4px;
          background: #2a2a2a;
          border-radius: 4px;
          padding: 2px;
        }
        .mermaid-story-editor .novel-mermaid-view-btn {
          width: 32px;
          height: 28px;
          border: none;
          background: transparent;
          color: #9a9a9a;
          cursor: pointer;
          border-radius: 3px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          transition: all 0.15s ease;
          user-select: none;
          pointer-events: auto;
        }
        .mermaid-story-editor .novel-mermaid-view-btn svg {
          width: 16px;
          height: 16px;
          stroke: currentColor;
        }
        .mermaid-story-editor .novel-mermaid-view-btn:hover {
          background: #3a3a3a;
          color: #d4d4d4;
        }
        .mermaid-story-editor .novel-mermaid-view-btn-active {
          background: #2d5a8c;
          color: #fff;
        }
        .mermaid-story-editor .novel-mermaid-view-btn-active:hover {
          background: #3668a1;
        }
        .mermaid-story-editor .novel-mermaid-content {
          display: flex;
          flex-direction: column;
          min-height: 200px;
        }
        /* Code-only view */
        .mermaid-story-editor .novel-mermaid-mode-code .novel-mermaid-input {
          display: block;
        }
        .mermaid-story-editor .novel-mermaid-mode-code .novel-mermaid-preview {
          display: none;
        }
        /* Split view */
        .mermaid-story-editor .novel-mermaid-mode-split {
          flex-direction: column;
          align-items: stretch;
        }
        .mermaid-story-editor .novel-mermaid-mode-split .novel-mermaid-input {
          display: block !important;
          flex: 1 1 50%;
          min-height: 150px;
          border-bottom: 1px solid #3a3a3a;
          overflow: auto;
        }
        .mermaid-story-editor .novel-mermaid-mode-split .novel-mermaid-preview {
          display: flex !important;
          flex: 1 1 50%;
          min-height: 200px;
        }
        /* Diagram-only view */
        .mermaid-story-editor .novel-mermaid-mode-diagram .novel-mermaid-input {
          display: none;
        }
        .mermaid-story-editor .novel-mermaid-mode-diagram .novel-mermaid-preview {
          display: block;
        }
        .mermaid-story-editor .novel-mermaid-input {
          background: #1e1e1e;
          color: #8bb8f8;
          padding: 20px;
          overflow-x: auto;
          margin: 0;
          font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', 'Droid Sans Mono', monospace;
          font-size: 14px;
          line-height: 1.6;
          border: none;
          flex: 1;
        }
        .mermaid-story-editor .novel-mermaid-input code {
          font-family: inherit;
          color: inherit;
        }
        .mermaid-story-editor .novel-mermaid-preview {
          padding: 32px;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 200px;
          background: #1e1e1e;
          flex: 1;
        }
        .mermaid-story-editor .novel-mermaid-preview svg {
          max-width: 100%;
          height: auto;
        }
        .mermaid-story-editor .novel-mermaid-loading {
          opacity: 0.6;
          transition: opacity 0.15s ease-out;
        }
        .mermaid-story-editor .novel-mermaid-error {
          color: #f48771;
          background: #3a2626;
          padding: 12px 16px;
          border-radius: 4px;
          white-space: pre-wrap;
          font-size: 13px;
          font-family: 'SF Mono', monospace;
        }
        .mermaid-story-body {
          border: 1px solid #3a3a3a;
          border-radius: 4px;
          padding: 24px;
          min-height: 400px;
          background: #252525;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, "Apple Color Emoji", Arial, sans-serif;
        }
      `}</style>
    </div>
  );
}

const meta: Meta<typeof MermaidDemo> = {
  title: "Extensions/Mermaid",
  component: MermaidDemo,
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

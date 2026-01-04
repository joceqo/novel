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
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 12px;
          background: #f8fafc;
        }
        .mermaid-story-editor .novel-mermaid-input {
          background: #0f172a;
          color: #e2e8f0;
          padding: 12px;
          border-radius: 8px;
          overflow-x: auto;
          margin: 0;
        }
        .mermaid-story-editor .novel-mermaid-preview {
          padding: 12px 0 4px;
        }
        .mermaid-story-editor .novel-mermaid-error {
          color: #dc2626;
          background: #fff1f2;
          padding: 8px;
          border-radius: 8px;
          white-space: pre-wrap;
        }
        .mermaid-story-body {
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 16px;
          min-height: 240px;
          background: #fff;
          font-family: "Inter", system-ui, -apple-system, sans-serif;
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

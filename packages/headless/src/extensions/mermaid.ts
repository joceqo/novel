import { Node, mergeAttributes } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import mermaid from "mermaid";

export interface MermaidOptions {
  /**
   * Additional HTML attributes to apply to the wrapper element.
   */
  HTMLAttributes: Record<string, any>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mermaid: {
      /**
       * Insert a Mermaid diagram block with optional starter text.
       */
      setMermaid: (content?: string) => ReturnType;
    };
  }
}

let hasInitializedMermaid = false;

const initMermaid = () => {
  if (hasInitializedMermaid) return;
  mermaid.initialize({ startOnLoad: false });
  hasInitializedMermaid = true;
};

/**
 * Mermaid diagram block.
 * Renders the diagram while keeping the raw definition editable.
 */
export const Mermaid = Node.create<MermaidOptions>({
  name: "mermaid",
  group: "block",
  content: "text*",
  code: true,
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "novel-mermaid",
      },
    };
  },

  addAttributes() {
    return {
      "data-type": {
        default: this.name,
        renderHTML: () => ({
          "data-type": this.name,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: `div[data-type="${this.name}"]` }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), ["pre", ["code", 0]]];
  },

  addCommands() {
    return {
      setMermaid:
        (content?: string) =>
        ({ commands }: { commands: Editor["commands"] }) =>
          commands.insertContent({
            type: this.name,
            content: content
              ? [
                  {
                    type: "text",
                    text: content,
                  },
                ]
              : undefined,
          }),
    };
  },

  addNodeView() {
    return ({ node, editor }) => {
      const dom = document.createElement("div");
      dom.className = `${this.options.HTMLAttributes?.class ?? ""}`.trim();
      dom.setAttribute("data-type", this.name);

      const codeWrapper = document.createElement("pre");
      codeWrapper.className = "novel-mermaid-input";

      const code = document.createElement("code");
      codeWrapper.appendChild(code);

      const preview = document.createElement("div");
      preview.className = "novel-mermaid-preview";

      dom.append(codeWrapper, preview);

      const renderDiagram = () => {
        const diagram = code.textContent ?? "";
        if (!diagram.trim()) {
          preview.textContent = "Add Mermaid syntax to render a diagram.";
          return;
        }

        initMermaid();
        const id = `mermaid-${Math.random().toString(36).slice(2)}`;

        preview.textContent = "Rendering...";
        mermaid
          .render(id, diagram)
          .then(({ svg }) => {
            preview.innerHTML = svg;
          })
          .catch((error) => {
            preview.innerHTML = "";
            const errorBox = document.createElement("pre");
            errorBox.className = "novel-mermaid-error";
            errorBox.textContent = String(error);
            preview.appendChild(errorBox);
          });
      };

      const scheduleRender = () => {
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(renderDiagram);
        } else {
          setTimeout(renderDiagram, 0);
        }
      };

      scheduleRender();

      return {
        dom,
        contentDOM: code,
        update: (updatedNode) => {
          if (updatedNode.type.name !== this.name) return false;
          scheduleRender();
          return true;
        },
        ignoreMutation: (mutation) => mutation.type === "selection",
        destroy: () => {
          // nothing to clean up currently, but keep hook for future work
        },
      };
    };
  },
});

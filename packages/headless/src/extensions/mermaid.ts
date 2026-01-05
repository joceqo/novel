/**
 * Mermaid Extension Architecture:
 *
 * graph TD
 *     subgraph "TipTap Extension"
 *         Node[Mermaid Node]
 *         Cmd[setMermaid Command]
 *         View[Custom NodeView]
 *         Init[Initialization]
 *     end
 *
 *     subgraph "DOM Structure"
 *         Wrapper[div data-type=mermaid]
 *         Input[pre > code Editable]
 *         Preview[div Preview Container]
 *     end
 *
 *     subgraph "Render Pipeline"
 *         Schedule[requestAnimationFrame]
 *         RenderFn[renderDiagram]
 *         MermaidAPI[mermaid.render API]
 *         ErrorHandler[Error Display]
 *     end
 *
 *     Node --> Cmd
 *     Node --> View
 *     Node --> Init
 *
 *     Cmd -->|insertContent| Wrapper
 *     View -->|creates| Wrapper
 *     Wrapper --> Input
 *     Wrapper --> Preview
 *
 *     Input -->|content changes| Schedule
 *     Schedule --> RenderFn
 *     RenderFn -->|valid syntax| MermaidAPI
 *     RenderFn -->|invalid syntax| ErrorHandler
 *     MermaidAPI -->|SVG| Preview
 *     ErrorHandler -->|error message| Preview
 */

import { Node, mergeAttributes } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { Code, Rows2, Frame, createElement } from "lucide";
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
      type ViewMode = "code" | "split" | "diagram";
      let viewMode: ViewMode = "diagram";

      const dom = document.createElement("div");
      dom.className = `${this.options.HTMLAttributes?.class ?? ""}`.trim();
      dom.setAttribute("data-type", this.name);

      // Header
      const header = document.createElement("div");
      header.className = "novel-mermaid-header";

      const title = document.createElement("div");
      title.className = "novel-mermaid-title";
      title.textContent = "Mermaid";

      const viewControls = document.createElement("div");
      viewControls.className = "novel-mermaid-view-controls";

      // View mode buttons with Lucide icons
      const codeBtn = document.createElement("button");
      codeBtn.className = "novel-mermaid-view-btn";
      codeBtn.title = "Code";
      codeBtn.appendChild(createElement(Code, { width: 16, height: 16 }));
      codeBtn.contentEditable = "false";
      codeBtn.type = "button";
      codeBtn.setAttribute("data-drag-handle", "");

      const splitBtn = document.createElement("button");
      splitBtn.className = "novel-mermaid-view-btn";
      splitBtn.title = "Split";
      splitBtn.appendChild(createElement(Rows2, { width: 16, height: 16 }));
      splitBtn.contentEditable = "false";
      splitBtn.type = "button";
      splitBtn.setAttribute("data-drag-handle", "");

      const diagramBtn = document.createElement("button");
      diagramBtn.className = "novel-mermaid-view-btn novel-mermaid-view-btn-active";
      diagramBtn.title = "Diagram";
      diagramBtn.appendChild(createElement(Frame, { width: 16, height: 16 }));
      diagramBtn.contentEditable = "false";
      diagramBtn.type = "button";
      diagramBtn.setAttribute("data-drag-handle", "");

      viewControls.append(codeBtn, splitBtn, diagramBtn);
      header.append(title, viewControls);

      // Content container
      const contentContainer = document.createElement("div");
      contentContainer.className = "novel-mermaid-content novel-mermaid-mode-diagram";

      const codeWrapper = document.createElement("pre");
      codeWrapper.className = "novel-mermaid-input";

      const code = document.createElement("code");
      codeWrapper.appendChild(code);

      const preview = document.createElement("div");
      preview.className = "novel-mermaid-preview";

      contentContainer.append(codeWrapper, preview);
      dom.append(header, contentContainer);

      const updateViewMode = (mode: ViewMode) => {
        viewMode = mode;

        // Update button states
        [codeBtn, splitBtn, diagramBtn].forEach((btn) =>
          btn.classList.remove("novel-mermaid-view-btn-active")
        );

        // Remove all mode classes
        contentContainer.classList.remove(
          "novel-mermaid-mode-code",
          "novel-mermaid-mode-split",
          "novel-mermaid-mode-diagram"
        );

        if (mode === "code") {
          codeBtn.classList.add("novel-mermaid-view-btn-active");
          contentContainer.classList.add("novel-mermaid-mode-code");
        } else if (mode === "split") {
          splitBtn.classList.add("novel-mermaid-view-btn-active");
          contentContainer.classList.add("novel-mermaid-mode-split");
        } else {
          diagramBtn.classList.add("novel-mermaid-view-btn-active");
          contentContainer.classList.add("novel-mermaid-mode-diagram");
        }
      };

      const handleCodeClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        updateViewMode("code");
      };

      const handleSplitClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        updateViewMode("split");
      };

      const handleDiagramClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        updateViewMode("diagram");
      };

      codeBtn.addEventListener("click", handleCodeClick);
      splitBtn.addEventListener("click", handleSplitClick);
      diagramBtn.addEventListener("click", handleDiagramClick);

      // Track last rendered diagram to avoid unnecessary re-renders
      let lastRenderedDiagram = "";
      let isRendering = false;

      const renderDiagram = () => {
        const diagram = code.textContent ?? "";
        const trimmedDiagram = diagram.trim();

        // Skip if empty
        if (!trimmedDiagram) {
          if (lastRenderedDiagram !== "") {
            preview.textContent = "Add Mermaid syntax to render a diagram.";
            lastRenderedDiagram = "";
          }
          return;
        }

        // Skip if diagram hasn't changed
        if (trimmedDiagram === lastRenderedDiagram) {
          return;
        }

        // Skip if already rendering
        if (isRendering) {
          return;
        }

        isRendering = true;
        initMermaid();
        const id = `mermaid-${Math.random().toString(36).slice(2)}`;

        // Add loading state without clearing content (keeps old SVG visible)
        preview.classList.add("novel-mermaid-loading");

        mermaid
          .render(id, diagram)
          .then(({ svg }) => {
            preview.innerHTML = svg;
            lastRenderedDiagram = trimmedDiagram;
          })
          .catch((error) => {
            preview.innerHTML = "";
            const errorBox = document.createElement("pre");
            errorBox.className = "novel-mermaid-error";
            errorBox.textContent = String(error);
            preview.appendChild(errorBox);
            lastRenderedDiagram = ""; // Reset so it retries on next change
          })
          .finally(() => {
            isRendering = false;
            preview.classList.remove("novel-mermaid-loading");
          });
      };

      let renderTimeout: ReturnType<typeof setTimeout> | null = null;

      const scheduleRender = (immediate = false) => {
        // Clear any pending renders
        if (renderTimeout) {
          clearTimeout(renderTimeout);
          renderTimeout = null;
        }

        if (immediate) {
          // Render immediately on initial load
          if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(renderDiagram);
          } else {
            setTimeout(renderDiagram, 0);
          }
        } else {
          // Debounce: wait 300ms after typing stops before rendering
          renderTimeout = setTimeout(() => {
            renderDiagram();
            renderTimeout = null;
          }, 300);
        }
      };

      // Initial render
      scheduleRender(true);

      return {
        dom,
        contentDOM: code,
        update: (updatedNode) => {
          if (updatedNode.type.name !== this.name) {
            return false;
          }
          scheduleRender();
          return true;
        },
        ignoreMutation: (mutation) => {
          // Ignore selection changes
          if (mutation.type === "selection") return true;

          // Only care about mutations to the code element (contentDOM)
          // Ignore all other mutations (preview, header, buttons, content container)
          if (mutation.target === code || code.contains(mutation.target as globalThis.Node)) {
            // This is a content change, don't ignore
            return false;
          }

          // Ignore mutations to all UI elements (header, buttons, preview, content container)
          return true;
        },
        destroy: () => {
          codeBtn.removeEventListener("click", handleCodeClick);
          splitBtn.removeEventListener("click", handleSplitClick);
          diagramBtn.removeEventListener("click", handleDiagramClick);
          if (renderTimeout) {
            clearTimeout(renderTimeout);
          }
        },
      };
    };
  },
});

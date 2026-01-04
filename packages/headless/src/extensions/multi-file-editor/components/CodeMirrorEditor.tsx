"use client";

import { useEffect, useRef, useState } from "react";
import type { EditorComponentProps } from "../types";

/**
 * CodeMirror 6 editor component
 * Dynamically loads CodeMirror to avoid SSR issues
 */
export function CodeMirrorEditor({
  value,
  language,
  onChange,
  editable,
  isDarkMode = false,
}: EditorComponentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<unknown>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const onChangeRef = useRef(onChange);

  // Keep callback ref updated
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Initialize CodeMirror
  useEffect(() => {
    if (!containerRef.current) return;

    let cleanup: (() => void) | undefined;

    const loadCodeMirror = async () => {
      const { EditorView, basicSetup } = await import("codemirror");
      const { EditorState } = await import("@codemirror/state");
      const { oneDark } = await import("@codemirror/theme-one-dark");

      if (!containerRef.current) return;

      // Clear existing editor
      containerRef.current.innerHTML = "";

      // Get language support
      const languageSupport = await getLanguageSupport(language);

      const extensions = [
        basicSetup,
        EditorView.lineWrapping,
        EditorState.readOnly.of(!editable),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        // CSS variable theming
        EditorView.theme({
          "&": {
            backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1e1e1e))",
            color: "var(--novel-mfe-text-primary, var(--foreground, #d4d4d4))",
            fontSize: "13px",
            height: "100%",
          },
          "&.cm-editor": {
            height: "100%",
          },
          ".cm-scroller": {
            fontFamily: "var(--novel-mfe-font-mono, ui-monospace, monospace)",
            overflow: "auto",
            height: "100%",
          },
          ".cm-content": {
            caretColor: "var(--novel-mfe-text-accent, var(--primary, #fff))",
            padding: "0.75rem 0",
          },
          ".cm-gutters": {
            backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1e1e1e))",
            color: "var(--novel-mfe-text-muted, var(--muted-foreground, #858585))",
            border: "none",
            borderRight: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
          },
          ".cm-activeLineGutter": {
            backgroundColor: "var(--novel-mfe-bg-accent, var(--accent, #2a2a2a))",
          },
          ".cm-activeLine": {
            backgroundColor: "var(--novel-mfe-bg-accent, var(--accent, #2a2a2a))",
          },
          ".cm-selectionBackground": {
            backgroundColor: "var(--novel-mfe-selection, var(--accent, #264f78)) !important",
          },
          "&.cm-focused .cm-selectionBackground": {
            backgroundColor: "var(--novel-mfe-selection, var(--accent, #264f78)) !important",
          },
          ".cm-cursor": {
            borderLeftColor: "var(--novel-mfe-text-accent, var(--primary, #fff))",
          },
        }),
      ];

      // Add dark theme if enabled
      if (isDarkMode) {
        extensions.push(oneDark);
      }

      if (languageSupport) {
        extensions.push(languageSupport);
      }

      const state = EditorState.create({
        doc: value,
        extensions,
      });

      const view = new EditorView({
        state,
        parent: containerRef.current,
      });

      viewRef.current = view;
      setIsLoaded(true);

      cleanup = () => {
        view.destroy();
      };
    };

    loadCodeMirror();

    return () => {
      cleanup?.();
    };
  }, [language, editable, isDarkMode]);

  // Update content when value changes externally
  useEffect(() => {
    if (!viewRef.current || !isLoaded) return;

    const view = viewRef.current as {
      state: { doc: { toString: () => string; length: number } };
      dispatch: (tr: { changes: { from: number; to: number; insert: string } }) => void;
    };
    const currentValue = view.state.doc.toString();
    if (currentValue !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    }
  }, [value, isLoaded]);

  return (
    <div
      ref={containerRef}
      className="novel-mfe-editor h-full overflow-hidden"
    />
  );
}

/**
 * Dynamically load language support for CodeMirror
 */
async function getLanguageSupport(language: string) {
  try {
    switch (language.toLowerCase()) {
      case "javascript":
      case "js": {
        const { javascript } = await import("@codemirror/lang-javascript");
        return javascript();
      }
      case "typescript":
      case "ts": {
        const { javascript } = await import("@codemirror/lang-javascript");
        return javascript({ typescript: true });
      }
      case "jsx": {
        const { javascript } = await import("@codemirror/lang-javascript");
        return javascript({ jsx: true });
      }
      case "tsx": {
        const { javascript } = await import("@codemirror/lang-javascript");
        return javascript({ jsx: true, typescript: true });
      }
      case "python":
      case "py": {
        const { python } = await import("@codemirror/lang-python");
        return python();
      }
      case "html": {
        const { html } = await import("@codemirror/lang-html");
        return html();
      }
      case "css": {
        const { css } = await import("@codemirror/lang-css");
        return css();
      }
      case "json": {
        const { json } = await import("@codemirror/lang-json");
        return json();
      }
      case "markdown":
      case "md": {
        const { markdown } = await import("@codemirror/lang-markdown");
        return markdown();
      }
      case "sql": {
        const { sql } = await import("@codemirror/lang-sql");
        return sql();
      }
      case "rust":
      case "rs": {
        const { rust } = await import("@codemirror/lang-rust");
        return rust();
      }
      case "cpp":
      case "c++":
      case "c": {
        const { cpp } = await import("@codemirror/lang-cpp");
        return cpp();
      }
      case "java": {
        const { java } = await import("@codemirror/lang-java");
        return java();
      }
      case "php": {
        const { php } = await import("@codemirror/lang-php");
        return php();
      }
      case "go":
      case "golang": {
        const { go } = await import("@codemirror/lang-go");
        return go();
      }
      case "xml": {
        const { xml } = await import("@codemirror/lang-xml");
        return xml();
      }
      case "yaml":
      case "yml": {
        const { yaml } = await import("@codemirror/lang-yaml");
        return yaml();
      }
      case "scss":
      case "sass": {
        const { sass } = await import("@codemirror/lang-sass");
        return sass();
      }
      case "less": {
        const { less } = await import("@codemirror/lang-less");
        return less();
      }
      case "vue": {
        const { vue } = await import("@codemirror/lang-vue");
        return vue();
      }
      default:
        return null;
    }
  } catch (error) {
    console.warn(`Failed to load language support for "${language}":`, error);
    return null;
  }
}

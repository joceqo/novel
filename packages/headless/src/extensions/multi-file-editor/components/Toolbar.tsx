"use client";

import { useState } from "react";
import type { TemplateType } from "../types";

interface ToolbarProps {
  template: TemplateType;
  onTemplateChange: (template: TemplateType) => void;
  canRun: boolean;
  isRunning: boolean;
  onRun: () => void;
  onStop: () => void;
  showFileExplorer: boolean;
  onToggleFileExplorer: () => void;
  showTemplateSelector?: boolean;
  showRunButton?: boolean;
}

function CrossOriginDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "var(--novel-mfe-bg-primary, #1a1a1a)",
          border: "1px solid var(--novel-mfe-border-default, #444)",
          borderRadius: "0.5rem",
          padding: "1.5rem",
          maxWidth: "500px",
          width: "90%",
          color: "var(--novel-mfe-text-primary, #fff)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: "0 0 1rem", fontSize: "1.125rem", fontWeight: 600 }}>
          Cross-Origin Isolation Required
        </h3>
        <p style={{ margin: "0 0 1rem", fontSize: "0.875rem", lineHeight: 1.6, color: "#aaa" }}>
          WebContainers require <strong>Cross-Origin Isolation</strong> headers to run code in the browser.
          Your server needs to send these HTTP headers:
        </p>
        <pre
          style={{
            backgroundColor: "#0d0d0d",
            padding: "0.75rem",
            borderRadius: "0.25rem",
            fontSize: "0.75rem",
            overflow: "auto",
            margin: "0 0 1rem",
          }}
        >
{`Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Opener-Policy: same-origin`}
        </pre>
        <p style={{ margin: "0 0 1rem", fontSize: "0.875rem", color: "#aaa" }}>
          <strong>Next.js example</strong> (next.config.js):
        </p>
        <pre
          style={{
            backgroundColor: "#0d0d0d",
            padding: "0.75rem",
            borderRadius: "0.25rem",
            fontSize: "0.7rem",
            overflow: "auto",
            margin: "0 0 1rem",
          }}
        >
{`async headers() {
  return [{
    source: "/:path*",
    headers: [
      { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ],
  }];
}`}
        </pre>
        <p style={{ margin: "0 0 1rem", fontSize: "0.75rem", color: "#888" }}>
          Note: These headers may affect loading external resources. Use <code>credentialless</code> instead of <code>require-corp</code> if you have issues.
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => window.open("https://webcontainers.io/guides/configuring-headers", "_blank")}
            style={{
              fontSize: "0.75rem",
              padding: "0.5rem 1rem",
              borderRadius: "0.25rem",
              backgroundColor: "transparent",
              border: "1px solid #444",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Learn More
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              fontSize: "0.75rem",
              padding: "0.5rem 1rem",
              borderRadius: "0.25rem",
              backgroundColor: "#22c55e",
              border: "none",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toolbar({
  template,
  onTemplateChange,
  canRun,
  isRunning,
  onRun,
  onStop,
  showFileExplorer,
  onToggleFileExplorer,
  showTemplateSelector = true,
  showRunButton = true,
}: ToolbarProps) {
  const [showCOIDialog, setShowCOIDialog] = useState(false);

  const handleRun = () => {
    // Check for Cross-Origin Isolation
    if (typeof window !== "undefined" && !window.crossOriginIsolated) {
      setShowCOIDialog(true);
      return;
    }
    onRun();
  };
  return (
    <div
      className="novel-mfe-toolbar"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0.75rem",
        backgroundColor: "var(--novel-mfe-bg-muted, var(--muted, #252525))",
        borderBottom: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
      }}
    >
      {/* Left side */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {showTemplateSelector && (
          <>
            <span
              style={{
                fontSize: "0.875rem",
                fontWeight: 500,
                color: "var(--novel-mfe-text-secondary, var(--muted-foreground, #888))",
              }}
            >
              Template:
            </span>
            <select
              value={template}
              onChange={(e) => onTemplateChange(e.target.value as TemplateType)}
              style={{
                fontSize: "0.75rem",
                borderRadius: "0.25rem",
                padding: "0.25rem 0.5rem",
                backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
                border: "1px solid var(--novel-mfe-border-default, var(--border, #444))",
                color: "var(--novel-mfe-text-primary, var(--foreground, #fff))",
                cursor: "pointer",
              }}
            >
              <option value="react">React</option>
              <option value="vanilla">Vanilla JS</option>
              <option value="typescript">TypeScript</option>
              <option value="empty">Empty</option>
            </select>
          </>
        )}
      </div>

      {/* Right side */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {/* Run/Stop Button */}
        {showRunButton && canRun && (
          isRunning ? (
            <button
              type="button"
              onClick={onStop}
              style={{
                fontSize: "0.75rem",
                padding: "0.25rem 0.75rem",
                borderRadius: "0.25rem",
                fontWeight: 500,
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
                backgroundColor: "var(--novel-mfe-bg-error, #ef4444)",
                color: "white",
                border: "none",
                cursor: "pointer",
              }}
              title="Stop execution"
            >
              <span>■</span> Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRun}
              style={{
                fontSize: "0.75rem",
                padding: "0.25rem 0.75rem",
                borderRadius: "0.25rem",
                fontWeight: 500,
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
                backgroundColor: "var(--novel-mfe-bg-success, #22c55e)",
                color: "white",
                border: "none",
                cursor: "pointer",
              }}
              title="Run code"
            >
              <span>▶</span> Run
            </button>
          )
        )}

        {/* Toggle file explorer */}
        <button
          type="button"
          onClick={onToggleFileExplorer}
          style={{
            fontSize: "0.75rem",
            padding: "0.25rem 0.5rem",
            borderRadius: "0.25rem",
            backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
            border: "1px solid var(--novel-mfe-border-default, var(--border, #444))",
            color: "var(--novel-mfe-text-primary, var(--foreground, #fff))",
            cursor: "pointer",
          }}
        >
          {showFileExplorer ? "Hide Files" : "Show Files"}
        </button>

        {/* ESC hint */}
        <span
          style={{
            fontSize: "0.75rem",
            color: "var(--novel-mfe-text-muted, var(--muted-foreground, #666))",
          }}
        >
          ESC to exit
        </span>
      </div>

      {showCOIDialog && <CrossOriginDialog onClose={() => setShowCOIDialog(false)} />}
    </div>
  );
}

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
      className="fixed inset-0 flex items-center justify-center z-[9999]"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.7)" }}
      onClick={onClose}
    >
      <div
        className="novel-mfe-dialog rounded-lg p-6 max-w-[500px] w-[90%]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="novel-mfe-dialog-title m-0 mb-4 text-lg font-semibold">
          Cross-Origin Isolation Required
        </h3>
        <p className="novel-mfe-dialog-text m-0 mb-4 text-sm leading-relaxed">
          WebContainers require <strong>Cross-Origin Isolation</strong> headers to run code in the browser.
          Your server needs to send these HTTP headers:
        </p>
        <pre className="novel-mfe-dialog-code m-0 mb-4 p-3 rounded text-xs overflow-auto">
{`Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Opener-Policy: same-origin`}
        </pre>
        <p className="novel-mfe-dialog-text m-0 mb-4 text-sm">
          <strong>Next.js example</strong> (next.config.js):
        </p>
        <pre className="novel-mfe-dialog-code m-0 mb-4 p-3 rounded text-[0.7rem] overflow-auto">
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
        <p className="novel-mfe-dialog-note m-0 mb-4 text-xs">
          Note: These headers may affect loading external resources. Use <code>credentialless</code> instead of <code>require-corp</code> if you have issues.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.open("https://webcontainers.io/guides/configuring-headers", "_blank")}
            className="novel-mfe-toolbar-btn px-4 py-2 rounded text-xs cursor-pointer"
          >
            Learn More
          </button>
          <button
            type="button"
            onClick={onClose}
            className="novel-mfe-toolbar-btn-run px-4 py-2 rounded text-xs cursor-pointer text-white border-none"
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
    <div className="novel-mfe-toolbar flex items-center justify-between p-3">
      {/* Left side */}
      <div className="flex items-center gap-2">
        {showTemplateSelector && (
          <>
            <span className="novel-mfe-toolbar-label text-sm font-medium">
              Template:
            </span>
            <select
              value={template}
              onChange={(e) => onTemplateChange(e.target.value as TemplateType)}
              className="novel-mfe-toolbar-select text-xs rounded px-2 py-1 cursor-pointer"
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
      <div className="flex items-center gap-2">
        {/* Run/Stop Button */}
        {showRunButton && canRun && (
          isRunning ? (
            <button
              type="button"
              onClick={onStop}
              className="novel-mfe-toolbar-btn-stop flex items-center gap-1 px-3 py-1 rounded text-xs font-medium cursor-pointer text-white border-none"
              title="Stop execution"
            >
              <span>■</span> Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRun}
              className="novel-mfe-toolbar-btn-run flex items-center gap-1 px-3 py-1 rounded text-xs font-medium cursor-pointer text-white border-none"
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
          className="novel-mfe-toolbar-btn px-2 py-1 rounded text-xs cursor-pointer"
        >
          {showFileExplorer ? "Hide Files" : "Show Files"}
        </button>

        {/* ESC hint */}
        <span className="novel-mfe-toolbar-hint text-xs">
          ESC to exit
        </span>
      </div>

      {showCOIDialog && <CrossOriginDialog onClose={() => setShowCOIDialog(false)} />}
    </div>
  );
}

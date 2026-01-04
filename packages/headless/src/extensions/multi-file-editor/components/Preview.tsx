"use client";

import { useState, useEffect } from "react";
import type { ExecutionState } from "../types";

interface PreviewProps {
  state: ExecutionState;
  onStop: () => void;
  onCollapse: () => void;
  isCollapsed: boolean;
}

export function Preview({
  state,
  onStop,
  onCollapse,
  isCollapsed,
}: PreviewProps) {
  const [iframeErrors, setIframeErrors] = useState<string[]>([]);

  // Listen for error messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "runtime-error" && event.data?.error) {
        setIframeErrors((prev) => [...prev, event.data.error]);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Clear errors when status changes
  useEffect(() => {
    if (state.status === "booting" || state.status === "installing") {
      setIframeErrors([]);
    }
  }, [state.status]);

  const getStatusText = () => {
    switch (state.status) {
      case "booting":
        return "Booting...";
      case "installing":
        return "Installing dependencies...";
      case "starting":
        return "Starting server...";
      case "ready":
        return "Ready";
      case "error":
        return "Error";
      default:
        return "";
    }
  };

  const getStatusDataAttr = () => {
    switch (state.status) {
      case "ready":
        return "running";
      case "error":
        return "error";
      default:
        return "idle";
    }
  };

  if (isCollapsed) {
    return (
      <div className="novel-mfe-preview-collapsed flex items-center justify-between px-3 py-2">
        <span
          className="novel-mfe-preview-status text-xs"
          data-status={getStatusDataAttr()}
        >
          {getStatusText()}
        </span>
        <button
          type="button"
          onClick={onCollapse}
          className="novel-mfe-preview-toggle text-xs cursor-pointer bg-transparent border-none"
        >
          ▲ Expand
        </button>
      </div>
    );
  }

  return (
    <div className="novel-mfe-preview flex flex-col h-[300px]">
      {/* Header */}
      <div className="novel-mfe-preview-header flex items-center justify-between px-3 shrink-0 h-9">
        <div className="flex items-center gap-2">
          <span className="novel-mfe-preview-title text-xs font-medium">
            Preview
          </span>
          <span
            className="novel-mfe-preview-status text-xs"
            data-status={getStatusDataAttr()}
          >
            {getStatusText()}
          </span>
          {state.previewUrl && (
            <span className="novel-mfe-preview-url text-xs">
              {state.previewUrl}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {state.status !== "idle" && (
            <button
              type="button"
              onClick={onStop}
              className="novel-mfe-preview-stop-btn px-2 py-0.5 rounded text-xs cursor-pointer"
            >
              Stop
            </button>
          )}
          <button
            type="button"
            onClick={onCollapse}
            className="novel-mfe-preview-toggle text-xs cursor-pointer bg-transparent border-none"
          >
            ▼
          </button>
        </div>
      </div>

      {/* Runtime errors */}
      {iframeErrors.length > 0 && (
        <div className="novel-mfe-preview-error px-3 py-2 overflow-y-auto max-h-24">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium">
              Runtime Errors ({iframeErrors.length})
            </span>
            <button
              type="button"
              onClick={() => setIframeErrors([])}
              className="novel-mfe-preview-error-clear text-xs cursor-pointer bg-transparent border-none"
            >
              Clear
            </button>
          </div>
          {iframeErrors.map((error, index) => (
            <div
              key={`${error}-${index}`}
              className="novel-mfe-preview-error-item text-xs font-mono py-1"
            >
              {error}
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      {state.previewUrl ? (
        <iframe
          src={state.previewUrl}
          title="Preview"
          className="novel-mfe-preview-iframe flex-1 w-full border-none"
        />
      ) : (
        <div className="novel-mfe-preview-logs flex-1 p-3 overflow-y-auto">
          {state.error ? (
            <div className="novel-mfe-preview-error-text">{state.error}</div>
          ) : (
            state.logs.map((log, index) => (
              <div key={`${log.slice(0, 20)}-${index}`}>{log}</div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

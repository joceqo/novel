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

  const getStatusColor = () => {
    switch (state.status) {
      case "ready":
        return "var(--novel-mfe-text-success, #22c55e)";
      case "error":
        return "var(--novel-mfe-text-error, #ef4444)";
      default:
        return "var(--novel-mfe-text-secondary, #888)";
    }
  };

  if (isCollapsed) {
    return (
      <div
        style={{
          padding: "0.5rem 0.75rem",
          backgroundColor: "var(--novel-mfe-bg-muted, var(--muted, #252525))",
          borderTop: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: "0.75rem",
            color: getStatusColor(),
          }}
        >
          {getStatusText()}
        </span>
        <button
          type="button"
          onClick={onCollapse}
          style={{
            fontSize: "0.75rem",
            color: "var(--novel-mfe-text-muted, #666)",
            background: "none",
            border: "none",
            cursor: "pointer",
          }}
        >
          ▲ Expand
        </button>
      </div>
    );
  }

  return (
    <div
      className="novel-mfe-preview"
      style={{
        display: "flex",
        flexDirection: "column",
        borderTop: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
        height: "300px",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.25rem 0.75rem",
          backgroundColor: "var(--novel-mfe-bg-muted, var(--muted, #252525))",
          borderBottom: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 500,
              color: "var(--novel-mfe-text-secondary, #888)",
            }}
          >
            Preview
          </span>
          <span
            style={{
              fontSize: "0.75rem",
              color: getStatusColor(),
            }}
          >
            {getStatusText()}
          </span>
          {state.previewUrl && (
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--novel-mfe-text-muted, #666)",
              }}
            >
              {state.previewUrl}
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          {state.status !== "idle" && (
            <button
              type="button"
              onClick={onStop}
              style={{
                fontSize: "0.75rem",
                padding: "0.125rem 0.5rem",
                borderRadius: "0.25rem",
                backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
                border: "1px solid var(--novel-mfe-border-default, var(--border, #444))",
                color: "var(--novel-mfe-text-error, #ef4444)",
                cursor: "pointer",
              }}
            >
              Stop
            </button>
          )}
          <button
            type="button"
            onClick={onCollapse}
            style={{
              fontSize: "0.75rem",
              color: "var(--novel-mfe-text-muted, #666)",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            ▼
          </button>
        </div>
      </div>

      {/* Runtime errors */}
      {iframeErrors.length > 0 && (
        <div
          style={{
            padding: "0.5rem 0.75rem",
            overflowY: "auto",
            maxHeight: "6rem",
            backgroundColor: "var(--novel-mfe-bg-error, #fef2f2)",
            borderBottom: "1px solid var(--novel-mfe-border-error, #fecaca)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "0.25rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 500,
                color: "var(--novel-mfe-text-error, #dc2626)",
              }}
            >
              Runtime Errors ({iframeErrors.length})
            </span>
            <button
              type="button"
              onClick={() => setIframeErrors([])}
              style={{
                fontSize: "0.75rem",
                color: "var(--novel-mfe-text-error, #dc2626)",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          </div>
          {iframeErrors.map((error, index) => (
            <div
              key={`${error}-${index}`}
              style={{
                fontSize: "0.75rem",
                fontFamily: "monospace",
                padding: "0.25rem 0",
                color: "var(--novel-mfe-text-error, #dc2626)",
              }}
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
          style={{
            flex: 1,
            width: "100%",
            border: "none",
            backgroundColor: "white",
          }}
        />
      ) : (
        <div
          style={{
            flex: 1,
            padding: "0.75rem",
            overflowY: "auto",
            backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
            fontFamily: "monospace",
            fontSize: "0.75rem",
            color: "var(--novel-mfe-text-secondary, #888)",
          }}
        >
          {state.error ? (
            <div style={{ color: "var(--novel-mfe-text-error, #ef4444)" }}>
              {state.error}
            </div>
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

"use client";

import { useState, useCallback } from "react";
import type { ProjectFiles } from "../types";
import { sortFiles, getFileIcon } from "../utils";
import { getLanguageFromExtension } from "../templates";

interface FileExplorerProps {
  files: ProjectFiles;
  activeFile: string;
  openTabs: string[];
  onFileClick: (fileName: string) => void;
  onAddFile: (fileName: string, content: string, language: string) => void;
  onDeleteFile: (fileName: string) => void;
  editable?: boolean;
}

export function FileExplorer({
  files,
  activeFile,
  openTabs,
  onFileClick,
  onAddFile,
  onDeleteFile,
  editable = true,
}: FileExplorerProps) {
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  const handleAddFile = useCallback(() => {
    if (!newFileName.trim()) return;

    const extension = newFileName.split(".").pop() || "";
    const language = getLanguageFromExtension(extension);

    onAddFile(newFileName, "", language);
    setNewFileName("");
    setShowNewFileInput(false);
  }, [newFileName, onAddFile]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleAddFile();
      } else if (e.key === "Escape") {
        setShowNewFileInput(false);
        setNewFileName("");
      }
    },
    [handleAddFile]
  );

  const sortedFiles = sortFiles(Object.keys(files));

  return (
    <div
      className="novel-mfe-file-explorer"
      style={{
        width: "12rem",
        flexShrink: 0,
        overflowY: "auto",
        backgroundColor: "var(--novel-mfe-bg-muted, var(--muted, #1e1e1e))",
        borderRight: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "0.5rem",
          borderBottom: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 500,
              color: "var(--novel-mfe-text-secondary, var(--muted-foreground, #888))",
            }}
          >
            Files
          </span>
          {editable && (
            <button
              type="button"
              onClick={() => setShowNewFileInput(true)}
              style={{
                fontSize: "0.75rem",
                color: "var(--novel-mfe-text-accent, var(--primary, #6366f1))",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 0,
              }}
            >
              + New
            </button>
          )}
        </div>

        {/* New file input */}
        {showNewFileInput && (
          <div style={{ marginTop: "0.5rem" }}>
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="filename.js"
              autoFocus
              style={{
                width: "100%",
                fontSize: "0.75rem",
                padding: "0.25rem 0.5rem",
                borderRadius: "0.25rem",
                backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
                border: "1px solid var(--novel-mfe-border-default, var(--border, #444))",
                color: "var(--novel-mfe-text-primary, var(--foreground, #fff))",
                outline: "none",
              }}
            />
          </div>
        )}
      </div>

      {/* File list */}
      <div style={{ padding: "0.25rem" }}>
        {sortedFiles.map((fileName) => {
          const isActive = fileName === activeFile;
          const isOpen = openTabs.includes(fileName);

          return (
            <div
              key={fileName}
              onClick={() => onFileClick(fileName)}
              onKeyDown={(e) => e.key === "Enter" && onFileClick(fileName)}
              role="button"
              tabIndex={0}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.25rem 0.5rem",
                fontSize: "0.75rem",
                borderRadius: "0.25rem",
                cursor: "pointer",
                backgroundColor: isActive
                  ? "var(--novel-mfe-bg-accent, var(--accent, #2a2d5a))"
                  : "transparent",
                color: isActive
                  ? "var(--novel-mfe-text-accent, var(--primary, #8b8cf8))"
                  : "var(--novel-mfe-text-secondary, var(--muted-foreground, #888))",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.25rem",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {/* Open indicator */}
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    borderRadius: "50%",
                    backgroundColor: isOpen
                      ? "var(--novel-mfe-text-success, #22c55e)"
                      : "var(--novel-mfe-text-muted, #444)",
                    flexShrink: 0,
                  }}
                />
                {/* File icon */}
                <span style={{ flexShrink: 0 }}>{getFileIcon(fileName)}</span>
                {/* File name */}
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {fileName}
                </span>
              </div>

              {/* Delete button */}
              {editable && Object.keys(files).length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFile(fileName);
                  }}
                  style={{
                    marginLeft: "0.25rem",
                    opacity: 0,
                    color: "var(--novel-mfe-text-error, #ef4444)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                    fontSize: "0.875rem",
                  }}
                  className="novel-mfe-delete-btn"
                  title="Delete file"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* CSS for hover effect on delete button */}
      <style>{`
        .novel-mfe-file-explorer > div:last-child > div:hover .novel-mfe-delete-btn {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}

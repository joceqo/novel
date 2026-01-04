"use client";

import { useState, useCallback, useEffect, type ComponentType } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import type {
  ProjectFiles,
  TemplateType,
  MultiFileEditorOptions,
  EditorComponentProps,
} from "../types";
import { TEMPLATES, getLanguageFromExtension, getDefaultContent } from "../templates";
import { isFrontendProject } from "../utils";
import { useDarkMode, useExecution } from "../hooks";
import { Toolbar } from "./Toolbar";
import { FileExplorer } from "./FileExplorer";
import { FileTabs } from "./FileTabs";
import { Preview } from "./Preview";
import { CodeMirrorEditor } from "./CodeMirrorEditor";

interface EditorViewProps extends NodeViewProps {
  options: MultiFileEditorOptions;
}

export function EditorView({
  node,
  updateAttributes,
  selected,
  editor,
  options,
}: EditorViewProps) {
  const isDarkMode = useDarkMode();

  // Parse stored files from node attributes
  const [files, setFiles] = useState<ProjectFiles>(() => {
    try {
      const savedFiles = node.attrs.files;
      if (savedFiles && typeof savedFiles === "string") {
        const parsed = JSON.parse(savedFiles);
        if (Object.keys(parsed).length > 0) return parsed;
      }
    } catch {
      // Ignore parse errors
    }
    return TEMPLATES[options.defaultTemplate];
  });

  const [template, setTemplate] = useState<TemplateType>(
    () => node.attrs.template || options.defaultTemplate
  );

  const [activeFile, setActiveFile] = useState<string>(() => {
    return node.attrs.activeFile || Object.keys(files)[0] || "";
  });

  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    try {
      const savedTabs = node.attrs.openTabs;
      if (savedTabs && typeof savedTabs === "string") {
        return JSON.parse(savedTabs);
      }
    } catch {
      // Ignore parse errors
    }
    const fileKeys = Object.keys(files);
    return fileKeys.slice(0, Math.min(3, fileKeys.length));
  });

  const [isEditing, setIsEditing] = useState(false);
  const [userExitedEditing, setUserExitedEditing] = useState(false);
  const [showFileExplorer, setShowFileExplorer] = useState(options.showFileExplorer);
  const [showOutput, setShowOutput] = useState(false);
  const [outputCollapsed, setOutputCollapsed] = useState(false);

  // Execution hook
  const { state: executionState, run, stop, isRunning } = useExecution({
    onExecute: options.onExecute,
    onStop: options.onStop,
  });

  // Get editor component (custom or default CodeMirror)
  const EditorComponent: ComponentType<EditorComponentProps> =
    options.editorComponent || CodeMirrorEditor;

  // Check if we can run
  const canRun = isFrontendProject(files) || !!options.onExecute;

  // Handle content change
  const handleContentChange = useCallback(
    (newContent: string) => {
      const currentFile = files[activeFile];
      if (!currentFile) return;

      const updatedFiles: ProjectFiles = {
        ...files,
        [activeFile]: {
          content: newContent,
          language: currentFile.language,
        },
      };

      setFiles(updatedFiles);
      updateAttributes({
        files: JSON.stringify(updatedFiles),
      });
    },
    [files, activeFile, updateAttributes]
  );

  // Handle tab click
  const handleTabClick = useCallback(
    (fileName: string) => {
      setActiveFile(fileName);
      updateAttributes({ activeFile: fileName });
    },
    [updateAttributes]
  );

  // Handle tab close
  const handleTabClose = useCallback(
    (fileName: string) => {
      if (openTabs.length <= 1) return;

      const updatedTabs = openTabs.filter((tab) => tab !== fileName);
      setOpenTabs(updatedTabs);
      updateAttributes({ openTabs: JSON.stringify(updatedTabs) });

      if (fileName === activeFile) {
        const currentIndex = openTabs.indexOf(fileName);
        const newActive =
          openTabs[currentIndex + 1] ||
          openTabs[currentIndex - 1] ||
          updatedTabs[0] ||
          "";
        setActiveFile(newActive);
        updateAttributes({ activeFile: newActive });
      }
    },
    [openTabs, activeFile, updateAttributes]
  );

  // Handle file click in explorer
  const handleFileClick = useCallback(
    (fileName: string) => {
      if (!openTabs.includes(fileName)) {
        const updatedTabs = [...openTabs, fileName];
        setOpenTabs(updatedTabs);
        updateAttributes({ openTabs: JSON.stringify(updatedTabs) });
      }
      setActiveFile(fileName);
      updateAttributes({ activeFile: fileName });
    },
    [openTabs, updateAttributes]
  );

  // Handle add file
  const handleAddFile = useCallback(
    (fileName: string, content: string, language: string) => {
      const updatedFiles: ProjectFiles = {
        ...files,
        [fileName]: {
          content: content || getDefaultContent(language),
          language,
        },
      };

      const updatedTabs = [...openTabs, fileName];
      setOpenTabs(updatedTabs);
      setFiles(updatedFiles);
      setActiveFile(fileName);
      updateAttributes({
        files: JSON.stringify(updatedFiles),
        activeFile: fileName,
        openTabs: JSON.stringify(updatedTabs),
      });
    },
    [files, openTabs, updateAttributes]
  );

  // Handle delete file
  const handleDeleteFile = useCallback(
    (fileName: string) => {
      const fileNames = Object.keys(files);
      if (fileNames.length <= 1) return;

      const updatedFiles = { ...files };
      delete updatedFiles[fileName];

      const updatedTabs = openTabs.filter((tab) => tab !== fileName);
      setOpenTabs(updatedTabs);

      let newActive = activeFile;
      if (fileName === activeFile) {
        const currentIndex = fileNames.indexOf(fileName);
        const remaining = Object.keys(updatedFiles);
        newActive =
          remaining[Math.min(currentIndex, remaining.length - 1)] ||
          remaining[0] ||
          "";
      }

      setFiles(updatedFiles);
      setActiveFile(newActive);
      updateAttributes({
        files: JSON.stringify(updatedFiles),
        activeFile: newActive,
        openTabs: JSON.stringify(updatedTabs),
      });
    },
    [files, openTabs, activeFile, updateAttributes]
  );

  // Handle template change
  const handleTemplateChange = useCallback(
    (newTemplate: TemplateType) => {
      const templateFiles = TEMPLATES[newTemplate];
      const fileKeys = Object.keys(templateFiles);
      const firstFile = fileKeys[0] || "";
      const initialTabs = fileKeys.slice(0, Math.min(3, fileKeys.length));

      setTemplate(newTemplate);
      setFiles(templateFiles);
      setOpenTabs(initialTabs);
      setActiveFile(firstFile);
      updateAttributes({
        files: JSON.stringify(templateFiles),
        activeFile: firstFile,
        template: newTemplate,
        openTabs: JSON.stringify(initialTabs),
      });
    },
    [updateAttributes]
  );

  // Handle run
  const handleRun = useCallback(() => {
    setShowOutput(true);
    setOutputCollapsed(false);
    run(files);
  }, [files, run]);

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "Escape") {
        setUserExitedEditing(true);
        setIsEditing(false);
        event.preventDefault();
      }
    },
    []
  );

  // Auto-enter edit mode when selected
  useEffect(() => {
    if (selected && !isEditing && !userExitedEditing) {
      setIsEditing(true);
    }
    if (!selected && userExitedEditing) {
      setUserExitedEditing(false);
    }
  }, [selected, isEditing, userExitedEditing]);

  // Edit mode (expanded)
  if (isEditing) {
    return (
      <NodeViewWrapper className="novel-multi-file-editor-wrapper">
        <div
          className="novel-mfe-container"
          onKeyDown={handleKeyDown}
          style={{
            display: "flex",
            flexDirection: "column",
            borderRadius: "0.5rem",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
            width: "100%",
            minHeight: "500px",
            overflow: "hidden",
            backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
            border: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
          }}
        >
          {/* Toolbar */}
          <Toolbar
            template={template}
            onTemplateChange={handleTemplateChange}
            canRun={canRun}
            isRunning={isRunning}
            onRun={handleRun}
            onStop={stop}
            showFileExplorer={showFileExplorer}
            onToggleFileExplorer={() => setShowFileExplorer((v) => !v)}
            showTemplateSelector={options.showTemplateSelector}
            showRunButton={options.showRunButton}
          />

          <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
            {/* File Explorer */}
            {showFileExplorer && (
              <FileExplorer
                files={files}
                activeFile={activeFile}
                openTabs={openTabs}
                onFileClick={handleFileClick}
                onAddFile={handleAddFile}
                onDeleteFile={handleDeleteFile}
                editable={editor.isEditable}
              />
            )}

            {/* Editor Area */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                overflow: "hidden",
              }}
            >
              {/* Tabs */}
              {options.showTabs && (
                <FileTabs
                  openTabs={openTabs}
                  activeFile={activeFile}
                  onTabClick={handleTabClick}
                  onTabClose={handleTabClose}
                />
              )}

              {/* Code Editor */}
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  height: showOutput ? "60%" : "100%",
                }}
              >
                <EditorComponent
                  value={files[activeFile]?.content || ""}
                  language={files[activeFile]?.language || "plaintext"}
                  onChange={handleContentChange}
                  editable={editor.isEditable}
                  isDarkMode={isDarkMode}
                />
              </div>

              {/* Preview/Output */}
              {showOutput && (
                <Preview
                  state={executionState}
                  onStop={stop}
                  onCollapse={() => setOutputCollapsed((v) => !v)}
                  isCollapsed={outputCollapsed}
                />
              )}
            </div>
          </div>
        </div>
      </NodeViewWrapper>
    );
  }

  // Display mode (collapsed)
  const fileCount = Object.keys(files).length;
  const activeFileName = activeFile || Object.keys(files)[0] || "";
  const preview =
    files[activeFileName]?.content?.split("\n")[0]?.substring(0, 50) ||
    "Click to edit...";

  return (
    <NodeViewWrapper className="novel-multi-file-editor-wrapper">
      <div
        className="novel-mfe-collapsed"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          padding: "0.5rem 0.75rem",
          fontSize: "0.875rem",
          fontFamily: "monospace",
          borderRadius: "0.5rem",
          cursor: "pointer",
          backgroundColor: "var(--novel-mfe-bg-muted, var(--muted, #252525))",
          border: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
          boxShadow: selected
            ? "0 0 0 2px var(--novel-mfe-text-accent, var(--primary, #6366f1))"
            : "none",
          transition: "box-shadow 0.2s",
        }}
        onClick={() => setIsEditing(true)}
        onKeyDown={(e) => e.key === "Enter" && setIsEditing(true)}
        role="button"
        tabIndex={0}
        title="Click to edit multi-file project"
      >
        <span
          style={{
            fontSize: "0.75rem",
            color: "var(--novel-mfe-text-accent, var(--primary, #6366f1))",
          }}
        >
          📁
        </span>
        <span
          style={{
            fontSize: "0.75rem",
            color: "var(--novel-mfe-text-muted, var(--muted-foreground, #666))",
          }}
        >
          {fileCount} file{fileCount !== 1 ? "s" : ""}
        </span>
        <span
          style={{
            maxWidth: "200px",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: "var(--novel-mfe-text-primary, var(--foreground, #fff))",
          }}
        >
          {activeFileName}: {preview}...
        </span>
      </div>
    </NodeViewWrapper>
  );
}

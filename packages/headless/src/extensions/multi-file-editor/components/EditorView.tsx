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

  // Locked tabs are "permanent", unlocked tabs are "preview" and get replaced
  const [lockedTabs, setLockedTabs] = useState<Set<string>>(() => {
    // Initially, no tabs are locked (all are preview)
    return new Set();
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

  // Handle content change - also locks the tab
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

      // Auto-lock tab when editing
      if (!lockedTabs.has(activeFile)) {
        setLockedTabs((prev) => new Set([...prev, activeFile]));
      }
    },
    [files, activeFile, lockedTabs, updateAttributes]
  );

  // Handle tab click - just switch to the tab
  const handleTabClick = useCallback(
    (fileName: string) => {
      setActiveFile(fileName);
      updateAttributes({ activeFile: fileName });
    },
    [updateAttributes]
  );

  // Handle tab double click - lock the tab
  const handleTabDoubleClick = useCallback(
    (fileName: string) => {
      setLockedTabs((prev) => new Set([...prev, fileName]));
    },
    []
  );

  // Handle tab close
  const handleTabClose = useCallback(
    (fileName: string) => {
      if (openTabs.length <= 1) return;

      const updatedTabs = openTabs.filter((tab) => tab !== fileName);
      setOpenTabs(updatedTabs);
      updateAttributes({ openTabs: JSON.stringify(updatedTabs) });

      // Remove from locked tabs
      setLockedTabs((prev) => {
        const next = new Set(prev);
        next.delete(fileName);
        return next;
      });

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

  // Handle file click in explorer - preview behavior
  const handleFileClick = useCallback(
    (fileName: string) => {
      // If file is already open, just switch to it
      if (openTabs.includes(fileName)) {
        setActiveFile(fileName);
        updateAttributes({ activeFile: fileName });
        return;
      }

      // Find the current preview tab (unlocked tab that's not active)
      // If current active tab is unlocked, replace it
      let updatedTabs = [...openTabs];

      if (!lockedTabs.has(activeFile) && openTabs.includes(activeFile)) {
        // Replace the unlocked active tab with the new file
        const idx = updatedTabs.indexOf(activeFile);
        updatedTabs[idx] = fileName;
        // Remove old file from locked tabs (in case it was there)
        setLockedTabs((prev) => {
          const next = new Set(prev);
          next.delete(activeFile);
          return next;
        });
      } else {
        // Add new tab
        updatedTabs = [...openTabs, fileName];
      }

      setOpenTabs(updatedTabs);
      setActiveFile(fileName);
      updateAttributes({
        activeFile: fileName,
        openTabs: JSON.stringify(updatedTabs),
      });
    },
    [openTabs, activeFile, lockedTabs, updateAttributes]
  );

  // Handle file double click in explorer - open and lock
  const handleFileDoubleClick = useCallback(
    (fileName: string) => {
      handleFileClick(fileName);
      setLockedTabs((prev) => new Set([...prev, fileName]));
    },
    [handleFileClick]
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

  // Handle rename file
  const handleRenameFile = useCallback(
    (oldName: string, newName: string) => {
      if (!files[oldName] || files[newName]) return; // Can't rename if doesn't exist or new name exists

      const fileContent = files[oldName];
      const updatedFiles: ProjectFiles = {};

      // Rebuild files object with new name in same position
      for (const key of Object.keys(files)) {
        const file = files[key];
        if (!file) continue;
        if (key === oldName) {
          updatedFiles[newName] = fileContent;
        } else {
          updatedFiles[key] = file;
        }
      }

      // Update tabs
      const updatedTabs = openTabs.map((tab) => (tab === oldName ? newName : tab));

      // Update locked tabs
      setLockedTabs((prev) => {
        const next = new Set<string>();
        for (const tab of prev) {
          next.add(tab === oldName ? newName : tab);
        }
        return next;
      });

      // Update active file if needed
      const newActive = activeFile === oldName ? newName : activeFile;

      setFiles(updatedFiles);
      setOpenTabs(updatedTabs);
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
          className="novel-mfe flex flex-col rounded-lg shadow-md w-full min-h-[500px] overflow-hidden"
          onKeyDown={handleKeyDown}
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

          <div className="novel-mfe-content flex flex-1 overflow-hidden">
            {/* File Explorer */}
            {showFileExplorer && (
              <FileExplorer
                files={files}
                activeFile={activeFile}
                openTabs={openTabs}
                onFileClick={handleFileClick}
                onFileDoubleClick={handleFileDoubleClick}
                onAddFile={handleAddFile}
                onRenameFile={handleRenameFile}
                onDeleteFile={handleDeleteFile}
                editable={editor.isEditable}
              />
            )}

            {/* Editor + Preview Area */}
            <div className="novel-mfe-editor-preview flex flex-1 min-w-0 overflow-hidden">
              {/* Editor Section */}
              <div className="novel-mfe-editor-section flex flex-col flex-1 min-w-0 overflow-hidden">
                {/* Tabs */}
                {options.showTabs && (
                  <FileTabs
                    openTabs={openTabs}
                    activeFile={activeFile}
                    lockedTabs={lockedTabs}
                    onTabClick={handleTabClick}
                    onTabDoubleClick={handleTabDoubleClick}
                    onTabClose={handleTabClose}
                  />
                )}

                {/* Code Editor */}
                <div
                  className="novel-mfe-editor flex-1 min-h-0 overflow-hidden"
                  style={{ height: showOutput ? "60%" : "100%" }}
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
        className="novel-mfe-collapsed flex items-center gap-2 px-3 py-2 text-sm rounded-lg cursor-pointer"
        data-selected={selected}
        onClick={() => setIsEditing(true)}
        onKeyDown={(e) => e.key === "Enter" && setIsEditing(true)}
        role="button"
        tabIndex={0}
        title="Click to edit multi-file project"
      >
        <span className="novel-mfe-collapsed-icon text-xs">📁</span>
        <span className="novel-mfe-collapsed-count text-xs">
          {fileCount} file{fileCount !== 1 ? "s" : ""}
        </span>
        <span className="novel-mfe-collapsed-preview max-w-[200px] truncate">
          {activeFileName}: {preview}...
        </span>
      </div>
    </NodeViewWrapper>
  );
}

import type { Meta, StoryObj } from "@storybook/react";
import { useState, useCallback } from "react";
import { Panel, Group, Separator } from "react-resizable-panels";
import type {
  ProjectFiles,
  TemplateType,
  ExecutionState,
} from "../../../packages/headless/src/extensions/multi-file-editor/types";
import { TEMPLATES } from "../../../packages/headless/src/extensions/multi-file-editor/templates";
import { Toolbar } from "../../../packages/headless/src/extensions/multi-file-editor/components/Toolbar";
import { FileExplorer } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileExplorer";
import { FileTabs } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileTabs";
import { CodeMirrorEditor } from "../../../packages/headless/src/extensions/multi-file-editor/components/CodeMirrorEditor";
import { Preview } from "../../../packages/headless/src/extensions/multi-file-editor/components/Preview";

/**
 * Standalone editor wrapper for Storybook - no TipTap dependency
 */
function StandaloneEditor({
  initialTemplate = "react",
  showToolbar = true,
  showFileExplorer: initialShowFileExplorer = true,
  showPreview = true,
  showRunButton = true,
  showTemplateSelector = true,
}: {
  initialTemplate?: TemplateType;
  showToolbar?: boolean;
  showFileExplorer?: boolean;
  showPreview?: boolean;
  showRunButton?: boolean;
  showTemplateSelector?: boolean;
}) {
  const [template, setTemplate] = useState<TemplateType>(initialTemplate);
  const [files, setFiles] = useState<ProjectFiles>(TEMPLATES[initialTemplate]);
  const [activeFile, setActiveFile] = useState(Object.keys(TEMPLATES[initialTemplate])[0]);
  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    const fileKeys = Object.keys(TEMPLATES[initialTemplate]);
    return fileKeys.slice(0, 3);
  });
  const [showFileExplorer, setShowFileExplorer] = useState(initialShowFileExplorer);
  const [fileExplorerCollapsed, setFileExplorerCollapsed] = useState(false);
  const [lockedTabs, setLockedTabs] = useState<Set<string>>(() => new Set());
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [executionState, setExecutionState] = useState<ExecutionState>({
    status: "idle",
    previewUrl: null,
    logs: [],
    error: null,
  });

  const handleTemplateChange = useCallback((newTemplate: TemplateType) => {
    const newFiles = TEMPLATES[newTemplate];
    const newTabs = Object.keys(newFiles).slice(0, 3);
    setTemplate(newTemplate);
    setFiles(newFiles);
    const firstFile = Object.keys(newFiles)[0];
    setActiveFile(firstFile);
    setOpenTabs(newTabs);
    setLockedTabs(new Set(newTabs));
    setExecutionState({ status: "idle", previewUrl: null, logs: [], error: null });
  }, []);

  // Handle file click - preview behavior (replace unlocked tab)
  const handleFileClick = useCallback((path: string) => {
    // If file is already open, just switch to it
    if (openTabs.includes(path)) {
      setActiveFile(path);
      return;
    }

    // If current active tab is unlocked (preview), replace it
    if (!lockedTabs.has(activeFile) && openTabs.includes(activeFile)) {
      const idx = openTabs.indexOf(activeFile);
      const newTabs = [...openTabs];
      newTabs[idx] = path;
      setOpenTabs(newTabs);
      setActiveFile(path);
      // Remove old file from locked tabs
      setLockedTabs((prev) => {
        const next = new Set(prev);
        next.delete(activeFile);
        return next;
      });
    } else {
      // Add new tab (unlocked/preview)
      setOpenTabs((prev) => [...prev, path]);
      setActiveFile(path);
    }
  }, [openTabs, activeFile, lockedTabs]);

  // Handle file double click - open and lock
  const handleFileDoubleClick = useCallback((path: string) => {
    // If file is already open, just lock it
    if (openTabs.includes(path)) {
      setActiveFile(path);
      setLockedTabs((prev) => new Set([...prev, path]));
      return;
    }

    // If current active tab is unlocked, replace and lock
    if (!lockedTabs.has(activeFile) && openTabs.includes(activeFile)) {
      const idx = openTabs.indexOf(activeFile);
      const newTabs = [...openTabs];
      newTabs[idx] = path;
      setOpenTabs(newTabs);
      setActiveFile(path);
      setLockedTabs((prev) => {
        const next = new Set(prev);
        next.delete(activeFile);
        next.add(path);
        return next;
      });
    } else {
      // Add new tab and lock it
      setOpenTabs((prev) => [...prev, path]);
      setActiveFile(path);
      setLockedTabs((prev) => new Set([...prev, path]));
    }
  }, [openTabs, activeFile, lockedTabs]);

  const handleTabDoubleClick = useCallback((path: string) => {
    setLockedTabs((prev) => new Set([...prev, path]));
  }, []);

  const handleTabClose = useCallback((path: string) => {
    setOpenTabs((prev) => {
      const newTabs = prev.filter((t) => t !== path);
      if (path === activeFile && newTabs.length > 0) {
        setActiveFile(newTabs[newTabs.length - 1]);
      }
      return newTabs;
    });
    setLockedTabs((prev) => {
      const next = new Set(prev);
      next.delete(path);
      return next;
    });
  }, [activeFile]);

  const handleAddFile = useCallback((fileName: string, content: string, language: string) => {
    setFiles((prev) => ({
      ...prev,
      [fileName]: { content, language },
    }));
    setActiveFile(fileName);
    setOpenTabs((prev) => [...prev, fileName]);
  }, []);

  const handleDeleteFile = useCallback((path: string) => {
    setFiles((prev) => {
      const { [path]: _, ...rest } = prev;
      return rest;
    });
    setOpenTabs((prev) => prev.filter((t) => t !== path));
    if (activeFile === path) {
      const remaining = Object.keys(files).filter((f) => f !== path);
      setActiveFile(remaining[0] || "");
    }
  }, [activeFile, files]);

  const handleRenameFile = useCallback((oldName: string, newName: string) => {
    setFiles((prev) => {
      if (!prev[oldName] || prev[newName]) return prev;
      const updatedFiles: ProjectFiles = {};
      for (const key of Object.keys(prev)) {
        if (key === oldName) {
          updatedFiles[newName] = prev[oldName];
        } else {
          updatedFiles[key] = prev[key];
        }
      }
      return updatedFiles;
    });
    setOpenTabs((prev) => prev.map((t) => (t === oldName ? newName : t)));
    setLockedTabs((prev) => {
      const next = new Set<string>();
      for (const tab of prev) {
        next.add(tab === oldName ? newName : tab);
      }
      return next;
    });
    if (activeFile === oldName) {
      setActiveFile(newName);
    }
  }, [activeFile]);

  const handleContentChange = useCallback((content: string) => {
    setFiles((prev) => ({
      ...prev,
      [activeFile]: { ...prev[activeFile], content },
    }));
  }, [activeFile]);

  const handleRun = useCallback(() => {
    setExecutionState({ status: "starting", previewUrl: null, logs: ["Starting..."], error: null });
    // Simulated - in real use, WebContainer would provide this
    console.log("Run clicked - WebContainer would execute here");
  }, []);

  const handleStop = useCallback(() => {
    setExecutionState({ status: "idle", previewUrl: null, logs: [], error: null });
  }, []);

  const currentFile = files[activeFile];

  return (
    <div className="novel-mfe flex flex-col h-full min-h-0">
      {showToolbar && (
        <Toolbar
          template={template}
          onTemplateChange={handleTemplateChange}
          canRun={showRunButton}
          isRunning={executionState.status !== "idle" && executionState.status !== "error"}
          onRun={handleRun}
          onStop={handleStop}
          showFileExplorer={showFileExplorer}
          onToggleFileExplorer={() => setShowFileExplorer((v) => !v)}
          showTemplateSelector={showTemplateSelector}
          showRunButton={showRunButton}
        />
      )}

      <Group orientation="horizontal" className="novel-mfe-content flex-1 overflow-hidden min-h-0">
        {showFileExplorer && (
          <>
            <div style={{ minWidth: fileExplorerCollapsed ? undefined : "min-content", height: "100%", backgroundColor: "var(--mfe-bg-secondary)" }}>
              <Panel
                key={fileExplorerCollapsed ? "collapsed" : "expanded"}
                defaultSize={fileExplorerCollapsed ? 3 : 20}
                minSize={fileExplorerCollapsed ? 3 : 10}
                maxSize={40}
                className="overflow-hidden"
              >
                {fileExplorerCollapsed ? (
                  <div className="h-full flex items-start p-0" style={{
                    backgroundColor: "var(--mfe-bg-secondary)",
                    borderRight: "1px solid var(--mfe-border)",

                  }}>
                    <button
                      onClick={() => setFileExplorerCollapsed(false)}
                      className="w-full flex items-center justify-center p-2 hover:bg-[var(--mfe-bg-hover)]"
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--mfe-text-secondary)",
                        cursor: "pointer",
                      }}
                      title="Show File Explorer"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2Z" />
                        <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2Z" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col h-full">
                    <div className="flex items-center justify-between px-2 py-2" style={{
                      backgroundColor: "var(--mfe-bg-secondary)",
                      borderBottom: "1px solid var(--mfe-border)",
                    }}>
                      <span style={{ fontSize: "11px", fontWeight: 500, color: "var(--mfe-text-secondary)", textTransform: "uppercase" }}>
                        Explorer
                      </span>
                      <button
                        onClick={() => setFileExplorerCollapsed(true)}
                        className="p-1 flex items-center hover:bg-[var(--mfe-bg-hover)]"
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--mfe-text-secondary)",
                          cursor: "pointer",
                        }}
                        title="Collapse File Explorer"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                      </button>
                    </div>
                    <FileExplorer
                      files={files}
                      activeFile={activeFile}
                      openTabs={openTabs}
                      onFileClick={handleFileClick}
                      onFileDoubleClick={handleFileDoubleClick}
                      onAddFile={handleAddFile}
                      onRenameFile={handleRenameFile}
                      onDeleteFile={handleDeleteFile}
                      editable={true}
                    />
                  </div>
                )}
              </Panel>
            </div>
            <Separator
              className="w-[1px] cursor-col-resize"
              style={{ backgroundColor: "var(--mfe-bg-secondary)" }}
            />
          </>
        )}

        <Panel
          defaultSize={showFileExplorer ? (showPreview ? 50 : 80) : (showPreview ? 70 : 100)}
          minSize={30}
          className="novel-mfe-editor-section flex flex-col min-w-0 min-h-0 overflow-hidden"
        >
          <FileTabs
            openTabs={openTabs}
            activeFile={activeFile}
            lockedTabs={lockedTabs}
            onTabClick={setActiveFile}
            onTabDoubleClick={handleTabDoubleClick}
            onTabClose={handleTabClose}
          />

          <div className="novel-mfe-editor flex-1 min-h-0 overflow-hidden">
            {currentFile && (
              <CodeMirrorEditor
                value={currentFile.content}
                language={currentFile.language}
                onChange={handleContentChange}
                editable={true}
                isDarkMode={true}
              />
            )}
          </div>
        </Panel>

        {showPreview && (
          <>
            <Separator
              className="w-[1px] cursor-col-resize"
              style={{ backgroundColor: "var(--mfe-bg-secondary)" }}
            />
            <Panel
              defaultSize={30}
              minSize={15}
              className="novel-mfe-preview-panel flex flex-col overflow-hidden"
            >
              <Preview
                state={executionState}
                onStop={handleStop}
                onCollapse={() => setIsCollapsed((v) => !v)}
                isCollapsed={isCollapsed}
              />
            </Panel>
          </>
        )}
      </Group>
    </div>
  );
}

const meta: Meta<typeof StandaloneEditor> = {
  title: "Extensions/MultiFileEditor",
  component: StandaloneEditor,
  parameters: {
    layout: "fullscreen",
  },
  argTypes: {
    initialTemplate: {
      control: "select",
      options: ["react", "vanilla", "typescript", "empty"],
    },
    showToolbar: { control: "boolean" },
    showFileExplorer: { control: "boolean" },
    showPreview: { control: "boolean" },
    showRunButton: { control: "boolean" },
    showTemplateSelector: { control: "boolean" },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    initialTemplate: "react",
    showToolbar: true,
    showFileExplorer: true,
    showPreview: true,
    showRunButton: true,
    showTemplateSelector: true,
  },
};

export const ReactTemplate: Story = {
  args: {
    initialTemplate: "react",
    showTemplateSelector: false,
  },
};

export const VanillaJS: Story = {
  args: {
    initialTemplate: "vanilla",
    showTemplateSelector: false,
  },
};

export const TypeScript: Story = {
  args: {
    initialTemplate: "typescript",
    showTemplateSelector: false,
  },
};

export const EditorOnly: Story = {
  args: {
    initialTemplate: "react",
    showToolbar: true,
    showFileExplorer: false,
    showPreview: false,
    showRunButton: false,
    showTemplateSelector: false,
  },
};

export const FullEditor: Story = {
  args: {
    initialTemplate: "react",
    showToolbar: true,
    showFileExplorer: true,
    showPreview: true,
    showRunButton: true,
    showTemplateSelector: true,
  },
};

export const PreviewOnly: Story = {
  args: {
    initialTemplate: "react",
    showToolbar: false,
    showFileExplorer: false,
    showPreview: true,
    showRunButton: false,
    showTemplateSelector: false,
  },
};

export const WithFileExplorer: Story = {
  args: {
    initialTemplate: "react",
    showToolbar: true,
    showFileExplorer: true,
    showPreview: true,
    showRunButton: true,
    showTemplateSelector: false,
  },
};

export const MinimalToolbar: Story = {
  args: {
    initialTemplate: "vanilla",
    showToolbar: true,
    showFileExplorer: true,
    showPreview: true,
    showRunButton: false,
    showTemplateSelector: false,
  },
};

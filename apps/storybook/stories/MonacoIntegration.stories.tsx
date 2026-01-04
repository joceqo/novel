import type { Meta, StoryObj } from "@storybook/react";
import { useState, useCallback } from "react";
import Editor from "@monaco-editor/react";
import { Panel, Group, Separator } from "react-resizable-panels";
import type {
  ProjectFiles,
  TemplateType,
  ExecutionState,
  EditorComponentProps,
} from "../../../packages/headless/src/extensions/multi-file-editor/types";
import { TEMPLATES } from "../../../packages/headless/src/extensions/multi-file-editor/templates";
import { Toolbar } from "../../../packages/headless/src/extensions/multi-file-editor/components/Toolbar";
import { FileExplorer } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileExplorer";
import { FileTabs } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileTabs";
import { Preview } from "../../../packages/headless/src/extensions/multi-file-editor/components/Preview";

/**
 * Monaco Editor component that implements EditorComponentProps interface
 * This can be passed to MultiFileEditor as a custom editor component
 */
function MonacoEditorComponent({
  value,
  language,
  onChange,
  editable = true,
  isDarkMode = true,
}: EditorComponentProps) {
  const getMonacoLanguage = (lang: string): string => {
    const langMap: Record<string, string> = {
      js: "javascript",
      jsx: "javascript",
      ts: "typescript",
      tsx: "typescript",
      py: "python",
      rb: "ruby",
      rs: "rust",
      md: "markdown",
      yml: "yaml",
      sh: "shell",
      bash: "shell",
    };
    return langMap[lang] || lang;
  };

  return (
    <Editor
      height="100%"
      language={getMonacoLanguage(language)}
      value={value}
      onChange={(val) => onChange(val || "")}
      theme={isDarkMode ? "vs-dark" : "light"}
      options={{
        readOnly: !editable,
        minimap: { enabled: true },
        fontSize: 13,
        lineNumbers: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        wordWrap: "on",
        padding: { top: 8, bottom: 8 },
        bracketPairColorization: { enabled: true },
        guides: {
          bracketPairs: true,
          indentation: true,
        },
      }}
    />
  );
}

/**
 * Full multi-file editor using Monaco instead of CodeMirror
 * Demonstrates the editor component abstraction
 */
function MultiFileEditorWithMonaco({
  initialTemplate = "react",
}: {
  initialTemplate?: TemplateType;
}) {
  const [template, setTemplate] = useState<TemplateType>(initialTemplate);
  const [files, setFiles] = useState<ProjectFiles>(TEMPLATES[initialTemplate]);
  const [activeFile, setActiveFile] = useState(Object.keys(TEMPLATES[initialTemplate])[0]);
  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    const fileKeys = Object.keys(TEMPLATES[initialTemplate]);
    return fileKeys.slice(0, 3);
  });
  const [lockedTabs, setLockedTabs] = useState<Set<string>>(() => new Set(openTabs));
  const [showFileExplorer, setShowFileExplorer] = useState(true);
  const [fileExplorerCollapsed, setFileExplorerCollapsed] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [executionState, setExecutionState] = useState<ExecutionState>({
    status: "idle",
    previewUrl: null,
    logs: [],
    error: null,
  });

  const handleTemplateChange = useCallback((newTemplate: TemplateType) => {
    const newFiles = TEMPLATES[newTemplate];
    setTemplate(newTemplate);
    setFiles(newFiles);
    const firstFile = Object.keys(newFiles)[0];
    setActiveFile(firstFile);
    setOpenTabs(Object.keys(newFiles).slice(0, 3));
  }, []);

  const handleFileClick = useCallback((path: string) => {
    setActiveFile(path);
    if (!openTabs.includes(path)) {
      setOpenTabs((prev) => [...prev, path]);
    }
  }, [openTabs]);

  const handleFileDoubleClick = useCallback((path: string) => {
    handleFileClick(path);
    setLockedTabs((prev) => new Set([...prev, path]));
  }, [handleFileClick]);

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
  }, []);

  const handleStop = useCallback(() => {
    setExecutionState({ status: "idle", previewUrl: null, logs: [], error: null });
  }, []);

  const currentFile = files[activeFile];

  return (
    <div
      className="novel-mfe"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      <Toolbar
        template={template}
        onTemplateChange={handleTemplateChange}
        canRun={true}
        isRunning={executionState.status !== "idle" && executionState.status !== "error"}
        onRun={handleRun}
        onStop={handleStop}
        showFileExplorer={showFileExplorer}
        onToggleFileExplorer={() => setShowFileExplorer((v) => !v)}
        showTemplateSelector={true}
        showRunButton={true}
      />

      <Group orientation="horizontal" style={{ flex: 1, overflow: "hidden" }}>
        {showFileExplorer && (
          <>
            <div style={{ minWidth: fileExplorerCollapsed ? undefined : "min-content", height: "100%", backgroundColor: "var(--mfe-bg-secondary)" }}>
              <Panel
                key={fileExplorerCollapsed ? "collapsed" : "expanded"}
                defaultSize={fileExplorerCollapsed ? 3 : 20}
                minSize={fileExplorerCollapsed ? 3 : 10}
                maxSize={40}
                style={{ overflow: "hidden" }}
              >
                {fileExplorerCollapsed ? (
                  <div style={{
                    height: "100%",
                    backgroundColor: "var(--mfe-bg-secondary)",
                    borderRight: "1px solid var(--mfe-border)",
                    display: "flex",
                    alignItems: "flex-start",
                    padding: "8px 0",
                  }}>
                    <button
                      onClick={() => setFileExplorerCollapsed(false)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--mfe-text-secondary)",
                        cursor: "pointer",
                        padding: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "100%",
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
                  <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "8px",
                      backgroundColor: "var(--mfe-bg-secondary)",
                      borderBottom: "1px solid var(--mfe-border)",
                    }}>
                      <span style={{ fontSize: "11px", fontWeight: 500, color: "var(--mfe-text-secondary)", textTransform: "uppercase" }}>
                        Explorer
                      </span>
                      <button
                        onClick={() => setFileExplorerCollapsed(true)}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--mfe-text-secondary)",
                          cursor: "pointer",
                          padding: "4px",
                          display: "flex",
                          alignItems: "center",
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
            <Separator style={{
              width: "1px",
              backgroundColor: "var(--mfe-bg-secondary)",
              cursor: "col-resize",
            }} />
          </>
        )}

        <Panel
          defaultSize={showFileExplorer ? 50 : 70}
          minSize={30}
          style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
        >
          <FileTabs
            openTabs={openTabs}
            activeFile={activeFile}
            lockedTabs={lockedTabs}
            onTabClick={setActiveFile}
            onTabDoubleClick={handleTabDoubleClick}
            onTabClose={handleTabClose}
          />

          <div style={{ flex: 1, overflow: "hidden" }}>
            {currentFile && (
              <MonacoEditorComponent
                value={currentFile.content}
                language={currentFile.language}
                onChange={handleContentChange}
                editable={true}
                isDarkMode={true}
              />
            )}
          </div>
        </Panel>

        <Separator style={{
          width: "1px",
          backgroundColor: "var(--mfe-bg-secondary)",
          cursor: "col-resize",
        }} />

        <Panel
          defaultSize={30}
          minSize={15}
          style={{ overflow: "hidden" }}
        >
          <Preview
            state={executionState}
            onStop={handleStop}
            onCollapse={() => setIsCollapsed((v) => !v)}
            isCollapsed={isCollapsed}
          />
        </Panel>
      </Group>
    </div>
  );
}

const meta: Meta<typeof MultiFileEditorWithMonaco> = {
  title: "Integrations/MonacoFullEditor",
  component: MultiFileEditorWithMonaco,
  parameters: {
    layout: "fullscreen",
  },
  argTypes: {
    initialTemplate: {
      control: "select",
      options: ["react", "vanilla", "typescript", "empty"],
    },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    initialTemplate: "react",
  },
};

export const VanillaJS: Story = {
  args: {
    initialTemplate: "vanilla",
  },
};

export const TypeScript: Story = {
  args: {
    initialTemplate: "typescript",
  },
};

export const EmptyTemplate: Story = {
  args: {
    initialTemplate: "empty",
  },
};

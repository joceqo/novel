import type { Meta, StoryObj } from "@storybook/react";
import { useState, useCallback } from "react";
import Editor from "@monaco-editor/react";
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
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "#1e1e1e",
        color: "#fff",
        fontFamily: "system-ui, -apple-system, sans-serif",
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

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {showFileExplorer && (
          <FileExplorer
            files={files}
            activeFile={activeFile}
            openTabs={openTabs}
            onFileClick={handleFileClick}
            onFileDoubleClick={handleFileDoubleClick}
            onAddFile={handleAddFile}
            onDeleteFile={handleDeleteFile}
            editable={true}
          />
        )}

        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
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
        </div>

        <div style={{ width: "40%", borderLeft: "1px solid #333" }}>
          <Preview
            state={executionState}
            onStop={handleStop}
            onCollapse={() => setIsCollapsed((v) => !v)}
            isCollapsed={isCollapsed}
          />
        </div>
      </div>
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

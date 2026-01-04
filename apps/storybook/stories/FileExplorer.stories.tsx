import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { FileExplorer } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileExplorer";
import type { ProjectFiles } from "../../../packages/headless/src/extensions/multi-file-editor/types";
import { TEMPLATES } from "../../../packages/headless/src/extensions/multi-file-editor/templates";

function FileExplorerWrapper({
  initialFiles,
  editable = true,
}: {
  initialFiles: ProjectFiles;
  editable?: boolean;
}) {
  const [files, setFiles] = useState<ProjectFiles>(initialFiles);
  const [activeFile, setActiveFile] = useState(Object.keys(initialFiles)[0]);
  const [openTabs, setOpenTabs] = useState<string[]>(Object.keys(initialFiles).slice(0, 3));

  const handleFileClick = (fileName: string) => {
    setActiveFile(fileName);
    if (!openTabs.includes(fileName)) {
      setOpenTabs((prev) => [...prev, fileName]);
    }
  };

  const handleFileDoubleClick = (fileName: string) => {
    // Double-click locks the file (in real impl, this would add to lockedTabs)
    handleFileClick(fileName);
    console.log("Double-clicked (locked):", fileName);
  };

  const handleAddFile = (fileName: string, content: string, language: string) => {
    setFiles((prev) => ({
      ...prev,
      [fileName]: { content, language },
    }));
    setActiveFile(fileName);
    setOpenTabs((prev) => [...prev, fileName]);
  };

  const handleDeleteFile = (fileName: string) => {
    setFiles((prev) => {
      const { [fileName]: _, ...rest } = prev;
      return rest;
    });
    if (activeFile === fileName) {
      const remaining = Object.keys(files).filter((f) => f !== fileName);
      setActiveFile(remaining[0] || "");
    }
  };

  return (
    <div style={{ display: "flex", height: "400px", backgroundColor: "#1a1a1a" }}>
      <FileExplorer
        files={files}
        activeFile={activeFile}
        openTabs={openTabs}
        onFileClick={handleFileClick}
        onFileDoubleClick={handleFileDoubleClick}
        onAddFile={handleAddFile}
        onDeleteFile={handleDeleteFile}
        editable={editable}
      />
      <div style={{ flex: 1, padding: "1rem", color: "#888", fontSize: "0.875rem" }}>
        <p>Active: {activeFile}</p>
        <p>Open tabs: {openTabs.join(", ")}</p>
        <p>Total files: {Object.keys(files).length}</p>
      </div>
    </div>
  );
}

const meta: Meta<typeof FileExplorerWrapper> = {
  title: "Components/FileExplorer",
  component: FileExplorerWrapper,
  parameters: {
    layout: "padded",
    backgrounds: { default: "dark" },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const ReactProject: Story = {
  args: {
    initialFiles: TEMPLATES.react,
    editable: true,
  },
};

export const VanillaProject: Story = {
  args: {
    initialFiles: TEMPLATES.vanilla,
    editable: true,
  },
};

export const TypeScriptProject: Story = {
  args: {
    initialFiles: TEMPLATES.typescript,
    editable: true,
  },
};

export const ReadOnly: Story = {
  args: {
    initialFiles: TEMPLATES.react,
    editable: false,
  },
};

export const SimpleProject: Story = {
  args: {
    initialFiles: {
      "index.html": { content: "<html></html>", language: "html" },
      "style.css": { content: "body {}", language: "css" },
      "app.js": { content: "console.log('hi')", language: "javascript" },
    },
    editable: true,
  },
};

export const DeepNesting: Story = {
  args: {
    initialFiles: {
      "src/components/ui/Button.tsx": { content: "", language: "tsx" },
      "src/components/ui/Input.tsx": { content: "", language: "tsx" },
      "src/components/layout/Header.tsx": { content: "", language: "tsx" },
      "src/components/layout/Footer.tsx": { content: "", language: "tsx" },
      "src/hooks/useAuth.ts": { content: "", language: "typescript" },
      "src/hooks/useApi.ts": { content: "", language: "typescript" },
      "src/utils/helpers.ts": { content: "", language: "typescript" },
      "src/App.tsx": { content: "", language: "tsx" },
      "src/index.tsx": { content: "", language: "tsx" },
      "package.json": { content: "{}", language: "json" },
    },
    editable: true,
  },
};

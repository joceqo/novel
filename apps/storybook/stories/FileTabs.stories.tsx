import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { FileTabs } from "../../../packages/headless/src/extensions/multi-file-editor/components/FileTabs";

function FileTabsWrapper({
  initialTabs = ["src/App.tsx", "src/index.tsx", "package.json"],
  initialActive = "src/App.tsx",
}: {
  initialTabs?: string[];
  initialActive?: string;
}) {
  const [openTabs, setOpenTabs] = useState(initialTabs);
  const [activeFile, setActiveFile] = useState(initialActive);

  const handleTabClose = (fileName: string) => {
    setOpenTabs((prev) => {
      const newTabs = prev.filter((t) => t !== fileName);
      if (fileName === activeFile && newTabs.length > 0) {
        setActiveFile(newTabs[newTabs.length - 1]);
      }
      return newTabs;
    });
  };

  return (
    <div style={{ backgroundColor: "#1a1a1a", padding: "1rem" }}>
      <FileTabs
        openTabs={openTabs}
        activeFile={activeFile}
        onTabClick={setActiveFile}
        onTabClose={handleTabClose}
      />
      <div style={{ marginTop: "1rem", color: "#888", fontSize: "0.875rem" }}>
        Active: {activeFile}
      </div>
    </div>
  );
}

const meta: Meta<typeof FileTabsWrapper> = {
  title: "Components/FileTabs",
  component: FileTabsWrapper,
  parameters: {
    layout: "padded",
    backgrounds: { default: "dark" },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    initialTabs: ["src/App.tsx", "src/index.tsx", "package.json"],
    initialActive: "src/App.tsx",
  },
};

export const SingleTab: Story = {
  args: {
    initialTabs: ["index.js"],
    initialActive: "index.js",
  },
};

export const ManyTabs: Story = {
  args: {
    initialTabs: [
      "src/App.tsx",
      "src/index.tsx",
      "src/components/Button.tsx",
      "src/components/Input.tsx",
      "src/hooks/useAuth.ts",
      "src/utils/helpers.ts",
      "package.json",
      "tsconfig.json",
    ],
    initialActive: "src/App.tsx",
  },
};

export const DifferentFileTypes: Story = {
  args: {
    initialTabs: [
      "index.html",
      "styles.css",
      "app.js",
      "data.json",
      "README.md",
    ],
    initialActive: "index.html",
  },
};

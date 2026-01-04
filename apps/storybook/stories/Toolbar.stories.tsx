import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Toolbar } from "../../../packages/headless/src/extensions/multi-file-editor/components/Toolbar";
import type { TemplateType } from "../../../packages/headless/src/extensions/multi-file-editor/types";

function ToolbarWrapper({
  initialTemplate = "react",
  showTemplateSelector = true,
  showRunButton = true,
  canRun = true,
}: {
  initialTemplate?: TemplateType;
  showTemplateSelector?: boolean;
  showRunButton?: boolean;
  canRun?: boolean;
}) {
  const [template, setTemplate] = useState<TemplateType>(initialTemplate);
  const [isRunning, setIsRunning] = useState(false);
  const [showFileExplorer, setShowFileExplorer] = useState(true);

  return (
    <div style={{ backgroundColor: "#1a1a1a" }}>
      <Toolbar
        template={template}
        onTemplateChange={setTemplate}
        canRun={canRun}
        isRunning={isRunning}
        onRun={() => setIsRunning(true)}
        onStop={() => setIsRunning(false)}
        showFileExplorer={showFileExplorer}
        onToggleFileExplorer={() => setShowFileExplorer((v) => !v)}
        showTemplateSelector={showTemplateSelector}
        showRunButton={showRunButton}
      />
      <div style={{ padding: "1rem", color: "#888", fontSize: "0.875rem" }}>
        <p>Template: {template}</p>
        <p>Running: {isRunning ? "Yes" : "No"}</p>
        <p>File Explorer: {showFileExplorer ? "Visible" : "Hidden"}</p>
      </div>
    </div>
  );
}

const meta: Meta<typeof ToolbarWrapper> = {
  title: "Components/Toolbar",
  component: ToolbarWrapper,
  parameters: {
    layout: "padded",
    backgrounds: { default: "dark" },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    initialTemplate: "react",
    showTemplateSelector: true,
    showRunButton: true,
    canRun: true,
  },
};

export const Running: Story = {
  render: () => {
    const [isRunning, setIsRunning] = useState(true);
    return (
      <div style={{ backgroundColor: "#1a1a1a" }}>
        <Toolbar
          template="react"
          onTemplateChange={() => {}}
          canRun={true}
          isRunning={isRunning}
          onRun={() => setIsRunning(true)}
          onStop={() => setIsRunning(false)}
          showFileExplorer={true}
          onToggleFileExplorer={() => {}}
          showTemplateSelector={true}
          showRunButton={true}
        />
      </div>
    );
  },
};

export const NoTemplateSelector: Story = {
  args: {
    initialTemplate: "react",
    showTemplateSelector: false,
    showRunButton: true,
  },
};

export const NoRunButton: Story = {
  args: {
    initialTemplate: "react",
    showTemplateSelector: true,
    showRunButton: false,
  },
};

export const Minimal: Story = {
  args: {
    initialTemplate: "react",
    showTemplateSelector: false,
    showRunButton: false,
  },
};

export const VanillaTemplate: Story = {
  args: {
    initialTemplate: "vanilla",
    showTemplateSelector: true,
    showRunButton: true,
  },
};

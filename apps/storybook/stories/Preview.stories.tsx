import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Preview } from "../../../packages/headless/src/extensions/multi-file-editor/components/Preview";
import type { ExecutionState } from "../../../packages/headless/src/extensions/multi-file-editor/types";

function PreviewWrapper({
  initialState,
}: {
  initialState: ExecutionState;
}) {
  const [state, setState] = useState<ExecutionState>(initialState);
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div style={{ height: "400px", width: "400px", backgroundColor: "#1a1a1a" }}>
      <Preview
        state={state}
        onStop={() => setState({ ...state, status: "idle" })}
        onCollapse={() => setIsCollapsed((v) => !v)}
        isCollapsed={isCollapsed}
      />
    </div>
  );
}

const meta: Meta<typeof PreviewWrapper> = {
  title: "Components/Preview",
  component: PreviewWrapper,
  parameters: {
    layout: "padded",
    backgrounds: { default: "dark" },
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Idle: Story = {
  args: {
    initialState: {
      status: "idle",
      previewUrl: null,
      logs: [],
      error: null,
    },
  },
};

export const Booting: Story = {
  args: {
    initialState: {
      status: "booting",
      previewUrl: null,
      logs: ["Initializing WebContainer..."],
      error: null,
    },
  },
};

export const Installing: Story = {
  args: {
    initialState: {
      status: "installing",
      previewUrl: null,
      logs: [
        "Initializing WebContainer...",
        "Installing dependencies...",
        "npm install",
      ],
      error: null,
    },
  },
};

export const Starting: Story = {
  args: {
    initialState: {
      status: "starting",
      previewUrl: null,
      logs: [
        "Initializing WebContainer...",
        "Installing dependencies...",
        "Dependencies installed",
        "Starting dev server...",
      ],
      error: null,
    },
  },
};

export const Ready: Story = {
  args: {
    initialState: {
      status: "ready",
      previewUrl: "https://example.com",
      logs: [
        "Initializing WebContainer...",
        "Installing dependencies...",
        "Dependencies installed",
        "Starting dev server...",
        "Server ready at http://localhost:5173",
      ],
      error: null,
    },
  },
};

export const Error: Story = {
  args: {
    initialState: {
      status: "error",
      previewUrl: null,
      logs: [
        "Initializing WebContainer...",
        "Installing dependencies...",
        "Error: Failed to install dependencies",
      ],
      error: "Module not found: react",
    },
  },
};

export const WithLogs: Story = {
  args: {
    initialState: {
      status: "ready",
      previewUrl: "https://example.com",
      logs: [
        "[vite] server started",
        "[vite] page reload src/App.tsx",
        "[vite] hmr update /src/App.tsx",
        "Console: Hello from React!",
        "[vite] hmr update /src/components/Button.tsx",
      ],
      error: null,
    },
  },
};

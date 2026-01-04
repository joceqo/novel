import type { Preview } from "@storybook/react";
import "./preview.css";
import "../../../packages/headless/src/extensions/multi-file-editor/styles/multi-file-editor.css";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    backgrounds: {
      default: "dark",
      values: [
        { name: "dark", value: "#1a1a1a" },
        { name: "light", value: "#ffffff" },
      ],
    },
  },
};

export default preview;

import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { CodeMirrorEditor } from "../../../packages/headless/src/extensions/multi-file-editor/components/CodeMirrorEditor";

const sampleCode = {
  typescript: `import React from 'react';

interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  return (
    <button
      className={\`btn btn-\${variant}\`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}`,
  javascript: `function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

const result = fibonacci(10);
console.log('Fibonacci(10) =', result);

// Array methods
const numbers = [1, 2, 3, 4, 5];
const doubled = numbers.map(n => n * 2);
const sum = numbers.reduce((a, b) => a + b, 0);`,
  html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My App</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="root">
    <header class="header">
      <h1>Welcome</h1>
    </header>
    <main class="content">
      <p>Hello, World!</p>
    </main>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
  css: `/* Global styles */
:root {
  --primary-color: #3b82f6;
  --secondary-color: #10b981;
  --background: #1a1a1a;
  --text: #ffffff;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--background);
  color: var(--text);
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
}

.btn:hover {
  opacity: 0.9;
}`,
  json: `{
  "name": "my-app",
  "version": "1.0.0",
  "description": "A sample application",
  "main": "index.js",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.0.0"
  }
}`,
  python: `from typing import List, Optional

class TreeNode:
    def __init__(self, val: int = 0, left: 'TreeNode' = None, right: 'TreeNode' = None):
        self.val = val
        self.left = left
        self.right = right

def inorder_traversal(root: Optional[TreeNode]) -> List[int]:
    """Perform inorder traversal of binary tree."""
    result = []

    def traverse(node):
        if node:
            traverse(node.left)
            result.append(node.val)
            traverse(node.right)

    traverse(root)
    return result

# Example usage
if __name__ == "__main__":
    root = TreeNode(1, None, TreeNode(2, TreeNode(3)))
    print(inorder_traversal(root))  # [1, 3, 2]`,
  rust: `use std::collections::HashMap;

#[derive(Debug, Clone)]
struct User {
    id: u32,
    name: String,
    email: String,
}

impl User {
    fn new(id: u32, name: &str, email: &str) -> Self {
        User {
            id,
            name: name.to_string(),
            email: email.to_string(),
        }
    }
}

fn main() {
    let mut users: HashMap<u32, User> = HashMap::new();

    users.insert(1, User::new(1, "Alice", "alice@example.com"));
    users.insert(2, User::new(2, "Bob", "bob@example.com"));

    for (id, user) in &users {
        println!("User {}: {:?}", id, user);
    }
}`,
};

function CodeMirrorEditorWrapper({
  initialValue,
  language,
  editable = true,
  isDarkMode = true,
}: {
  initialValue: string;
  language: string;
  editable?: boolean;
  isDarkMode?: boolean;
}) {
  const [value, setValue] = useState(initialValue);

  return (
    <div style={{ height: "400px", backgroundColor: isDarkMode ? "#1a1a1a" : "#fff" }}>
      <CodeMirrorEditor
        value={value}
        language={language}
        onChange={setValue}
        editable={editable}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}

const meta: Meta<typeof CodeMirrorEditorWrapper> = {
  title: "Components/CodeMirrorEditor",
  component: CodeMirrorEditorWrapper,
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const TypeScript: Story = {
  args: {
    initialValue: sampleCode.typescript,
    language: "typescript",
    editable: true,
    isDarkMode: true,
  },
};

export const JavaScript: Story = {
  args: {
    initialValue: sampleCode.javascript,
    language: "javascript",
    editable: true,
    isDarkMode: true,
  },
};

export const HTML: Story = {
  args: {
    initialValue: sampleCode.html,
    language: "html",
    editable: true,
    isDarkMode: true,
  },
};

export const CSS: Story = {
  args: {
    initialValue: sampleCode.css,
    language: "css",
    editable: true,
    isDarkMode: true,
  },
};

export const JSON: Story = {
  args: {
    initialValue: sampleCode.json,
    language: "json",
    editable: true,
    isDarkMode: true,
  },
};

export const Python: Story = {
  args: {
    initialValue: sampleCode.python,
    language: "python",
    editable: true,
    isDarkMode: true,
  },
};

export const Rust: Story = {
  args: {
    initialValue: sampleCode.rust,
    language: "rust",
    editable: true,
    isDarkMode: true,
  },
};

export const ReadOnly: Story = {
  args: {
    initialValue: sampleCode.typescript,
    language: "typescript",
    editable: false,
    isDarkMode: true,
  },
};

export const LightMode: Story = {
  args: {
    initialValue: sampleCode.typescript,
    language: "typescript",
    editable: true,
    isDarkMode: false,
  },
};

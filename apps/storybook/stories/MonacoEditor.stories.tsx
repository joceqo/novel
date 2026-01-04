import type { Meta, StoryObj } from "@storybook/react";
import { useState, useCallback } from "react";
import Editor from "@monaco-editor/react";
import type { EditorComponentProps } from "../../../packages/headless/src/extensions/multi-file-editor/types";

/**
 * Monaco Editor wrapper that implements EditorComponentProps
 * This demonstrates how to use Monaco as an alternative to CodeMirror
 */
function MonacoEditorComponent({
  value,
  language,
  onChange,
  editable = true,
  isDarkMode = true,
}: EditorComponentProps) {
  // Map common language names to Monaco language IDs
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
        minimap: { enabled: false },
        fontSize: 14,
        lineNumbers: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        wordWrap: "on",
        padding: { top: 8, bottom: 8 },
      }}
    />
  );
}

// Standalone wrapper for Storybook
function MonacoEditorWrapper({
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
    <div style={{ height: "400px", backgroundColor: isDarkMode ? "#1e1e1e" : "#fff" }}>
      <MonacoEditorComponent
        value={value}
        language={language}
        onChange={setValue}
        editable={editable}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}

const sampleCode = {
  typescript: `import React, { useState, useEffect } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
}

async function fetchUsers(): Promise<User[]> {
  const response = await fetch('/api/users');
  return response.json();
}

export function UserList() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <ul>
      {users.map(user => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  );
}`,
  javascript: `// Modern JavaScript features demo
const API_URL = 'https://api.example.com';

class DataService {
  #cache = new Map();

  async fetch(endpoint) {
    if (this.#cache.has(endpoint)) {
      return this.#cache.get(endpoint);
    }

    const response = await fetch(\`\${API_URL}\${endpoint}\`);
    const data = await response.json();

    this.#cache.set(endpoint, data);
    return data;
  }

  clearCache() {
    this.#cache.clear();
  }
}

// Usage with async/await
const service = new DataService();

const getData = async () => {
  try {
    const users = await service.fetch('/users');
    const posts = await service.fetch('/posts');
    return { users, posts };
  } catch (error) {
    console.error('Failed to fetch:', error);
    throw error;
  }
};`,
  python: `from dataclasses import dataclass
from typing import List, Optional
import asyncio
import aiohttp

@dataclass
class Article:
    id: int
    title: str
    content: str
    author: Optional[str] = None

class ArticleService:
    def __init__(self, base_url: str):
        self.base_url = base_url
        self._session: Optional[aiohttp.ClientSession] = None

    async def _get_session(self) -> aiohttp.ClientSession:
        if self._session is None:
            self._session = aiohttp.ClientSession()
        return self._session

    async def fetch_articles(self) -> List[Article]:
        session = await self._get_session()
        async with session.get(f"{self.base_url}/articles") as response:
            data = await response.json()
            return [Article(**item) for item in data]

    async def close(self):
        if self._session:
            await self._session.close()

async def main():
    service = ArticleService("https://api.example.com")
    try:
        articles = await service.fetch_articles()
        for article in articles:
            print(f"- {article.title}")
    finally:
        await service.close()

if __name__ == "__main__":
    asyncio.run(main())`,
  go: `package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
)

type User struct {
	ID    int    \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

type UserService struct {
	baseURL string
	cache   map[int]*User
	mu      sync.RWMutex
}

func NewUserService(baseURL string) *UserService {
	return &UserService{
		baseURL: baseURL,
		cache:   make(map[int]*User),
	}
}

func (s *UserService) GetUser(id int) (*User, error) {
	s.mu.RLock()
	if user, ok := s.cache[id]; ok {
		s.mu.RUnlock()
		return user, nil
	}
	s.mu.RUnlock()

	resp, err := http.Get(fmt.Sprintf("%s/users/%d", s.baseURL, id))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var user User
	if err := json.NewDecoder(resp.Body).Decode(&user); err != nil {
		return nil, err
	}

	s.mu.Lock()
	s.cache[id] = &user
	s.mu.Unlock()

	return &user, nil
}

func main() {
	service := NewUserService("https://api.example.com")
	user, err := service.GetUser(1)
	if err != nil {
		fmt.Printf("Error: %v\\n", err)
		return
	}
	fmt.Printf("User: %s (%s)\\n", user.Name, user.Email)
}`,
};

const meta: Meta<typeof MonacoEditorWrapper> = {
  title: "Integrations/MonacoEditor",
  component: MonacoEditorWrapper,
  parameters: {
    layout: "padded",
  },
  argTypes: {
    language: {
      control: "select",
      options: ["typescript", "javascript", "python", "go", "html", "css", "json"],
    },
    editable: { control: "boolean" },
    isDarkMode: { control: "boolean" },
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

export const Python: Story = {
  args: {
    initialValue: sampleCode.python,
    language: "python",
    editable: true,
    isDarkMode: true,
  },
};

export const Go: Story = {
  args: {
    initialValue: sampleCode.go,
    language: "go",
    editable: true,
    isDarkMode: true,
  },
};

export const LightTheme: Story = {
  args: {
    initialValue: sampleCode.typescript,
    language: "typescript",
    editable: true,
    isDarkMode: false,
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

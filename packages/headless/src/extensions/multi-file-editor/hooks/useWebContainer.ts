"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { ProjectFiles, ExecutionState } from "../types";

// WebContainer types (from @webcontainer/api)
interface FileSystemTree {
  [key: string]: { file: { contents: string } } | { directory: FileSystemTree };
}

interface WebContainerProcess {
  output: ReadableStream<string>;
  exit: Promise<number>;
  kill: () => void;
}

interface WebContainerInstance {
  mount: (tree: FileSystemTree) => Promise<void>;
  spawn: (cmd: string, args: string[]) => Promise<WebContainerProcess>;
  on: (event: string, callback: (port: number, url: string) => void) => void;
  fs: {
    writeFile: (path: string, contents: string) => Promise<void>;
    mkdir: (path: string, options?: { recursive?: boolean }) => Promise<void>;
  };
}

// Singleton WebContainer instance (only one per page)
let webcontainerInstance: WebContainerInstance | null = null;
let bootPromise: Promise<WebContainerInstance> | null = null;

/**
 * Convert ProjectFiles to WebContainer FileSystemTree
 */
function filesToFileSystemTree(files: ProjectFiles): FileSystemTree {
  const tree: FileSystemTree = {};

  for (const [path, file] of Object.entries(files)) {
    const parts = path.split("/");
    let current: FileSystemTree = tree;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!part) continue;
      if (!current[part]) {
        current[part] = { directory: {} };
      }
      const node = current[part];
      if (node && "directory" in node) {
        current = node.directory;
      }
    }

    const fileName = parts[parts.length - 1];
    if (fileName) {
      current[fileName] = {
        file: { contents: file.content },
      };
    }
  }

  return tree;
}

/**
 * Generate Vite config for React if not present
 */
function getViteConfig(): string {
  return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
  },
});
`;
}

/**
 * Ensure package.json has required deps
 */
function ensurePackageJson(files: ProjectFiles): string {
  const existing = files["package.json"];
  let pkg: Record<string, unknown> = {};

  if (existing) {
    try {
      pkg = JSON.parse(existing.content);
    } catch {
      // Invalid JSON, start fresh
    }
  }

  pkg.name = pkg.name || "preview-app";
  pkg.version = pkg.version || "1.0.0";
  pkg.type = "module";
  pkg.scripts = {
    ...(pkg.scripts as Record<string, string> || {}),
    dev: "vite",
  };
  pkg.dependencies = {
    ...(pkg.dependencies as Record<string, string> || {}),
    react: "^18.2.0",
    "react-dom": "^18.2.0",
  };
  pkg.devDependencies = {
    ...(pkg.devDependencies as Record<string, string> || {}),
    vite: "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
  };

  return JSON.stringify(pkg, null, 2);
}

/**
 * Hook for WebContainer-based code execution
 */
export function useWebContainer() {
  const [state, setState] = useState<ExecutionState>({
    status: "idle",
    previewUrl: null,
    logs: [],
    error: null,
  });

  const processRef = useRef<WebContainerProcess | null>(null);

  const addLog = useCallback((log: string) => {
    setState((prev) => ({
      ...prev,
      logs: [...prev.logs, log],
    }));
  }, []);

  /**
   * Boot the WebContainer (singleton)
   */
  const boot = useCallback(async (): Promise<WebContainerInstance> => {
    if (webcontainerInstance) {
      return webcontainerInstance;
    }

    if (bootPromise) {
      return bootPromise;
    }

    setState((prev) => ({ ...prev, status: "booting", logs: [], error: null }));
    addLog("Booting WebContainer...");

    try {
      const { WebContainer } = await import("@webcontainer/api");
      bootPromise = WebContainer.boot() as unknown as Promise<WebContainerInstance>;
      webcontainerInstance = await bootPromise;
      addLog("WebContainer ready!");
      return webcontainerInstance;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to boot WebContainer";
      setState((prev) => ({ ...prev, status: "error", error: message }));
      throw error;
    }
  }, [addLog]);

  /**
   * Run the preview with given files
   */
  const run = useCallback(
    async (files: ProjectFiles) => {
      try {
        // Kill any existing process
        processRef.current?.kill();
        processRef.current = null;

        setState({
          status: "booting",
          previewUrl: null,
          logs: [],
          error: null,
        });

        const container = await boot();

        // Prepare files with required configs
        const preparedFiles: ProjectFiles = { ...files };

        // Add vite.config.js if not present
        if (!preparedFiles["vite.config.js"]) {
          preparedFiles["vite.config.js"] = {
            content: getViteConfig(),
            language: "javascript",
          };
        }

        // Ensure package.json has required deps
        preparedFiles["package.json"] = {
          content: ensurePackageJson(preparedFiles),
          language: "json",
        };

        // Mount files
        addLog("Mounting files...");
        const fileTree = filesToFileSystemTree(preparedFiles);
        await container.mount(fileTree);

        // Install dependencies
        setState((prev) => ({ ...prev, status: "installing" }));
        addLog("Installing dependencies (npm install)...");

        const installProcess = await container.spawn("npm", ["install"]);

        installProcess.output.pipeTo(
          new WritableStream({
            write(chunk) {
              addLog(chunk);
            },
          })
        );

        const installExitCode = await installProcess.exit;
        if (installExitCode !== 0) {
          throw new Error(`npm install failed with exit code ${installExitCode}`);
        }

        addLog("Dependencies installed!");

        // Start dev server
        setState((prev) => ({ ...prev, status: "starting" }));
        addLog("Starting dev server (npm run dev)...");

        const devProcess = await container.spawn("npm", ["run", "dev"]);
        processRef.current = devProcess;

        devProcess.output.pipeTo(
          new WritableStream({
            write(chunk) {
              addLog(chunk);
            },
          })
        );

        // Wait for server to be ready
        container.on("server-ready", (port, url) => {
          addLog(`Server ready on port ${port}!`);
          setState((prev) => ({
            ...prev,
            status: "ready",
            previewUrl: url,
          }));
        });

        // Handle process exit
        devProcess.exit.then((code) => {
          if (code !== 0) {
            addLog(`Dev server exited with code ${code}`);
          }
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        addLog(`Error: ${message}`);
        setState((prev) => ({
          ...prev,
          status: "error",
          error: message,
        }));
      }
    },
    [boot, addLog]
  );

  /**
   * Stop the preview
   */
  const stop = useCallback(() => {
    processRef.current?.kill();
    processRef.current = null;
    setState({
      status: "idle",
      previewUrl: null,
      logs: [],
      error: null,
    });
  }, []);

  /**
   * Update files without restarting (hot reload)
   */
  const updateFiles = useCallback(
    async (files: ProjectFiles) => {
      if (!webcontainerInstance || state.status !== "ready") {
        return;
      }

      for (const [path, file] of Object.entries(files)) {
        try {
          await webcontainerInstance.fs.writeFile(path, file.content);
        } catch {
          const dir = path.split("/").slice(0, -1).join("/");
          if (dir) {
            await webcontainerInstance.fs.mkdir(dir, { recursive: true });
          }
          await webcontainerInstance.fs.writeFile(path, file.content);
        }
      }
    },
    [state.status]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      processRef.current?.kill();
    };
  }, []);

  return {
    state,
    run,
    stop,
    updateFiles,
    isRunning: state.status !== "idle" && state.status !== "error",
    isReady: state.status === "ready",
  };
}

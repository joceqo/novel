/**
 * Preload Whisper model in background on app startup
 * This ensures the model is cached before users need it
 */

import type { WhisperModel } from "./use-whisper-transcription";

// All multilingual models
const MODEL_MAP: Record<WhisperModel, string> = {
  tiny: "Xenova/whisper-tiny",
  base: "Xenova/whisper-base",
  small: "Xenova/whisper-small",
  medium: "Xenova/whisper-medium",
  "distil-large-v3": "distil-whisper/distil-large-v3",
  "distil-large-v2": "distil-whisper/distil-large-v2",
};

const LOG_PREFIX = "[WhisperPreload]";

let preloadPromise: Promise<boolean> | null = null;
let isPreloaded = false;
let sharedPipeline: unknown = null;

/**
 * Get the shared pipeline instance (if preloaded)
 */
export function getSharedPipeline(): unknown {
  return sharedPipeline;
}

// Shared state for preload progress (accessible from components)
export interface PreloadState {
  isLoading: boolean;
  progress: number;
  status: string;
  error: string | null;
}

let preloadState: PreloadState = {
  isLoading: false,
  progress: 0,
  status: "",
  error: null,
};

// Listeners for state changes
type StateListener = (state: PreloadState) => void;
const listeners = new Set<StateListener>();

function updatePreloadState(updates: Partial<PreloadState>) {
  preloadState = { ...preloadState, ...updates };
  listeners.forEach((listener) => listener(preloadState));
}

/**
 * Subscribe to preload state changes
 */
export function subscribeToPreloadState(listener: StateListener): () => void {
  listeners.add(listener);
  // Immediately call with current state
  listener(preloadState);
  return () => listeners.delete(listener);
}

/**
 * Get current preload state
 */
export function getPreloadState(): PreloadState {
  return preloadState;
}

export interface PreloadOptions {
  model?: WhisperModel;
  onProgress?: (progress: number, status: string) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

/**
 * Preload the Whisper model in the background
 * Safe to call multiple times - will only load once
 */
export async function preloadWhisperModel(
  options: PreloadOptions = {}
): Promise<boolean> {
  const { model = "distil-large-v3", onProgress, onComplete, onError } = options;

  // Already preloaded
  if (isPreloaded) {
    console.log(LOG_PREFIX, "Model already preloaded");
    updatePreloadState({ isLoading: false, progress: 100, status: "Ready" });
    onComplete?.();
    return true;
  }

  // Already preloading - return existing promise
  if (preloadPromise) {
    console.log(LOG_PREFIX, "Preload already in progress, waiting...");
    return preloadPromise;
  }

  console.log(LOG_PREFIX, `Starting preload for model: ${model}`);
  updatePreloadState({ isLoading: true, progress: 0, status: "Starting...", error: null });

  preloadPromise = (async () => {
    try {
      const { pipeline } = await import("@huggingface/transformers");
      const hfModel = MODEL_MAP[model];

      console.log(LOG_PREFIX, `Loading model: ${hfModel}`);
      updatePreloadState({ status: "Initializing..." });
      onProgress?.(0, "Starting download...");

      // Track progress across multiple files
      const fileProgress: Record<string, number> = {};

      const transcriber = await pipeline("automatic-speech-recognition", hfModel, {
        progress_callback: (progress: { status: string; progress?: number; file?: string }) => {
          if (progress.status === "progress" && progress.progress !== undefined) {
            const file = progress.file?.split("/").pop() || "unknown";
            fileProgress[file] = progress.progress;

            // Calculate average progress across all files
            const files = Object.values(fileProgress);
            const avgProgress = Math.round(files.reduce((a, b) => a + b, 0) / Math.max(files.length, 1));

            const status = `Downloading ${file}...`;
            updatePreloadState({ progress: avgProgress, status });
            onProgress?.(avgProgress, status);
          } else if (progress.status === "done" && progress.file) {
            const file = progress.file.split("/").pop() || "";
            fileProgress[file] = 100;
            console.log(LOG_PREFIX, `File complete: ${file}`);
          }
        },
      });

      // Store the pipeline for reuse
      sharedPipeline = transcriber;
      isPreloaded = true;
      console.log(LOG_PREFIX, "Preload complete!");
      updatePreloadState({ isLoading: false, progress: 100, status: "Ready" });
      onProgress?.(100, "Ready");
      onComplete?.();
      return true;
    } catch (err) {
      console.error(LOG_PREFIX, "Preload failed:", err);
      const error = err instanceof Error ? err : new Error("Preload failed");
      updatePreloadState({ isLoading: false, error: error.message, status: "Failed" });
      onError?.(error);
      preloadPromise = null; // Allow retry
      return false;
    }
  })();

  return preloadPromise;
}

/**
 * Check if the model is already preloaded
 */
export function isWhisperPreloaded(): boolean {
  return isPreloaded;
}

/**
 * Preload on idle - waits for browser to be idle before starting
 * Better for initial page load performance
 */
export function preloadWhisperOnIdle(options: PreloadOptions = {}): void {
  if (typeof window === "undefined") return;

  const start = () => {
    // Delay slightly to not compete with initial render
    setTimeout(() => {
      preloadWhisperModel(options);
    }, 2000);
  };

  if ("requestIdleCallback" in window) {
    (window as Window & { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(start);
  } else {
    // Fallback for Safari
    setTimeout(start, 3000);
  }
}

/**
 * Preload Whisper model in background on app startup
 * Uses Web Worker to avoid blocking the main thread
 */

import type { WhisperModel } from "./use-whisper-transcription";

const LOG_PREFIX = "[WhisperPreload]";

let preloadPromise: Promise<boolean> | null = null;
let isPreloaded = false;
let whisperWorker: Worker | null = null;

// Message types for worker communication
interface WorkerProgressMessage {
  type: 'progress';
  progress: number;
  status: string;
}

interface WorkerLoadedMessage {
  type: 'loaded';
}

interface WorkerTranscriptMessage {
  type: 'transcript';
  segments: Array<{ text: string; start: number; end: number }>;
}

interface WorkerErrorMessage {
  type: 'error';
  message: string;
}

type WorkerMessage = WorkerProgressMessage | WorkerLoadedMessage | WorkerTranscriptMessage | WorkerErrorMessage;

/**
 * Get the shared worker instance (if created)
 */
export function getWhisperWorker(): Worker | null {
  return whisperWorker;
}

/**
 * @deprecated Use getWhisperWorker() instead
 * Kept for backward compatibility - returns null since we now use workers
 */
export function getSharedPipeline(): unknown {
  return null;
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
 * Inline worker code as a blob URL
 * This allows the worker to be created without a separate file
 */
function createInlineWorker(): Worker {
  const workerCode = `
// Model mapping
const MODEL_MAP = {
  tiny: 'Xenova/whisper-tiny',
  base: 'Xenova/whisper-base',
  small: 'Xenova/whisper-small',
  medium: 'Xenova/whisper-medium',
  'distil-large-v3': 'distil-whisper/distil-large-v3',
  'distil-large-v2': 'distil-whisper/distil-large-v2',
};

const LOG_PREFIX = '[WhisperWorker]';

// Pipeline instance (kept alive for reuse)
let pipeline = null;
let isLoading = false;

// Send message to main thread
function send(message) {
  self.postMessage(message);
}

// Handle incoming messages
self.onmessage = async (event) => {
  const { data } = event;

  switch (data.type) {
    case 'load':
      await handleLoad(data);
      break;
    case 'transcribe':
      await handleTranscribe(data);
      break;
  }
};

// Load the Whisper model
async function handleLoad(message) {
  if (pipeline) {
    console.log(LOG_PREFIX, 'Model already loaded');
    send({ type: 'loaded' });
    return;
  }

  if (isLoading) {
    console.log(LOG_PREFIX, 'Load already in progress');
    return;
  }

  isLoading = true;
  const { model, device } = message;
  const hfModel = MODEL_MAP[model] || MODEL_MAP['small'];

  console.log(LOG_PREFIX, 'Loading model:', hfModel, 'on', device);

  try {
    // Dynamic import transformers.js
    const { pipeline: createPipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3');

    // Track progress
    const fileProgress = {};
    let lastReportedProgress = -1;

    pipeline = await createPipeline('automatic-speech-recognition', hfModel, {
      device,
      progress_callback: (progress) => {
        if (progress.status === 'progress' && progress.progress !== undefined) {
          const file = progress.file?.split('/').pop() || 'unknown';
          fileProgress[file] = progress.progress;

          // Calculate average progress
          const files = Object.values(fileProgress);
          const avgProgress = Math.round(files.reduce((a, b) => a + b, 0) / Math.max(files.length, 1));

          // Only report if changed (debounce)
          if (avgProgress !== lastReportedProgress) {
            lastReportedProgress = avgProgress;
            send({ type: 'progress', progress: avgProgress, status: 'Downloading ' + file + '...' });
          }
        } else if (progress.status === 'done' && progress.file) {
          const file = progress.file.split('/').pop() || '';
          console.log(LOG_PREFIX, 'File complete:', file);
        }
      },
    });

    console.log(LOG_PREFIX, 'Model loaded successfully');
    isLoading = false;
    send({ type: 'loaded' });
  } catch (err) {
    console.error(LOG_PREFIX, 'Load failed:', err);
    isLoading = false;
    send({ type: 'error', message: err instanceof Error ? err.message : 'Failed to load model' });
  }
}

// Transcribe audio (receives Float32Array from main thread)
async function handleTranscribe(message) {
  if (!pipeline) {
    send({ type: 'error', message: 'Model not loaded' });
    return;
  }

  const { audio, options = {} } = message;

  try {
    // Audio is already converted to Float32Array by main thread
    const audioData = new Float32Array(audio);
    console.log(LOG_PREFIX, 'Running transcription on', audioData.length, 'samples...');
    const result = await pipeline(audioData, {
      return_timestamps: true,
      task: options.task || 'transcribe',
      ...(options.language && { language: options.language }),
    });

    console.log(LOG_PREFIX, 'Transcription complete');

    // Parse result into segments
    const segments = [];

    if (result.chunks && result.chunks.length > 0) {
      for (const chunk of result.chunks) {
        segments.push({
          text: chunk.text.trim(),
          start: chunk.timestamp[0] * 1000,
          end: chunk.timestamp[1] * 1000,
        });
      }
    } else if (result.text) {
      segments.push({
        text: result.text.trim(),
        start: 0,
        end: 0,
      });
    }

    send({ type: 'transcript', segments });
  } catch (err) {
    console.error(LOG_PREFIX, 'Transcription failed:', err);
    send({ type: 'error', message: err instanceof Error ? err.message : 'Transcription failed' });
  }
}
`;

  const blob = new Blob([workerCode], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  return new Worker(url, { type: 'module' });
}

/**
 * Preload the Whisper model in a Web Worker
 * Safe to call multiple times - will only load once
 */
export async function preloadWhisperModel(
  options: PreloadOptions = {}
): Promise<boolean> {
  const { model = "small", onProgress, onComplete, onError } = options;

  // Already preloaded
  if (isPreloaded && whisperWorker) {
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

  console.log(LOG_PREFIX, `Starting preload for model: ${model} (in Web Worker)`);
  updatePreloadState({ isLoading: true, progress: 0, status: "Starting worker...", error: null });

  preloadPromise = new Promise<boolean>((resolve) => {
    try {
      // Create inline worker
      whisperWorker = createInlineWorker();

      // Handle messages from worker
      whisperWorker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const { data } = event;

        switch (data.type) {
          case 'progress':
            updatePreloadState({ progress: data.progress, status: data.status });
            onProgress?.(data.progress, data.status);
            break;

          case 'loaded':
            isPreloaded = true;
            console.log(LOG_PREFIX, "Preload complete! (worker ready)");
            updatePreloadState({ isLoading: false, progress: 100, status: "Ready" });
            onProgress?.(100, "Ready");
            onComplete?.();
            resolve(true);
            break;

          case 'error':
            console.error(LOG_PREFIX, "Worker error:", data.message);
            updatePreloadState({ isLoading: false, error: data.message, status: "Failed" });
            onError?.(new Error(data.message));
            preloadPromise = null; // Allow retry
            resolve(false);
            break;
        }
      };

      whisperWorker.onerror = (error) => {
        console.error(LOG_PREFIX, "Worker error:", error);
        updatePreloadState({ isLoading: false, error: error.message, status: "Failed" });
        onError?.(new Error(error.message));
        preloadPromise = null;
        resolve(false);
      };

      // Check for WebGPU support
      const hasWebGPU = typeof navigator !== "undefined" && "gpu" in navigator;
      const device = hasWebGPU ? "webgpu" : "wasm";
      console.log(LOG_PREFIX, `Using device: ${device}${hasWebGPU ? " (WebGPU available)" : " (fallback to WASM)"}`);

      // Send load command to worker
      whisperWorker.postMessage({
        type: 'load',
        model,
        device,
      });

    } catch (err) {
      console.error(LOG_PREFIX, "Failed to create worker:", err);
      const error = err instanceof Error ? err : new Error("Failed to create worker");
      updatePreloadState({ isLoading: false, error: error.message, status: "Failed" });
      onError?.(error);
      preloadPromise = null;
      resolve(false);
    }
  });

  return preloadPromise;
}

/**
 * Check if the model is already preloaded
 */
export function isWhisperPreloaded(): boolean {
  return isPreloaded && whisperWorker !== null;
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

/**
 * Convert ArrayBuffer (from audio blob) to Float32Array at 16kHz
 * Must run on main thread (OfflineAudioContext not available in workers)
 */
async function arrayBufferToFloat32(buffer: ArrayBuffer): Promise<Float32Array> {
  const audioContext = new OfflineAudioContext(1, 1, 16000);

  const audioBuffer = await audioContext.decodeAudioData(buffer.slice(0));
  const channelData = audioBuffer.getChannelData(0);

  // Resample to 16kHz if needed
  if (audioBuffer.sampleRate !== 16000) {
    const ratio = audioBuffer.sampleRate / 16000;
    const newLength = Math.round(channelData.length / ratio);
    const resampled = new Float32Array(newLength);

    for (let i = 0; i < newLength; i++) {
      const srcIndex = Math.round(i * ratio);
      const idx = Math.min(srcIndex, channelData.length - 1);
      resampled[i] = channelData[idx] ?? 0;
    }

    return resampled;
  }

  return channelData;
}

/**
 * Transcribe audio using the worker
 * Returns a promise that resolves with transcript segments
 */
export async function transcribeWithWorker(
  audioBuffer: ArrayBuffer,
  options: { task?: 'transcribe' | 'translate'; language?: string } = {}
): Promise<Array<{ text: string; start: number; end: number }>> {
  if (!whisperWorker || !isPreloaded) {
    throw new Error("Whisper worker not ready. Call preloadWhisperModel() first.");
  }

  // Convert audio on main thread (OfflineAudioContext not available in workers)
  console.log(LOG_PREFIX, "Converting audio to Float32Array...");
  const audioData = await arrayBufferToFloat32(audioBuffer);
  console.log(LOG_PREFIX, `Audio converted: ${audioData.length} samples`);

  return new Promise((resolve, reject) => {
    // One-time message handler for this transcription
    const handler = (event: MessageEvent<WorkerMessage>) => {
      const { data } = event;

      if (data.type === 'transcript') {
        whisperWorker?.removeEventListener('message', handler);
        resolve(data.segments);
      } else if (data.type === 'error') {
        whisperWorker?.removeEventListener('message', handler);
        reject(new Error(data.message));
      }
    };

    whisperWorker!.addEventListener('message', handler);

    // Send Float32Array to worker (transfer the underlying buffer for zero-copy)
    whisperWorker!.postMessage(
      {
        type: 'transcribe',
        audio: audioData.buffer,
        options,
      },
      [audioData.buffer] // Transfer the ArrayBuffer
    );
  });
}

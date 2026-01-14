/**
 * Web Worker for Whisper transcription
 * Runs model loading and transcription off the main thread
 */

// Message types from main thread
interface LoadMessage {
  type: 'load';
  model: string;
  device: 'webgpu' | 'wasm';
}

interface TranscribeMessage {
  type: 'transcribe';
  audio: ArrayBuffer;
  options?: {
    task?: 'transcribe' | 'translate';
    language?: string;
  };
}

type IncomingMessage = LoadMessage | TranscribeMessage;

// Message types to main thread
interface ProgressMessage {
  type: 'progress';
  progress: number;
  status: string;
}

interface LoadedMessage {
  type: 'loaded';
}

interface TranscriptMessage {
  type: 'transcript';
  segments: Array<{
    text: string;
    start: number;
    end: number;
  }>;
}

interface ErrorMessage {
  type: 'error';
  message: string;
}

type OutgoingMessage = ProgressMessage | LoadedMessage | TranscriptMessage | ErrorMessage;

// Model mapping
const MODEL_MAP: Record<string, string> = {
  tiny: 'Xenova/whisper-tiny',
  base: 'Xenova/whisper-base',
  small: 'Xenova/whisper-small',
  medium: 'Xenova/whisper-medium',
  'distil-large-v3': 'distil-whisper/distil-large-v3',
  'distil-large-v2': 'distil-whisper/distil-large-v2',
};

const LOG_PREFIX = '[WhisperWorker]';

// Pipeline instance (kept alive for reuse)
let pipeline: any = null;
let isLoading = false;

// Send message to main thread
function send(message: OutgoingMessage) {
  self.postMessage(message);
}

// Handle incoming messages
self.onmessage = async (event: MessageEvent<IncomingMessage>) => {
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
async function handleLoad(message: LoadMessage) {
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

  console.log(LOG_PREFIX, `Loading model: ${hfModel} on ${device}`);

  try {
    // Dynamic import transformers.js
    const { pipeline: createPipeline } = await import('@huggingface/transformers');

    // Track progress
    const fileProgress: Record<string, number> = {};
    let lastReportedProgress = -1;

    pipeline = await createPipeline('automatic-speech-recognition', hfModel, {
      device,
      progress_callback: (progress: { status: string; progress?: number; file?: string }) => {
        if (progress.status === 'progress' && progress.progress !== undefined) {
          const file = progress.file?.split('/').pop() || 'unknown';
          fileProgress[file] = progress.progress;

          // Calculate average progress
          const files = Object.values(fileProgress);
          const avgProgress = Math.round(files.reduce((a, b) => a + b, 0) / Math.max(files.length, 1));

          // Only report if changed (debounce)
          if (avgProgress !== lastReportedProgress) {
            lastReportedProgress = avgProgress;
            send({ type: 'progress', progress: avgProgress, status: `Downloading ${file}...` });
          }
        } else if (progress.status === 'done' && progress.file) {
          const file = progress.file.split('/').pop() || '';
          console.log(LOG_PREFIX, `File complete: ${file}`);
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

// Transcribe audio
async function handleTranscribe(message: TranscribeMessage) {
  if (!pipeline) {
    send({ type: 'error', message: 'Model not loaded' });
    return;
  }

  const { audio, options = {} } = message;

  try {
    console.log(LOG_PREFIX, 'Converting audio...');

    // Convert ArrayBuffer to Float32Array at 16kHz
    const audioData = await arrayBufferToFloat32(audio);
    console.log(LOG_PREFIX, `Audio converted: ${audioData.length} samples`);

    console.log(LOG_PREFIX, 'Running transcription...');
    const result = await pipeline(audioData, {
      return_timestamps: true,
      task: options.task || 'transcribe',
      ...(options.language && { language: options.language }),
    });

    console.log(LOG_PREFIX, 'Transcription complete');

    // Parse result into segments
    const segments: Array<{ text: string; start: number; end: number }> = [];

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

// Convert ArrayBuffer (from audio blob) to Float32Array at 16kHz
async function arrayBufferToFloat32(buffer: ArrayBuffer): Promise<Float32Array> {
  // Create offline audio context for decoding
  const audioContext = new OfflineAudioContext(1, 1, 16000);

  try {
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
  } catch (err) {
    console.error(LOG_PREFIX, 'Audio decode failed:', err);
    throw err;
  }
}

// Export empty object for module syntax
export {};

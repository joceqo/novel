/**
 * Hook for browser-based speech-to-text transcription
 * Uses transformers.js Whisper - runs entirely in the browser
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { getSharedPipeline, isWhisperPreloaded } from "./whisper-preload";

const LOG_PREFIX = "[Transcription]";

export interface TranscriptWord {
  text: string;
  start: number; // ms
  end: number; // ms
}

export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
  words?: TranscriptWord[];
}

export type WhisperModel =
  | "tiny"
  | "base"
  | "small"
  | "medium"
  | "distil-large-v3"
  | "distil-large-v2";

export interface TranscriptionState {
  isModelLoading: boolean;
  modelLoadProgress: number;
  isRecording: boolean;
  isProcessing: boolean;
  partialTranscript: string;
  transcript: TranscriptSegment[];
  audioBlob: Blob | null;
  error: string | null;
}

export interface UseWhisperOptions {
  model?: WhisperModel;
  onPartialTranscript?: (text: string) => void;
  onTranscript?: (segments: TranscriptSegment[]) => void;
}

// Map our model names to HuggingFace model IDs (all multilingual)
const MODEL_MAP: Record<WhisperModel, string> = {
  // Original Whisper multilingual models
  "tiny": "Xenova/whisper-tiny",
  "base": "Xenova/whisper-base",
  "small": "Xenova/whisper-small",
  "medium": "Xenova/whisper-medium",
  // Distil-Whisper multilingual (smaller, faster, similar accuracy to large)
  "distil-large-v3": "distil-whisper/distil-large-v3",
  "distil-large-v2": "distil-whisper/distil-large-v2",
};

// Default to distil-large-v3 - multilingual, ~750MB, similar accuracy to large
const DEFAULT_MODEL: WhisperModel = "distil-large-v3";

// Types for transformers.js
interface TransformersModule {
  pipeline: (
    task: string,
    model: string,
    options?: { progress_callback?: (progress: ProgressEvent) => void }
  ) => Promise<TranscriptionPipeline>;
}

interface ProgressEvent {
  status: string;
  progress?: number;
  file?: string;
}

interface TranscriptionPipeline {
  (audio: Float32Array, options?: { return_timestamps?: boolean | "word" }): Promise<TranscriptionResult>;
}

interface TranscriptionResult {
  text: string;
  chunks?: Array<{
    text: string;
    timestamp: [number, number];
  }>;
}

export function useWhisperTranscription(options: UseWhisperOptions = {}) {
  const { model = DEFAULT_MODEL, onPartialTranscript, onTranscript } = options;

  const [state, setState] = useState<TranscriptionState>({
    isModelLoading: false,
    modelLoadProgress: 0,
    isRecording: false,
    isProcessing: false,
    partialTranscript: "",
    transcript: [],
    audioBlob: null,
    error: null,
  });

  const pipelineRef = useRef<TranscriptionPipeline | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const isRecordingRef = useRef<boolean>(false);

  // Check browser support
  const checkSupport = useCallback(() => {
    console.log(LOG_PREFIX, "checkSupport() - checking browser APIs");
    if (typeof window === "undefined") {
      console.log(LOG_PREFIX, "Not in browser environment");
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      console.error(LOG_PREFIX, "getUserMedia not supported");
      setState((s) => ({
        ...s,
        error: "Microphone access not supported in this browser.",
      }));
      return false;
    }
    console.log(LOG_PREFIX, "Browser support check PASSED");
    return true;
  }, []);

  // Load the Whisper model via transformers.js
  const loadModel = useCallback(
    async (modelName: WhisperModel = model) => {
      console.log(LOG_PREFIX, "loadModel() called with model:", modelName);

      if (pipelineRef.current) {
        console.log(LOG_PREFIX, "Model already loaded");
        return true;
      }

      // Check if model was preloaded globally
      const sharedPipeline = getSharedPipeline();
      if (sharedPipeline && isWhisperPreloaded()) {
        console.log(LOG_PREFIX, "Using preloaded model from global cache");
        pipelineRef.current = sharedPipeline as TranscriptionPipeline;
        setState((s) => ({
          ...s,
          isModelLoading: false,
          modelLoadProgress: 100,
        }));
        return true;
      }

      if (!checkSupport()) {
        return false;
      }

      setState((s) => ({
        ...s,
        isModelLoading: true,
        modelLoadProgress: 0,
        error: null,
      }));

      try {
        console.log(LOG_PREFIX, "Dynamically importing @huggingface/transformers...");
        const { pipeline } = await import("@huggingface/transformers") as TransformersModule;
        console.log(LOG_PREFIX, "Import successful");

        const hfModel = MODEL_MAP[modelName] || MODEL_MAP["small"];
        console.log(LOG_PREFIX, "Loading model:", hfModel);

        const transcriber = await pipeline(
          "automatic-speech-recognition",
          hfModel,
          {
            progress_callback: (progress: ProgressEvent) => {
              if (progress.status === "progress" && progress.progress !== undefined) {
                const pct = Math.round(progress.progress);
                console.log(LOG_PREFIX, `Loading: ${pct}% (${progress.file || ""})`);
                setState((s) => ({ ...s, modelLoadProgress: pct }));
              } else if (progress.status === "done") {
                console.log(LOG_PREFIX, "File loaded:", progress.file);
              }
            },
          }
        );

        pipelineRef.current = transcriber;
        console.log(LOG_PREFIX, "Model loaded successfully!");

        setState((s) => ({
          ...s,
          isModelLoading: false,
          modelLoadProgress: 100,
        }));
        return true;
      } catch (err) {
        console.error(LOG_PREFIX, "loadModel() FAILED:", err);
        const message = err instanceof Error ? err.message : "Failed to load model";
        setState((s) => ({
          ...s,
          isModelLoading: false,
          error: message,
        }));
        return false;
      }
    },
    [model, checkSupport]
  );

  // Start recording audio
  const startRecording = useCallback(async () => {
    console.log(LOG_PREFIX, "startRecording() called, isRecording:", state.isRecording);
    if (state.isRecording) {
      console.log(LOG_PREFIX, "Already recording, ignoring");
      return;
    }

    // Load model if not already loaded
    if (!pipelineRef.current) {
      console.log(LOG_PREFIX, "Model not loaded yet, loading now...");
      const loaded = await loadModel();
      if (!loaded) {
        console.error(LOG_PREFIX, "Model failed to load, aborting recording");
        return;
      }
    }

    try {
      console.log(LOG_PREFIX, "Requesting microphone access...");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;
      console.log(LOG_PREFIX, "Microphone access granted:", stream.getAudioTracks());

      // Set up MediaRecorder for audio blob
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/wav";
      console.log(LOG_PREFIX, "Using MIME type:", mimeType);

      const mediaRecorder = new MediaRecorder(stream, { mimeType });

      mediaRecorder.ondataavailable = (e) => {
        console.log(LOG_PREFIX, "MediaRecorder data available:", e.data.size, "bytes");
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onerror = (e) => {
        console.error(LOG_PREFIX, "MediaRecorder error:", e);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000);
      recordingStartTimeRef.current = Date.now();
      isRecordingRef.current = true;
      console.log(LOG_PREFIX, "MediaRecorder started");

      setState((s) => ({
        ...s,
        isRecording: true,
        partialTranscript: "",
        error: null,
      }));
      console.log(LOG_PREFIX, "Recording state updated to: recording");
    } catch (err) {
      console.error(LOG_PREFIX, "startRecording() FAILED:", err);
      const message = err instanceof Error ? err.message : "Failed to start recording";
      setState((s) => ({ ...s, error: message }));
    }
  }, [state.isRecording, loadModel]);

  // Stop recording and transcribe
  const stopRecording = useCallback(async () => {
    console.log(LOG_PREFIX, "stopRecording() called, isRecording:", state.isRecording);
    if (!state.isRecording) {
      console.log(LOG_PREFIX, "Not recording, ignoring");
      return null;
    }

    isRecordingRef.current = false;
    setState((s) => ({ ...s, isRecording: false, isProcessing: true }));
    console.log(LOG_PREFIX, "State updated to: processing");

    // Stop MediaRecorder
    const mediaRecorder = mediaRecorderRef.current;
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      console.log(LOG_PREFIX, "Stopping MediaRecorder...");
      mediaRecorder.stop();
    }

    // Stop audio stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    // Wait for final data
    console.log(LOG_PREFIX, "Waiting for final data...");
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Create audio blob
    const mimeType = mediaRecorder?.mimeType || "audio/webm";
    console.log(LOG_PREFIX, "Audio chunks collected:", audioChunksRef.current.length);
    const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
    console.log(LOG_PREFIX, "Audio blob created:", audioBlob.size, "bytes");

    if (audioBlob.size === 0) {
      console.error(LOG_PREFIX, "No audio data recorded");
      setState((s) => ({
        ...s,
        isProcessing: false,
        error: "No audio data recorded",
      }));
      return null;
    }

    // Convert blob to Float32Array for Whisper
    try {
      console.log(LOG_PREFIX, "Converting audio for transcription...");
      const audioData = await blobToFloat32Array(audioBlob);
      console.log(LOG_PREFIX, "Audio converted, samples:", audioData.length);

      if (!pipelineRef.current) {
        throw new Error("Whisper model not loaded");
      }

      console.log(LOG_PREFIX, "Running transcription...");
      const result = await pipelineRef.current(audioData, {
        return_timestamps: true,
      });
      console.log(LOG_PREFIX, "Transcription result:", result);

      // Parse result into segments
      const segments: TranscriptSegment[] = [];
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
          end: Date.now() - recordingStartTimeRef.current,
        });
      }

      const fullText = segments.map((s) => s.text).join(" ");
      console.log(LOG_PREFIX, "Final transcript:", fullText || "(empty)");

      setState((s) => ({
        ...s,
        isProcessing: false,
        transcript: segments,
        audioBlob,
        partialTranscript: fullText,
      }));

      onTranscript?.(segments);
      onPartialTranscript?.(fullText);

      return { segments, audioBlob };
    } catch (err) {
      console.error(LOG_PREFIX, "Transcription FAILED:", err);
      const message = err instanceof Error ? err.message : "Transcription failed";
      setState((s) => ({
        ...s,
        isProcessing: false,
        audioBlob,
        error: message,
      }));
      return { segments: [], audioBlob };
    }
  }, [state.isRecording, onTranscript, onPartialTranscript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (mediaRecorderRef.current?.state !== "inactive") {
        mediaRecorderRef.current?.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Reset state
  const reset = useCallback(() => {
    isRecordingRef.current = false;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setState({
      isModelLoading: false,
      modelLoadProgress: 0,
      isRecording: false,
      isProcessing: false,
      partialTranscript: "",
      transcript: [],
      audioBlob: null,
      error: null,
    });
    audioChunksRef.current = [];
  }, []);

  // Browser support check
  const isSupported =
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;

  // Sync with shared pipeline on mount/update
  useEffect(() => {
    if (!pipelineRef.current) {
      const sharedPipeline = getSharedPipeline();
      if (sharedPipeline && isWhisperPreloaded()) {
        console.log(LOG_PREFIX, "Syncing with preloaded model");
        pipelineRef.current = sharedPipeline as TranscriptionPipeline;
        setState((s) => ({
          ...s,
          isModelLoading: false,
          modelLoadProgress: 100,
        }));
      }
    }
  }, []);

  // Check if model is loaded (local or global)
  const isModelLoaded = pipelineRef.current !== null || isWhisperPreloaded();

  // Get current stream for visualization
  const stream = streamRef.current;

  return {
    ...state,
    loadModel,
    startRecording,
    stopRecording,
    reset,
    isSupported,
    isModelLoaded,
    stream,
  };
}

/**
 * Convert audio Blob to Float32Array at 16kHz for Whisper
 */
async function blobToFloat32Array(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const audioContext = new AudioContext({ sampleRate: 16000 });

  try {
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    // Get mono channel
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
  } finally {
    await audioContext.close();
  }
}

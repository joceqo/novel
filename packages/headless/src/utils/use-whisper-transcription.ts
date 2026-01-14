/**
 * Hook for browser-based speech-to-text transcription
 * Uses Web Worker with transformers.js Whisper - runs off the main thread
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { isWhisperPreloaded, transcribeWithWorker, preloadWhisperModel } from "./whisper-preload";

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
  /**
   * Custom transcription function - bypasses built-in browser Whisper.
   * Use this for desktop apps with local Whisper binary or external APIs.
   * Receives the audio blob and should return transcript segments.
   */
  transcribe?: (audioBlob: Blob) => Promise<TranscriptSegment[]>;
  onPartialTranscript?: (text: string) => void;
  onTranscript?: (segments: TranscriptSegment[]) => void;
}

// Default to small - multilingual, ~466MB, good balance of speed and accuracy
const DEFAULT_MODEL: WhisperModel = "small";

export function useWhisperTranscription(options: UseWhisperOptions = {}) {
  const { model = DEFAULT_MODEL, transcribe: customTranscribe, onPartialTranscript, onTranscript } = options;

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

  // Load the Whisper model (triggers preload if not already done)
  const loadModel = useCallback(
    async (modelName: WhisperModel = model) => {
      console.log(LOG_PREFIX, "loadModel() called with model:", modelName);

      // If using custom transcribe callback, no model loading needed
      if (customTranscribe) {
        console.log(LOG_PREFIX, "Using custom transcribe callback, skipping model load");
        return true;
      }

      // Check if already preloaded
      if (isWhisperPreloaded()) {
        console.log(LOG_PREFIX, "Model already preloaded in worker");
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
        console.log(LOG_PREFIX, "Starting model preload in worker...");

        const success = await preloadWhisperModel({
          model: modelName,
          onProgress: (progress, status) => {
            console.log(LOG_PREFIX, `Loading: ${progress}% - ${status}`);
            setState((s) => ({ ...s, modelLoadProgress: progress }));
          },
        });

        if (success) {
          console.log(LOG_PREFIX, "Model loaded successfully in worker!");
          setState((s) => ({
            ...s,
            isModelLoading: false,
            modelLoadProgress: 100,
          }));
          return true;
        } else {
          throw new Error("Failed to load model in worker");
        }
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
    [model, customTranscribe, checkSupport]
  );

  // Start recording audio
  const startRecording = useCallback(async () => {
    console.log(LOG_PREFIX, "startRecording() called, isRecording:", state.isRecording);
    if (state.isRecording) {
      console.log(LOG_PREFIX, "Already recording, ignoring");
      return;
    }

    // Ensure model is loaded (skip if using custom transcribe)
    if (!customTranscribe && !isWhisperPreloaded()) {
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
  }, [state.isRecording, loadModel, customTranscribe]);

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

    // Make audio blob available immediately (before transcription)
    // This allows UI to show audio player while transcription runs
    setState((s) => ({ ...s, audioBlob }));

    // Transcribe audio
    try {
      let segments: TranscriptSegment[];

      // Use custom transcribe callback if provided
      if (customTranscribe) {
        console.log(LOG_PREFIX, "Using custom transcribe callback...");
        segments = await customTranscribe(audioBlob);
        console.log(LOG_PREFIX, "Custom transcription result:", segments);
      } else {
        // Use worker-based transcription (non-blocking)
        console.log(LOG_PREFIX, "Sending audio to worker for transcription...");
        const audioBuffer = await audioBlob.arrayBuffer();

        const workerSegments = await transcribeWithWorker(audioBuffer, {
          task: "transcribe", // Keep original language (don't translate to English)
        });

        console.log(LOG_PREFIX, "Worker transcription result:", workerSegments);

        // Convert to TranscriptSegment format
        segments = workerSegments.map((seg) => ({
          text: seg.text,
          start: seg.start,
          end: seg.end,
        }));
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
  }, [state.isRecording, customTranscribe, onTranscript, onPartialTranscript]);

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

  // Check if model is loaded (worker ready or using custom transcribe)
  const isModelLoaded = !!customTranscribe || isWhisperPreloaded();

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

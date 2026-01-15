import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { TranscriptionCaptureComponent } from "./transcription-capture-component";
import type { TranscriptSegment, WhisperModel } from "../utils/use-whisper-transcription";

export interface TranscriptionCaptureAttributes {
  /** JSON stringified transcript segments */
  transcript: string;
  /** Audio blob URL or base64 */
  audioData: string | null;
  /** Screen capture base64 data URL */
  screenCapture: string | null;
  /** Webcam capture base64 data URL */
  webcamCapture: string | null;
  /** Recording state: idle | recording | processing | complete */
  recordingState: "idle" | "recording" | "processing" | "complete";
  /** Timestamp when captures were taken */
  capturedAt: number | null;
}

export interface TranscriptionCaptureOptions {
  HTMLAttributes: Record<string, unknown>;
  /** Whisper model to use (default: "small") */
  whisperModel?: WhisperModel;
  /**
   * Custom transcription function - bypasses built-in browser Whisper.
   * Use this for desktop apps with local Whisper binary or external APIs.
   * Receives the audio blob and optional language code (e.g., "french", "english").
   */
  transcribe?: (audioBlob: Blob, language?: string) => Promise<TranscriptSegment[]>;
  /** JPEG quality for captures (0-1) */
  captureQuality?: number;
  /** Max width for captured images */
  captureMaxWidth?: number;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    transcriptionCapture: {
      /** Insert a transcription capture block */
      setTranscriptionCapture: () => ReturnType;
    };
  }
}

/**
 * TranscriptionCapture Extension
 *
 * A TipTap node that combines:
 * - Browser-based speech-to-text using Whisper WASM
 * - BeReal-style dual capture (screen + webcam)
 * - Audio playback with transcript
 */
export const TranscriptionCapture = Node.create<TranscriptionCaptureOptions>({
  name: "transcriptionCapture",
  group: "block",
  draggable: true,
  atom: true,

  addOptions() {
    return {
      HTMLAttributes: {},
      whisperModel: "small" as WhisperModel,
      transcribe: undefined,
      captureQuality: 0.8,
      captureMaxWidth: 1920,
    };
  },

  addAttributes() {
    return {
      transcript: {
        default: "[]",
        parseHTML: (element) => element.getAttribute("data-transcript") || "[]",
        renderHTML: (attributes) => ({
          "data-transcript": attributes.transcript,
        }),
      },
      audioData: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-audio"),
        renderHTML: (attributes) => ({
          "data-audio": attributes.audioData,
        }),
      },
      screenCapture: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-screen"),
        renderHTML: (attributes) => ({
          "data-screen": attributes.screenCapture,
        }),
      },
      webcamCapture: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-webcam"),
        renderHTML: (attributes) => ({
          "data-webcam": attributes.webcamCapture,
        }),
      },
      recordingState: {
        default: "idle",
        parseHTML: (element) =>
          (element.getAttribute("data-state") as TranscriptionCaptureAttributes["recordingState"]) ||
          "idle",
        renderHTML: (attributes) => ({
          "data-state": attributes.recordingState,
        }),
      },
      capturedAt: {
        default: null,
        parseHTML: (element) => {
          const val = element.getAttribute("data-captured-at");
          return val ? Number.parseInt(val, 10) : null;
        },
        renderHTML: (attributes) => ({
          "data-captured-at": attributes.capturedAt?.toString() ?? null,
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="transcription-capture"]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "transcription-capture",
      }),
    ];
  },

  addCommands() {
    return {
      setTranscriptionCapture:
        () =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {},
          });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(TranscriptionCaptureComponent, {
      attrs: {
        ...this.options.HTMLAttributes,
        "data-whisper-model": this.options.whisperModel ?? "small",
        "data-capture-quality": String(this.options.captureQuality ?? 0.8),
        "data-capture-max-width": String(this.options.captureMaxWidth ?? 1920),
      },
    });
  },
});

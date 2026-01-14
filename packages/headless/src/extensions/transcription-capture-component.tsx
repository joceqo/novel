import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  useWhisperTranscription,
  type TranscriptSegment,
  type WhisperModel,
} from "../utils/use-whisper-transcription";
import { captureBeReal, isMediaCaptureSupported } from "../utils/media-capture";

const LOG_PREFIX = "[TranscriptionCapture]";

// Model sizes for display
const MODEL_SIZES: Record<string, string> = {
  "tiny": "~75MB",
  "tiny.en": "~75MB",
  "base": "~142MB",
  "base.en": "~142MB",
  "small": "~466MB",
  "small.en": "~466MB",
  "medium": "~1.5GB",
  "medium.en": "~1.5GB",
};

type RecordingState = "idle" | "recording" | "processing" | "complete";

export function TranscriptionCaptureComponent({
  node,
  updateAttributes,
}: NodeViewProps) {
  const attrs = node.attrs as {
    transcript: string;
    audioData: string | null;
    screenCapture: string | null;
    webcamCapture: string | null;
    recordingState: RecordingState;
    capturedAt: number | null;
    "data-whisper-model"?: WhisperModel;
  };

  const { transcript, audioData, screenCapture, webcamCapture, recordingState, capturedAt } = attrs;

  const [isCapturing, setIsCapturing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTime, setCurrentTime] = useState(0);

  // Get whisper model from data attribute or default (small multilingual - medium crashes browser)
  const whisperModel = attrs["data-whisper-model"] || "small";

  const whisper = useWhisperTranscription({
    model: whisperModel,
    onPartialTranscript: (text) => {
      // Optionally update UI with partial transcript during recording
    },
  });

  // Parse transcript JSON
  const segments: TranscriptSegment[] = transcript ? JSON.parse(transcript) : [];

  // Handle start recording
  const handleStartRecording = useCallback(async () => {
    console.log(LOG_PREFIX, "handleStartRecording() clicked");
    console.log(LOG_PREFIX, "Current whisper state:", {
      isModelLoading: whisper.isModelLoading,
      isRecording: whisper.isRecording,
      isProcessing: whisper.isProcessing,
      error: whisper.error,
      isSupported: whisper.isSupported,
    });
    updateAttributes({ recordingState: "recording" });
    console.log(LOG_PREFIX, "Calling whisper.startRecording()...");
    await whisper.startRecording();
    console.log(LOG_PREFIX, "whisper.startRecording() completed");
  }, [updateAttributes, whisper]);

  // Handle BeReal capture
  const handleCapture = useCallback(async () => {
    console.log(LOG_PREFIX, "handleCapture() clicked, isCapturing:", isCapturing);
    if (isCapturing) return;

    setIsCapturing(true);
    try {
      console.log(LOG_PREFIX, "Calling captureBeReal()...");
      const captures = await captureBeReal({
        quality: 0.8,
        maxWidth: 1920,
      });
      console.log(LOG_PREFIX, "captureBeReal() succeeded");

      updateAttributes({
        screenCapture: captures.screen,
        webcamCapture: captures.webcam,
        capturedAt: captures.timestamp,
      });
      console.log(LOG_PREFIX, "Attributes updated with captures");
    } catch (err) {
      console.error(LOG_PREFIX, "Capture failed:", err);
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing, updateAttributes]);

  // Handle stop recording
  const handleStopRecording = useCallback(async () => {
    console.log(LOG_PREFIX, "handleStopRecording() clicked");
    updateAttributes({ recordingState: "processing" });

    console.log(LOG_PREFIX, "Calling whisper.stopRecording()...");
    const result = await whisper.stopRecording();
    console.log(LOG_PREFIX, "whisper.stopRecording() result:", result ? "got result" : "no result");

    if (result) {
      console.log(LOG_PREFIX, "Converting audio blob to base64...");
      const audioBase64 = await blobToBase64(result.audioBlob);
      console.log(LOG_PREFIX, "Audio base64 length:", audioBase64?.length || 0);

      updateAttributes({
        transcript: JSON.stringify(result.segments),
        audioData: audioBase64,
        recordingState: "complete",
      });
      console.log(LOG_PREFIX, "Recording complete, attributes updated");
    } else {
      console.log(LOG_PREFIX, "No result, resetting to idle");
      updateAttributes({ recordingState: "idle" });
    }
  }, [updateAttributes, whisper]);

  // Handle delete node
  const handleDelete = useCallback(() => {
    // This would require editor access - for now just reset
    updateAttributes({
      transcript: "[]",
      audioData: null,
      screenCapture: null,
      webcamCapture: null,
      recordingState: "idle",
      capturedAt: null,
    });
  }, [updateAttributes]);

  // Handle retry transcription
  const handleRetryTranscription = useCallback(async () => {
    if (!audioData || isRetrying) return;

    console.log(LOG_PREFIX, "=== RETRY TRANSCRIPTION START ===");
    console.log(LOG_PREFIX, "Audio data length:", audioData.length);
    console.log(LOG_PREFIX, "Audio data type:", audioData.substring(0, 50));

    setIsRetrying(true);

    try {
      // Load model if not already loaded
      if (!whisper.isModelLoaded) {
        console.log(LOG_PREFIX, "Model not loaded, loading now...");
        const loaded = await whisper.loadModel();
        if (!loaded) {
          console.error(LOG_PREFIX, "Failed to load model for retry");
          return;
        }
        console.log(LOG_PREFIX, "Model loaded successfully");
      }

      // Convert base64 back to blob
      console.log(LOG_PREFIX, "Converting base64 to blob...");
      const response = await fetch(audioData);
      const audioBlob = await response.blob();
      console.log(LOG_PREFIX, "Audio blob created:", {
        size: audioBlob.size,
        type: audioBlob.type,
      });

      if (audioBlob.size === 0) {
        console.error(LOG_PREFIX, "Audio blob is empty!");
        return;
      }

      // Convert blob to Float32Array for Whisper
      console.log(LOG_PREFIX, "Converting blob to Float32Array...");
      const arrayBuffer = await audioBlob.arrayBuffer();
      console.log(LOG_PREFIX, "ArrayBuffer size:", arrayBuffer.byteLength);

      const audioContext = new AudioContext({ sampleRate: 16000 });
      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        console.log(LOG_PREFIX, "AudioBuffer decoded:", {
          duration: audioBuffer.duration,
          sampleRate: audioBuffer.sampleRate,
          numberOfChannels: audioBuffer.numberOfChannels,
          length: audioBuffer.length,
        });
      } catch (decodeErr) {
        console.error(LOG_PREFIX, "Failed to decode audio data:", decodeErr);
        await audioContext.close();
        return;
      }

      const channelData = audioBuffer.getChannelData(0);
      console.log(LOG_PREFIX, "Channel data length:", channelData.length);
      console.log(LOG_PREFIX, "Sample values (first 10):", Array.from(channelData.slice(0, 10)));
      console.log(LOG_PREFIX, "Sample values (last 10):", Array.from(channelData.slice(-10)));

      // Check if audio is silent
      let maxAmplitude = 0;
      let sumAmplitude = 0;
      for (let i = 0; i < channelData.length; i++) {
        const abs = Math.abs(channelData[i]);
        if (abs > maxAmplitude) maxAmplitude = abs;
        sumAmplitude += abs;
      }
      const avgAmplitude = sumAmplitude / channelData.length;
      console.log(LOG_PREFIX, "Audio amplitude:", {
        max: maxAmplitude,
        avg: avgAmplitude,
        isSilent: maxAmplitude < 0.001,
      });

      if (maxAmplitude < 0.001) {
        console.warn(LOG_PREFIX, "Audio appears to be silent or near-silent!");
      }

      // Resample to 16kHz if needed
      let audioDataForWhisper = channelData;
      if (audioBuffer.sampleRate !== 16000) {
        console.log(LOG_PREFIX, "Resampling from", audioBuffer.sampleRate, "to 16000 Hz");
        const ratio = audioBuffer.sampleRate / 16000;
        const newLength = Math.round(channelData.length / ratio);
        audioDataForWhisper = new Float32Array(newLength);
        for (let i = 0; i < newLength; i++) {
          const srcIndex = Math.round(i * ratio);
          const idx = Math.min(srcIndex, channelData.length - 1);
          audioDataForWhisper[i] = channelData[idx] ?? 0;
        }
        console.log(LOG_PREFIX, "Resampled to", audioDataForWhisper.length, "samples");
      }

      await audioContext.close();

      // Import and use transformers.js pipeline directly
      console.log(LOG_PREFIX, "Importing transformers.js...");
      const { pipeline } = await import("@huggingface/transformers");

      console.log(LOG_PREFIX, "Creating transcription pipeline...");
      const transcriber = await pipeline(
        "automatic-speech-recognition",
        "Xenova/whisper-tiny.en",
        { progress_callback: (p: { status: string; progress?: number }) => {
          if (p.status === "progress" && p.progress) {
            console.log(LOG_PREFIX, "Transcriber loading:", p.progress, "%");
          }
        }}
      );

      console.log(LOG_PREFIX, "Running transcription on", audioDataForWhisper.length, "samples...");
      const result = await transcriber(audioDataForWhisper, {
        return_timestamps: true,
      });
      console.log(LOG_PREFIX, "Transcription result:", JSON.stringify(result, null, 2));

      // Parse result
      const newSegments: TranscriptSegment[] = [];
      if (result.chunks && result.chunks.length > 0) {
        for (const chunk of result.chunks) {
          newSegments.push({
            text: chunk.text.trim(),
            start: chunk.timestamp[0] * 1000,
            end: chunk.timestamp[1] * 1000,
          });
        }
      } else if (result.text) {
        newSegments.push({
          text: result.text.trim(),
          start: 0,
          end: audioBuffer.duration * 1000,
        });
      }

      console.log(LOG_PREFIX, "Parsed segments:", newSegments);

      if (newSegments.length === 0 || (newSegments.length === 1 && !newSegments[0].text)) {
        console.warn(LOG_PREFIX, "No meaningful transcript generated");
        console.log(LOG_PREFIX, "This could be because:");
        console.log(LOG_PREFIX, "  - Audio is too short");
        console.log(LOG_PREFIX, "  - Audio is silent or has very low volume");
        console.log(LOG_PREFIX, "  - Audio format is not recognized");
        console.log(LOG_PREFIX, "  - Speech is not clear enough");
      }

      updateAttributes({
        transcript: JSON.stringify(newSegments),
      });
      console.log(LOG_PREFIX, "=== RETRY TRANSCRIPTION COMPLETE ===");

    } catch (err) {
      console.error(LOG_PREFIX, "Retry transcription failed:", err);
      if (err instanceof Error) {
        console.error(LOG_PREFIX, "Error name:", err.name);
        console.error(LOG_PREFIX, "Error message:", err.message);
        console.error(LOG_PREFIX, "Error stack:", err.stack);
      }
    } finally {
      setIsRetrying(false);
    }
  }, [audioData, isRetrying, whisper, updateAttributes]);

  // Update audio time for transcript highlighting
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime * 1000); // Convert to ms
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    return () => audio.removeEventListener("timeupdate", handleTimeUpdate);
  }, []);

  // Check browser support
  const isSupported = whisper.isSupported && isMediaCaptureSupported();

  return (
    <NodeViewWrapper
      className="transcription-capture-node my-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-700 dark:bg-neutral-900"
      data-drag-handle=""
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          <MicIcon className="h-4 w-4" />
          <span>Transcription + Capture</span>
        </div>
        {recordingState === "complete" && (
          <button
            type="button"
            onClick={handleDelete}
            className="rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-600 dark:hover:bg-neutral-800"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Not Supported Warning */}
      {!isSupported && (
        <div className="rounded-md bg-yellow-50 p-3 text-sm text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-200">
          <strong>Browser not supported:</strong>{" "}
          {!whisper.isSupported
            ? "Microphone access not available. Try Chrome, Edge, or Safari."
            : "Screen/camera capture not available."}
        </div>
      )}

      {/* Model Preload Toast */}
      {isSupported && recordingState === "idle" && !whisper.isModelLoaded && !whisper.isModelLoading && (
        <div className="mb-3 flex items-center justify-between rounded-md bg-blue-50 px-3 py-2 dark:bg-blue-900/30">
          <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
            <DownloadIcon className="h-4 w-4" />
            <span>Whisper {whisperModel} not loaded ({MODEL_SIZES[whisperModel] || "~1GB"})</span>
          </div>
          <button
            type="button"
            onClick={() => whisper.loadModel()}
            className="rounded bg-blue-500 px-3 py-1 text-xs font-medium text-white transition hover:bg-blue-600"
          >
            Preload Now
          </button>
        </div>
      )}

      {/* Idle State */}
      {isSupported && recordingState === "idle" && (
        <div className="flex flex-col items-center gap-3 py-8">
          <button
            type="button"
            onClick={handleStartRecording}
            disabled={whisper.isModelLoading}
            className="flex items-center gap-2 rounded-full bg-red-500 px-6 py-3 text-white transition hover:bg-red-600 disabled:opacity-50"
          >
            <MicIcon className="h-5 w-5" />
            {whisper.isModelLoading ? "Loading Whisper..." : whisper.isModelLoaded ? "Start Recording" : "Start Recording (will download model)"}
          </button>
          {whisper.isModelLoading && (
            <div className="flex flex-col items-center gap-2">
              <div className="h-2 w-48 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${whisper.modelLoadProgress}%` }}
                />
              </div>
              <div className="text-sm text-neutral-500">
                Downloading Whisper model... {whisper.modelLoadProgress}%
              </div>
            </div>
          )}
          {whisper.error && (
            <div className="text-sm text-red-500">{whisper.error}</div>
          )}
        </div>
      )}

      {/* Recording State */}
      {recordingState === "recording" && (
        <RecordingStateUI
          whisper={whisper}
          handleCapture={handleCapture}
          handleStopRecording={handleStopRecording}
          isCapturing={isCapturing}
          screenCapture={screenCapture}
          webcamCapture={webcamCapture}
        />
      )}

      {/* Processing State */}
      {recordingState === "processing" && (
        <div className="flex flex-col items-center gap-3 py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-300 border-t-blue-500" />
          <span className="text-sm text-neutral-500">Processing transcription...</span>
        </div>
      )}

      {/* Complete State */}
      {recordingState === "complete" && (
        <div className="flex flex-col gap-4">
          {/* BeReal Captures */}
          {(screenCapture || webcamCapture) && (
            <div className="flex gap-3">
              {screenCapture && (
                <div className="flex-1">
                  <div className="mb-1 text-xs font-medium text-neutral-500">Screen</div>
                  <img
                    src={screenCapture}
                    alt="Screen capture"
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700"
                  />
                </div>
              )}
              {webcamCapture && (
                <div className="flex-1">
                  <div className="mb-1 text-xs font-medium text-neutral-500">Webcam</div>
                  <img
                    src={webcamCapture}
                    alt="Webcam capture"
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700"
                  />
                </div>
              )}
            </div>
          )}

          {/* Capture timestamp */}
          {capturedAt && (
            <div className="text-xs text-neutral-400">
              Captured at {new Date(capturedAt).toLocaleString()}
            </div>
          )}

          {/* Audio Player */}
          {audioData && (
            <AudioPlayer audioData={audioData} audioRef={audioRef} />
          )}

          {/* Transcript */}
          {segments.length > 0 && (
            <div className="rounded-lg bg-white p-4 dark:bg-neutral-800">
              <div className="mb-2 text-xs font-medium text-neutral-500">Transcript</div>
              <div className="space-y-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                {segments.map((segment, i) => (
                  <p key={i}>{segment.text}</p>
                ))}
              </div>
            </div>
          )}

          {/* No transcript */}
          {segments.length === 0 && (
            <div className="rounded-lg bg-neutral-100 p-4 dark:bg-neutral-800">
              <div className="mb-3 text-center text-sm text-neutral-500">
                No transcript available
              </div>
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleRetryTranscription}
                  disabled={isRetrying || !audioData}
                  className="flex items-center gap-2 rounded-md bg-blue-500 px-4 py-2 text-sm text-white transition hover:bg-blue-600 disabled:opacity-50"
                >
                  <RefreshIcon className={`h-4 w-4 ${isRetrying ? "animate-spin" : ""}`} />
                  {isRetrying ? "Retrying..." : "Retry Transcription"}
                </button>
                <div className="text-xs text-neutral-400">
                  Check browser console for detailed logs
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}

// Utility to convert Blob to base64
async function blobToBase64(blob: Blob | null): Promise<string | null> {
  if (!blob) return null;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Simple icon components
function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
  );
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <rect x="6" y="6" width="12" height="12" rx="1" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

// Scrolling waveform visualization component
function ScrollingWaveform({
  amplitude,
  color = "#ef4444",
  height = 32,
  width = 200,
  barWidth = 3,
  gap = 2,
  minBarHeight = 4,
  maxBarHeight,
}: {
  amplitude: number; // 0-100
  color?: string;
  height?: number;
  width?: number;
  barWidth?: number;
  gap?: number;
  minBarHeight?: number;
  maxBarHeight?: number;
}) {
  const resolvedMaxBarHeight = maxBarHeight ?? height - 4;
  const maxBars = Math.floor(width / (barWidth + gap));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const amplitudesRef = useRef<number[]>([]);
  const amplitudeRef = useRef(amplitude);
  const dprRef = useRef(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);

  amplitudeRef.current = amplitude;

  // Setup canvas with HiDPI support
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    dprRef.current = dpr;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, [width, height]);

  // Animation loop
  useEffect(() => {
    amplitudesRef.current = [];
    let animationId: number;

    const draw = () => {
      const amp = amplitudeRef.current;
      // Normalize: 0-30 is silent, 30-70 is normal range
      const linear = amp < 10 ? 0 : Math.min((amp - 10) / 60, 1);
      const normalized = Math.pow(linear, 0.6); // Power curve for better visuals

      amplitudesRef.current.push(normalized);
      if (amplitudesRef.current.length > maxBars) {
        amplitudesRef.current = amplitudesRef.current.slice(-maxBars);
      }

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, width, height);

      const amplitudes = amplitudesRef.current;
      const startX = width - amplitudes.length * (barWidth + gap);

      ctx.fillStyle = color;
      amplitudes.forEach((a, index) => {
        const barHeight = minBarHeight + a * (resolvedMaxBarHeight - minBarHeight);
        const x = startX + index * (barWidth + gap);
        const y = (height - barHeight) / 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
        ctx.fill();
      });

      animationId = requestAnimationFrame(draw);
    };

    // Draw at ~30fps for smooth animation
    const interval = setInterval(() => {
      cancelAnimationFrame(animationId);
      draw();
    }, 33);

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(animationId);
    };
  }, [color, height, width, barWidth, gap, minBarHeight, resolvedMaxBarHeight, maxBars]);

  return (
    <div
      className="relative overflow-hidden rounded-lg bg-red-50 dark:bg-red-900/20"
      style={{ width, height, minWidth: width, minHeight: height }}
    >
      <canvas ref={canvasRef} style={{ width, height }} />
      {/* Left fade */}
      <div
        className="pointer-events-none absolute left-0 top-0 h-full w-4"
        style={{ background: "linear-gradient(to right, rgb(254 242 242), transparent)" }}
      />
      {/* Right fade */}
      <div
        className="pointer-events-none absolute right-0 top-0 h-full w-4"
        style={{ background: "linear-gradient(to left, rgb(254 242 242), transparent)" }}
      />
    </div>
  );
}

// Recording state UI component with waveform visualization
function RecordingStateUI({
  whisper,
  handleCapture,
  handleStopRecording,
  isCapturing,
  screenCapture,
  webcamCapture,
}: {
  whisper: ReturnType<typeof useWhisperTranscription>;
  handleCapture: () => void;
  handleStopRecording: () => void;
  isCapturing: boolean;
  screenCapture: string | null;
  webcamCapture: string | null;
}) {
  const amplitude = useAudioAmplitude(whisper.stream);

  return (
    <div className="flex flex-col gap-4">
      {/* Recording indicator with waveform */}
      <div className="flex flex-col items-center gap-3 py-4">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
          </span>
          <span className="text-lg font-medium text-red-500">Recording...</span>
        </div>
        {/* Waveform visualization */}
        <ScrollingWaveform
          amplitude={amplitude}
          color="#ef4444"
          height={40}
          width={280}
          barWidth={3}
          gap={2}
          minBarHeight={4}
        />
      </div>

      {/* Partial transcript */}
      {whisper.partialTranscript && (
        <div className="rounded-md bg-white p-3 text-sm italic text-neutral-500 dark:bg-neutral-800">
          {whisper.partialTranscript}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleCapture}
          disabled={isCapturing}
          className="flex items-center gap-2 rounded-md bg-blue-500 px-4 py-2 text-white transition hover:bg-blue-600 disabled:opacity-50"
        >
          <CameraIcon className="h-4 w-4" />
          {isCapturing ? "Capturing..." : "Capture BeReal"}
        </button>
        <button
          type="button"
          onClick={handleStopRecording}
          className="flex items-center gap-2 rounded-md bg-neutral-700 px-4 py-2 text-white transition hover:bg-neutral-800"
        >
          <StopIcon className="h-4 w-4" />
          Stop Recording
        </button>
      </div>

      {/* Capture preview during recording */}
      {(screenCapture || webcamCapture) && (
        <div className="mt-2 flex gap-2">
          {screenCapture && (
            <img
              src={screenCapture}
              alt="Screen capture"
              className="h-24 w-auto rounded border border-neutral-200 dark:border-neutral-700"
            />
          )}
          {webcamCapture && (
            <img
              src={webcamCapture}
              alt="Webcam capture"
              className="h-24 w-auto rounded border border-neutral-200 dark:border-neutral-700"
            />
          )}
        </div>
      )}
    </div>
  );
}

// Hook to get real-time audio amplitude from a MediaStream
function useAudioAmplitude(stream: MediaStream | null): number {
  const [amplitude, setAmplitude] = useState(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!stream) {
      setAmplitude(0);
      return;
    }

    const audioContext = new AudioContext();
    audioContextRef.current = audioContext;

    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyserRef.current = analyser;

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let animationId: number;

    const updateAmplitude = () => {
      analyser.getByteFrequencyData(dataArray);
      // Calculate average amplitude
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      // Convert to 0-100 scale
      setAmplitude((avg / 255) * 100);
      animationId = requestAnimationFrame(updateAmplitude);
    };

    updateAmplitude();

    return () => {
      cancelAnimationFrame(animationId);
      source.disconnect();
      analyser.disconnect();
      audioContext.close();
    };
  }, [stream]);

  return amplitude;
}

// Waveform-based audio player component
function AudioPlayer({
  audioData,
  audioRef,
}: {
  audioData: string;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [waveformData, setWaveformData] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const internalAudioRef = useRef<HTMLAudioElement>(null);
  const waveformRef = useRef<HTMLDivElement>(null);

  const actualAudioRef = audioRef.current ? audioRef : internalAudioRef;

  // Analyze audio and generate waveform data
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;

    const analyzeAudio = async () => {
      try {
        setIsLoading(true);
        console.log("[WaveformPlayer] Analyzing audio...");

        // Convert base64 to blob
        const response = await fetch(audioData);
        const blob = await response.blob();
        url = URL.createObjectURL(blob);
        setBlobUrl(url);

        // Decode audio to get waveform and accurate duration
        const arrayBuffer = await blob.arrayBuffer();
        const audioContext = new AudioContext();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        if (cancelled) {
          await audioContext.close();
          return;
        }

        // Get accurate duration from decoded audio
        setDuration(audioBuffer.duration);
        console.log("[WaveformPlayer] Duration:", audioBuffer.duration);

        // Generate waveform data (downsample to ~100 bars)
        const channelData = audioBuffer.getChannelData(0);
        const samples = 100;
        const blockSize = Math.floor(channelData.length / samples);
        const waveform: number[] = [];

        for (let i = 0; i < samples; i++) {
          let sum = 0;
          for (let j = 0; j < blockSize; j++) {
            sum += Math.abs(channelData[i * blockSize + j] || 0);
          }
          waveform.push(sum / blockSize);
        }

        // Normalize waveform (0-1)
        const max = Math.max(...waveform, 0.01);
        const normalized = waveform.map((v) => v / max);
        setWaveformData(normalized);

        await audioContext.close();
        setIsLoading(false);
        console.log("[WaveformPlayer] Ready");
      } catch (err) {
        console.error("[WaveformPlayer] Error:", err);
        setIsLoading(false);
      }
    };

    analyzeAudio();

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [audioData]);

  // Track playback time
  useEffect(() => {
    const audio = actualAudioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleEnded = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
    };
  }, [actualAudioRef, blobUrl]);

  const togglePlay = useCallback(() => {
    const audio = actualAudioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
  }, [actualAudioRef, isPlaying]);

  const handleWaveformClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const audio = actualAudioRef.current;
      const container = waveformRef.current;
      if (!audio || !container || duration === 0) return;

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percent = x / rect.width;
      audio.currentTime = percent * duration;
    },
    [actualAudioRef, duration]
  );

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const progress = duration > 0 ? currentTime / duration : 0;

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-neutral-100 p-4 dark:bg-neutral-800">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-blue-500" />
        <span className="text-sm text-neutral-500">Analyzing audio...</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-neutral-100 p-3 dark:bg-neutral-800">
      <div className="flex items-center gap-3">
        {/* Play/Pause button */}
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-500 text-white transition hover:bg-blue-600"
        >
          {isPlaying ? (
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg className="h-4 w-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        {/* Waveform */}
        <div
          ref={waveformRef}
          onClick={handleWaveformClick}
          className="relative flex h-12 flex-1 cursor-pointer items-end gap-0.5 rounded bg-neutral-200/50 px-1 dark:bg-neutral-700/50"
        >
          {waveformData.length > 0 ? (
            waveformData.map((amplitude, i) => {
              const isPlayed = i / waveformData.length < progress;
              const barHeight = Math.max(amplitude * 40, 4); // 4px min, 40px max
              return (
                <div
                  key={i}
                  className={`w-1 rounded-t-sm transition-colors ${
                    isPlayed ? "bg-blue-500" : "bg-neutral-400 dark:bg-neutral-500"
                  }`}
                  style={{ height: `${barHeight}px` }}
                />
              );
            })
          ) : (
            // Fallback: simple progress bar if no waveform data
            <div className="absolute inset-0 flex items-center px-1">
              <div className="h-1 flex-1 rounded bg-neutral-300 dark:bg-neutral-600">
                <div
                  className="h-full rounded bg-blue-500 transition-all"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Time display */}
        <div className="flex-shrink-0 text-xs text-neutral-500 tabular-nums">
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>
      </div>

      {/* Hidden audio element */}
      <audio ref={actualAudioRef} src={blobUrl || undefined} preload="auto" className="hidden" />
    </div>
  );
}

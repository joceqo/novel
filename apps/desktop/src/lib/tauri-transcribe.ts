import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

/**
 * Convert any audio blob to WAV format (16kHz mono)
 * Required because whisper.cpp expects WAV input
 */
async function convertToWav(audioBlob: Blob): Promise<Blob> {
  console.log('[TauriTranscribe] convertToWav: input', audioBlob.size, 'bytes, type:', audioBlob.type);

  const audioContext = new AudioContext({ sampleRate: 16000 });
  const arrayBuffer = await audioBlob.arrayBuffer();
  console.log('[TauriTranscribe] convertToWav: arrayBuffer', arrayBuffer.byteLength, 'bytes');

  // Decode the audio (works with WebM, MP4, etc.)
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
  console.log('[TauriTranscribe] convertToWav: decoded', audioBuffer.duration, 's,', audioBuffer.sampleRate, 'Hz,', audioBuffer.numberOfChannels, 'ch');

  // Resample to 16kHz mono
  const targetLength = Math.ceil(audioBuffer.duration * 16000);
  console.log('[TauriTranscribe] convertToWav: target samples:', targetLength);

  const offlineContext = new OfflineAudioContext(1, targetLength, 16000);
  const source = offlineContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineContext.destination);
  source.start();

  const renderedBuffer = await offlineContext.startRendering();
  const samples = renderedBuffer.getChannelData(0);

  // Log sample statistics
  let maxAmp = 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const abs = Math.abs(sample);
    if (abs > maxAmp) maxAmp = abs;
    sumSquares += sample * sample;
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  console.log('[TauriTranscribe] convertToWav: samples', samples.length, ', maxAmp:', maxAmp.toFixed(4), ', RMS:', rms.toFixed(4));

  // Encode as WAV
  const wavBuffer = encodeWav(samples, 16000);

  await audioContext.close();

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

/**
 * Encode Float32Array samples to WAV format
 */
function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // WAV header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size
  view.setUint16(20, 1, true); // AudioFormat (PCM)
  view.setUint16(22, 1, true); // NumChannels (mono)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);

  // Convert samples to 16-bit PCM
  const offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(offset + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }

  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
}

export interface ModelStatus {
  isDownloaded: boolean;
  modelPath: string | null;
  modelSize: number;
  modelName: string;
}

export interface DownloadProgress {
  progress: number;
  bytesDownloaded: number;
  totalBytes: number;
  status: string;
}

export interface TranscriptionProgress {
  progress: number;
  status: string;
}

/**
 * Check if the Whisper model is downloaded and ready
 */
export async function getModelStatus(): Promise<ModelStatus> {
  return invoke('get_model_status');
}

/**
 * Download the Whisper model with progress events
 */
export async function downloadModel(
  model: string = 'medium',
  onProgress?: (progress: DownloadProgress) => void
): Promise<void> {
  let unlisten: UnlistenFn | undefined;

  if (onProgress) {
    unlisten = await listen<DownloadProgress>('model-download-progress', (event) => {
      onProgress(event.payload);
    });
  }

  try {
    await invoke('download_model', { model });
  } finally {
    unlisten?.();
  }
}

/**
 * Custom transcribe function for useWhisperTranscription hook
 * This bypasses browser Whisper entirely and uses native whisper.cpp
 */
export async function transcribeWithWhisperCpp(
  audioBlob: Blob,
  language?: string | null,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<TranscriptSegment[]> {
  console.log('[TauriTranscribe] Starting transcription, input blob:', audioBlob.size, 'bytes, type:', audioBlob.type);

  let unlisten: UnlistenFn | undefined;

  if (onProgress) {
    unlisten = await listen<TranscriptionProgress>('transcription-progress', (event) => {
      onProgress(event.payload);
    });
  }

  try {
    // Convert to WAV format (whisper.cpp requires WAV)
    console.log('[TauriTranscribe] Converting to WAV...');
    const wavBlob = await convertToWav(audioBlob);
    console.log('[TauriTranscribe] WAV blob:', wavBlob.size, 'bytes');

    const arrayBuffer = await wavBlob.arrayBuffer();
    const audioData = Array.from(new Uint8Array(arrayBuffer));
    console.log('[TauriTranscribe] Sending', audioData.length, 'bytes to Rust');

    const result = await invoke<TranscriptSegment[]>('transcribe_audio', {
      audioData,
      language: language ?? null,
    });

    console.log('[TauriTranscribe] Result:', result);
    return result;
  } finally {
    unlisten?.();
  }
}

/**
 * Create a transcribe function bound to use whisper.cpp
 * Compatible with the `transcribe` option in TranscriptionCapture.configure()
 */
export function createTauriTranscriber() {
  return async (audioBlob: Blob, language?: string): Promise<TranscriptSegment[]> => {
    console.log('[TauriTranscribe] createTauriTranscriber called with language:', language);
    return transcribeWithWhisperCpp(audioBlob, language);
  };
}

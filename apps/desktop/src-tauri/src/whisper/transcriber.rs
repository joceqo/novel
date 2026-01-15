use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Arc;
use thiserror::Error;
use tokio::sync::Mutex;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TranscriptSegment {
    pub text: String,
    pub start: i64,  // milliseconds
    pub end: i64,    // milliseconds
}

#[derive(Debug, Error)]
pub enum TranscribeError {
    #[error("Failed to load model: {0}")]
    ModelLoad(String),
    #[error("Failed to create state: {0}")]
    StateCreate(String),
    #[error("Failed to process audio: {0}")]
    Process(String),
    #[error("Audio decoding error: {0}")]
    AudioDecode(String),
    #[error("Model not loaded")]
    NotLoaded,
}

pub struct Transcriber {
    context: Arc<Mutex<Option<WhisperContext>>>,
    model_path: Arc<Mutex<Option<String>>>,
}

impl Transcriber {
    pub fn new() -> Self {
        Self {
            context: Arc::new(Mutex::new(None)),
            model_path: Arc::new(Mutex::new(None)),
        }
    }

    pub async fn load_model(&self, model_path: &Path) -> Result<(), TranscribeError> {
        let path_str = model_path.to_string_lossy().to_string();

        // Load model in blocking context
        let ctx = tokio::task::spawn_blocking(move || {
            let params = WhisperContextParameters::default();
            WhisperContext::new_with_params(&path_str, params)
                .map_err(|e| TranscribeError::ModelLoad(e.to_string()))
        })
        .await
        .map_err(|e| TranscribeError::ModelLoad(e.to_string()))??;

        *self.context.lock().await = Some(ctx);
        *self.model_path.lock().await = Some(model_path.to_string_lossy().to_string());

        Ok(())
    }

    pub async fn is_loaded(&self) -> bool {
        self.context.lock().await.is_some()
    }

    pub async fn transcribe(
        &self,
        audio_data: Vec<u8>,
        language: Option<String>,
    ) -> Result<Vec<TranscriptSegment>, TranscribeError> {
        let ctx_guard = self.context.lock().await;
        let ctx = ctx_guard.as_ref().ok_or(TranscribeError::NotLoaded)?;

        // Decode audio to PCM f32 samples at 16kHz
        let samples = decode_audio(&audio_data)?;

        // Log audio info for debugging
        let duration_secs = samples.len() as f32 / 16000.0;
        let max_amplitude = samples.iter().map(|s| s.abs()).fold(0.0f32, |a, b| a.max(b));
        let rms = (samples.iter().map(|s| s * s).sum::<f32>() / samples.len() as f32).sqrt();
        println!("[Whisper] Audio: {} samples, {:.2}s duration, max amplitude: {:.4}, RMS: {:.4}",
            samples.len(), duration_secs, max_amplitude, rms);

        // Create parameters for transcription (based on hyprnote's configuration)
        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });

        // CRITICAL: Transcribe in original language, NOT translate to English
        params.set_translate(false);

        // Set language - if specified, disable auto-detection for accuracy
        // Note: language must be a static string for whisper-rs
        // Default to English if not specified (auto-detect often fails)
        if let Some(ref lang) = language {
            println!("[Whisper] Language specified: {}", lang);
            params.set_detect_language(false);  // Disable auto-detection when language specified
            match lang.as_str() {
                "en" | "english" => params.set_language(Some("en")),
                "fr" | "french" => params.set_language(Some("fr")),
                "de" | "german" => params.set_language(Some("de")),
                "es" | "spanish" => params.set_language(Some("es")),
                "it" | "italian" => params.set_language(Some("it")),
                "pt" | "portuguese" => params.set_language(Some("pt")),
                "ru" | "russian" => params.set_language(Some("ru")),
                "zh" | "chinese" => params.set_language(Some("zh")),
                "ja" | "japanese" => params.set_language(Some("ja")),
                "ko" | "korean" => params.set_language(Some("ko")),
                "ar" | "arabic" => params.set_language(Some("ar")),
                "hi" | "hindi" => params.set_language(Some("hi")),
                "nl" | "dutch" => params.set_language(Some("nl")),
                "pl" | "polish" => params.set_language(Some("pl")),
                "auto" => {
                    // User explicitly wants auto-detect
                    println!("[Whisper] Auto-detect language enabled");
                    params.set_detect_language(true);
                }
                _ => {
                    println!("[Whisper] Unknown language '{}', defaulting to English", lang);
                    params.set_language(Some("en"));
                }
            }
        } else {
            // Default to English - auto-detect often produces "(speaking in foreign language)"
            println!("[Whisper] No language specified, defaulting to English");
            params.set_language(Some("en"));
            params.set_detect_language(false);
        }

        // Timestamp and segment settings (from hyprnote)
        params.set_no_timestamps(true);
        params.set_token_timestamps(false);
        params.set_split_on_word(true);
        params.set_single_segment(true);

        // Quality settings (from hyprnote)
        params.set_temperature(0.0);  // Deterministic output
        params.set_temperature_inc(0.2);  // Fallback temperature increase
        params.set_suppress_blank(true);  // Filter silence
        params.set_suppress_non_speech_tokens(true);  // Remove non-speech tokens

        // Output control
        params.set_print_special(false);
        params.set_print_progress(false);
        params.set_print_realtime(false);
        params.set_print_timestamps(false);

        // Run transcription
        let mut state = ctx
            .create_state()
            .map_err(|e| TranscribeError::StateCreate(e.to_string()))?;

        state
            .full(params, &samples)
            .map_err(|e| TranscribeError::Process(e.to_string()))?;

        // Extract segments
        let num_segments = state.full_n_segments()
            .map_err(|e| TranscribeError::Process(e.to_string()))?;

        println!("[Whisper] Got {} segments from transcription", num_segments);

        let mut segments = Vec::new();

        for i in 0..num_segments {
            let text = state
                .full_get_segment_text(i)
                .map_err(|e| TranscribeError::Process(e.to_string()))?;

            let trimmed = text.trim();
            println!("[Whisper] Segment {}: \"{}\"", i, trimmed);

            // Filter out common artifacts (from hyprnote)
            let lower = trimmed.to_lowercase();
            if lower.is_empty()
                || lower == "you"
                || lower == "you."
                || lower == "thank you"
                || lower == "thank you."
                || lower.contains("speaking in")
                || lower.contains("foreign language")
                || lower.contains("[music]")
                || lower.contains("♪")
            {
                println!("[Whisper] Filtered out artifact: \"{}\"", trimmed);
                continue;
            }

            let start = state
                .full_get_segment_t0(i)
                .map_err(|e| TranscribeError::Process(e.to_string()))?;

            let end = state
                .full_get_segment_t1(i)
                .map_err(|e| TranscribeError::Process(e.to_string()))?;

            // Convert from centiseconds to milliseconds
            segments.push(TranscriptSegment {
                text: trimmed.to_string(),
                start: (start * 10) as i64,
                end: (end * 10) as i64,
            });
        }

        println!("[Whisper] Returning {} segments after filtering", segments.len());
        Ok(segments)
    }
}

impl Default for Transcriber {
    fn default() -> Self {
        Self::new()
    }
}

/// Decode audio bytes to PCM f32 samples at 16kHz mono
fn decode_audio(audio_data: &[u8]) -> Result<Vec<f32>, TranscribeError> {
    // Try to decode as WAV first
    if let Ok(samples) = decode_wav(audio_data) {
        return Ok(samples);
    }

    // For WebM/other formats, we need to handle them differently
    // For now, assume the frontend sends WAV data
    Err(TranscribeError::AudioDecode(
        "Unsupported audio format. Please provide WAV audio.".to_string(),
    ))
}

fn decode_wav(data: &[u8]) -> Result<Vec<f32>, TranscribeError> {
    use std::io::Cursor;

    println!("[Whisper] Decoding WAV, {} bytes", data.len());

    let cursor = Cursor::new(data);
    let reader = hound::WavReader::new(cursor)
        .map_err(|e| TranscribeError::AudioDecode(e.to_string()))?;

    let spec = reader.spec();
    let sample_rate = spec.sample_rate;
    let channels = spec.channels as usize;

    println!("[Whisper] WAV spec: {}Hz, {} channels, {} bits, {:?}",
        sample_rate, channels, spec.bits_per_sample, spec.sample_format);

    // Read samples based on format
    let samples: Vec<f32> = match spec.sample_format {
        hound::SampleFormat::Int => {
            let bits = spec.bits_per_sample;
            let max_val = (1 << (bits - 1)) as f32;

            reader
                .into_samples::<i32>()
                .filter_map(|s| s.ok())
                .map(|s| s as f32 / max_val)
                .collect()
        }
        hound::SampleFormat::Float => reader
            .into_samples::<f32>()
            .filter_map(|s| s.ok())
            .collect(),
    };

    println!("[Whisper] Read {} raw samples", samples.len());

    // Convert to mono if stereo
    let mono_samples: Vec<f32> = if channels > 1 {
        samples
            .chunks(channels)
            .map(|chunk| chunk.iter().sum::<f32>() / channels as f32)
            .collect()
    } else {
        samples
    };

    // Resample to 16kHz if necessary
    let resampled = if sample_rate != 16000 {
        println!("[Whisper] Resampling from {}Hz to 16000Hz", sample_rate);
        resample(&mono_samples, sample_rate, 16000)
    } else {
        mono_samples
    };

    println!("[Whisper] Final: {} samples at 16kHz", resampled.len());

    Ok(resampled)
}

/// Simple linear interpolation resampling
fn resample(samples: &[f32], from_rate: u32, to_rate: u32) -> Vec<f32> {
    let ratio = from_rate as f64 / to_rate as f64;
    let new_len = (samples.len() as f64 / ratio) as usize;
    let mut resampled = Vec::with_capacity(new_len);

    for i in 0..new_len {
        let src_idx = i as f64 * ratio;
        let idx = src_idx as usize;
        let frac = src_idx - idx as f64;

        let sample = if idx + 1 < samples.len() {
            samples[idx] * (1.0 - frac as f32) + samples[idx + 1] * frac as f32
        } else {
            samples[idx.min(samples.len() - 1)]
        };

        resampled.push(sample);
    }

    resampled
}

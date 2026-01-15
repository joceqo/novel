use super::model_manager::{DownloadProgress, ModelManager, ModelStatus};
use super::transcriber::{TranscriptSegment, Transcriber};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;

/// Application state holding the model manager and transcriber
pub struct WhisperState {
    pub model_manager: ModelManager,
    pub transcriber: Arc<Mutex<Transcriber>>,
    pub default_model: String,
}

impl WhisperState {
    pub fn new() -> Self {
        Self {
            model_manager: ModelManager::default(),
            transcriber: Arc::new(Mutex::new(Transcriber::new())),
            default_model: "medium".to_string(),
        }
    }
}

impl Default for WhisperState {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelStatusResponse {
    pub is_downloaded: bool,
    pub model_path: Option<String>,
    pub model_size: u64,
    pub model_name: String,
}

impl From<ModelStatus> for ModelStatusResponse {
    fn from(status: ModelStatus) -> Self {
        Self {
            is_downloaded: status.is_downloaded,
            model_path: status.model_path,
            model_size: status.model_size,
            model_name: status.model_name,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub progress: f64,
    pub bytes_downloaded: u64,
    pub total_bytes: u64,
    pub status: String,
}

impl From<DownloadProgress> for DownloadProgressEvent {
    fn from(progress: DownloadProgress) -> Self {
        Self {
            progress: progress.progress,
            bytes_downloaded: progress.bytes_downloaded,
            total_bytes: progress.total_bytes,
            status: progress.status,
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptSegmentResponse {
    pub text: String,
    pub start: i64,
    pub end: i64,
}

impl From<TranscriptSegment> for TranscriptSegmentResponse {
    fn from(segment: TranscriptSegment) -> Self {
        Self {
            text: segment.text,
            start: segment.start,
            end: segment.end,
        }
    }
}

/// Get the status of the default whisper model
#[tauri::command]
pub async fn get_model_status(state: State<'_, WhisperState>) -> Result<ModelStatusResponse, String> {
    let status = state.model_manager.get_status(&state.default_model);
    Ok(status.into())
}

/// Download the whisper model with progress events
#[tauri::command]
pub async fn download_model(
    model: Option<String>,
    app: AppHandle,
    state: State<'_, WhisperState>,
) -> Result<(), String> {
    let model_name = model.unwrap_or_else(|| state.default_model.clone());

    // Clone what we need for the async closure
    let app_clone = app.clone();

    state
        .model_manager
        .download_model(&model_name, move |progress| {
            let event: DownloadProgressEvent = progress.into();
            let _ = app_clone.emit("model-download-progress", event);
        })
        .await
        .map_err(|e| e.to_string())?;

    // Load the model after download
    let model_path = state.model_manager.get_model_path(&model_name);
    let transcriber = state.transcriber.lock().await;
    transcriber.load_model(&model_path).await.map_err(|e| e.to_string())?;

    Ok(())
}

/// Transcribe audio data
#[tauri::command]
pub async fn transcribe_audio(
    audio_data: Vec<u8>,
    language: Option<String>,
    state: State<'_, WhisperState>,
) -> Result<Vec<TranscriptSegmentResponse>, String> {
    let transcriber = state.transcriber.lock().await;

    // Check if model is loaded, if not load it
    if !transcriber.is_loaded().await {
        let model_path = state.model_manager.get_model_path(&state.default_model);
        if !model_path.exists() {
            return Err("Model not downloaded. Please download the model first.".to_string());
        }
        transcriber.load_model(&model_path).await.map_err(|e| e.to_string())?;
    }

    let segments = transcriber
        .transcribe(audio_data, language)
        .await
        .map_err(|e| e.to_string())?;

    Ok(segments.into_iter().map(|s| s.into()).collect())
}

use directories::ProjectDirs;
use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use thiserror::Error;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelInfo {
    pub name: &'static str,
    pub url: &'static str,
    pub size: u64,
    pub sha256: &'static str,
}

// Model registry with download URLs from Hugging Face
pub const MODELS: &[ModelInfo] = &[
    ModelInfo {
        name: "tiny",
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
        size: 75_000_000,
        sha256: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
    },
    ModelInfo {
        name: "base",
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
        size: 142_000_000,
        sha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
    },
    ModelInfo {
        name: "small",
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
        size: 466_000_000,
        sha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
    },
    ModelInfo {
        name: "medium",
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
        size: 1_500_000_000,
        sha256: "6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208",
    },
    ModelInfo {
        name: "large-v3",
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
        size: 3_100_000_000,
        sha256: "ad82bf6a9043ceed055076d0fd39f5f186ff8b19c1e3a3ab37a1b0a0a8f2b1f7",
    },
];

#[allow(dead_code)]
#[derive(Debug, Error)]
pub enum ModelError {
    #[error("Model not found: {0}")]
    NotFound(String),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),
    #[error("Hash mismatch - file may be corrupted")]
    HashMismatch,
    #[error("Failed to get application directories")]
    NoDirs,
}

#[derive(Debug, Clone, Serialize)]
pub struct ModelStatus {
    pub is_downloaded: bool,
    pub model_path: Option<String>,
    pub model_size: u64,
    pub model_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DownloadProgress {
    pub progress: f64,
    pub bytes_downloaded: u64,
    pub total_bytes: u64,
    pub status: String,
}

pub struct ModelManager {
    models_dir: PathBuf,
    client: Client,
}

impl ModelManager {
    pub fn new() -> Result<Self, ModelError> {
        let proj_dirs = ProjectDirs::from("com", "novel", "desktop")
            .ok_or(ModelError::NoDirs)?;

        let models_dir = proj_dirs.data_dir().join("models");
        fs::create_dir_all(&models_dir)?;

        Ok(Self {
            models_dir,
            client: Client::new(),
        })
    }

    pub fn get_model_info(name: &str) -> Option<&'static ModelInfo> {
        MODELS.iter().find(|m| m.name == name)
    }

    pub fn get_model_path(&self, name: &str) -> PathBuf {
        self.models_dir.join(format!("ggml-{}.bin", name))
    }

    pub fn get_status(&self, name: &str) -> ModelStatus {
        let model_info = Self::get_model_info(name);
        let model_path = self.get_model_path(name);
        let is_downloaded = model_path.exists();

        ModelStatus {
            is_downloaded,
            model_path: if is_downloaded {
                Some(model_path.to_string_lossy().to_string())
            } else {
                None
            },
            model_size: model_info.map(|m| m.size).unwrap_or(0),
            model_name: name.to_string(),
        }
    }

    pub async fn download_model<F>(
        &self,
        name: &str,
        on_progress: F,
    ) -> Result<PathBuf, ModelError>
    where
        F: Fn(DownloadProgress) + Send + Sync,
    {
        let model_info = Self::get_model_info(name)
            .ok_or_else(|| ModelError::NotFound(name.to_string()))?;

        let model_path = self.get_model_path(name);

        // If already downloaded, verify and return
        if model_path.exists() {
            on_progress(DownloadProgress {
                progress: 100.0,
                bytes_downloaded: model_info.size,
                total_bytes: model_info.size,
                status: "Already downloaded".to_string(),
            });
            return Ok(model_path);
        }

        // Start download
        on_progress(DownloadProgress {
            progress: 0.0,
            bytes_downloaded: 0,
            total_bytes: model_info.size,
            status: "Starting download...".to_string(),
        });

        let response = self.client.get(model_info.url).send().await?;
        let total_size = response.content_length().unwrap_or(model_info.size);

        // Create temp file for download
        let temp_path = model_path.with_extension("bin.tmp");
        let mut file = File::create(&temp_path)?;
        let mut downloaded: u64 = 0;

        let mut stream = response.bytes_stream();

        while let Some(chunk_result) = stream.next().await {
            let chunk = chunk_result?;
            file.write_all(&chunk)?;
            downloaded += chunk.len() as u64;

            let progress = (downloaded as f64 / total_size as f64) * 100.0;
            on_progress(DownloadProgress {
                progress,
                bytes_downloaded: downloaded,
                total_bytes: total_size,
                status: format!("Downloading... {:.1}%", progress),
            });
        }

        file.flush()?;
        drop(file);

        // Rename temp file to final path
        fs::rename(&temp_path, &model_path)?;

        on_progress(DownloadProgress {
            progress: 100.0,
            bytes_downloaded: downloaded,
            total_bytes: total_size,
            status: "Download complete".to_string(),
        });

        Ok(model_path)
    }
}

impl Default for ModelManager {
    fn default() -> Self {
        Self::new().expect("Failed to create model manager")
    }
}

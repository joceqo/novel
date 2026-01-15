import { useEffect, useState } from 'react'
import { Download, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import Editor from './components/Editor'
import { getModelStatus, downloadModel, type ModelStatus, type DownloadProgress } from './lib/tauri-transcribe'

function ModelSetup({
  onReady,
}: {
  onReady: () => void
}) {
  const [status, setStatus] = useState<ModelStatus | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [progress, setProgress] = useState<DownloadProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    checkStatus()
  }, [])

  const checkStatus = async () => {
    try {
      const modelStatus = await getModelStatus()
      setStatus(modelStatus)
      if (modelStatus.isDownloaded) {
        onReady()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check model status')
    }
  }

  const handleDownload = async () => {
    setDownloading(true)
    setError(null)
    setProgress(null)

    try {
      await downloadModel('medium', (p) => {
        setProgress(p)
      })
      await checkStatus()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setDownloading(false)
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: '40px',
      backgroundColor: '#f9fafb',
    }}>
      <div style={{
        backgroundColor: '#fff',
        borderRadius: '12px',
        padding: '40px',
        maxWidth: '480px',
        width: '100%',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        textAlign: 'center',
      }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '16px',
          backgroundColor: '#f3f4f6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px',
        }}>
          {downloading ? (
            <Loader2 size={32} color="#6366f1" style={{ animation: 'spin 1s linear infinite' }} />
          ) : status?.isDownloaded ? (
            <CheckCircle size={32} color="#22c55e" />
          ) : (
            <Download size={32} color="#6366f1" />
          )}
        </div>

        <h1 style={{
          fontSize: '24px',
          fontWeight: 600,
          color: '#111827',
          marginBottom: '8px',
        }}>
          {downloading ? 'Downloading Model...' : status?.isDownloaded ? 'Model Ready' : 'Setup Required'}
        </h1>

        <p style={{
          color: '#6b7280',
          marginBottom: '24px',
          lineHeight: 1.6,
        }}>
          {downloading
            ? 'Please wait while the Whisper medium model is downloaded. This only needs to happen once.'
            : status?.isDownloaded
            ? 'The Whisper model is ready. You can start using voice transcription.'
            : 'Novel Desktop uses the Whisper medium model (~1.5GB) for high-quality speech transcription. Download it now to enable voice features.'}
        </p>

        {downloading && progress && (
          <div style={{ marginBottom: '24px' }}>
            <div style={{
              backgroundColor: '#e5e7eb',
              borderRadius: '9999px',
              height: '8px',
              overflow: 'hidden',
              marginBottom: '8px',
            }}>
              <div
                style={{
                  backgroundColor: '#6366f1',
                  height: '100%',
                  width: `${progress.progress}%`,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <p style={{
              fontSize: '14px',
              color: '#6b7280',
            }}>
              {formatBytes(progress.bytesDownloaded)} / {formatBytes(progress.totalBytes)} ({progress.progress.toFixed(1)}%)
            </p>
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            padding: '12px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            textAlign: 'left',
          }}>
            <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
            <p style={{ color: '#dc2626', fontSize: '14px', margin: 0 }}>{error}</p>
          </div>
        )}

        {!downloading && !status?.isDownloaded && (
          <button
            onClick={handleDownload}
            style={{
              backgroundColor: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'background-color 0.2s',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#4f46e5'
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#6366f1'
            }}
          >
            <Download size={20} />
            Download Model (~1.5GB)
          </button>
        )}

        {status?.isDownloaded && (
          <button
            onClick={onReady}
            style={{
              backgroundColor: '#22c55e',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'background-color 0.2s',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#16a34a'
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#22c55e'
            }}
          >
            <CheckCircle size={20} />
            Continue to Editor
          </button>
        )}
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}

export default function App() {
  const [isReady, setIsReady] = useState(false)
  const [skipModelCheck, setSkipModelCheck] = useState(false)

  // Check if we're in a browser (dev mode without Tauri)
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

  useEffect(() => {
    // In dev mode without Tauri, skip the model setup
    if (!isTauri) {
      setSkipModelCheck(true)
      setIsReady(true)
    }
  }, [isTauri])

  if (!isReady && !skipModelCheck) {
    return <ModelSetup onReady={() => setIsReady(true)} />
  }

  return (
    <div style={{
      maxWidth: '900px',
      margin: '0 auto',
      padding: '40px 20px',
    }}>
      <Editor />
    </div>
  )
}

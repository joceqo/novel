/**
 * BeReal-style dual capture utility
 * Captures screen + webcam simultaneously
 */

const LOG_PREFIX = "[MediaCapture]";

export interface CaptureResult {
  screen: string; // base64 data URL
  webcam: string; // base64 data URL
  timestamp: number;
}

export interface CaptureOptions {
  quality?: number; // JPEG quality 0-1, default 0.8
  maxWidth?: number; // Max width for captured images
}

/**
 * Captures a single frame from a MediaStream
 */
async function captureFrame(
  stream: MediaStream,
  options: CaptureOptions = {}
): Promise<string> {
  const { quality = 0.8, maxWidth } = options;

  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = async () => {
      try {
        await video.play();

        // Calculate dimensions
        let width = video.videoWidth;
        let height = video.videoHeight;

        if (maxWidth && width > maxWidth) {
          const ratio = maxWidth / width;
          width = maxWidth;
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        ctx.drawImage(video, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);

        video.pause();
        video.srcObject = null;

        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };

    video.onerror = () => reject(new Error("Failed to load video stream"));
  });
}

/**
 * Captures BeReal-style dual snapshot: screen + webcam
 * Returns base64 data URLs for both captures
 */
export async function captureBeReal(
  options: CaptureOptions = {}
): Promise<CaptureResult> {
  console.log(LOG_PREFIX, "captureBeReal() called with options:", options);

  let screenStream: MediaStream | null = null;
  let webcamStream: MediaStream | null = null;

  try {
    console.log(LOG_PREFIX, "Requesting screen capture permission...");
    // Request screen first (requires user interaction)
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: "monitor",
        },
        audio: false,
      });
      console.log(LOG_PREFIX, "Screen capture granted:", screenStream.getTracks());
    } catch (screenErr) {
      console.error(LOG_PREFIX, "Screen capture FAILED:", screenErr);
      throw screenErr;
    }

    console.log(LOG_PREFIX, "Requesting webcam permission...");
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      console.log(LOG_PREFIX, "Webcam access granted:", webcamStream.getTracks());
    } catch (webcamErr) {
      console.error(LOG_PREFIX, "Webcam access FAILED:", webcamErr);
      throw webcamErr;
    }

    console.log(LOG_PREFIX, "Capturing frames from streams...");
    const [screenShot, webcamShot] = await Promise.all([
      captureFrame(screenStream, options),
      captureFrame(webcamStream, options),
    ]);
    console.log(LOG_PREFIX, "Frames captured successfully");

    return {
      screen: screenShot,
      webcam: webcamShot,
      timestamp: Date.now(),
    };
  } finally {
    console.log(LOG_PREFIX, "Cleaning up streams...");
    screenStream?.getTracks().forEach((t) => t.stop());
    webcamStream?.getTracks().forEach((t) => t.stop());
  }
}

/**
 * Captures just the webcam
 */
export async function captureWebcam(
  options: CaptureOptions = {}
): Promise<string> {
  let stream: MediaStream | null = null;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    return await captureFrame(stream, options);
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}

/**
 * Captures just the screen
 */
export async function captureScreen(
  options: CaptureOptions = {}
): Promise<string> {
  let stream: MediaStream | null = null;

  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "monitor" },
      audio: false,
    });

    return await captureFrame(stream, options);
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}

/**
 * Check if required APIs are available
 */
export function isMediaCaptureSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === "function" &&
    typeof navigator.mediaDevices.getDisplayMedia === "function"
  );
}

/**
 * Service Worker for caching Whisper model files
 * Pre-caches model files from Hugging Face CDN
 */

const CACHE_NAME = "whisper-model-v1";
const MODEL = "whisper-medium"; // Change this to match your model

// Hugging Face CDN patterns to cache
const HF_PATTERNS = [
  /huggingface\.co.*whisper.*\.onnx/,
  /huggingface\.co.*whisper.*\.json/,
  /huggingface\.co.*whisper.*tokenizer/,
  /cdn-lfs\.huggingface\.co/,
];

// Install - pre-cache nothing, we'll cache on fetch
self.addEventListener("install", (event) => {
  console.log("[SW-Whisper] Installing...");
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener("activate", (event) => {
  console.log("[SW-Whisper] Activating...");
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith("whisper-") && name !== CACHE_NAME)
          .map((name) => {
            console.log("[SW-Whisper] Deleting old cache:", name);
            return caches.delete(name);
          })
      );
    })
  );
  self.clients.claim();
});

// Fetch - cache Hugging Face model files
self.addEventListener("fetch", (event) => {
  const url = event.request.url;

  // Only intercept Hugging Face requests
  const isHFRequest = HF_PATTERNS.some((pattern) => pattern.test(url));
  if (!isHFRequest) return;

  console.log("[SW-Whisper] Intercepting:", url);

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          console.log("[SW-Whisper] Cache hit:", url);
          return cachedResponse;
        }

        console.log("[SW-Whisper] Cache miss, fetching:", url);
        return fetch(event.request).then((networkResponse) => {
          // Only cache successful responses
          if (networkResponse.ok) {
            console.log("[SW-Whisper] Caching:", url);
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        });
      });
    })
  );
});

// Message handler for manual pre-caching
self.addEventListener("message", (event) => {
  if (event.data?.type === "PRECACHE_MODEL") {
    console.log("[SW-Whisper] Received precache request");
    // The actual precaching happens via the preloadWhisperModel function
    // This just acknowledges the request
    event.ports[0]?.postMessage({ status: "acknowledged" });
  }
});

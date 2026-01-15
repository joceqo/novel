// Components
export {
  EditorRoot,
  EditorContent,
  type EditorContentProps,
  EditorBubble,
  EditorBubbleItem,
  EditorCommand,
  EditorCommandList,
  EditorCommandItem,
  EditorCommandEmpty,
  EditorCommandInput,
  useEditor,
  type EditorInstance,
  type JSONContent,
} from "./components";

// Extensions
export {
  AIHighlight,
  removeAIHighlight,
  addAIHighlight,
  CodeBlockLowlight,
  MultiFileEditor,
  type MultiFileEditorOptions,
  type EditorComponentProps,
  type ProjectFiles,
  type TemplateType,
  // Multi-file editor components for custom implementations
  EditorView as MultiFileEditorView,
  Toolbar as MultiFileEditorToolbar,
  FileExplorer as MultiFileEditorFileExplorer,
  FileTabs as MultiFileEditorFileTabs,
  Preview as MultiFileEditorPreview,
  CodeMirrorEditor as MultiFileEditorCodeMirror,
  // Multi-file editor utilities
  TEMPLATES,
  useDarkMode,
  useWebContainer,
  useExecution,
  HorizontalRule,
  ImageResizer,
  InputRule,
  Placeholder,
  StarterKit,
  TaskItem,
  TaskList,
  TiptapImage,
  TiptapUnderline,
  MarkdownExtension,
  TextStyle,
  Color,
  HighlightExtension,
  CustomKeymap,
  TiptapLink,
  UpdatedImage,
  Mermaid,
  Youtube,
  Twitter,
  Mathematics,
  CharacterCount,
  GlobalDragHandle,
  TranscriptionCapture,
  type TranscriptionCaptureOptions,
  Command,
  renderItems,
  createSuggestionItems,
  handleCommandNavigation,
  type SuggestionItem,
} from "./extensions";

// Plugins
export {
  UploadImagesPlugin,
  type UploadFn,
  type ImageUploadOptions,
  createImageUpload,
  handleImageDrop,
  handleImagePaste,
} from "./plugins";

// Utils
export {
  isValidUrl,
  getUrlFromString,
  getPrevText,
  getAllContent,
  // Media capture utilities
  captureBeReal,
  captureWebcam,
  captureScreen,
  isMediaCaptureSupported,
  type CaptureResult,
  type CaptureOptions,
  // Whisper transcription hook
  useWhisperTranscription,
  type TranscriptWord,
  type TranscriptSegment,
  type WhisperModel,
  type UseWhisperOptions,
  // Whisper model preloading
  preloadWhisperModel,
  preloadWhisperOnIdle,
  isWhisperPreloaded,
  subscribeToPreloadState,
  getPreloadState,
  type PreloadOptions,
  type PreloadState,
} from "./utils";

// Lowlight for code highlighting
export { createLowlight, common, all } from "lowlight";

// Store and Atoms
export { queryAtom, rangeAtom } from "./utils/atoms";

// UI Components (Node Handle - replaces GlobalDragHandle)
export {
  NodeHandle,
  useNodeHandle,
  AddButton,
  DragButton,
  DEFAULT_NODE_CONFIG,
  type NodeTagName,
  type NodeOffsetConfig,
  type NodeConfig,
} from "./ui";

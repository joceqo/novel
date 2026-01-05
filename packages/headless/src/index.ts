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
} from "./utils";

// Store and Atoms
export { queryAtom, rangeAtom } from "./utils/atoms";

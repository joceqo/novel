"use client";

import {
  EditorCommand,
  EditorCommandEmpty,
  EditorCommandInput,
  EditorCommandItem,
  EditorCommandList,
  EditorContent,
  type EditorInstance,
  EditorRoot,
  type JSONContent,
  handleCommandNavigation,
  handleImageDrop,
  handleImagePaste,
} from "novel";
import { useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import { defaultExtensions } from "../tailwind/extensions";
import { ColorSelector } from "../tailwind/selectors/color-selector";
import { LinkSelector } from "../tailwind/selectors/link-selector";
import { MathSelector } from "../tailwind/selectors/math-selector";
import { NodeHandle, DEFAULT_NODE_CONFIG } from "../tailwind/selectors/node-handle";
import { AddButton, DragButton } from "../tailwind/selectors/node-handle-items";
import { NodeSelector } from "../tailwind/selectors/node-selector";
import { Separator } from "../tailwind/ui/separator";
import GenerativeMenuSwitch from "../tailwind/generative/generative-menu-switch";
import { uploadFn } from "../tailwind/image-upload";
import { TextButtons } from "../tailwind/selectors/text-buttons";
import { slashCommand, suggestionItems } from "../tailwind/slash-command";
import type { BlogPost } from "@/lib/types/blog";

const extensions = [...defaultExtensions, slashCommand];

interface BlogEditorProps {
  post: BlogPost;
  onUpdate: (content: JSONContent, wordCount: number) => void;
  onSaveStatusChange?: (status: string) => void;
}

export function BlogEditor({ post, onUpdate, onSaveStatusChange }: BlogEditorProps) {
  const [saveStatus, setSaveStatus] = useState("Saved");
  const [charsCount, setCharsCount] = useState<number>();

  const [openNode, setOpenNode] = useState(false);
  const [openColor, setOpenColor] = useState(false);
  const [openLink, setOpenLink] = useState(false);
  const [openAI, setOpenAI] = useState(false);

  const debouncedUpdates = useDebouncedCallback(async (editor: EditorInstance) => {
    const json = editor.getJSON();
    const wordCount = editor.storage.characterCount.words();
    setCharsCount(wordCount);
    onUpdate(json, wordCount);
    setSaveStatus("Saved");
    onSaveStatusChange?.("Saved");
  }, 500);

  return (
    <div className="relative w-full">
      <div className="absolute right-5 top-5 z-10 mb-5 flex gap-2">
        <div className="rounded-lg bg-accent px-2 py-1 text-sm text-muted-foreground">
          {saveStatus}
        </div>
        {charsCount !== undefined && (
          <div className="rounded-lg bg-accent px-2 py-1 text-sm text-muted-foreground">
            {charsCount} Words
          </div>
        )}
      </div>

      <EditorRoot>
        <EditorContent
          immediatelyRender={false}
          initialContent={post.content}
          extensions={extensions}
          className="relative min-h-[500px] w-full border-muted bg-background sm:rounded-lg sm:border sm:shadow-lg"
          editorProps={{
            handleDOMEvents: {
              keydown: (_view, event) => handleCommandNavigation(event),
            },
            handlePaste: (view, event) => handleImagePaste(view, event, uploadFn),
            handleDrop: (view, event, _slice, moved) => handleImageDrop(view, event, moved, uploadFn),
            attributes: {
              class:
                "prose prose-lg dark:prose-invert prose-headings:font-title font-default focus:outline-none max-w-full",
            },
          }}
          onUpdate={({ editor }) => {
            setSaveStatus("Unsaved");
            onSaveStatusChange?.("Unsaved");
            debouncedUpdates(editor);
          }}
          slotAfter={<div />}
        >
          <EditorCommand className="z-50 h-auto max-h-[330px] overflow-y-auto rounded-md border border-muted bg-background px-1 py-2 shadow-md transition-all">
            <EditorCommandEmpty className="px-2 text-muted-foreground">No results</EditorCommandEmpty>
            <EditorCommandList>
              {suggestionItems.map((item) => (
                <EditorCommandItem
                  value={item.title}
                  onCommand={(val) => item.command?.(val)}
                  className="flex w-full items-center space-x-2 rounded-md px-2 py-1 text-left text-sm hover:bg-accent aria-selected:bg-accent"
                  key={item.title}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-muted bg-background">
                    {item.icon}
                  </div>
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.description}</p>
                  </div>
                </EditorCommandItem>
              ))}
            </EditorCommandList>
            <EditorCommandInput
              className="border-t border-muted px-2 pt-2 mt-1 flex items-center gap-2 text-sm text-muted-foreground"
              placeholder="Filter..."
            />
          </EditorCommand>

          <GenerativeMenuSwitch open={openAI} onOpenChange={setOpenAI}>
            <Separator orientation="vertical" />
            <NodeSelector open={openNode} onOpenChange={setOpenNode} />
            <Separator orientation="vertical" />
            <LinkSelector open={openLink} onOpenChange={setOpenLink} />
            <Separator orientation="vertical" />
            <MathSelector />
            <Separator orientation="vertical" />
            <TextButtons />
            <Separator orientation="vertical" />
            <ColorSelector open={openColor} onOpenChange={setOpenColor} />
          </GenerativeMenuSwitch>

          <NodeHandle nodeConfig={DEFAULT_NODE_CONFIG}>
            <DragButton />
            <AddButton />
          </NodeHandle>
        </EditorContent>
      </EditorRoot>
    </div>
  );
}

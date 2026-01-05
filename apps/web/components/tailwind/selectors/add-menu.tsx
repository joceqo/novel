"use client";

import { useEditor } from "novel";
import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  useFloating,
  useHover,
  useDismiss,
  useInteractions,
  offset,
  flip,
  shift,
  FloatingPortal,
} from "@floating-ui/react";

interface AddMenuProps {
  className?: string;
}

export const AddMenu = ({ className }: AddMenuProps) => {
  const { editor } = useEditor();
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  // Floating UI for tooltip
  const { refs, floatingStyles, context } = useFloating({
    open: isTooltipOpen,
    onOpenChange: setIsTooltipOpen,
    middleware: [offset(8), flip(), shift()],
    placement: "top",
  });

  const hover = useHover(context, { delay: { open: 200, close: 0 } });
  const dismiss = useDismiss(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, dismiss]);

  // Handle add button click - insert paragraph and trigger slash command
  const handleAddButtonClick = useCallback((e: React.MouseEvent) => {
    if (!editor) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    // Check if Option/Alt key is pressed
    const insertAbove = e.altKey;
    
    // Get the current node position
    const { state } = editor;
    const { selection } = state;
    const { $from } = selection;
    
    try {
      if (insertAbove) {
        // Insert a new paragraph above the current block and trigger slash command
        const pos = $from.before($from.depth);
        editor.chain().focus().insertContentAt(pos, { type: "paragraph", content: [{ type: "text", text: "/" }] }).run();
        // Move cursor to the inserted paragraph and position after the "/"
        editor.chain().focus().setTextSelection(pos + 1).run();
      } else {
        // Insert a new paragraph below the current block and trigger slash command
        const pos = $from.after($from.depth);
        editor.chain().focus().insertContentAt(pos, { type: "paragraph", content: [{ type: "text", text: "/" }] }).run();
        // Move cursor to the inserted paragraph and position after the "/"
        editor.chain().focus().setTextSelection(pos + 1).run();
      }
    } catch (error) {
      // Fallback: just insert at the end and trigger slash command
      editor.chain().focus().createParagraphNear().insertContent("/").run();
    }
  }, [editor]);

  // Position the add button near the drag handle - always sync with drag handle visibility
  const updateAddButtonPosition = useCallback(() => {
    const dragHandle = document.querySelector(".drag-handle") as HTMLElement | null;
    if (dragHandle) {
      const rect = dragHandle.getBoundingClientRect();
      const isHidden = dragHandle.classList.contains("hide");
      setPosition({ top: rect.top, left: rect.left - 24 }); // Position to the left of drag handle
      setVisible(!isHidden);
    } else {
      setVisible(false);
    }
  }, []);

  // Update position on mouse move and other events
  useEffect(() => {
    const handleUpdate = () => {
      requestAnimationFrame(updateAddButtonPosition);
    };

    document.addEventListener("mousemove", handleUpdate);
    document.addEventListener("scroll", handleUpdate, true);
    
    return () => {
      document.removeEventListener("mousemove", handleUpdate);
      document.removeEventListener("scroll", handleUpdate, true);
    };
  }, [updateAddButtonPosition]);

  if (!editor || !position) return null;

  return createPortal(
    <>
      <button
        ref={refs.setReference}
        className={`add-handle flex h-6 w-6 items-center justify-center rounded transition-colors ${visible ? '' : 'hide'}`}
        style={{ top: position.top, left: position.left }}
        onClick={handleAddButtonClick}
        {...getReferenceProps()}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-muted-foreground"
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
      </button>
      
      {isTooltipOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[100] rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground shadow-md animate-in fade-in-0 zoom-in-95"
            {...getFloatingProps()}
          >
            <div className="flex flex-col gap-0.5">
              <div>
                <span className="font-semibold">Click</span> to add below
              </div>
              <div>
                <span className="font-semibold">Option-click</span> to add above
              </div>
            </div>
          </div>
        </FloatingPortal>
      )}
    </>,
    document.body
  );
};

"use client";

import { Button } from "@/components/tailwind/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/tailwind/ui/popover";
import { cn } from "@/lib/utils";
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useDismiss,
  useInteractions,
  FloatingPortal,
} from "@floating-ui/react";
import {
  Copy,
  GripVertical,
  Plus,
  RemoveFormatting,
  Trash2,
  Clipboard,
} from "lucide-react";
import { useEditor } from "novel";
import { useState, useCallback, useRef, useEffect } from "react";
import type { ReactNode } from "react";
import { useNodeHandle } from "./node-handle";

// ============================================
// AddButton - Plus button to add new blocks
// ============================================

interface AddButtonProps {
  className?: string;
}

export const AddButton = ({ className }: AddButtonProps) => {
  const { editor } = useEditor();
  const [showTooltip, setShowTooltip] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: showTooltip,
    onOpenChange: setShowTooltip,
    placement: "top",
    middleware: [offset(8), flip(), shift()],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, { delay: { open: 200, close: 0 } });
  const dismiss = useDismiss(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, dismiss]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!editor) return;
    
    e.preventDefault();
    e.stopPropagation();
    setShowTooltip(false);
    
    const insertAbove = e.altKey;
    const { state } = editor;
    const { selection } = state;
    const { $from } = selection;
    
    try {
      if (insertAbove) {
        const pos = $from.before($from.depth);
        editor.chain().focus().insertContentAt(pos, { type: "paragraph", content: [{ type: "text", text: "/" }] }).run();
        editor.chain().focus().setTextSelection(pos + 1).run();
      } else {
        const pos = $from.after($from.depth);
        editor.chain().focus().insertContentAt(pos, { type: "paragraph", content: [{ type: "text", text: "/" }] }).run();
        editor.chain().focus().setTextSelection(pos + 1).run();
      }
    } catch {
      editor.chain().focus().createParagraphNear().insertContent("/").run();
    }
  }, [editor]);

  return (
    <>
      <button
        ref={refs.setReference}
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded hover:bg-accent transition-colors",
          className
        )}
        onClick={handleClick}
        {...getReferenceProps()}
      >
        <Plus className="h-4 w-4 text-muted-foreground" />
      </button>

      {showTooltip && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[100] rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground shadow-md"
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
    </>
  );
};

// ============================================
// DragButton - Grid button with menu
// ============================================

// Helper functions for drag functionality
function nodeDOMAtCoords(coords: { x: number; y: number }) {
  const selectors = [
    'li',
    'p:not(:first-child)',
    'pre',
    'blockquote',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
  ].join(', ');
  
  return document
    .elementsFromPoint(coords.x, coords.y)
    .find((elem) => 
      elem.parentElement?.matches?.('.ProseMirror') ||
      elem.matches(selectors)
    );
}

function nodePosAtDOM(node: Element, view: any) {
  const boundingRect = node.getBoundingClientRect();
  return view.posAtCoords({
    left: boundingRect.left + 50,
    top: boundingRect.top + 1,
  })?.inside;
}

function calcNodePos(pos: number, view: any) {
  const $pos = view.state.doc.resolve(pos);
  if ($pos.depth > 1) return $pos.before($pos.depth);
  return pos;
}

interface MenuItem {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut?: string;
  onClick: () => void;
  variant?: "default" | "destructive";
}

interface DragButtonProps {
  className?: string;
  /** Custom menu items. If not provided, uses default items. */
  menuItems?: MenuItem[];
  /** Additional menu items to add to defaults */
  additionalItems?: MenuItem[];
  children?: ReactNode;
}

export const DragButton = ({ className, menuItems, additionalItems, children }: DragButtonProps) => {
  const { editor } = useEditor();
  const [open, setOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);
  const dragImageRef = useRef<HTMLElement | null>(null);
  const listTypeRef = useRef<string>('');
  
  // Get the lock function from NodeHandle context
  let nodeHandleContext: { setLocked: (locked: boolean) => void } | null = null;
  try {
    nodeHandleContext = useNodeHandle();
  } catch {
    // DragButton might be used outside of NodeHandle context
  }

  // Lock the node handle when menu is open
  useEffect(() => {
    if (nodeHandleContext) {
      nodeHandleContext.setLocked(open);
    }
  }, [open, nodeHandleContext]);

  const { refs, floatingStyles, context } = useFloating({
    open: showTooltip,
    onOpenChange: setShowTooltip,
    placement: "top",
    middleware: [offset(8), flip(), shift()],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, { delay: { open: 800, close: 0 } });
  const dismiss = useDismiss(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, dismiss]);

  // Get the node at the current drag handle position
  const getNodeAtDragHandle = useCallback(() => {
    if (!editor) return null;
    
    const dragHandle = document.querySelector(".drag-handle") as HTMLElement | null;
    if (!dragHandle) return null;
    
    const rect = dragHandle.getBoundingClientRect();
    const node = nodeDOMAtCoords({ x: rect.right + 50, y: rect.top + rect.height / 2 });
    
    if (!(node instanceof Element)) return null;
    
    let draggedNodePos = nodePosAtDOM(node, editor.view);
    if (draggedNodePos == null || draggedNodePos < 0) return null;
    
    draggedNodePos = calcNodePos(draggedNodePos, editor.view);
    
    return { node, pos: draggedNodePos };
  }, [editor]);

  // Handle drag start - set up the drag data and image
  const handleDragStart = useCallback((e: React.DragEvent) => {
    if (!editor) return;
    
    e.stopPropagation();
    setShowTooltip(false);
    setIsDragging(true);
    
    const view = editor.view;
    view.focus();
    
    const nodeInfo = getNodeAtDragHandle();
    if (!nodeInfo) return;
    
    const { node, pos } = nodeInfo;
    dragImageRef.current = node as HTMLElement;
    
    // Select the node at the drag position using the editor commands
    // This uses setNodeSelection which is available through tiptap
    editor.commands.setNodeSelection(pos);
    
    // Save list type for special handling of ordered lists
    const selectedNode = view.state.selection;
    if ('node' in selectedNode && (selectedNode as any).node?.type?.name === 'listItem') {
      listTypeRef.current = node.parentElement?.tagName || '';
    }
    
    const slice = view.state.selection.content();
    
    // Get HTML and text content for the drag data
    const div = document.createElement('div');
    const nodeDOM = view.nodeDOM(view.state.selection.from);
    if (nodeDOM instanceof HTMLElement) {
      div.appendChild(nodeDOM.cloneNode(true));
    }
    
    const html = div.innerHTML || node.outerHTML;
    const text = slice.content.textBetween(0, slice.content.size, '\n');
    
    e.dataTransfer.clearData();
    e.dataTransfer.setData('text/html', html);
    e.dataTransfer.setData('text/plain', text);
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setDragImage(node, 0, 0);
    
    // Set up ProseMirror dragging state
    (view as any).dragging = { slice, move: !e.ctrlKey };
    view.dom.classList.add('dragging');
  }, [editor, getNodeAtDragHandle]);

  // Handle drag end
  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    dragImageRef.current = null;
    listTypeRef.current = '';
    
    if (editor) {
      editor.view.dom.classList.remove('dragging');
    }
  }, [editor]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    // Don't open menu if we just finished dragging
    if (isDragging) return;
    
    e.preventDefault();
    e.stopPropagation();
    setShowTooltip(false);
    
    if (editor) {
      // Find the node that the drag handle is positioned next to
      // by looking at the drag handle's position and finding the block at that location
      const dragHandle = document.querySelector(".drag-handle") as HTMLElement | null;
      if (dragHandle) {
        const rect = dragHandle.getBoundingClientRect();
        // Get position at the drag handle's location (a bit to the right to hit the actual content)
        const pos = editor.view.posAtCoords({ left: rect.right + 50, top: rect.top + rect.height / 2 });
        
        if (pos) {
          // Resolve the position to get the node
          const $pos = editor.state.doc.resolve(pos.pos);
          // Get the block node (depth 1 is typically the block level)
          // Must be at least 1 - can't call before/after on depth 0 (document root)
          const depth = Math.max(1, Math.min($pos.depth, 1));
          
          if ($pos.depth >= 1) {
            // Use before/after to get the node boundaries (not start/end which gives content positions)
            const from = $pos.before(depth);
            const to = $pos.after(depth);
            
            console.log("[DragButton] Found block node", { pos: pos.pos, from, to, depth, nodeSize: to - from });
            savedSelectionRef.current = { from, to };
          } else {
            // Edge case: position is at document level, use full document content
            const from = 0;
            const to = editor.state.doc.content.size;
            console.log("[DragButton] At document level, using full range", { from, to });
            savedSelectionRef.current = { from, to };
          }
        } else {
          // Fallback to current selection
          const { from, to } = editor.state.selection;
          console.log("[DragButton] Fallback to cursor selection", { from, to });
          savedSelectionRef.current = { from, to };
        }
      } else {
        const { from, to } = editor.state.selection;
        console.log("[DragButton] No drag handle found, using cursor", { from, to });
        savedSelectionRef.current = { from, to };
      }
    }
    
    setOpen(true);
  }, [editor, isDragging]);

  if (!editor) return null;

  // Default menu actions
  const handleDelete = () => {
    console.log("[DragButton] handleDelete called", { savedSelection: savedSelectionRef.current });
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      console.log("[DragButton] Deleting range", { from, to });
      editor.chain().focus().deleteRange({ from, to }).run();
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection, deleting current selection");
      editor.chain().focus().deleteSelection().run();
    }
    setOpen(false);
  };

  const handleDuplicate = () => {
    console.log("[DragButton] handleDuplicate called", { savedSelection: savedSelectionRef.current });
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      console.log("[DragButton] Duplicating range", { from, to });
      
      // Resolve position to find the parent block node
      const $from = editor.state.doc.resolve(from);
      console.log("[DragButton] Resolved position", { 
        pos: from, 
        depth: $from.depth, 
        parent: $from.parent?.type.name,
        nodeAtDepth0: $from.node(0)?.type.name,
        nodeAtDepth1: $from.depth >= 1 ? $from.node(1)?.type.name : 'N/A'
      });
      
      // Must use depth >= 1 to avoid "no position before top-level node" error
      if ($from.depth < 1) {
        console.log("[DragButton] Cannot duplicate - position is at document level");
        setOpen(false);
        return;
      }
      
      const depth = 1;
      const blockStart = $from.before(depth);
      const blockEnd = $from.after(depth);
      
      // Get the actual node at this position
      const node = $from.node(depth);
      console.log("[DragButton] Block node", { blockStart, blockEnd, nodeType: node?.type.name, nodeContent: node?.toJSON() });
      
      if (node) {
        // Insert the duplicated node AFTER the current block
        editor.chain().focus().insertContentAt(blockEnd, node.toJSON()).run();
      }
      
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection for duplicate");
    }
    setOpen(false);
  };

  const handleCopy = () => {
    console.log("[DragButton] handleCopy called", { savedSelection: savedSelectionRef.current });
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      const text = editor.state.doc.textBetween(from, to, "\n");
      console.log("[DragButton] Copying text", { from, to, text });
      navigator.clipboard.writeText(text);
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection for copy");
    }
    setOpen(false);
  };

  const handleClearFormatting = () => {
    console.log("[DragButton] handleClearFormatting called", { savedSelection: savedSelectionRef.current });
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      console.log("[DragButton] Clearing formatting for range", { from, to });
      editor.chain().focus().setTextSelection({ from, to }).clearNodes().unsetAllMarks().run();
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection, clearing current");
      editor.chain().focus().clearNodes().unsetAllMarks().run();
    }
    setOpen(false);
  };

  const defaultItems: MenuItem[] = [
    {
      icon: Trash2,
      label: "Delete",
      shortcut: "Del",
      onClick: handleDelete,
      variant: "destructive",
    },
    {
      icon: Copy,
      label: "Duplicate",
      shortcut: "⌘D",
      onClick: handleDuplicate,
    },
    {
      icon: Clipboard,
      label: "Copy",
      shortcut: "⌘C",
      onClick: handleCopy,
    },
    {
      icon: RemoveFormatting,
      label: "Clear formatting",
      onClick: handleClearFormatting,
    },
  ];

  const items = menuItems || [...defaultItems, ...(additionalItems || [])];

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={refs.setReference}
            draggable={true}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded hover:bg-accent transition-colors cursor-grab active:cursor-grabbing",
              isDragging && "opacity-50",
              className
            )}
            onClick={handleClick}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            {...getReferenceProps()}
          >
            {children || <GripVertical className="h-4 w-4 text-muted-foreground" />}
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          className="w-48 p-1"
          sideOffset={8}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="flex flex-col">
            {items.map((item) => (
              <Button
                key={item.label}
                variant="ghost"
                size="sm"
                onClick={item.onClick}
                className={cn(
                  "flex w-full items-center justify-between px-2 py-1.5 text-sm h-auto",
                  item.variant === "destructive" && "text-destructive hover:text-destructive hover:bg-destructive/10"
                )}
              >
                <div className="flex items-center gap-2">
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </div>
                {item.shortcut && (
                  <span className="text-xs text-muted-foreground">{item.shortcut}</span>
                )}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {showTooltip && !open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[100] rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground shadow-md"
            {...getFloatingProps()}
          >
            <div className="flex flex-col gap-0.5">
              <div>
                <span className="font-medium">Click</span>
                <span className="text-primary-foreground/70"> to open menu</span>
              </div>
              <div>
                <span className="font-medium">Drag</span>
                <span className="text-primary-foreground/70"> to move</span>
              </div>
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};

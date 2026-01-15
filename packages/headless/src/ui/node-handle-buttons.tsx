"use client";

import { useEditor } from "../components";
import { useEffect, useState, useCallback, useRef, type ReactNode } from "react";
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
import { GripVertical, Plus, Copy, Trash2, Clipboard, RemoveFormatting } from "lucide-react";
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
        type="button"
        className={`novel-add-button flex h-6 w-6 items-center justify-center rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${className || ""}`}
        onClick={handleClick}
        {...getReferenceProps()}
      >
        <Plus className="h-4 w-4 text-neutral-500" />
      </button>

      {showTooltip && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[100] rounded-md bg-neutral-900 dark:bg-white px-3 py-2 text-sm text-white dark:text-neutral-900 shadow-md"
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
// DragButton - Draggable grip with menu
// ============================================

// Helper functions
function nodeDOMAtCoords(coords: { x: number; y: number }) {
  const selectors = [
    'li',
    'p:not(:first-child)',
    'pre',
    'blockquote',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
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
  menuItems?: MenuItem[];
  additionalItems?: MenuItem[];
  children?: ReactNode;
}

export const DragButton = ({ className, menuItems, additionalItems, children }: DragButtonProps) => {
  const { editor } = useEditor();
  const [open, setOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Get context from NodeHandle
  let nodeHandleContext: { setLocked: (locked: boolean) => void; nodeElement: Element | null; hide: () => void } | null = null;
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

  // Menu positioning
  const { refs: menuRefs, floatingStyles: menuFloatingStyles } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    middleware: [offset(8), flip(), shift()],
    whileElementsMounted: autoUpdate,
  });

  // Get the node at the current position
  const getNodeAtPosition = useCallback(() => {
    if (!editor) return null;

    const targetNode = nodeHandleContext?.nodeElement;
    if (targetNode) {
      let draggedNodePos = nodePosAtDOM(targetNode, editor.view);
      if (draggedNodePos == null || draggedNodePos < 0) return null;

      draggedNodePos = calcNodePos(draggedNodePos, editor.view);
      return { node: targetNode, pos: draggedNodePos };
    }

    return null;
  }, [editor, nodeHandleContext]);

  // Handle drag start
  const handleDragStart = useCallback((e: React.DragEvent) => {
    if (!editor) return;

    e.stopPropagation();
    setShowTooltip(false);
    setIsDragging(true);

    const view = editor.view;
    view.focus();

    const nodeInfo = getNodeAtPosition();
    if (!nodeInfo) return;

    const { node, pos } = nodeInfo;

    editor.commands.setNodeSelection(pos);

    const slice = view.state.selection.content();

    const div = document.createElement('div');
    const nodeDOM = view.nodeDOM(view.state.selection.from);
    if (nodeDOM instanceof HTMLElement) {
      div.appendChild(nodeDOM.cloneNode(true));
    }

    const html = div.innerHTML || (node as HTMLElement).outerHTML;
    const text = slice.content.textBetween(0, slice.content.size, '\n');

    e.dataTransfer.clearData();
    e.dataTransfer.setData('text/html', html);
    e.dataTransfer.setData('text/plain', text);
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setDragImage(node, 0, 0);

    (view as any).dragging = { slice, move: !e.ctrlKey };
    view.dom.classList.add('dragging');
  }, [editor, getNodeAtPosition]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    if (editor) {
      editor.view.dom.classList.remove('dragging');
    }
  }, [editor]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (isDragging) return;

    e.preventDefault();
    e.stopPropagation();
    setShowTooltip(false);

    if (open) {
      setOpen(false);
      return;
    }

    savedSelectionRef.current = null;

    if (editor && nodeHandleContext?.nodeElement) {
      const targetNode = nodeHandleContext.nodeElement;
      const rect = targetNode.getBoundingClientRect();
      const pos = editor.view.posAtCoords({ left: rect.left + 10, top: rect.top + rect.height / 2 });

      if (pos) {
        const $pos = editor.state.doc.resolve(pos.pos);
        let depth = 1;

        if (targetNode.tagName === 'LI') {
          for (let d = $pos.depth; d >= 1; d--) {
            const node = $pos.node(d);
            if (node.type.name === 'listItem' || node.type.name === 'taskItem') {
              depth = d;
              break;
            }
          }
        }

        depth = Math.max(1, Math.min(depth, $pos.depth));

        if ($pos.depth >= 1) {
          const from = $pos.before(depth);
          const to = $pos.after(depth);
          savedSelectionRef.current = { from, to };
        }
      }
    }

    setOpen(true);
  }, [editor, isDragging, nodeHandleContext, open]);

  // Close menu on outside click
  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener("click", handleOutsideClick);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handleOutsideClick);
    };
  }, [open]);

  if (!editor) return null;

  // Default menu actions
  const handleDelete = () => {
    nodeHandleContext?.hide();
    setOpen(false);

    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      editor.commands.deleteRange({ from, to });
      savedSelectionRef.current = null;
    } else {
      editor.commands.deleteSelection();
    }
  };

  const handleDuplicate = () => {
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      const posInside = Math.min(from + 1, to - 1);
      const $pos = editor.state.doc.resolve(posInside);

      if ($pos.depth >= 1) {
        let depth = 1;
        for (let d = $pos.depth; d >= 1; d--) {
          const node = $pos.node(d);
          if (node.type.name === 'listItem' || node.type.name === 'taskItem') {
            depth = d;
            break;
          }
        }
        depth = Math.min(depth, $pos.depth);

        const blockEnd = $pos.after(depth);
        const node = $pos.node(depth);

        if (node) {
          editor.commands.insertContentAt(blockEnd, node.toJSON());
        }
      }

      savedSelectionRef.current = null;
    }
    setOpen(false);
  };

  const handleCopy = () => {
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      const text = editor.state.doc.textBetween(from, to, "\n");
      navigator.clipboard.writeText(text);
      savedSelectionRef.current = null;
    }
    setOpen(false);
  };

  const handleClearFormatting = () => {
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      editor.chain().setTextSelection({ from, to }).clearNodes().unsetAllMarks().run();
      savedSelectionRef.current = null;
    }
    setOpen(false);
  };

  const defaultItems: MenuItem[] = [
    { icon: Trash2, label: "Delete", shortcut: "Del", onClick: handleDelete, variant: "destructive" },
    { icon: Copy, label: "Duplicate", shortcut: "\u2318D", onClick: handleDuplicate },
    { icon: Clipboard, label: "Copy", shortcut: "\u2318C", onClick: handleCopy },
    { icon: RemoveFormatting, label: "Clear formatting", onClick: handleClearFormatting },
  ];

  const items = menuItems || [...defaultItems, ...(additionalItems || [])];

  return (
    <>
      <button
        ref={(el) => {
          refs.setReference(el);
          menuRefs.setReference(el);
        }}
        type="button"
        draggable={true}
        className={`novel-drag-button flex h-6 w-6 items-center justify-center rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-grab active:cursor-grabbing ${isDragging ? "opacity-50" : ""} ${className || ""}`}
        onClick={handleClick}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        {...getReferenceProps()}
      >
        {children || <GripVertical className="h-4 w-4 text-neutral-500" />}
      </button>

      {/* Menu */}
      {open && (
        <FloatingPortal>
          <div
            ref={(el) => {
              menuRef.current = el;
              menuRefs.setFloating(el);
            }}
            style={menuFloatingStyles}
            className="z-[100] w-48 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-1 shadow-lg"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm transition-colors ${
                  item.variant === "destructive"
                    ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    : "text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </div>
                {item.shortcut && (
                  <span className="text-xs text-neutral-400">{item.shortcut}</span>
                )}
              </button>
            ))}
          </div>
        </FloatingPortal>
      )}

      {/* Tooltip */}
      {showTooltip && !open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[100] rounded-md bg-neutral-900 dark:bg-white px-3 py-2 text-sm text-white dark:text-neutral-900 shadow-md"
            {...getFloatingProps()}
          >
            <div className="flex flex-col gap-0.5">
              <div>
                <span className="font-medium">Click</span>
                <span className="opacity-70"> to open menu</span>
              </div>
              <div>
                <span className="font-medium">Drag</span>
                <span className="opacity-70"> to move</span>
              </div>
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};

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
  useFocus,
  useDismiss,
  useRole,
  useInteractions,
  FloatingPortal,
} from "@floating-ui/react";
import {
  Copy,
  RemoveFormatting,
  Trash2,
  Clipboard,
} from "lucide-react";
import { useEditor } from "novel";
import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";

interface DragHandleMenuProps {
  className?: string;
}

export const DragHandleMenu = ({ className }: DragHandleMenuProps) => {
  const { editor } = useEditor();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  
  // Store the selection when menu opens
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);
  
  // Tooltip state
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState<{ top: number; left: number } | null>(null);
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Floating UI for tooltip
  const { refs, floatingStyles, context } = useFloating({
    open: showTooltip,
    onOpenChange: setShowTooltip,
    placement: "bottom",
    middleware: [offset(8), flip(), shift()],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, { delay: { open: 800, close: 0 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    dismiss,
    role,
  ]);

  // Handle drag handle hover for tooltip
  const handleDragHandleMouseEnter = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target || !target.classList) return;
    
    if (target.classList.contains("drag-handle") || target.closest?.(".drag-handle")) {
      refs.setReference(target);
      tooltipTimeoutRef.current = setTimeout(() => {
        if (!open) {
          setShowTooltip(true);
        }
      }, 800);
    }
  }, [refs, open]);

  const handleDragHandleMouseLeave = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target || !target.classList) return;
    
    if (target.classList.contains("drag-handle") || target.closest?.(".drag-handle")) {
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
      setShowTooltip(false);
    }
  }, []);

  // Handle drag handle click
  const handleDragHandleClick = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const dragHandle = target.classList.contains("drag-handle") ? target : target.closest(".drag-handle") as HTMLElement;
    
    if (dragHandle) {
      e.preventDefault();
      e.stopPropagation();
      setShowTooltip(false);
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
      
      // Find the node position by looking at the drag handle's position
      if (editor) {
        const handleRect = dragHandle.getBoundingClientRect();
        let foundNode = false;
        
        // First approach: Find DOM element at the drag handle's position and use posAtDOM
        const editorElement = editor.view.dom;
        const nodeElements = editorElement.querySelectorAll(':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6, :scope > ul, :scope > ol, :scope > li, :scope > blockquote, :scope > pre, :scope > [data-type], :scope > hr, :scope > div');
        
        for (const nodeEl of nodeElements) {
          const nodeRect = nodeEl.getBoundingClientRect();
          // Check if this node is at roughly the same vertical position as the drag handle
          if (Math.abs(nodeRect.top - handleRect.top) < 10) {
            try {
              // Use posAtDOM to get position at the start of this DOM element
              const domPos = editor.view.posAtDOM(nodeEl, 0);
              const $pos = editor.state.doc.resolve(domPos);
              
              // Find the block node - go up until we find a node that's a direct child of doc
              let depth = $pos.depth;
              while (depth > 1 && $pos.node(depth - 1).type.name !== 'doc') {
                depth--;
              }
              
              const nodeStart = $pos.before(depth);
              const node = $pos.node(depth);
              
              if (node) {
                const from = nodeStart;
                const to = nodeStart + node.nodeSize;
                savedSelectionRef.current = { from, to };
                foundNode = true;
                break;
              }
            } catch (err) {
              // posAtDOM might fail, continue to next element
            }
          }
        }
        
        // Fallback: use posAtCoords
        if (!foundNode) {
          const pos = editor.view.posAtCoords({
            left: handleRect.right + 50,
            top: handleRect.top + handleRect.height / 2,
          });
          
          if (pos) {
            const $pos = editor.state.doc.resolve(pos.pos);
            
            // Find the top-level block node
            let depth = $pos.depth;
            while (depth > 1 && $pos.node(depth - 1).type.name !== 'doc') {
              depth--;
            }
            if (depth === 0) depth = 1;
            
            const nodeStart = $pos.before(depth);
            const node = $pos.node(depth);
            
            if (node) {
              savedSelectionRef.current = { from: nodeStart, to: nodeStart + node.nodeSize };
            }
          }
        }
      }
      
      const rect = dragHandle.getBoundingClientRect();
      setPosition({ top: rect.top, left: rect.left });
      setOpen(true);
    }
  }, [editor]);

  // Add event listeners to drag handles
  useEffect(() => {
    document.addEventListener("click", handleDragHandleClick);
    document.addEventListener("mouseenter", handleDragHandleMouseEnter, true);
    document.addEventListener("mouseleave", handleDragHandleMouseLeave, true);
    
    return () => {
      document.removeEventListener("click", handleDragHandleClick);
      document.removeEventListener("mouseenter", handleDragHandleMouseEnter, true);
      document.removeEventListener("mouseleave", handleDragHandleMouseLeave, true);
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
    };
  }, [handleDragHandleClick, handleDragHandleMouseEnter, handleDragHandleMouseLeave]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-radix-popper-content-wrapper]") && !target.closest(".drag-handle")) {
        setOpen(false);
      }
    };

    // Delay to avoid immediate close
    const timer = setTimeout(() => {
      document.addEventListener("click", handleOutsideClick);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handleOutsideClick);
    };
  }, [open]);

  if (!editor) return null;

  const handleDelete = () => {
    if (!savedSelectionRef.current) {
      setOpen(false);
      return;
    }
    
    const { from, to } = savedSelectionRef.current;
    
    // Delete the node at the saved selection
    editor.chain().focus().deleteRange({ from, to }).run();
    savedSelectionRef.current = null;
    setOpen(false);
  };

  const handleDuplicate = () => {
    if (!savedSelectionRef.current) {
      setOpen(false);
      return;
    }
    
    const { from, to } = savedSelectionRef.current;
    
    // Get the content at saved selection
    const slice = editor.state.doc.slice(from, to);
    
    // Insert the duplicated content after the selection
    editor.chain().focus().insertContentAt(to, slice.content.toJSON()).run();
    savedSelectionRef.current = null;
    setOpen(false);
  };

  const handleCopy = () => {
    if (!savedSelectionRef.current) {
      setOpen(false);
      return;
    }
    
    const { from, to } = savedSelectionRef.current;
    
    // Get the text content at saved selection
    const text = editor.state.doc.textBetween(from, to, "\n");
    
    // Copy to clipboard
    navigator.clipboard.writeText(text);
    savedSelectionRef.current = null;
    setOpen(false);
  };

  const handleClearFormatting = () => {
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      editor.chain().focus().setTextSelection({ from, to }).clearNodes().unsetAllMarks().run();
      savedSelectionRef.current = null;
    }
    setOpen(false);
  };

  const menuItems = [
    {
      icon: Trash2,
      label: "Delete",
      shortcut: "Del",
      onClick: handleDelete,
      variant: "destructive" as const,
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

  return (
    <>
      {/* Hover Tooltip */}
      {showTooltip && !open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
            className="z-[100] rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground shadow-md"
          >
            <div className="flex flex-col gap-0.5">
              <div>
                <span className="font-medium">Drag</span>
                <span className="text-primary-foreground/70"> to move</span>
              </div>
              <div>
                <span className="font-medium">Click</span>
                <span className="text-primary-foreground/70"> or </span>
                <kbd className="rounded bg-primary-foreground/20 px-1 py-0.5 text-xs font-mono">⌘/</kbd>
                <span className="text-primary-foreground/70"> to open menu</span>
              </div>
            </div>
          </div>
        </FloatingPortal>
      )}

      {/* Click Menu */}
      {position && createPortal(
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <div
              ref={triggerRef}
              className="fixed pointer-events-none"
              style={{ top: position.top, left: position.left, width: 1, height: 1 }}
            />
          </PopoverTrigger>
          <PopoverContent
            side="left"
            align="start"
            className="w-48 p-1"
            sideOffset={8}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <div className="flex flex-col">
              {menuItems.map((item) => (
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
        </Popover>,
        document.body
      )}
    </>
  );
};

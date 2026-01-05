"use client";

import { cn } from "@/lib/utils";
import { useEditor } from "novel";
import { useEffect, useState, useCallback, createContext, useContext, useRef } from "react";
import type { ReactNode } from "react";
import {
  useFloating,
  autoUpdate,
  offset,
  shift,
  FloatingPortal,
} from "@floating-ui/react";

// Context to share node state with children
interface NodeHandleContextValue {
  editor: ReturnType<typeof useEditor>["editor"];
  /** The current node element */
  nodeElement: Element | null;
  /** Lock the node handle to current node (prevents switching when menu is open) */
  setLocked: (locked: boolean) => void;
  isLocked: boolean;
}

const NodeHandleContext = createContext<NodeHandleContextValue | null>(null);

export const useNodeHandle = () => {
  const context = useContext(NodeHandleContext);
  if (!context) {
    throw new Error("useNodeHandle must be used within NodeHandle");
  }
  return context;
};

interface NodeHandleProps {
  children: ReactNode;
  className?: string;
  /** Offset from the node (negative = left of node) */
  offsetX?: number;
  offsetY?: number;
}

// Find the block node element at coordinates
function getNodeAtCoords(x: number, y: number): Element | null {
  const selectors = [
    'li',
    'p',
    'pre',
    'blockquote',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    '.node-imageBlock',
    '[data-type]',
  ].join(', ');
  
  return document
    .elementsFromPoint(x, y)
    .find((elem) => 
      elem.parentElement?.matches?.('.ProseMirror') ||
      elem.matches(selectors)
    ) || null;
}

/**
 * NodeHandle - Uses Floating UI to position handle relative to the hovered node.
 * 
 * @example
 * <NodeHandle offsetX={-48}>
 *   <AddButton />
 *   <DragButton />
 * </NodeHandle>
 */
export const NodeHandle = ({ children, className, offsetX = -48, offsetY = 0 }: NodeHandleProps) => {
  const { editor } = useEditor();
  const [nodeElement, setNodeElement] = useState<Element | null>(null);
  const [visible, setVisible] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const isLockedRef = useRef(false);
  const isHoveringRef = useRef(false);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Floating UI setup - position to the left of the node
  const { refs, floatingStyles } = useFloating({
    placement: "left-start",
    middleware: [
      offset({ mainAxis: offsetX, crossAxis: offsetY }),
      shift({ padding: 8 }),
    ],
    whileElementsMounted: autoUpdate,
  });

  // Update the reference element when nodeElement changes
  useEffect(() => {
    if (nodeElement) {
      refs.setReference(nodeElement);
    }
  }, [nodeElement, refs]);

  // Keep ref in sync with state
  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  const setLocked = useCallback((locked: boolean) => {
    setIsLocked(locked);
    isLockedRef.current = locked;
    if (locked) {
      // When locking, ensure we stay visible
      setVisible(true);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }
    }
  }, []);

  // Track mouse movement to find the node under cursor
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Don't update node when locked (menu is open)
      if (isLockedRef.current) return;

      // Check if we're inside the editor
      const editorElement = document.querySelector('.ProseMirror');
      if (!editorElement) return;

      const editorRect = editorElement.getBoundingClientRect();
      const isInEditor = 
        e.clientX >= editorRect.left - 100 && // Allow some margin for the handle
        e.clientX <= editorRect.right &&
        e.clientY >= editorRect.top &&
        e.clientY <= editorRect.bottom;

      if (!isInEditor) {
        // Mouse left editor area
        if (!isHoveringRef.current && !isLockedRef.current) {
          if (!hideTimeoutRef.current) {
            hideTimeoutRef.current = setTimeout(() => {
              if (!isHoveringRef.current && !isLockedRef.current) {
                setVisible(false);
                setNodeElement(null);
              }
              hideTimeoutRef.current = null;
            }, 150);
          }
        }
        return;
      }

      // Find the node at the cursor position (search a bit to the right for better detection)
      const node = getNodeAtCoords(e.clientX + 20, e.clientY);
      
      if (node) {
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current);
          hideTimeoutRef.current = null;
        }
        setNodeElement(node);
        setVisible(true);
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, []);

  // Handle mouse enter/leave on our container
  const handleMouseEnter = useCallback(() => {
    isHoveringRef.current = true;
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    setVisible(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    isHoveringRef.current = false;
    if (!isLockedRef.current) {
      hideTimeoutRef.current = setTimeout(() => {
        if (!isHoveringRef.current && !isLockedRef.current) {
          setVisible(false);
        }
        hideTimeoutRef.current = null;
      }, 150);
    }
  }, []);

  if (!editor || !nodeElement) return null;

  return (
    <NodeHandleContext.Provider value={{ editor, nodeElement, setLocked, isLocked }}>
      <FloatingPortal>
        <div
          ref={refs.setFloating}
          style={floatingStyles}
          className={cn(
            "z-50 flex items-center gap-0.5 transition-opacity duration-200",
            visible ? "opacity-100" : "opacity-0 pointer-events-none",
            className
          )}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {children}
        </div>
      </FloatingPortal>
    </NodeHandleContext.Provider>
  );
};

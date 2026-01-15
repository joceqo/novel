"use client";

import { useEditor } from "../components";
import { useEffect, useState, useCallback, createContext, useContext, useRef, type ReactNode } from "react";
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
  /** Immediately hide the node handle (use before destructive actions like delete) */
  hide: () => void;
}

const NodeHandleContext = createContext<NodeHandleContextValue | null>(null);

export const useNodeHandle = () => {
  const context = useContext(NodeHandleContext);
  if (!context) {
    throw new Error("useNodeHandle must be used within NodeHandle");
  }
  return context;
};

/** Supported node tag names for configuration */
export type NodeTagName = 'LI' | 'LI_MARKER' | 'LI_CHECKBOX' | 'P' | 'PRE' | 'BLOCKQUOTE' | 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6';

/** Offset configuration for a specific node type */
export interface NodeOffsetConfig {
  /** Additional horizontal offset (added to base offsetX) */
  offsetX?: number;
  /** Vertical offset (replaces base offsetY) */
  offsetY?: number;
}

/** Per-node offset configuration */
export type NodeConfig = Partial<Record<NodeTagName, NodeOffsetConfig>>;

/** Default per-node configuration */
export const DEFAULT_NODE_CONFIG: NodeConfig = {
  LI_MARKER: { offsetX: 16, offsetY: 2 },  // List items with bullet/number markers
  LI_CHECKBOX: { offsetX: 0, offsetY: 4 }, // Task list items (no marker)
};

interface NodeHandleProps {
  children: ReactNode;
  className?: string;
  /** Default offset from the node */
  offsetX?: number;
  offsetY?: number;
  /** Per-node offset configuration. Key is tag name (uppercase), value is offset overrides */
  nodeConfig?: NodeConfig;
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
    '[data-node-view-wrapper]',
    '.react-renderer',
  ].join(', ');

  const elements = document.elementsFromPoint(x, y);

  // First, check for NodeViewWrapper or react-renderer (custom/atom nodes) - these should take priority
  for (const e of elements) {
    if (e.hasAttribute('data-node-view-wrapper')) {
      return e;
    }
    const wrapper = e.closest('[data-node-view-wrapper]');
    if (wrapper && wrapper.closest('.ProseMirror')) {
      return wrapper;
    }

    if (e.classList?.contains('react-renderer')) {
      return e;
    }
    const reactRenderer = e.closest('.react-renderer');
    if (reactRenderer && reactRenderer.closest('.ProseMirror')) {
      return reactRenderer as Element;
    }
  }

  const element = elements.find((elem) =>
    elem.parentElement?.matches?.('.ProseMirror') ||
    elem.matches(selectors)
  ) || null;

  // If the element is a list container (ol/ul), try to find the closest li
  if (element?.tagName === 'OL' || element?.tagName === 'UL') {
    const li = elements.find(e => e.tagName === 'LI');
    if (li) return li;
    return null;
  }

  // If the element is inside a list item, return the list item instead
  if (element) {
    const listItem = element.closest('li');
    if (listItem) {
      return listItem;
    }
  }

  return element;
}

/**
 * NodeHandle - Floating handle that appears next to hovered blocks.
 * Uses Floating UI to position handle relative to the hovered node.
 *
 * @example
 * <NodeHandle offsetX={48}>
 *   <AddButton />
 *   <DragButton />
 * </NodeHandle>
 */
export const NodeHandle = ({ children, className, offsetX = 8, offsetY = 4, nodeConfig }: NodeHandleProps) => {
  const { editor } = useEditor();
  const [nodeElement, setNodeElement] = useState<Element | null>(null);
  const [visible, setVisible] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const isLockedRef = useRef(false);
  const isHoveringRef = useRef(false);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Merge default config with user config
  const mergedConfig = { ...DEFAULT_NODE_CONFIG, ...nodeConfig };

  // Helper to get the config key for a node
  const getNodeConfigKey = (node: Element): NodeTagName | null => {
    const tag = node.tagName as NodeTagName;

    if (tag === 'LI') {
      const isCheckbox =
        node.hasAttribute('data-checked') ||
        node.closest('[data-type="taskList"]') !== null ||
        node.querySelector('input[type="checkbox"]') !== null;

      return isCheckbox ? 'LI_CHECKBOX' : 'LI_MARKER';
    }

    return tag;
  };

  // Get offsets for a specific node
  const getNodeOffsets = (node: Element | null) => {
    if (!node) return { x: offsetX, y: offsetY };

    const configKey = getNodeConfigKey(node);
    const config = configKey ? mergedConfig[configKey] : null;

    if (config) {
      return {
        x: offsetX + (config.offsetX ?? 0),
        y: config.offsetY ?? offsetY
      };
    }
    return { x: offsetX, y: offsetY };
  };

  const nodeOffsets = getNodeOffsets(nodeElement);

  const { refs, floatingStyles } = useFloating({
    placement: "left-start",
    middleware: [
      offset({ mainAxis: nodeOffsets.x, crossAxis: nodeOffsets.y }),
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
      setVisible(true);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }
    }
  }, []);

  // Immediately hide the handle
  const hide = useCallback(() => {
    setVisible(false);
    setNodeElement(null);
    setIsLocked(false);
    isLockedRef.current = false;
    isHoveringRef.current = false;
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  }, []);

  // Track mouse movement to find the node under cursor
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isLockedRef.current) return;

      const editorElement = document.querySelector('.ProseMirror');
      if (!editorElement) return;

      const editorRect = editorElement.getBoundingClientRect();
      const isInEditor =
        e.clientX >= editorRect.left - 100 &&
        e.clientX <= editorRect.right &&
        e.clientY >= editorRect.top &&
        e.clientY <= editorRect.bottom;

      if (!isInEditor) {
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

  if (!editor) return null;
  if (!nodeElement) return null;

  return (
    <NodeHandleContext.Provider value={{ editor, nodeElement, setLocked, isLocked, hide }}>
      <FloatingPortal>
        <div
          ref={refs.setFloating}
          style={floatingStyles}
          className={`novel-node-handle z-50 flex items-center gap-0.5 transition-opacity duration-200 ${visible ? "opacity-100" : "opacity-0 pointer-events-none"} ${className || ""}`}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {children}
        </div>
      </FloatingPortal>
    </NodeHandleContext.Provider>
  );
};

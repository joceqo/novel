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
  // Check both for elements that ARE wrappers and elements INSIDE wrappers
  for (const e of elements) {
    // Check for data-node-view-wrapper
    if (e.hasAttribute('data-node-view-wrapper')) {
      return e;
    }
    const wrapper = e.closest('[data-node-view-wrapper]');
    if (wrapper && wrapper.closest('.ProseMirror')) {
      return wrapper;
    }
    
    // Check for react-renderer (TipTap React node views)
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
  
  // If the element is a list container (ol/ul), try to find the closest li at this position
  // or just skip it since we want to target individual list items
  if (element?.tagName === 'OL' || element?.tagName === 'UL') {
    // Look for an li in the elements array instead
    const li = elements.find(e => e.tagName === 'LI');
    if (li) return li;
    // If no li found, return null to avoid targeting the whole list
    return null;
  }
  
  // If the element is inside a list item, return the list item instead
  // This prevents p inside li from being treated as separate nodes
  if (element) {
    const listItem = element.closest('li');
    if (listItem) {
      return listItem;
    }
  }
  
  return element;
}

/**
 * NodeHandle - Uses Floating UI to position handle relative to the hovered node.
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
    
    // Special handling for list items - detect if it's a checkbox or has a marker
    if (tag === 'LI') {
      // Check if it's a task/checkbox item
      // Task items typically have data-checked attribute or are in a task list
      const isCheckbox = 
        node.hasAttribute('data-checked') || 
        node.closest('[data-type="taskList"]') !== null ||
        node.querySelector('input[type="checkbox"]') !== null;
      
      return isCheckbox ? 'LI_CHECKBOX' : 'LI_MARKER';
    }
    
    return tag;
  };

  // Floating UI setup - position to the left of the node
  // Adjust offset based on node type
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

  console.log('📐 NodeHandle: Calculated offsets', {
    nodeOffsets,
    nodeElement: nodeElement?.tagName,
    baseOffsetX: offsetX,
    baseOffsetY: offsetY,
  });

  const { refs, floatingStyles } = useFloating({
    placement: "left-start",
    middleware: [
      offset({ mainAxis: nodeOffsets.x, crossAxis: nodeOffsets.y }),
      shift({ padding: 8 }),
    ],
    whileElementsMounted: autoUpdate,
  });

  console.log('🎨 NodeHandle: Floating styles', {
    floatingStyles,
    visible,
  });

  // Update the reference element when nodeElement changes
  useEffect(() => {
    if (nodeElement) {
      console.log('🎯 NodeHandle: Setting reference element', {
        tagName: nodeElement.tagName,
        className: nodeElement.className,
        rect: nodeElement.getBoundingClientRect(),
      });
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

  // Immediately hide the handle (for use before destructive actions)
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
        console.log('🖱️ NodeHandle: Found node at cursor', {
          tagName: node.tagName,
          className: node.className,
          cursorPos: { x: e.clientX, y: e.clientY },
          nodeRect: node.getBoundingClientRect(),
        });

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

  // Don't render the floating element until we have a node, but keep tracking mouse
  if (!nodeElement) {
    return null;
  }

  // Log when rendering
  const nodeRect = nodeElement?.getBoundingClientRect();
  console.log('🎭 NodeHandle: Rendering', {
    visible,
    hasNodeElement: !!nodeElement,
    nodeElement: nodeElement?.tagName,
    floatingStyles,
    referencePosition: nodeRect ? {
      top: nodeRect.top,
      left: nodeRect.left,
      right: nodeRect.right,
      bottom: nodeRect.bottom,
      width: nodeRect.width,
      height: nodeRect.height,
    } : null,
    calculatedFloatingPosition: {
      transform: floatingStyles.transform,
      left: floatingStyles.left,
      top: floatingStyles.top,
    }
  });

  return (
    <NodeHandleContext.Provider value={{ editor, nodeElement, setLocked, isLocked, hide }}>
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

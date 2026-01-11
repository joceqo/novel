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
  
  // Get the lock function, nodeElement, and hide from NodeHandle context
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

  // Get the node at the current position - use nodeElement from context
  const getNodeAtPosition = useCallback(() => {
    if (!editor) return null;
    
    // Use nodeElement from context if available
    const targetNode = nodeHandleContext?.nodeElement;
    if (targetNode) {
      let draggedNodePos = nodePosAtDOM(targetNode, editor.view);
      if (draggedNodePos == null || draggedNodePos < 0) return null;
      
      draggedNodePos = calcNodePos(draggedNodePos, editor.view);
      return { node: targetNode, pos: draggedNodePos };
    }
    
    // Fallback: try to find via drag handle
    const dragHandle = document.querySelector(".drag-handle") as HTMLElement | null;
    if (!dragHandle) return null;
    
    const rect = dragHandle.getBoundingClientRect();
    const node = nodeDOMAtCoords({ x: rect.right + 50, y: rect.top + rect.height / 2 });
    
    if (!(node instanceof Element)) return null;
    
    let draggedNodePos = nodePosAtDOM(node, editor.view);
    if (draggedNodePos == null || draggedNodePos < 0) return null;
    
    draggedNodePos = calcNodePos(draggedNodePos, editor.view);
    
    return { node, pos: draggedNodePos };
  }, [editor, nodeHandleContext]);

  // Handle drag start - set up the drag data and image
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
  }, [editor, getNodeAtPosition]);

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

    // If already open, just close it
    if (open) {
      setOpen(false);
      return;
    }

    // Reset saved selection at the start
    savedSelectionRef.current = null;

    if (editor) {
      // Use the nodeElement from NodeHandle context if available
      const targetNode = nodeHandleContext?.nodeElement;
      
      console.log("[DragButton] handleClick - targetNode:", {
        tagName: targetNode?.tagName,
        className: targetNode?.className,
        hasDataType: targetNode?.hasAttribute('data-type'),
        dataType: targetNode?.getAttribute('data-type'),
        hasNodeViewWrapper: targetNode?.hasAttribute('data-node-view-wrapper'),
        closestDataType: targetNode?.closest('[data-type]')?.getAttribute('data-type'),
        closestNodeViewWrapper: !!targetNode?.closest('[data-node-view-wrapper]'),
        hasReactRenderer: targetNode?.classList?.contains('react-renderer'),
      });
      
      if (targetNode) {
        // Check if this is a custom/atom node:
        // 1. Has data-type attribute (or ancestor has it)
        // 2. Is/inside a NodeViewWrapper
        // 3. Has react-renderer class (TipTap React node views)
        // 4. Has node-{name} class pattern
        const dataType = targetNode.getAttribute('data-type') || targetNode.closest('[data-type]')?.getAttribute('data-type');
        const nodeViewWrapper = (targetNode.hasAttribute('data-node-view-wrapper') ? targetNode : targetNode.closest('[data-node-view-wrapper]')) as HTMLElement | null;
        const isReactRenderer = targetNode.classList?.contains('react-renderer') || !!targetNode.closest('.react-renderer');
        
        // Extract node type from class like "node-multiFileEditor"
        let nodeTypeFromClass: string | null = null;
        const classMatch = targetNode.className?.match?.(/node-(\w+)/);
        if (classMatch) {
          nodeTypeFromClass = classMatch[1];
        }
        
        const isCustomNode = dataType || nodeViewWrapper || isReactRenderer || nodeTypeFromClass;
        
        console.log("[DragButton] Custom node check:", { 
          dataType, 
          hasNodeViewWrapper: !!nodeViewWrapper, 
          isReactRenderer,
          nodeTypeFromClass,
          isCustomNode: !!isCustomNode 
        });
        
        if (isCustomNode) {
          // For custom/atom nodes, we need to find the node in the document
          const nodeElement = nodeViewWrapper || targetNode.closest('.react-renderer') || targetNode.closest('[data-type]') || targetNode;
          let found = false;
          
          console.log("[DragButton] Using nodeElement for custom node:", {
            tagName: nodeElement.tagName,
            className: nodeElement.className,
          });
          
          try {
            // Method 1: Use posAtDOM and check for atom node at that position
            const domPos = editor.view.posAtDOM(nodeElement, 0);
            console.log("[DragButton] Method 1 - posAtDOM result:", domPos);
            
            // Check if there's an atom node directly at this position
            const nodeAtPos = editor.state.doc.nodeAt(domPos);
            console.log("[DragButton] Method 1 - nodeAt result:", { 
              nodeType: nodeAtPos?.type.name, 
              isAtom: nodeAtPos?.type.spec.atom,
              nodeSize: nodeAtPos?.nodeSize 
            });
            
            if (nodeAtPos && nodeAtPos.type.spec.atom) {
              const from = domPos;
              const to = domPos + nodeAtPos.nodeSize;
              console.log("[DragButton] Found atom node at domPos", { 
                dataType, from, to, nodeType: nodeAtPos.type.name, nodeSize: nodeAtPos.nodeSize 
              });
              savedSelectionRef.current = { from, to };
              found = true;
            }
            
            // Method 2: If not found, try resolving and finding at depth 1
            if (!found) {
              const $pos = editor.state.doc.resolve(domPos);
              console.log("[DragButton] Method 2 - resolved pos depth:", $pos.depth);
              if ($pos.depth >= 1) {
                const from = $pos.before(1);
                const nodeAtDepth1 = $pos.node(1);
                if (nodeAtDepth1) {
                  const to = from + nodeAtDepth1.nodeSize;
                  console.log("[DragButton] Found node at depth 1", { 
                    dataType, from, to, nodeType: nodeAtDepth1.type.name, nodeSize: nodeAtDepth1.nodeSize 
                  });
                  savedSelectionRef.current = { from, to };
                  found = true;
                }
              }
            }
            
            // Method 3: Scan document for matching node type (using nodeTypeFromClass)
            if (!found && nodeTypeFromClass) {
              console.log("[DragButton] Method 3 - scanning for node type:", nodeTypeFromClass);
              editor.state.doc.descendants((node, nodePos) => {
                if (found) return false;
                // Match node type name (case insensitive comparison)
                if (node.type.name.toLowerCase() === nodeTypeFromClass.toLowerCase()) {
                  // Verify this is the right node by checking DOM
                  const nodeDOM = editor.view.nodeDOM(nodePos);
                  if (nodeDOM === nodeElement || nodeElement.contains(nodeDOM as Node) || (nodeDOM as Element)?.contains(nodeElement)) {
                    const from = nodePos;
                    const to = nodePos + node.nodeSize;
                    console.log("[DragButton] Found node by scanning document", { 
                      nodeTypeFromClass, from, to, nodeType: node.type.name, nodeSize: node.nodeSize 
                    });
                    savedSelectionRef.current = { from, to };
                    found = true;
                    return false;
                  }
                }
                return true;
              });
            }
            
            // Method 3: Scan document for matching node type
            if (!found && dataType) {
              editor.state.doc.descendants((node, nodePos) => {
                if (found) return false;
                if (node.type.name === dataType || 
                    (node.type.name === 'multiFileEditor' && dataType === 'multi-file-editor')) {
                  // Verify this is the right node by checking DOM
                  const nodeDOM = editor.view.nodeDOM(nodePos);
                  if (nodeDOM === nodeElement || nodeElement.contains(nodeDOM as Node) || (nodeDOM as Element)?.contains(nodeElement)) {
                    const from = nodePos;
                    const to = nodePos + node.nodeSize;
                    console.log("[DragButton] Found node by scanning document", { 
                      dataType, from, to, nodeType: node.type.name, nodeSize: node.nodeSize 
                    });
                    savedSelectionRef.current = { from, to };
                    found = true;
                    return false;
                  }
                }
                return true;
              });
            }
            
            // Method 4: Use bounding rect to find position
            if (!found) {
              const rect = nodeElement.getBoundingClientRect();
              const pos = editor.view.posAtCoords({ left: rect.left + rect.width / 2, top: rect.top + 5 });
              if (pos) {
                const nodeAtCoord = editor.state.doc.nodeAt(pos.pos);
                if (nodeAtCoord && nodeAtCoord.type.spec.atom) {
                  const from = pos.pos;
                  const to = pos.pos + nodeAtCoord.nodeSize;
                  console.log("[DragButton] Found atom node via posAtCoords center", { 
                    from, to, nodeType: nodeAtCoord.type.name, nodeSize: nodeAtCoord.nodeSize 
                  });
                  savedSelectionRef.current = { from, to };
                  found = true;
                } else if (pos.inside >= 0) {
                  // pos.inside gives the position of the deepest node
                  const $inside = editor.state.doc.resolve(pos.inside);
                  if ($inside.depth >= 1) {
                    const from = $inside.before(1);
                    const nodeAt1 = $inside.node(1);
                    if (nodeAt1) {
                      const to = from + nodeAt1.nodeSize;
                      console.log("[DragButton] Found node via pos.inside", { 
                        from, to, nodeType: nodeAt1.type.name, nodeSize: nodeAt1.nodeSize 
                      });
                      savedSelectionRef.current = { from, to };
                      found = true;
                    }
                  }
                }
              }
            }
            
            if (!found) {
              console.log("[DragButton] Could not find custom node, no selection saved");
            }
          } catch (err) {
            console.log("[DragButton] Error finding custom node", err);
          }
        } else {
          // Standard block node handling
          const rect = targetNode.getBoundingClientRect();
          // Get position at the node's location
          const pos = editor.view.posAtCoords({ left: rect.left + 10, top: rect.top + rect.height / 2 });
          
          if (pos) {
            // Resolve the position to get the node
            const $pos = editor.state.doc.resolve(pos.pos);
            
            // Determine the correct depth based on node type
            // For list items (li), we need to find the listItem node depth (typically 2)
            // For other block nodes, use depth 1
            let depth = 1;
            const tagName = targetNode.tagName.toUpperCase();
            
            if (tagName === 'LI') {
              // Find the listItem depth - search from current depth upward
              for (let d = $pos.depth; d >= 1; d--) {
                const node = $pos.node(d);
                if (node.type.name === 'listItem' || node.type.name === 'taskItem') {
                  depth = d;
                  break;
                }
              }
            }
            
            // Ensure depth is valid
            depth = Math.max(1, Math.min(depth, $pos.depth));
            
            if ($pos.depth >= 1) {
              // Use before/after to get the node boundaries (not start/end which gives content positions)
              const from = $pos.before(depth);
              const to = $pos.after(depth);
              const nodeType = $pos.node(depth)?.type.name;
              
              console.log("[DragButton] Found block node from nodeElement", { 
                pos: pos.pos, from, to, depth, nodeSize: to - from, tagName, nodeType 
              });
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
            console.log("[DragButton] posAtCoords failed, using cursor selection", { from, to });
            savedSelectionRef.current = { from, to };
          }
        }
      } else {
        // Fallback: try to find via drag handle (legacy behavior)
        const dragHandle = document.querySelector(".drag-handle") as HTMLElement | null;
        if (dragHandle) {
          const rect = dragHandle.getBoundingClientRect();
          const pos = editor.view.posAtCoords({ left: rect.right + 50, top: rect.top + rect.height / 2 });
          
          if (pos) {
            const $pos = editor.state.doc.resolve(pos.pos);
            const depth = Math.max(1, Math.min($pos.depth, 1));
            
            if ($pos.depth >= 1) {
              const from = $pos.before(depth);
              const to = $pos.after(depth);
              console.log("[DragButton] Found block node via drag-handle", { pos: pos.pos, from, to, depth });
              savedSelectionRef.current = { from, to };
            }
          }
        }
        
        if (!savedSelectionRef.current) {
          const { from, to } = editor.state.selection;
          console.log("[DragButton] No context or drag handle, using cursor", { from, to });
          savedSelectionRef.current = { from, to };
        }
      }
    }
    
    console.log("[DragButton] handleClick COMPLETE - savedSelection:", savedSelectionRef.current);
    setOpen(true);
  }, [editor, isDragging, nodeHandleContext, open]);

  if (!editor) return null;

  // Default menu actions
  const handleDelete = () => {
    console.log("[DragButton] handleDelete called", { savedSelection: savedSelectionRef.current });
    // Hide the handle immediately before deleting to prevent flash
    nodeHandleContext?.hide();
    setOpen(false);
    
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      console.log("[DragButton] Deleting range", { from, to });
      // Use deleteRange without focus() to avoid scrolling to cursor position
      editor.commands.deleteRange({ from, to });
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection, deleting current selection");
      editor.commands.deleteSelection();
    }
  };

  const handleDuplicate = () => {
    console.log("[DragButton] handleDuplicate called", { savedSelection: savedSelectionRef.current });
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current;
      console.log("[DragButton] Duplicating range", { from, to });
      
      // First check if there's an atom node directly at the from position
      const nodeAtFrom = editor.state.doc.nodeAt(from);
      if (nodeAtFrom && (nodeAtFrom.type.spec.atom || nodeAtFrom.isAtom)) {
        console.log("[DragButton] Duplicating atom node", { 
          nodeType: nodeAtFrom.type.name, 
          nodeSize: nodeAtFrom.nodeSize 
        });
        // Insert after the atom node
        editor.commands.insertContentAt(to, nodeAtFrom.toJSON());
        savedSelectionRef.current = null;
        setOpen(false);
        return;
      }
      
      // For non-atom nodes, resolve position INSIDE the node
      const posInside = Math.min(from + 1, to - 1);
      const $pos = editor.state.doc.resolve(posInside);
      
      // Must use depth >= 1 to avoid "no position before top-level node" error
      if ($pos.depth < 1) {
        console.log("[DragButton] Cannot duplicate - position is at document level");
        setOpen(false);
        return;
      }
      
      // Find the correct depth - check if we're in a list item
      let depth = 1;
      for (let d = $pos.depth; d >= 1; d--) {
        const node = $pos.node(d);
        if (node.type.name === 'listItem' || node.type.name === 'taskItem') {
          depth = d;
          break;
        }
      }
      // If not in a list item, use depth 1 (top-level block)
      depth = Math.min(depth, $pos.depth);
      
      console.log("[DragButton] Resolved position", { 
        from,
        to,
        posInside,
        depth: $pos.depth,
        selectedDepth: depth,
        parent: $pos.parent?.type.name,
        nodeAtDepth: $pos.node(depth)?.type.name
      });
      
      const blockStart = $pos.before(depth);
      const blockEnd = $pos.after(depth);
      
      // Get the actual node at this position
      const node = $pos.node(depth);
      console.log("[DragButton] Block node", { blockStart, blockEnd, nodeType: node?.type.name, nodeContent: node?.toJSON() });
      
      if (node) {
        // Insert the duplicated node AFTER the current block (without focus to avoid scroll)
        editor.commands.insertContentAt(blockEnd, node.toJSON());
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
      
      // First check if there's an atom node directly at the from position
      const nodeAtFrom = editor.state.doc.nodeAt(from);
      if (nodeAtFrom && (nodeAtFrom.type.spec.atom || nodeAtFrom.isAtom)) {
        // For atom nodes, try to get meaningful text content
        // For code editors, get the active file content from attributes
        const attrs = nodeAtFrom.attrs;
        let text = '';
        if (attrs.files && typeof attrs.files === 'string') {
          try {
            const files = JSON.parse(attrs.files);
            const activeFile = attrs.activeFile;
            
            // If there's an active file, only copy that file's content
            if (activeFile && files[activeFile]) {
              text = files[activeFile].content || '';
              console.log("[DragButton] Copying active file content", { 
                nodeType: nodeAtFrom.type.name, 
                activeFile,
                textLength: text.length 
              });
            } else {
              // Fallback: concatenate all file contents
              text = Object.entries(files)
                .map(([filename, fileData]: [string, any]) => `// ${filename}\n${fileData.content || ''}`)
                .join('\n\n');
              console.log("[DragButton] Copying all files content", { 
                nodeType: nodeAtFrom.type.name, 
                textLength: text.length 
              });
            }
          } catch {
            text = nodeAtFrom.textContent || '';
          }
        } else {
          text = nodeAtFrom.textContent || '';
        }
        console.log("[DragButton] Copying atom node content", { nodeType: nodeAtFrom.type.name, textLength: text.length });
        navigator.clipboard.writeText(text);
        savedSelectionRef.current = null;
        setOpen(false);
        return;
      }
      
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
      
      // First check if there's an atom node directly at the from position
      const nodeAtFrom = editor.state.doc.nodeAt(from);
      if (nodeAtFrom && (nodeAtFrom.type.spec.atom || nodeAtFrom.isAtom)) {
        // Clear formatting doesn't apply to atom nodes - they have no marks
        console.log("[DragButton] Cannot clear formatting on atom node", { nodeType: nodeAtFrom.type.name });
        savedSelectionRef.current = null;
        setOpen(false);
        return;
      }
      
      console.log("[DragButton] Clearing formatting for range", { from, to });
      // Set selection and clear formatting without scrolling
      editor.chain().setTextSelection({ from, to }).clearNodes().unsetAllMarks().run();
      savedSelectionRef.current = null;
    } else {
      console.log("[DragButton] No saved selection, clearing current");
      editor.chain().clearNodes().unsetAllMarks().run();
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

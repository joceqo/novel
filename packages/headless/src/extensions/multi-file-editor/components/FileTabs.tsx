"use client";

import { useRef, useCallback } from "react";
import { FileIcon, CloseIcon } from "@codesandbox/sandpack-react";

interface FileTabsProps {
  openTabs: string[];
  activeFile: string;
  lockedTabs: Set<string>;
  onTabClick: (fileName: string) => void;
  onTabDoubleClick: (fileName: string) => void;
  onTabClose: (fileName: string) => void;
}

export function FileTabs({
  openTabs,
  activeFile,
  lockedTabs,
  onTabClick,
  onTabDoubleClick,
  onTabClose,
}: FileTabsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle horizontal scroll with mouse wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (containerRef.current) {
      e.preventDefault();
      containerRef.current.scrollLeft += e.deltaY;
    }
  }, []);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, currentIndex: number) => {
      const currentTab = openTabs[currentIndex];
      if (!currentTab) return;

      if (e.key === "Enter") {
        onTabClick(currentTab);
      } else if (e.key === "ArrowLeft" && currentIndex > 0) {
        const prevTab = openTabs[currentIndex - 1];
        if (prevTab) {
          e.preventDefault();
          onTabClick(prevTab);
        }
      } else if (e.key === "ArrowRight" && currentIndex < openTabs.length - 1) {
        const nextTab = openTabs[currentIndex + 1];
        if (nextTab) {
          e.preventDefault();
          onTabClick(nextTab);
        }
      } else if (e.key === "Home" && openTabs.length > 0) {
        const firstTab = openTabs[0];
        if (firstTab) {
          e.preventDefault();
          onTabClick(firstTab);
        }
      } else if (e.key === "End" && openTabs.length > 0) {
        const lastTab = openTabs[openTabs.length - 1];
        if (lastTab) {
          e.preventDefault();
          onTabClick(lastTab);
        }
      }
    },
    [openTabs, onTabClick]
  );

  return (
    <div
      ref={containerRef}
      className="novel-mfe-tabs flex items-center overflow-x-auto shrink-0 h-9"
      onWheel={handleWheel}
      role="tablist"
    >
      {openTabs.map((fileName, index) => {
        const isActive = fileName === activeFile;
        const isLocked = lockedTabs.has(fileName);

        return (
          <div
            key={fileName}
            className="novel-mfe-tab flex items-center gap-1.5 px-3 py-2 cursor-pointer shrink-0"
            data-active={isActive}
            onClick={() => onTabClick(fileName)}
            onDoubleClick={() => onTabDoubleClick(fileName)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
          >
            <span className="novel-mfe-tab-icon flex items-center">
              <FileIcon />
            </span>
            <span
              className="novel-mfe-tab-name truncate max-w-[120px]"
              data-locked={isLocked}
              title={isLocked ? fileName : `${fileName} (preview - double-click to keep open)`}
            >
              {fileName}
            </span>

            {/* Close button - visibility controlled by CSS */}
            {openTabs.length > 1 && (
              <button
                type="button"
                className="novel-mfe-tab-close p-0.5 rounded flex items-center"
                onClick={(e) => {
                  e.stopPropagation();
                  onTabClose(fileName);
                }}
                title="Close tab"
              >
                <CloseIcon />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

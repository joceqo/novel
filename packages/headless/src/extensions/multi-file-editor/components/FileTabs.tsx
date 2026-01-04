"use client";

interface FileTabsProps {
  openTabs: string[];
  activeFile: string;
  onTabClick: (fileName: string) => void;
  onTabClose: (fileName: string) => void;
}

export function FileTabs({
  openTabs,
  activeFile,
  onTabClick,
  onTabClose,
}: FileTabsProps) {
  return (
    <div
      className="novel-mfe-file-tabs"
      style={{
        display: "flex",
        alignItems: "center",
        overflowX: "auto",
        flexShrink: 0,
        backgroundColor: "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))",
        borderBottom: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
      }}
    >
      {openTabs.map((fileName) => {
        const isActive = fileName === activeFile;

        return (
          <div
            key={fileName}
            onClick={() => onTabClick(fileName)}
            onKeyDown={(e) => e.key === "Enter" && onTabClick(fileName)}
            role="tab"
            tabIndex={0}
            aria-selected={isActive}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.5rem 0.75rem",
              fontSize: "0.875rem",
              cursor: "pointer",
              backgroundColor: isActive
                ? "var(--novel-mfe-bg-primary, var(--background, #1a1a1a))"
                : "var(--novel-mfe-bg-muted, var(--muted, #252525))",
              borderRight: "1px solid var(--novel-mfe-border-default, var(--border, #333))",
              borderBottom: isActive
                ? "2px solid var(--novel-mfe-text-accent, var(--primary, #6366f1))"
                : "2px solid transparent",
              color: isActive
                ? "var(--novel-mfe-text-primary, var(--foreground, #fff))"
                : "var(--novel-mfe-text-secondary, var(--muted-foreground, #888))",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                maxWidth: "120px",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {fileName}
            </span>

            {openTabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTabClose(fileName);
                }}
                style={{
                  marginLeft: "0.25rem",
                  color: "var(--novel-mfe-text-muted, var(--muted-foreground, #666))",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: "0.875rem",
                  lineHeight: 1,
                }}
                title="Close tab"
              >
                ×
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

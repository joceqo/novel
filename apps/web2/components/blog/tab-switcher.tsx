"use client";

import { cn } from "@/lib/utils";

export type Tab = "edit" | "preview";

interface TabSwitcherProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  className?: string;
}

export function TabSwitcher({ activeTab, onTabChange, className }: TabSwitcherProps) {
  const tabs: { id: Tab; label: string }[] = [
    { id: "edit", label: "Edit" },
    { id: "preview", label: "Preview" },
  ];

  return (
    <div className={cn("inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2",
            activeTab === tab.id
              ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-gray-100"
              : "text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          )}
          aria-current={activeTab === tab.id ? "page" : undefined}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

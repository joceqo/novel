"use client";

import Link from "next/link";
import type { BlogPost } from "@/lib/types/blog";
import { StatusBadge } from "./status-badge";
import { Edit, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface BlogCardProps {
  post: BlogPost;
  variant?: "compact" | "full";
  onEdit?: () => void;
  onDelete?: () => void;
  className?: string;
}

export function BlogCard({ post, variant = "full", onEdit, onDelete, className }: BlogCardProps) {
  const excerpt = post.description || "";
  const truncatedExcerpt = variant === "compact" && excerpt.length > 150
    ? excerpt.substring(0, 150) + "..."
    : excerpt;

  return (
    <div
      className={cn(
        "group relative rounded-lg border border-gray-200 bg-white p-6 transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-950",
        className
      )}
    >
      {/* Action buttons */}
      <div className="absolute right-4 top-4 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onEdit();
            }}
            className="rounded-md bg-white p-2 shadow-sm hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800"
            aria-label="Edit post"
          >
            <Edit className="h-4 w-4 text-gray-600 dark:text-gray-400" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (confirm("Are you sure you want to delete this post?")) {
                onDelete();
              }
            }}
            className="rounded-md bg-white p-2 shadow-sm hover:bg-red-50 dark:bg-gray-900 dark:hover:bg-red-900/20"
            aria-label="Delete post"
          >
            <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
          </button>
        )}
      </div>

      {/* Clickable area to view post */}
      <Link href={`/blog/read/${post.slug}`} className="block">
        <div className="space-y-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              {post.title}
            </h3>
            <StatusBadge status={post.status} size="sm" />
          </div>

          {/* Description */}
          {truncatedExcerpt && (
            <p className="text-gray-600 dark:text-gray-400">{truncatedExcerpt}</p>
          )}

          {/* Metadata */}
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-500">
            <div>
              By <span className="font-medium">{post.author}</span>
            </div>
            <div>•</div>
            <div>
              {new Date(post.publishedAt || post.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </div>
          </div>

          {/* Tags */}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {post.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                >
                  {tag}
                </span>
              ))}
              {post.tags.length > 3 && (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                  +{post.tags.length - 3} more
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
    </div>
  );
}

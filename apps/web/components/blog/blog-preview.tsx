"use client";

import { EditorRoot, EditorContent, type JSONContent } from "novel";
import { defaultExtensions } from "../tailwind/extensions";
import type { BlogPost } from "@/lib/types/blog";
import { calculateReadingTime } from "@/lib/blog-storage";
import { useMemo } from "react";

interface BlogPreviewProps {
  post: BlogPost;
  showMetadata?: boolean;
}

export function BlogPreview({ post, showMetadata = true }: BlogPreviewProps) {
  // Calculate word count from content
  const wordCount = useMemo(() => {
    const countWords = (node: JSONContent): number => {
      let count = 0;
      if (node.type === "text" && node.text) {
        count += node.text.split(/\s+/).filter(Boolean).length;
      }
      if (node.content) {
        count += node.content.reduce((sum, child) => sum + countWords(child), 0);
      }
      return count;
    };
    return countWords(post.content);
  }, [post.content]);

  const readingTime = calculateReadingTime(wordCount);

  return (
    <div className="w-full">
      {showMetadata && (
        <div className="mb-8 border-b border-gray-200 pb-8 dark:border-gray-800">
          <h1 className="mb-4 text-4xl font-bold text-gray-900 dark:text-gray-100">
            {post.title}
          </h1>

          {post.description && (
            <p className="mb-4 text-xl text-gray-600 dark:text-gray-400">
              {post.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <div>
              By <span className="font-medium text-gray-900 dark:text-gray-100">{post.author}</span>
            </div>
            <div>•</div>
            <div>
              {new Date(post.publishedAt || post.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </div>
            {wordCount > 0 && (
              <>
                <div>•</div>
                <div>{readingTime} min read</div>
              </>
            )}
          </div>

          {post.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <EditorRoot>
        <EditorContent
          immediatelyRender={false}
          initialContent={post.content}
          extensions={defaultExtensions}
          editable={false}
          editorProps={{
            attributes: {
              class:
                "prose prose-lg dark:prose-invert prose-headings:font-title font-default focus:outline-none max-w-full",
            },
          }}
          className="w-full max-w-none"
        />
      </EditorRoot>
    </div>
  );
}

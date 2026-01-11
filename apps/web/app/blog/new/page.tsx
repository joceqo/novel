"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { generateId, generateUniqueSlug } from "@/lib/blog-storage";
import { useBlogPosts } from "@/lib/contexts/blog-context";
import type { BlogPost } from "@/lib/types/blog";

export default function NewPostPage() {
  const router = useRouter();
  const { savePost } = useBlogPosts();

  useEffect(() => {
    // Create new post with defaults
    const newPost: BlogPost = {
      id: generateId(),
      slug: generateUniqueSlug("untitled-post"),
      title: "Untitled Post",
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 1 },
            content: [{ type: "text", text: "Untitled Post" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Start writing your post here..." }],
          },
        ],
      },
      description: "",
      author: "Anonymous",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "draft",
      tags: [],
      categories: [],
    };

    // Save the new post
    savePost(newPost);

    // Redirect to the editor
    router.push(`/blog/${newPost.slug}`);
  }, [router, savePost]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-gray-500">Creating new post...</div>
    </div>
  );
}

import type { JSONContent } from "novel";

export type BlogPostStatus = "draft" | "published";

export interface BlogPost {
  // Core fields
  id: string; // UUID
  slug: string; // URL-friendly slug

  // Content
  title: string;
  content: JSONContent; // TipTap JSON format

  // Metadata
  description: string; // Short excerpt
  author: string;
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
  publishedAt?: string; // ISO date (when published)
  status: BlogPostStatus;

  // Categorization
  tags: string[];
  categories: string[];

  // SEO
  metaDescription?: string;
  ogImage?: string;
  customSlug?: string;
}

export interface BlogPostMetadata {
  title: string;
  description: string;
  author: string;
  tags: string[];
  categories: string[];
  metaDescription?: string;
  ogImage?: string;
  customSlug?: string;
}

// Type guard to check if an object is a valid BlogPost
export function isBlogPost(obj: unknown): obj is BlogPost {
  if (typeof obj !== "object" || obj === null) return false;

  const post = obj as Partial<BlogPost>;

  return (
    typeof post.id === "string" &&
    typeof post.slug === "string" &&
    typeof post.title === "string" &&
    typeof post.content === "object" &&
    post.content !== null &&
    typeof post.description === "string" &&
    typeof post.author === "string" &&
    typeof post.createdAt === "string" &&
    typeof post.updatedAt === "string" &&
    (post.status === "draft" || post.status === "published") &&
    Array.isArray(post.tags) &&
    Array.isArray(post.categories)
  );
}

// Type guard for array of blog posts
export function isBlogPostArray(obj: unknown): obj is BlogPost[] {
  return Array.isArray(obj) && obj.every(isBlogPost);
}

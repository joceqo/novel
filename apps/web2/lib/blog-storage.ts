import type { BlogPost } from "./types/blog";
import { isBlogPostArray } from "./types/blog";

const STORAGE_KEY = "novel-blog-posts";

/**
 * Get all blog posts from localStorage
 */
export function getAllPosts(): BlogPost[] {
  if (typeof window === "undefined") return [];

  try {
    const data = window.localStorage.getItem(STORAGE_KEY);
    if (!data) return [];

    const parsed = JSON.parse(data);
    if (isBlogPostArray(parsed)) {
      return parsed;
    }

    console.error("Invalid blog posts data in localStorage");
    return [];
  } catch (error) {
    console.error("Error reading blog posts from localStorage:", error);
    return [];
  }
}

/**
 * Get a single blog post by slug
 */
export function getPost(slug: string): BlogPost | null {
  const posts = getAllPosts();
  return posts.find((post) => post.slug === slug) || null;
}

/**
 * Save or update a blog post
 */
export function savePost(post: BlogPost): void {
  if (typeof window === "undefined") return;

  try {
    const posts = getAllPosts();
    const existingIndex = posts.findIndex((p) => p.id === post.id);

    if (existingIndex >= 0) {
      // Update existing post
      posts[existingIndex] = {
        ...post,
        updatedAt: new Date().toISOString(),
      };
    } else {
      // Add new post
      posts.push(post);
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  } catch (error) {
    console.error("Error saving blog post to localStorage:", error);
    throw error;
  }
}

/**
 * Delete a blog post by slug
 */
export function deletePost(slug: string): void {
  if (typeof window === "undefined") return;

  try {
    const posts = getAllPosts();
    const filtered = posts.filter((post) => post.slug !== slug);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error("Error deleting blog post from localStorage:", error);
    throw error;
  }
}

/**
 * Generate a URL-friendly slug from a title
 */
export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
}

/**
 * Generate a unique slug (adds number suffix if slug exists)
 */
export function generateUniqueSlug(title: string, excludeId?: string): string {
  const baseSlug = generateSlug(title);
  const posts = getAllPosts();

  let slug = baseSlug;
  let counter = 1;

  while (
    posts.some((post) => post.slug === slug && post.id !== excludeId)
  ) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

/**
 * Export all posts as JSON
 */
export function exportPosts(): string {
  const posts = getAllPosts();
  return JSON.stringify(posts, null, 2);
}

/**
 * Import posts from JSON
 */
export function importPosts(json: string): { success: boolean; count: number; error?: string } {
  if (typeof window === "undefined") {
    return { success: false, count: 0, error: "Not in browser environment" };
  }

  try {
    const parsed = JSON.parse(json);

    if (!isBlogPostArray(parsed)) {
      return { success: false, count: 0, error: "Invalid blog posts format" };
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return { success: true, count: parsed.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, count: 0, error: message };
  }
}

/**
 * Calculate reading time in minutes based on word count
 */
export function calculateReadingTime(wordCount: number): number {
  const wordsPerMinute = 200; // Average reading speed
  return Math.ceil(wordCount / wordsPerMinute);
}

/**
 * Generate a UUID (simple version for client-side use)
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

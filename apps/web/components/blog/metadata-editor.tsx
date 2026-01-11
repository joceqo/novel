"use client";

import { useState, useEffect } from "react";
import type { BlogPost, BlogPostMetadata } from "@/lib/types/blog";
import { TagInput } from "./tag-input";
import { generateUniqueSlug } from "@/lib/blog-storage";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../tailwind/ui/dialog";
import { Button } from "../tailwind/ui/button";

interface MetadataEditorProps {
  post: BlogPost;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (metadata: BlogPostMetadata) => void;
}

export function MetadataEditor({ post, open, onOpenChange, onSave }: MetadataEditorProps) {
  const [title, setTitle] = useState(post.title);
  const [description, setDescription] = useState(post.description);
  const [author, setAuthor] = useState(post.author);
  const [tags, setTags] = useState(post.tags);
  const [categories, setCategories] = useState(post.categories);
  const [metaDescription, setMetaDescription] = useState(post.metaDescription || "");
  const [ogImage, setOgImage] = useState(post.ogImage || "");
  const [customSlug, setCustomSlug] = useState(post.customSlug || "");

  // Reset form when post changes or dialog opens
  useEffect(() => {
    if (open) {
      setTitle(post.title);
      setDescription(post.description);
      setAuthor(post.author);
      setTags(post.tags);
      setCategories(post.categories);
      setMetaDescription(post.metaDescription || "");
      setOgImage(post.ogImage || "");
      setCustomSlug(post.customSlug || "");
    }
  }, [open, post]);

  const handleSave = () => {
    const metadata: BlogPostMetadata = {
      title,
      description,
      author,
      tags,
      categories,
      metaDescription: metaDescription || undefined,
      ogImage: ogImage || undefined,
      customSlug: customSlug || undefined,
    };
    onSave(metadata);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Edit Post Metadata</DialogTitle>
          <DialogDescription>
            Update the metadata for your blog post. All fields except title and description are optional.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Title */}
          <div className="space-y-2">
            <label htmlFor="title" className="text-sm font-medium">
              Title *
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="Post title"
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label htmlFor="description" className="text-sm font-medium">
              Description *
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="Short description or excerpt"
            />
          </div>

          {/* Author */}
          <div className="space-y-2">
            <label htmlFor="author" className="text-sm font-medium">
              Author *
            </label>
            <input
              id="author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="Author name"
            />
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <label htmlFor="tags" className="text-sm font-medium">
              Tags
            </label>
            <TagInput
              value={tags}
              onChange={setTags}
              placeholder="Add tag (press Enter or comma)"
            />
            <p className="text-xs text-gray-500">
              Press Enter or comma to add a tag
            </p>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <label htmlFor="categories" className="text-sm font-medium">
              Categories
            </label>
            <TagInput
              value={categories}
              onChange={setCategories}
              placeholder="Add category (press Enter or comma)"
            />
          </div>

          {/* Custom Slug */}
          <div className="space-y-2">
            <label htmlFor="customSlug" className="text-sm font-medium">
              Custom URL Slug
            </label>
            <input
              id="customSlug"
              type="text"
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="custom-url-slug"
            />
            <p className="text-xs text-gray-500">
              Leave empty to auto-generate from title
            </p>
          </div>

          {/* Meta Description (SEO) */}
          <div className="space-y-2">
            <label htmlFor="metaDescription" className="text-sm font-medium">
              Meta Description (SEO)
            </label>
            <textarea
              id="metaDescription"
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              rows={2}
              maxLength={160}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="SEO meta description (max 160 characters)"
            />
            <p className="text-xs text-gray-500">
              {metaDescription.length}/160 characters
            </p>
          </div>

          {/* OG Image */}
          <div className="space-y-2">
            <label htmlFor="ogImage" className="text-sm font-medium">
              Open Graph Image URL
            </label>
            <input
              id="ogImage"
              type="url"
              value={ogImage}
              onChange={(e) => setOgImage(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              placeholder="https://example.com/image.jpg"
            />
            <p className="text-xs text-gray-500">
              Image shown when sharing on social media
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!title.trim() || !description.trim() || !author.trim()}
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

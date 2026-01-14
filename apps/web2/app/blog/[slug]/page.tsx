"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useBlogPost } from "@/lib/contexts/blog-context";
import { BlogEditor } from "@/components/blog/blog-editor";
import { BlogPreview } from "@/components/blog/blog-preview";
import { TabSwitcher, type Tab } from "@/components/blog/tab-switcher";
import { StatusBadge } from "@/components/blog/status-badge";
import { MetadataEditor } from "@/components/blog/metadata-editor";
import { Button } from "@/components/tailwind/ui/button";
import { ArrowLeft, Settings, Trash2, ExternalLink } from "lucide-react";
import { generateUniqueSlug } from "@/lib/blog-storage";
import type { JSONContent } from "novel";
import type { BlogPost, BlogPostMetadata } from "@/lib/types/blog";
import { toast } from "sonner";

export default function BlogEditorPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const { post, savePost, deletePost } = useBlogPost(slug);

  const [activeTab, setActiveTab] = useState<Tab>("edit");
  const [showMetadataEditor, setShowMetadataEditor] = useState(false);
  const [currentPost, setCurrentPost] = useState<BlogPost | null>(post);

  // Update currentPost when post changes
  useEffect(() => {
    if (post) {
      setCurrentPost(post);
    }
  }, [post]);

  if (!currentPost) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
            Post not found
          </h1>
          <p className="mb-4 text-gray-600 dark:text-gray-400">
            The post you're looking for doesn't exist.
          </p>
          <Button onClick={() => router.push("/blog")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Posts
          </Button>
        </div>
      </div>
    );
  }

  const handleContentUpdate = (content: JSONContent, wordCount: number) => {
    const updatedPost: BlogPost = {
      ...currentPost,
      content,
      updatedAt: new Date().toISOString(),
    };
    setCurrentPost(updatedPost);
    savePost(updatedPost);
  };

  const handleTitleChange = (title: string) => {
    const updatedPost: BlogPost = {
      ...currentPost,
      title,
      updatedAt: new Date().toISOString(),
    };
    setCurrentPost(updatedPost);
    savePost(updatedPost);
  };

  const handlePublishToggle = () => {
    const newStatus = currentPost.status === "published" ? "draft" : "published";
    const updatedPost: BlogPost = {
      ...currentPost,
      status: newStatus,
      publishedAt: newStatus === "published" ? new Date().toISOString() : currentPost.publishedAt,
      updatedAt: new Date().toISOString(),
    };
    setCurrentPost(updatedPost);
    savePost(updatedPost);
    toast.success(
      newStatus === "published" ? "Post published!" : "Post moved to drafts"
    );
  };

  const handleMetadataSave = (metadata: BlogPostMetadata) => {
    const newSlug = metadata.customSlug
      ? generateUniqueSlug(metadata.customSlug, currentPost.id)
      : generateUniqueSlug(metadata.title, currentPost.id);

    const updatedPost: BlogPost = {
      ...currentPost,
      title: metadata.title,
      description: metadata.description,
      author: metadata.author,
      tags: metadata.tags,
      categories: metadata.categories,
      metaDescription: metadata.metaDescription,
      ogImage: metadata.ogImage,
      customSlug: metadata.customSlug,
      slug: newSlug,
      updatedAt: new Date().toISOString(),
    };

    setCurrentPost(updatedPost);
    savePost(updatedPost);

    // If slug changed, redirect to new URL
    if (newSlug !== slug) {
      router.push(`/blog/${newSlug}`);
    }

    toast.success("Metadata updated!");
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this post? This action cannot be undone.")) {
      deletePost(slug);
      toast.success("Post deleted!");
      router.push("/blog");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/blog")}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <StatusBadge status={currentPost.status} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/blog/read/${currentPost.slug}`, "_blank")}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              View
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowMetadataEditor(true)}
            >
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
            <Button
              variant={currentPost.status === "published" ? "outline" : "default"}
              size="sm"
              onClick={handlePublishToggle}
            >
              {currentPost.status === "published" ? "Unpublish" : "Publish"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </div>
        </div>

        {/* Title */}
        <div className="mb-6">
          <input
            type="text"
            value={currentPost.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="w-full border-0 bg-transparent text-4xl font-bold text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-0 dark:text-gray-100 dark:placeholder-gray-600"
            placeholder="Post title"
          />
        </div>

        {/* Tab Switcher */}
        <div className="mb-6">
          <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {/* Content */}
        <div className="rounded-lg bg-white p-6 shadow-sm dark:bg-gray-900">
          {activeTab === "edit" ? (
            <BlogEditor
              post={currentPost}
              onUpdate={handleContentUpdate}
            />
          ) : (
            <BlogPreview post={currentPost} showMetadata={false} />
          )}
        </div>

        {/* Metadata Editor Dialog */}
        <MetadataEditor
          post={currentPost}
          open={showMetadataEditor}
          onOpenChange={setShowMetadataEditor}
          onSave={handleMetadataSave}
        />
      </div>
    </div>
  );
}

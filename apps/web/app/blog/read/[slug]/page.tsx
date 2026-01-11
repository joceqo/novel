"use client";

import { useParams, useRouter } from "next/navigation";
import { useBlogPost } from "@/lib/contexts/blog-context";
import { BlogPreview } from "@/components/blog/blog-preview";
import { Button } from "@/components/tailwind/ui/button";
import { ArrowLeft, Edit } from "lucide-react";

export default function BlogReadPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const { post } = useBlogPost(slug);

  if (!post) {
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

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      {/* Header - fixed actions */}
      <div className="sticky top-0 z-10 border-b border-gray-200 bg-white/80 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-950/80">
        <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/blog")}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Posts
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/blog/${post.slug}`)}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <BlogPreview post={post} showMetadata={true} />
      </div>

      {/* Footer */}
      <div className="mt-16 border-t border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/50">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              {post.status === "published" ? (
                <>
                  Published on{" "}
                  {new Date(post.publishedAt || post.createdAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </>
              ) : (
                <span className="text-yellow-600 dark:text-yellow-400">
                  Draft - Not yet published
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/blog/${post.slug}`)}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit this post
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

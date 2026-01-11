"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { BlogPost } from "../types/blog";
import * as blogStorage from "../blog-storage";

interface BlogContextType {
  posts: BlogPost[];
  isLoading: boolean;
  refreshPosts: () => void;
  getPost: (slug: string) => BlogPost | null;
  savePost: (post: BlogPost) => void;
  deletePost: (slug: string) => void;
}

const BlogContext = createContext<BlogContextType | undefined>(undefined);

export function BlogProvider({ children }: { children: React.ReactNode }) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshPosts = useCallback(() => {
    setIsLoading(true);
    const allPosts = blogStorage.getAllPosts();
    setPosts(allPosts);
    setIsLoading(false);
  }, []);

  // Load posts on mount
  useEffect(() => {
    refreshPosts();
  }, [refreshPosts]);

  const getPost = useCallback(
    (slug: string) => {
      return posts.find((post) => post.slug === slug) || null;
    },
    [posts]
  );

  const savePost = useCallback(
    (post: BlogPost) => {
      blogStorage.savePost(post);
      refreshPosts();
    },
    [refreshPosts]
  );

  const deletePost = useCallback(
    (slug: string) => {
      blogStorage.deletePost(slug);
      refreshPosts();
    },
    [refreshPosts]
  );

  const value: BlogContextType = {
    posts,
    isLoading,
    refreshPosts,
    getPost,
    savePost,
    deletePost,
  };

  return <BlogContext.Provider value={value}>{children}</BlogContext.Provider>;
}

export function useBlogPosts() {
  const context = useContext(BlogContext);
  if (context === undefined) {
    throw new Error("useBlogPosts must be used within a BlogProvider");
  }
  return context;
}

export function useBlogPost(slug: string) {
  const { getPost, savePost, deletePost } = useBlogPosts();
  const post = getPost(slug);

  return {
    post,
    savePost,
    deletePost,
  };
}

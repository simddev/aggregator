import { desc, eq } from "drizzle-orm";
import { db } from "..";
import { feedFollows, feeds, posts } from "../schema";

type CreatePostInput = {
  title: string;
  url: string;
  description?: string | null;
  publishedAt?: Date | null;
  feedId: string;
};

export async function createPost(input: CreatePostInput) {
  const [result] = await db
    .insert(posts)
    .values({
      title: input.title,
      url: input.url,
      description: input.description ?? null,
      publishedAt: input.publishedAt ?? null,
      feedId: input.feedId,
    })
    .onConflictDoNothing({ target: posts.url })
    .returning();

  // result will be undefined if the post already exists (unique url)
  return result ?? null;
}

export async function getPostsForUser(userId: string, limit: number) {
  return await db
    .select({
      postId: posts.id,
      title: posts.title,
      url: posts.url,
      description: posts.description,
      publishedAt: posts.publishedAt,
      feedName: feeds.name,
    })
    .from(posts)
    .innerJoin(feeds, eq(posts.feedId, feeds.id))
    .innerJoin(feedFollows, eq(feedFollows.feedId, feeds.id))
    .where(eq(feedFollows.userId, userId))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .limit(limit);
}

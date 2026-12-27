import type { GetStaticPaths, GetStaticProps } from "next";
import { PostArchive } from "@/components/log/post-archive";
import { labelForCategory, slugifyCategory } from "@/lib/content/categories";
import { SITE_URL } from "@/lib/site";
import { loadPostsMetadata } from "@/lib/utils/posts";

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await loadPostsMetadata();
  const topics = new Set(posts.flatMap(post => post.categories.map(slugifyCategory)));
  return {
    paths: Array.from(topics, topic => ({ params: { topic } })),
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const topic = String(params?.topic ?? "");
  const posts = await loadPostsMetadata();
  if (!posts.some(p => p.categories.some(c => slugifyCategory(c) === topic))) {
    return { notFound: true };
  }
  const label = labelForCategory(topic);
  return {
    props: {
      topic,
      posts,
      headMeta: {
        title: `${label} · log`,
        description: `Entries in the log tagged ${label}.`,
        url: `${SITE_URL}/posts/topics/${topic}`,
      },
    },
  };
};

export default PostArchive;

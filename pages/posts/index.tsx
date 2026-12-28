import type { GetStaticProps } from "next";
import { PostArchive } from "@/components/log/post-archive";
import { SITE_URL } from "@/lib/site";
import { loadPostsMetadata } from "@/lib/utils/posts";

export const getStaticProps: GetStaticProps = async () => ({
  props: {
    posts: await loadPostsMetadata(),
    headMeta: { title: "Posts · log", url: `${SITE_URL}/posts` },
  },
});

export default PostArchive;

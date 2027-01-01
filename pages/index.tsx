import {
  Container,
  Stack,
  Text,
  Box,
  Grid,
  GridItem,
  Heading,
  HStack,
} from "@chakra-ui/react";
import { Link } from "@/components/ui/link";
import { GetStaticProps } from "next";
import asciiAssets from "@/lib/generated/ascii-assets.json";
import { HydratedFlickeringAsciiImage } from "@/components/common/hydrated-flickering-ascii-image";
import { loadPortfolioEntriesMetadata } from "@/lib/utils/portfolio";
import { loadPostsMetadata } from "@/lib/utils/posts";
import type { PortfolioEntry } from "@/types/portfolio";
import type { PostMetaData } from "@/types/posts";
import { join } from "node:path";
import { readDashboardPreview, type DashboardPreviewData } from "@/lib/dashboard/read";
import { SocialBar } from "@/components/common/social-bar";
import { PortfolioPreview } from "@/components/portfolio/portfolio-preview";
import { DashboardPreview } from "@/components/dashboard/dashboard-preview";
import { ReactElement, useEffect } from "react";
import { useAnalytics } from "@/components/common/analytics-provider";
import { CategoryTags } from "@/components/log/category-tag";

const HeroSection = ({
  analyticsData,
}: {
  analyticsData: DashboardPreviewData;
}) => {
  return (
    <Stack p={4} alignItems="center" gap={6}>
      <Stack alignItems="center" maxW="full">
        <Link href="/dashboard" aria-label="Open activity stats">
          <HydratedFlickeringAsciiImage ascii={asciiAssets.hero} fontSize="1.8px" />
        </Link>
        <Text
          fontSize={{ base: "lg", md: "xl" }}
          color="fg.muted"
          maxW={"md"}
          fontFamily="heading"
          fontWeight="100"
        >
          A digital garden/logs of an ai research and systems engineer (btw).
        </Text>
        <SocialBar />
      </Stack>
      <DashboardPreview analyticsData={analyticsData} />
    </Stack>
  );
};

const ExpeditionLog = ({ posts }: { posts: PostMetaData[] }) => {
  const posthog = useAnalytics();

  return (
    <Stack gap={4} align="left">
      <Heading size="md" fontFamily="heading">
        recent log
      </Heading>

      <Stack gap={0}>
        {posts.map((post, i) => (
          <Box
            key={post.slug}
            asChild
            _hover={{
              transform: "translateX(-3px)",
              bg: "surface.raised/30",
            }}
            transition="all 0.2s"
            borderBottom={i < posts.length - 1 ? "1px solid" : "none"}
            borderColor="edge.muted"
            py={3}
          >
            <Link
              href={`/posts/${post.slug}`}
              onClick={() => {
                posthog?.capture("post_click", {
                  post_title: post.title,
                  post_slug: post.slug,
                  categories: post.categories,
                  location: "/",
                });
              }}
            >
              <Stack gap={1}>
                <Text
                  fontSize="md"
                  fontWeight="medium"
                  fontFamily="heading"
                  color="fg"
                  lineClamp={1}
                >
                  {post.title}
                </Text>
                {post.excerpt && (
                  <Text
                    fontSize="sm"
                    color="fg.muted"
                    lineClamp={2}
                  >
                    {post.excerpt}
                  </Text>
                )}
                <HStack fontSize="xs" color="text.meta" gap={2} flexWrap="wrap">
                  <Text>
                    {new Date(post.date).toLocaleDateString("en-US", {
                      timeZone: "UTC",
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                  <Text>·</Text>
                  <Text>{post.readTime} min</Text>
                  {post.categories.length > 0 && (
                    <>
                      <Text>·</Text>
                      <CategoryTags categories={post.categories} />
                    </>
                  )}
                </HStack>
              </Stack>
            </Link>
          </Box>
        ))}
      </Stack>

      <Link
        href="/posts"
        alignSelf={{ base: "flex-end", md: "flex-start" }}
        onClick={() => {
          posthog?.capture("explore_log_click", {
            location: "/",
          });
        }}
      >
        <Text
          fontSize="xs"
          fontFamily="mono"
          color="accent.muted"
          _hover={{ color: "accent" }}
          transition="color 0.2s"
        >
          open log →
        </Text>
      </Link>
    </Stack>
  );
};

interface HomeProps {
  latestEntries: PortfolioEntry[];
  latestPosts: PostMetaData[];
  analyticsData: DashboardPreviewData;
}

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  const entries = await loadPortfolioEntriesMetadata();
  const latestEntries = entries.slice(0, 3); // Show first 3 projects
  const posts = await loadPostsMetadata();
  const latestPosts = posts.slice(0, 5);

  const analyticsData = await readDashboardPreview(join(process.cwd(), "data"));

  return {
    revalidate: 1200,
    props: {
      latestEntries,
      latestPosts,
      analyticsData,
    },
  };
};

export default function Home({
  latestEntries,
  latestPosts,
  analyticsData,
}: HomeProps) {
  const posthog = useAnalytics();

  useEffect(() => {
    posthog?.capture("view_homepage");
  }, [posthog]);

  return (
    <Box py={{ base: 8, md: 12 }}>
      <Container maxW="container.xl">
        <Stack gap={{ base: 12, md: 24 }}>
          <Grid templateColumns={{ base: "1fr", md: "1fr 1fr 1fr" }} gap={12}>
            {/* Hero leads on mobile — identity before inventory. minW=0 lets
                columns shrink below their content's min width. */}
            <GridItem minW={0} order={{ base: 1, md: 0 }}>
              <PortfolioPreview entries={latestEntries} />
            </GridItem>
            <GridItem minW={0} order={{ base: 0, md: 0 }}>
              <HeroSection analyticsData={analyticsData} />
            </GridItem>
            <GridItem minW={0} order={{ base: 2, md: 0 }}>
              <ExpeditionLog posts={latestPosts} />
            </GridItem>
          </Grid>
        </Stack>
      </Container>
    </Box>
  );
}

Home.getLayout = function getLayout(page: ReactElement) {
  return page; // no layout for this page for now
};

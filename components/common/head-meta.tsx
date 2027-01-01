import Head from "next/head";
import { useRouter } from "next/router";
import type { HeadMetaProps } from "@/types/head-meta";
import { SITE } from "@/lib/site";

const KEYWORDS = "expedition log, deep learning, systems engineer, AI researcher, startup, technical notes";

const HeadMeta = ({
  title = SITE.title,
  description = SITE.description,
  url,
}: HeadMetaProps) => {
  const { asPath } = useRouter();
  const canonicalUrl = url ?? `${SITE.url}${asPath}`;

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={KEYWORDS} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <link rel="canonical" href={canonicalUrl} />
    </Head>
  );
};

export default HeadMeta;

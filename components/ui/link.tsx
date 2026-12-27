import { Link as ChakraLink, LinkProps } from "@chakra-ui/react";
import NextLink from "next/link";
import { classifyHref } from "@/lib/links/classify";
import { SITE } from "@/lib/site";

// chakra link for styling, next link for routing

interface NextLinkProps extends LinkProps {
  href?: string;
  children?: React.ReactNode;
}

export const Link = ({
  href = "#",
  children,
  target,
  rel,
  ...chakraProps
}: NextLinkProps) => {
  const external = classifyHref(href, SITE.url).kind === "external";

  return (
    <ChakraLink
      asChild
      target={target ?? (external ? "_blank" : undefined)}
      rel={rel ?? (external ? "noopener" : undefined)}
      _hover={{ textDecoration: "none" }}
      {...chakraProps}
    >
      {href === "/learning" || href.startsWith("/learning/") ? (
        <a href={href}>{children}</a>
      ) : (
        <NextLink href={href}>{children}</NextLink>
      )}
    </ChakraLink>
  );
};

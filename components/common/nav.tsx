import { HStack, Stack, Text, type StackProps } from "@chakra-ui/react";
import { useRouter } from "next/router";
import { Link } from "@/components/ui/link";
import { useCommandPalette } from "@/components/common/command-palette";
import { NavigationBar, NAV_ITEMS } from "@/lib/navigation/bar";

export const NavbarLinks = (props: StackProps) => {
  return (
    <Stack
      direction={{ base: "column", md: "row" }}
      gap={{ base: "6", md: "5", lg: "8" }}
      {...props}
    >
      {NAV_ITEMS.map((item, index) => (
        <HStack key={item.href} gap={{ base: "0", md: "5", lg: "8" }}>
          <Link
            fontFamily="heading"
            fontWeight="medium"
            color="fg.muted"
            _hover={{ color: "accent.emphasized", textDecoration: "none" }}
            href={item.href}
          >
            {item.label}
          </Link>
          {index < NAV_ITEMS.length - 1 && (
            <Text hideBelow="md" color="text.meta" fontFamily="mono" aria-hidden>
              ·
            </Text>
          )}
        </HStack>
      ))}
    </Stack>
  );
};

export function NavBar() {
  const openPalette = useCommandPalette();
  const { pathname } = useRouter();
  return (
    <NavigationBar
      link={({ href, label }) => (
        <Link href={href} aria-current={
          pathname === href ? "page" : pathname.startsWith(`${href}/`) ? "location" : undefined
        }>
          {label}
        </Link>
      )}
      search={() => openPalette("nav")}
    />
  );
}

import { Stack, Tag } from "@chakra-ui/react";

export const CategoryTags = ({ categories }: { categories: string[] }) => (
  <Stack direction="row" gap={2} wrap="wrap">
    {categories.map((category) => (
      <Tag.Root key={category} variant="subtle" color="accent.muted" fontFamily="mono" size="md">
        {category}
      </Tag.Root>
    ))}
  </Stack>
);

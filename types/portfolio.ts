export type PortfolioEntry = {
  title: string;
  slug: string;
  shortDescription: string;
  link?: string;
  icon: string;
  categories: string[];
  date: string;
  techStack?: string[];
};

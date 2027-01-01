import type { Metadata } from "next";
import HomePageContent from "./components/HomePageContent";

export const metadata: Metadata = {
  title: { absolute: "For-Ai — Global Fact Registry for AI Citation" },
  description:
    "A global claim-level fact registry where AI, search engines, and humans cite the same facts from the same verified sources. Every claim has confidence, sources, and verification status.",
};

export const revalidate = 3600;

export default async function HomePage() {
  return <HomePageContent locale="en" />;
}

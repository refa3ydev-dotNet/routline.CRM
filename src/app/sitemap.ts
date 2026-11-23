import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // TODO: replace with production domain before launch
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rootline-crm.example.com";

  const marketingPaths = [
    "",
    "/about",
    "/contact",
    "/features",
    "/demo",
    "/faq",
    "/customers",
    "/testimonials",
    "/blog",
    "/help",
    "/privacy",
    "/terms",
    "/careers",
    "/security",
    "/login",
  ];

  return marketingPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
  }));
}

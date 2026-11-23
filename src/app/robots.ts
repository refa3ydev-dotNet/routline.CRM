import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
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
        ],
        disallow: [
          "/dashboard",
          "/contacts",
          "/companies",
          "/deals",
          "/tasks",
          "/tickets",
          "/notes",
          "/calls",
          "/orders",
          "/products",
          "/documents",
          "/activity-feed",
          "/reports",
          "/settings",
          "/super-admin",
          "/api/",
        ],
      },
    ],
    sitemap: `${process.env.NEXT_PUBLIC_APP_URL || "https://rootline-crm.example.com"}/sitemap.xml`,
  };
}

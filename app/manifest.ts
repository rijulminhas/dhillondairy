import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DhillonDairy",
    short_name: "DhillonDairy",
    description: "Dairy management: customers, milk deliveries, billing, payments and expenses.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f4c45",
    background_color: "#faf8f1",
    lang: "en",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Record deliveries", short_name: "Deliveries", url: "/deliveries", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Record payment", short_name: "Payment", url: "/payments", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}

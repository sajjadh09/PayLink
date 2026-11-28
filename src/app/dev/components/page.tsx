import { notFound } from "next/navigation";
import { ComponentShowcase } from "./ComponentShowcase";

// Development-only preview of the design system. Returns 404 in production builds.
export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ComponentShowcase />;
}

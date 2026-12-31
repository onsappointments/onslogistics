import { listArticles } from "@/lib/articles/repository";
import ResourcesClient from "./ResourcesClient";

export default async function ResourcesPage() {
  const articles = await listArticles({ summaries: true });
  return <ResourcesClient articles={articles} />;
}

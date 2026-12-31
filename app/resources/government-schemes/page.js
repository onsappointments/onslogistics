import { listArticles } from "@/lib/articles/repository";
import GovernmentSchemesClient from "./GovernmentSchemesClient";

export default async function GovernmentSchemesPage() {
  const governmentSchemes = await listArticles({ category: "Government Schemes" });
  const fields = ["slug", "title", "description", "directAnswer", "tags", "keywords", "readTime", "lastUpdated", "keyTakeaways", "faqs", "href"];
  const data = governmentSchemes.map(article => Object.fromEntries(fields.filter(key => Object.hasOwn(article, key)).map(key => [key, article[key]])));
  return <GovernmentSchemesClient governmentSchemes={data} />;
}

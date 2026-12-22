import { parseStandardTerms } from "@/domain/mnda/parser";
import { loadTemplateByFilename } from "@/lib/templates/loader";
import { MndaWorkspace } from "@/components/mnda/MndaWorkspace";

export default async function HomePage() {
  const { content } = await loadTemplateByFilename("Mutual-NDA.md");
  const standardTerms = parseStandardTerms(content);

  return <MndaWorkspace standardTerms={standardTerms} />;
}

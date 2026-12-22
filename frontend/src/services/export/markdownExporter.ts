import { renderMndaMarkdown } from "@/domain/mnda/markdown";
import type { ComposedMndaDocument } from "@/domain/mnda/types";

export function downloadMndaMarkdown(
  doc: ComposedMndaDocument,
  filenameBase: string
): void {
  const markdown = renderMndaMarkdown(doc);
  const blob = new Blob([markdown], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filenameBase}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

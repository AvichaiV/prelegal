export interface CatalogEntry {
  name: string;
  description: string;
  filename: string;
}

export interface TemplateDocument {
  entry: CatalogEntry;
  content: string;
}

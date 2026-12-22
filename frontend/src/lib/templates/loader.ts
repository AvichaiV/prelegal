import "server-only";
import { existsSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import type { CatalogEntry, TemplateDocument } from "./types";

const SAFE_FILENAME_REGEX = /^[A-Za-z0-9._-]+\.md$/;

function resolveRepoRoot(): string {
  const candidates = [process.cwd(), path.resolve(process.cwd(), "..")];
  for (const dir of candidates) {
    if (
      existsSync(path.join(dir, "catalog.json")) &&
      existsSync(path.join(dir, "templates"))
    ) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), "..");
}

function isValidCatalogEntry(item: unknown): item is CatalogEntry {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.name === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.filename === "string" &&
    SAFE_FILENAME_REGEX.test(candidate.filename) &&
    path.basename(candidate.filename) === candidate.filename
  );
}

export async function loadCatalog(): Promise<CatalogEntry[]> {
  const catalogPath = path.join(resolveRepoRoot(), "catalog.json");
  const raw = await readFile(catalogPath, "utf-8");
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed) || !parsed.every(isValidCatalogEntry)) {
    throw new Error("Invalid catalog.json: expected an array of valid entries.");
  }

  return parsed;
}

export async function loadTemplateByFilename(
  filename: string
): Promise<TemplateDocument> {
  if (
    !SAFE_FILENAME_REGEX.test(filename) ||
    path.basename(filename) !== filename
  ) {
    throw new Error(`Invalid template filename: "${filename}".`);
  }

  const catalog = await loadCatalog();
  const entry = catalog.find((item) => item.filename === filename);

  if (!entry) {
    throw new Error(`Template "${filename}" was not found in catalog.json.`);
  }

  const templatesDir = await realpath(path.join(resolveRepoRoot(), "templates"));
  const candidatePath = path.resolve(templatesDir, entry.filename);
  const realTemplatePath = await realpath(candidatePath);
  const relativePath = path.relative(templatesDir, realTemplatePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error(`Invalid template path for "${filename}".`);
  }

  const content = await readFile(realTemplatePath, "utf-8");
  return { entry, content };
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { composeMndaDocument } from "@/domain/mnda/composer";
import {
  createDefaultMndaValues,
  validateMndaValues,
  type MndaFormValues,
  type ParsedStandardTerms,
} from "@/domain/mnda/types";
import { downloadMndaMarkdown } from "@/services/export/markdownExporter";
import { downloadMndaPdf } from "@/services/export/pdfExporter";
import { buildExportFilenameBase } from "@/services/export/types";
import { SplitPane } from "@/components/ui/SplitPane";
import { ExportToolbar } from "./ExportToolbar";
import { MndaForm } from "./MndaForm";
import { MndaPreview } from "./MndaPreview";

interface MndaWorkspaceProps {
  standardTerms: ParsedStandardTerms;
}

function getLocalIsoDate(): string {
  return new Intl.DateTimeFormat("en-CA").format(new Date());
}

export function MndaWorkspace({ standardTerms }: MndaWorkspaceProps) {
  const [values, setValues] = useState<MndaFormValues>(() =>
    createDefaultMndaValues("")
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const hasEditedRef = useRef(false);

  useEffect(() => {
    const today = getLocalIsoDate();
    if (!hasEditedRef.current) {
      setValues((prev) =>
        prev.effectiveDate ? prev : createDefaultMndaValues(today)
      );
    }
  }, []);

  const errors = useMemo(() => validateMndaValues(values), [values]);
  const missingCount = Object.keys(errors).length;

  const composedDoc = useMemo(
    () => composeMndaDocument(values, standardTerms),
    [values, standardTerms]
  );

  const handleChange = (next: MndaFormValues) => {
    hasEditedRef.current = true;
    setValues(next);
  };

  const handleDownloadMarkdown = () => {
    setExportError(null);
    try {
      const filenameBase = buildExportFilenameBase(values);
      downloadMndaMarkdown(composedDoc, filenameBase);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Could not download Markdown: ${error.message}`
          : "Could not download Markdown file."
      );
    }
  };

  const handleDownloadPdf = async () => {
    setExportError(null);
    setIsExportingPdf(true);
    try {
      const filenameBase = buildExportFilenameBase(values);
      await downloadMndaPdf(composedDoc, filenameBase);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Could not generate PDF: ${error.message}`
          : "Could not generate PDF file."
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleReset = () => {
    if (
      hasEditedRef.current &&
      typeof window !== "undefined" &&
      !window.confirm("Reset all Mutual NDA fields back to their defaults?")
    ) {
      return;
    }
    hasEditedRef.current = false;
    setExportError(null);
    setValues(createDefaultMndaValues(getLocalIsoDate()));
  };

  return (
    <div className="flex min-h-screen flex-col lg:h-screen print:block print:h-auto">
      <ExportToolbar
        isExportingPdf={isExportingPdf}
        missingCount={missingCount}
        exportError={exportError}
        onDismissError={() => setExportError(null)}
        onDownloadMarkdown={handleDownloadMarkdown}
        onDownloadPdf={handleDownloadPdf}
        onReset={handleReset}
      />

      <SplitPane
        leftLabel="Agreement Details"
        rightLabel="Live Preview"
        left={
          <MndaForm values={values} errors={errors} onChange={handleChange} />
        }
        right={<MndaPreview document={composedDoc} />}
      />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { buildNda, pdfFileName } from "../lib/document";
import type { Block } from "../lib/document";
import { emptyForm, todayIso, validate } from "../lib/form";
import type { FieldName } from "../lib/form";
import { NdaFormFields } from "./NdaFormFields";
import { NdaPreview } from "./NdaPreview";

export function NdaCreator({ standardTerms }: { standardTerms: Block[] }) {
  const [form, setForm] = useState(emptyForm);
  const [showErrors, setShowErrors] = useState(false);
  const [status, setStatus] = useState<"idle" | "generating" | "failed">("idle");

  // Set after mounting: the page is prerendered, so "today" would be the build date.
  useEffect(() => {
    setForm((current) => ({
      ...current,
      effectiveDate: current.effectiveDate || todayIso(),
    }));
  }, []);

  const blocks = useMemo(() => buildNda(form, standardTerms), [form, standardTerms]);
  const errors = showErrors ? validate(form) : {};
  const errorCount = Object.keys(errors).length;

  const handleChange = (field: FieldName, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const found = validate(form);
    if (Object.keys(found).length) {
      setShowErrors(true);
      const firstInvalid = Array.from(formElement.elements).find(
        (element) => (element as HTMLInputElement).name in found,
      );
      (firstInvalid as HTMLElement | undefined)?.focus();
      return;
    }

    setStatus("generating");
    try {
      const { renderPdf } = await import("../lib/pdf");
      const bytes = await renderPdf(blocks);
      download(new Blob([bytes as BlobPart], { type: "application/pdf" }), pdfFileName(form));
      setStatus("idle");
    } catch (error) {
      console.error("Could not create the PDF", error);
      setStatus("failed");
    }
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <NdaFormFields form={form} errors={errors} onChange={handleChange} />
        <div className="space-y-2">
          <button
            type="submit"
            disabled={status === "generating"}
            className="w-full rounded-md bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
          >
            {status === "generating" ? "Creating PDF…" : "Download PDF"}
          </button>
          <p role="status" className="text-sm text-red-700">
            {errorCount > 0 &&
              `${errorCount} ${errorCount === 1 ? "field needs" : "fields need"} attention before you can download.`}
            {status === "failed" && "Something went wrong creating the PDF. Please try again."}
          </p>
        </div>
      </form>

      <section aria-label="Document preview" className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
        <NdaPreview blocks={blocks} />
      </section>
    </div>
  );
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser time to start the download before releasing the file.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

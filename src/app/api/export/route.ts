import { z } from "zod";
import { ResumeSchema } from "@/schemas/resume";
import { JobDescriptionSchema } from "@/schemas/jobDescription";
import { CoverLetterSchema } from "@/schemas/optimization";
import { renderResumePdf, renderCoverLetterPdf } from "@/lib/export/pdf";
import { renderResumeDocx, renderCoverLetterDocx } from "@/lib/export/docx";
import { renderResumePdfFitted, selectRelevantContent } from "@/lib/export/fit";
import { handleRouteError, jsonError } from "@/lib/http";

// react-pdf and docx generate binaries with Node APIs.
export const runtime = "nodejs";

const BodySchema = z.object({
  format: z.enum(["pdf", "docx"]),
  kind: z.enum(["resume", "cover"]),
  resume: ResumeSchema,
  /** The target job, when available, so the resume can be fit to the role in two pages. */
  job: JobDescriptionSchema.nullable().default(null),
  coverLetter: CoverLetterSchema.nullable().default(null),
});

const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

function safeName(name: string, kind: string, ext: string): string {
  const base = (name || "resume").replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "");
  const suffix = kind === "cover" ? "Cover_Letter" : "Resume";
  return `${base}_${suffix}.${ext}`;
}

/**
 * POST /api/export
 *
 * Body: { format, kind, resume, coverLetter? }
 * Returns the generated file as a binary download. No model call, no key needed.
 */
export async function POST(request: Request) {
  try {
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Invalid export request.", 400);
    }
    const { format, kind, resume, job, coverLetter } = parsed.data;

    if (kind === "cover" && !coverLetter) {
      return jsonError("No cover letter to export.", 400);
    }

    let buffer: Buffer;
    if (kind === "cover") {
      buffer =
        format === "pdf"
          ? await renderCoverLetterPdf(resume, coverLetter!)
          : await renderCoverLetterDocx(resume, coverLetter!);
    } else if (format === "pdf") {
      // Guarantee a two-page resume: render, count pages, trim the least relevant
      // content, repeat until it fits.
      buffer = await renderResumePdfFitted(resume, job, renderResumePdf);
    } else {
      // DOCX cannot be page-counted server-side; apply the same relevance
      // selection and bullet caps so it lands close to two pages.
      const docxResume = job ? selectRelevantContent(resume, job) : resume;
      buffer = await renderResumeDocx(docxResume);
    }

    const filename = safeName(resume.contact.name, kind, format);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": MIME[format],
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

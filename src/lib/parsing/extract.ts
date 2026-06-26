import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

/**
 * Raw-text extraction from an uploaded file. Runs on the Node runtime (unpdf and
 * mammoth both need Node APIs). We deliberately do NOT do OCR in the MVP: an
 * image-only PDF is detected and the user is told to paste text instead.
 */

export type SourceKind = "pdf" | "docx" | "text" | "unknown";

export interface ExtractResult {
  text: string;
  kind: SourceKind;
  warnings: string[];
}

export class ExtractError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "ExtractError";
  }
}

function detectKind(filename: string, mimetype: string): SourceKind {
  const lower = filename.toLowerCase();
  if (mimetype.includes("pdf") || lower.endsWith(".pdf")) return "pdf";
  if (
    mimetype.includes("wordprocessingml") ||
    mimetype.includes("msword") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".doc")
  ) {
    return "docx";
  }
  if (mimetype.startsWith("text/") || lower.endsWith(".txt") || lower.endsWith(".md")) {
    return "text";
  }
  return "unknown";
}

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function extractFromFile(
  bytes: ArrayBuffer,
  filename: string,
  mimetype: string,
): Promise<ExtractResult> {
  if (bytes.byteLength === 0) {
    throw new ExtractError("That file is empty.");
  }
  if (bytes.byteLength > MAX_BYTES) {
    throw new ExtractError("That file is larger than 5 MB. Please upload a smaller file.");
  }

  const kind = detectKind(filename, mimetype);
  const warnings: string[] = [];

  if (kind === "pdf") {
    let text = "";
    try {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const result = await extractText(pdf, { mergePages: true });
      text = (Array.isArray(result.text) ? result.text.join("\n") : result.text).trim();
      // Heuristic: very little text across the pages usually means a scanned PDF.
      if (text.replace(/\s/g, "").length < 40) {
        warnings.push(
          "This PDF looks like a scanned image with little selectable text. For best results, paste your resume text directly.",
        );
      }
    } catch {
      throw new ExtractError(
        "Could not read that PDF. It may be corrupted or password protected. Try pasting the text instead.",
      );
    }
    return { text, kind, warnings };
  }

  if (kind === "docx") {
    try {
      const buffer = Buffer.from(bytes);
      const { value, messages } = await mammoth.extractRawText({ buffer });
      for (const m of messages) {
        if (m.type === "warning") warnings.push(m.message);
      }
      return { text: value.trim(), kind, warnings };
    } catch {
      throw new ExtractError(
        "Could not read that Word document. Try saving it as PDF or pasting the text instead.",
      );
    }
  }

  if (kind === "text") {
    return { text: new TextDecoder().decode(bytes).trim(), kind, warnings };
  }

  throw new ExtractError(
    "Unsupported file type. Upload a PDF, DOCX, or plain text file, or paste your resume text.",
  );
}

/** Accept already-pasted plain text without a file round-trip. */
export function extractFromText(raw: string): ExtractResult {
  const text = raw.trim();
  if (!text) throw new ExtractError("No text provided.");
  return { text, kind: "text", warnings: [] };
}

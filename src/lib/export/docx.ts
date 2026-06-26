import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle,
  TabStopType,
  TabStopPosition,
} from "docx";
import type { Resume } from "@/schemas/resume";
import type { CoverLetter } from "@/schemas/optimization";

/**
 * DOCX rendering with the `docx` library. Mirrors the Harvard-style PDF layout:
 * centered name, contact line, ruled section headers, and bulleted entries.
 * Returns a Buffer the export route streams back to the browser.
 */

const FONT = "Calibri";

function titleCase(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function sectionHeader(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 200, after: 60 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "1A1A1A" } },
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, font: FONT, size: 22, characterSpacing: 20 }),
    ],
  });
}

function bullet(text: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 20 },
    children: [new TextRun({ text, font: FONT, size: 21 })],
  });
}

function dateRange(start: string, end: string, current: boolean): string {
  const e = current ? "Present" : end;
  if (start && e) return `${start} - ${e}`;
  return start || e || "";
}

function contactLine(r: Resume): string {
  const c = r.contact;
  return [c.location, c.phone, c.email, c.linkedin, c.website, c.github]
    .filter(Boolean)
    .join("  |  ");
}

/** A line with the left text bold and the right text (date) right-aligned via a tab stop. */
function titleWithDate(left: string, right: string, leftBold = true): Paragraph {
  return new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    spacing: { after: 0 },
    children: [
      new TextRun({ text: left, bold: leftBold, font: FONT, size: 21 }),
      new TextRun({ text: `\t${right}`, font: FONT, size: 20, color: "555555" }),
    ],
  });
}

function buildResumeChildren(resume: Resume): Paragraph[] {
  const c = resume.contact;
  const out: Paragraph[] = [];

  out.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: c.name || "Your Name", bold: true, font: FONT, size: 40, characterSpacing: 20 })],
    }),
  );
  if (contactLine(resume)) {
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [new TextRun({ text: contactLine(resume), font: FONT, size: 19, color: "444444" })],
      }),
    );
  }

  if (resume.summary) {
    out.push(sectionHeader("Summary"));
    out.push(new Paragraph({ children: [new TextRun({ text: resume.summary, font: FONT, size: 21 })] }));
  }

  if (resume.education.length > 0) {
    out.push(sectionHeader("Education"));
    for (const ed of resume.education) {
      out.push(titleWithDate(ed.school, ed.grad_date));
      const line = [ed.degree, ed.field].filter(Boolean).join(", ") + (ed.gpa ? `  (GPA ${ed.gpa})` : "");
      if (line.trim()) {
        out.push(new Paragraph({ children: [new TextRun({ text: line, italics: true, font: FONT, size: 20 })] }));
      }
    }
  }

  if (resume.experience.length > 0) {
    out.push(sectionHeader("Experience"));
    for (const e of resume.experience) {
      out.push(titleWithDate(e.title || e.company, dateRange(e.start_date, e.end_date, e.current)));
      const sub = [e.company, e.location].filter(Boolean).join(", ");
      if (sub) {
        out.push(new Paragraph({ children: [new TextRun({ text: sub, italics: true, font: FONT, size: 20 })] }));
      }
      for (const b of e.bullets.filter(Boolean)) out.push(bullet(b));
    }
  }

  if (resume.projects.length > 0) {
    out.push(sectionHeader("Projects"));
    for (const p of resume.projects) {
      out.push(new Paragraph({ children: [new TextRun({ text: p.name, bold: true, font: FONT, size: 21 })] }));
      if (p.description) out.push(new Paragraph({ children: [new TextRun({ text: p.description, font: FONT, size: 21 })] }));
      for (const b of p.bullets.filter(Boolean)) out.push(bullet(b));
    }
  }

  const skillLines: { label: string; items: string[] }[] = [
    { label: "Technical", items: resume.skills.technical },
    { label: "Tools", items: resume.skills.tools },
    { label: "Languages", items: resume.skills.languages },
    { label: "Certifications", items: resume.skills.certifications },
  ].filter((s) => s.items.length > 0);
  if (skillLines.length > 0) {
    out.push(sectionHeader("Skills"));
    for (const s of skillLines) {
      out.push(
        new Paragraph({
          spacing: { after: 20 },
          children: [
            new TextRun({ text: `${s.label}: `, bold: true, font: FONT, size: 21 }),
            new TextRun({ text: s.items.join(", "), font: FONT, size: 21 }),
          ],
        }),
      );
    }
  }

  return out;
}

export async function renderResumeDocx(resume: Resume): Promise<Buffer> {
  const doc = new Document({
    sections: [{ properties: {}, children: buildResumeChildren(resume) }],
  });
  return Packer.toBuffer(doc) as unknown as Promise<Buffer>;
}

export async function renderCoverLetterDocx(
  resume: Resume,
  letter: CoverLetter,
): Promise<Buffer> {
  const c = resume.contact;
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: c.name || "Your Name", bold: true, font: FONT, size: 36 })],
    }),
  ];
  if (contactLine(resume)) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        children: [new TextRun({ text: contactLine(resume), font: FONT, size: 19, color: "444444" })],
      }),
    );
  }
  if (letter.date) {
    children.push(
      new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: letter.date, font: FONT, size: 22 })] }),
    );
  }
  if (letter.recipient_lines.length > 0) {
    letter.recipient_lines.forEach((line, i) => {
      children.push(
        new Paragraph({
          spacing: { after: i === letter.recipient_lines.length - 1 ? 240 : 20 },
          children: [new TextRun({ text: line, font: FONT, size: 22 })],
        }),
      );
    });
  }
  if (letter.subject) {
    children.push(
      new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: letter.subject, bold: true, font: FONT, size: 22 })] }),
    );
  }
  if (letter.greeting) {
    children.push(new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: letter.greeting, font: FONT, size: 22 })] }));
  }
  for (const p of letter.body_paragraphs) {
    children.push(new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: p, font: FONT, size: 22 })] }));
  }
  if (letter.closing) {
    children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: letter.closing, font: FONT, size: 22 })] }));
  }
  children.push(new Paragraph({ children: [new TextRun({ text: titleCase(c.name) || "", bold: true, font: FONT, size: 22 })] }));

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc) as unknown as Promise<Buffer>;
}

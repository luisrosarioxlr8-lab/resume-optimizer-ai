import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { Resume } from "@/schemas/resume";
import type { CoverLetter } from "@/schemas/optimization";

/**
 * PDF rendering with @react-pdf/renderer. Serverless-friendly (no headless
 * browser). Uses the built-in Helvetica family so there is no font file to ship.
 * The resume follows a clean Harvard-style layout: centered name, a single
 * contact line, then sections with small-caps-style headers and rule lines.
 */

const styles = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingBottom: 40,
    paddingHorizontal: 48,
    fontSize: 10.5,
    fontFamily: "Times-Roman",
    color: "#1a1a1a",
    lineHeight: 1.35,
  },
  name: {
    fontSize: 20,
    fontFamily: "Times-Bold",
    textAlign: "center",
    letterSpacing: 1,
  },
  contactLine: {
    fontSize: 9.5,
    textAlign: "center",
    color: "#444",
    marginTop: 10,
    marginBottom: 16,
  },
  sectionHeader: {
    fontSize: 11,
    fontFamily: "Times-Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: 12,
    marginBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
    paddingBottom: 2,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  bold: { fontFamily: "Times-Bold" },
  italic: { fontFamily: "Times-Italic" },
  muted: { color: "#555" },
  entry: { marginBottom: 6 },
  bulletRow: { flexDirection: "row", marginTop: 1.5, paddingLeft: 6 },
  bulletDot: { width: 10 },
  bulletText: { flex: 1 },
  summary: { marginBottom: 2 },
  para: { marginBottom: 9 },
  letterDate: { marginTop: 6, marginBottom: 16 },
  recipientBlock: { marginBottom: 16 },
  recipientLine: { marginBottom: 1 },
  subject: { marginBottom: 14 },
});

function dateRange(start: string, end: string, current: boolean): string {
  const e = current ? "Present" : end;
  if (start && e) return `${start} - ${e}`;
  return start || e || "";
}

function titleCase(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function contactLine(r: Resume): string {
  const c = r.contact;
  return [c.location, c.phone, c.email, c.linkedin, c.website, c.github]
    .filter(Boolean)
    .join("  |  ");
}

function Bullets({ items }: { items: string[] }) {
  return (
    <>
      {items.filter(Boolean).map((b, i) => (
        <View style={styles.bulletRow} key={i} wrap={false}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{b}</Text>
        </View>
      ))}
    </>
  );
}

function ResumeDocument({ resume }: { resume: Resume }) {
  const c = resume.contact;
  const skillLines: { label: string; items: string[] }[] = [
    { label: "Technical", items: resume.skills.technical },
    { label: "Tools", items: resume.skills.tools },
    { label: "Languages", items: resume.skills.languages },
    { label: "Certifications", items: resume.skills.certifications },
  ].filter((s) => s.items.length > 0);

  return (
    <Document
      title={`${c.name || "Resume"}`}
      author={c.name || "Resume Optimizer AI"}
    >
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.name}>{c.name || "Your Name"}</Text>
        {contactLine(resume) ? (
          <Text style={styles.contactLine}>{contactLine(resume)}</Text>
        ) : null}

        {resume.summary ? (
          <View>
            <Text style={styles.sectionHeader}>Summary</Text>
            <Text style={styles.summary}>{resume.summary}</Text>
          </View>
        ) : null}

        {resume.education.length > 0 ? (
          <View>
            <Text style={styles.sectionHeader}>Education</Text>
            {resume.education.map((ed, i) => (
              <View style={styles.entry} key={i} wrap={false}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{ed.school}</Text>
                  <Text style={styles.muted}>{ed.grad_date}</Text>
                </View>
                <Text style={styles.italic}>
                  {[ed.degree, ed.field].filter(Boolean).join(", ")}
                  {ed.gpa ? `  (GPA ${ed.gpa})` : ""}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {resume.experience.length > 0 ? (
          <View>
            <Text style={styles.sectionHeader}>Experience</Text>
            {resume.experience.map((e, i) => (
              <View style={styles.entry} key={i} wrap={false}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{e.title || e.company}</Text>
                  <Text style={styles.muted}>
                    {dateRange(e.start_date, e.end_date, e.current)}
                  </Text>
                </View>
                <View style={styles.rowBetween}>
                  <Text style={styles.italic}>
                    {[e.company, e.location].filter(Boolean).join(", ")}
                  </Text>
                </View>
                <Bullets items={e.bullets} />
              </View>
            ))}
          </View>
        ) : null}

        {resume.projects.length > 0 ? (
          <View>
            <Text style={styles.sectionHeader}>Projects</Text>
            {resume.projects.map((p, i) => (
              <View style={styles.entry} key={i} wrap={false}>
                <Text style={styles.bold}>{p.name}</Text>
                {p.description ? <Text>{p.description}</Text> : null}
                <Bullets items={p.bullets} />
              </View>
            ))}
          </View>
        ) : null}

        {skillLines.length > 0 ? (
          <View>
            <Text style={styles.sectionHeader}>Skills</Text>
            {skillLines.map((s, i) => (
              <View key={i} style={{ marginBottom: 4 }}>
                <Text style={styles.bold}>{s.label}:</Text>
                <Text style={styles.summary}>{s.items.join(", ")}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}

function CoverLetterDocument({
  resume,
  letter,
}: {
  resume: Resume;
  letter: CoverLetter;
}) {
  const c = resume.contact;
  return (
    <Document title={`Cover Letter - ${c.name || ""}`} author={c.name}>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.name}>{c.name || "Your Name"}</Text>
        {contactLine(resume) ? (
          <Text style={styles.contactLine}>{contactLine(resume)}</Text>
        ) : null}
        {letter.date ? <Text style={styles.letterDate}>{letter.date}</Text> : null}
        {letter.recipient_lines.length > 0 ? (
          <View style={styles.recipientBlock}>
            {letter.recipient_lines.map((line, i) => (
              <Text style={styles.recipientLine} key={i}>
                {line}
              </Text>
            ))}
          </View>
        ) : null}
        {letter.subject ? (
          <Text style={[styles.bold, styles.subject]}>{letter.subject}</Text>
        ) : null}
        {letter.greeting ? (
          <Text style={styles.para}>{letter.greeting}</Text>
        ) : null}
        {letter.body_paragraphs.map((p, i) => (
          <Text style={styles.para} key={i}>
            {p}
          </Text>
        ))}
        {letter.closing ? <Text style={styles.para}>{letter.closing}</Text> : null}
        <Text style={styles.bold}>{titleCase(c.name)}</Text>
      </Page>
    </Document>
  );
}

export async function renderResumePdf(resume: Resume): Promise<Buffer> {
  return renderToBuffer(<ResumeDocument resume={resume} />);
}

export async function renderCoverLetterPdf(
  resume: Resume,
  letter: CoverLetter,
): Promise<Buffer> {
  return renderToBuffer(<CoverLetterDocument resume={resume} letter={letter} />);
}

/**
 * Turns the FINAL (approved-only) CV text into ATS-friendly DOCX and PDF files, in the browser.
 * Plain single-column layout, standard fonts, real text (no images or tables), so any
 * applicant tracking system can read it.
 */
import { headingKey, isBullet, bulletText } from "./structure";

type Block = { type: "name" | "contact" | "heading" | "bullet" | "para" | "gap"; text: string };

export function toBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let seenHeading = false;
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return blocks.push({ type: "gap", text: "" });
    if (i === 0) return blocks.push({ type: "name", text: line });
    if (headingKey(line)) {
      seenHeading = true;
      return blocks.push({ type: "heading", text: line.replace(/[:：]$/, "").toUpperCase() });
    }
    if (!seenHeading) return blocks.push({ type: "contact", text: line });
    if (isBullet(raw)) return blocks.push({ type: "bullet", text: bulletText(raw) });
    blocks.push({ type: "para", text: line });
  });
  return blocks;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(s: string): string {
  return (s.replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim() || "CV").slice(0, 80);
}

export async function downloadDocx(text: string, filename: string) {
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle } = await import("docx");
  const children = toBlocks(text)
    .filter((b) => b.type !== "gap")
    .map((b) => {
      switch (b.type) {
        case "name":
          return new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 60 }, children: [new TextRun({ text: b.text, bold: true, size: 32 })] });
        case "contact":
          return new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: b.text, size: 20, color: "444444" })] });
        case "heading":
          return new Paragraph({
            spacing: { before: 240, after: 80 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 2 } },
            children: [new TextRun({ text: b.text, bold: true, size: 22 })],
          });
        case "bullet":
          return new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [new TextRun({ text: b.text, size: 21 })] });
        default:
          return new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: b.text, size: 21 })] });
      }
    });
  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri" } } } },
    sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children }],
  });
  download(await Packer.toBlob(doc), `${safeFilename(filename)}.docx`);
}

/** Standard PDF fonts only cover Western European characters; others are replaced with "?" and reported. */
function winAnsi(s: string): { text: string; lost: number } {
  let lost = 0;
  const map: Record<string, string> = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "•": "-", "▪": "-", "●": "-", "◦": "-", "…": "..." };
  const text = [...s]
    .map((ch) => {
      if (map[ch]) return map[ch];
      const c = ch.codePointAt(0)!;
      if (c < 256 || "€£".includes(ch)) return ch;
      lost++;
      return "?";
    })
    .join("");
  return { text, lost };
}

export async function downloadPdf(text: string, filename: string): Promise<{ lostCharacters: number }> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 54, maxW = W - 2 * M;
  let page = pdf.addPage([W, H]);
  let y = H - M;
  let lost = 0;

  const write = (raw: string, opts: { size: number; font: typeof regular; indent?: number; color?: number; gapAfter?: number; prefix?: string }) => {
    const { text, lost: l } = winAnsi(raw);
    lost += l;
    const indent = opts.indent ?? 0;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (opts.font.widthOfTextAtSize(next, opts.size) > maxW - indent && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    lines.forEach((ln, i) => {
      if (y < M + opts.size) {
        page = pdf.addPage([W, H]);
        y = H - M;
      }
      y -= opts.size * 1.35;
      if (i === 0 && opts.prefix) page.drawText(opts.prefix, { x: M + indent - 10, y, size: opts.size, font: opts.font });
      page.drawText(ln, { x: M + indent, y, size: opts.size, font: opts.font, color: rgb(opts.color ?? 0.1, opts.color ?? 0.1, opts.color ?? 0.1) });
    });
    y -= opts.gapAfter ?? 2;
  };

  for (const b of toBlocks(text)) {
    switch (b.type) {
      case "name": write(b.text, { size: 17, font: bold, gapAfter: 4 }); break;
      case "contact": write(b.text, { size: 9.5, font: regular, color: 0.3 }); break;
      case "heading":
        y -= 10;
        write(b.text, { size: 11, font: bold, gapAfter: 3 });
        page.drawLine({ start: { x: M, y: y + 1 }, end: { x: W - M, y: y + 1 }, thickness: 0.6, color: rgb(0.6, 0.6, 0.6) });
        y -= 4;
        break;
      case "bullet": write(b.text, { size: 10, font: regular, indent: 12, prefix: "-" }); break;
      case "para": write(b.text, { size: 10, font: regular }); break;
      case "gap": y -= 3; break;
    }
  }
  pdf.setTitle(filename);
  pdf.setProducer("Grow Your Career");
  const bytes = await pdf.save();
  download(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${safeFilename(filename)}.pdf`);
  return { lostCharacters: lost };
}

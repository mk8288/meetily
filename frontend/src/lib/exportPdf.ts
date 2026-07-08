import { jsPDF } from 'jspdf';

interface MeetingMetadata {
  title: string;
  id: string;
  date: string;
}

/**
 * Parses markdown text into structured lines with type information.
 */
function parseMarkdownLines(markdown: string): Array<{ type: 'h1' | 'h2' | 'h3' | 'bullet' | 'text' | 'empty'; content: string }> {
  return markdown.split('\n').map(line => {
    const trimmed = line.trim();
    if (!trimmed) return { type: 'empty', content: '' };
    if (trimmed.startsWith('### ')) return { type: 'h3', content: trimmed.slice(4) };
    if (trimmed.startsWith('## ')) return { type: 'h2', content: trimmed.slice(3) };
    if (trimmed.startsWith('# ')) return { type: 'h1', content: trimmed.slice(2) };
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) return { type: 'bullet', content: trimmed.slice(2) };
    return { type: 'text', content: trimmed };
  });
}

/**
 * Adds a wrapped text line to the PDF, handling page breaks automatically.
 */
function addWrappedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  pageHeight: number,
  bottomMargin: number
): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  
  for (const line of lines) {
    if (y + lineHeight > pageHeight - bottomMargin) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, x, y);
    y += lineHeight;
  }
  
  return y;
}

/**
 * Exports a meeting summary as a formatted PDF file.
 * 
 * @param markdown - The summary content in markdown format
 * @param metadata - Meeting metadata (title, ID, date)
 * @param filename - Optional custom filename (defaults to meeting title)
 */
export function exportSummaryAsPdf(
  markdown: string,
  metadata: MeetingMetadata,
  filename?: string
): void {
  const doc = new jsPDF({
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;
  const bottomMargin = 25;
  
  // Font sizes and line heights
  const titleSize = 18;
  const h1Size = 15;
  const h2Size = 13;
  const h3Size = 11;
  const bodySize = 10;
  const metaSize = 9;
  const bulletIndent = 7;
  
  let y = margin;

  // ---- Header ----
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(titleSize);
  y = addWrappedText(doc, `Meeting Summary: ${metadata.title}`, margin, y, maxWidth, 8, pageHeight, bottomMargin);
  y += 3;

  // Metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(metaSize);
  doc.setTextColor(100, 100, 100);
  doc.text(`Meeting ID: ${metadata.id}`, margin, y);
  y += 5;
  doc.text(`Date: ${metadata.date}`, margin, y);
  y += 5;
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`, margin, y);
  y += 8;

  // Divider line
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // ---- Content ----
  const lines = parseMarkdownLines(markdown);

  // Skip the first H1 if it matches the title (already shown in header)
  let startIndex = 0;
  if (lines.length > 0 && lines[0].type === 'h1') {
    startIndex = 1;
    // Skip any empty lines after the skipped H1
    while (startIndex < lines.length && lines[startIndex].type === 'empty') {
      startIndex++;
    }
  }

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.type === 'empty') {
      y += 3;
      continue;
    }

    // Check if we need a new page before adding content
    if (y > pageHeight - bottomMargin - 10) {
      doc.addPage();
      y = margin;
    }

    switch (line.type) {
      case 'h1':
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(h1Size);
        doc.setTextColor(30, 30, 30);
        y = addWrappedText(doc, line.content, margin, y, maxWidth, 7, pageHeight, bottomMargin);
        y += 4;
        break;

      case 'h2':
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(h2Size);
        doc.setTextColor(50, 50, 50);
        y = addWrappedText(doc, line.content, margin, y, maxWidth, 6, pageHeight, bottomMargin);
        y += 3;
        break;

      case 'h3':
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(h3Size);
        doc.setTextColor(70, 70, 70);
        y = addWrappedText(doc, line.content, margin, y, maxWidth, 5.5, pageHeight, bottomMargin);
        y += 2;
        break;

      case 'bullet':
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(bodySize);
        doc.setTextColor(60, 60, 60);
        
        // Bullet character
        if (y + 5 > pageHeight - bottomMargin) {
          doc.addPage();
          y = margin;
        }
        doc.text('\u2022', margin + 2, y);
        
        // Bullet text (indented)
        y = addWrappedText(
          doc,
          line.content,
          margin + bulletIndent,
          y,
          maxWidth - bulletIndent,
          5,
          pageHeight,
          bottomMargin
        );
        y += 1;
        break;

      case 'text':
      default:
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(bodySize);
        doc.setTextColor(60, 60, 60);
        y = addWrappedText(doc, line.content, margin, y, maxWidth, 5, pageHeight, bottomMargin);
        y += 2;
        break;
    }
  }

  // ---- Footer ----
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
    doc.text(
      `Meetily - ${metadata.title}`,
      margin,
      pageHeight - 10
    );
  }

  // Save the PDF
  const safeFilename = (filename || metadata.title || 'meeting-summary')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim() || 'meeting-summary';
  
  doc.save(`${safeFilename}.pdf`);
}

/**
 * Export summary as markdown file (existing functionality, kept for reference).
 */
export function exportSummaryAsMarkdown(markdown: string, filename: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename || 'meeting-summary'}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

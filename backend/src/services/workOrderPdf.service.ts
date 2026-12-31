import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import type {
  AuthorityComplaintUpdateDto,
  AuthorityPhotoDto,
  AuthorityQueueItemDto,
} from '../repositories/authority.repository.js';
import type { DepartmentDefinition } from '../validators/authority.validator.js';
import { COMPLAINT_CATEGORIES } from '../validators/citizen.validator.js';
import type { CaseAdvice } from './caseIntelligence.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const CATEGORY_LABELS = new Map<string, string>(
  COMPLAINT_CATEGORIES.map((c) => [c.id, c.label]),
);

const NAVY = '#1B4B82';
const AMBER = '#F59E0B';
const INK = '#13233A';
const MUTED = '#475569';
const LIGHT_BG = '#F6F8FA';
const BORDER = '#CBD5E1';

function formatLabel(raw: string | null | undefined, fallback = 'Normal'): string {
  if (!raw) return fallback;
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

async function loadLocalUploadBuffer(imageUrl: string): Promise<Buffer | null> {
  if (!imageUrl.startsWith('/api/uploads/')) return null;
  const rel = imageUrl.slice('/api/uploads/'.length);
  if (rel.includes('..') || rel.includes('\0')) return null;
  const fullPath = path.resolve(UPLOADS_ROOT, rel);
  if (!fullPath.startsWith(UPLOADS_ROOT)) return null;
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export interface WorkOrderPdfInput {
  complaint: AuthorityQueueItemDto;
  department: DepartmentDefinition | null;
  updates: AuthorityComplaintUpdateDto[];
  photos: AuthorityPhotoDto[];
  advice: CaseAdvice;
  officerName: string;
  officerEmail: string;
}

/**
 * Generates an A4 printable PDF soft copy ("Field Work Order") that an officer
 * can download and forward to ground-level supervisors or workers via email,
 * messaging apps, or print. Excludes reporter private contact info.
 */
export async function generateWorkOrderPdf(
  input: WorkOrderPdfInput,
): Promise<Buffer> {
  const loadedPhotos: Array<{ kind: string; buffer: Buffer }> = [];
  for (const photo of input.photos.slice(0, 4)) {
    const buf = await loadLocalUploadBuffer(photo.imageUrl);
    if (buf) loadedPhotos.push({ kind: photo.kind, buffer: buf });
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title: `BETTERBLOCK Work Order - ${input.complaint.title}`,
        Author: 'BETTERBLOCK Authority Portal',
        Subject: 'Civic Complaint Field Work Order',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 88;
    const left = 44;

    // 1. Official Header Band (Civic Navy + Amber Accent Strip)
    doc.rect(0, 0, pageWidth, 86).fill(NAVY);
    doc.rect(0, 86, pageWidth, 5).fill(AMBER);

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text('BETTERBLOCK', left, 22);
    doc
      .fillColor('#DBEAFE')
      .font('Helvetica')
      .fontSize(10.5)
      .text('FIELD WORK ORDER — COMPLAINT SOFT COPY', left, 47);

    const deptLabel =
      input.department?.name ?? 'Government Civic Authority Desk';
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(deptLabel, left, 64, { width: contentWidth });

    // Right side metadata inside header
    const shortRef = input.complaint.id.slice(0, 12).toUpperCase();
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(`Ref: ${shortRef}`, left, 26, {
        width: contentWidth,
        align: 'right',
      });
    doc
      .fillColor('#DBEAFE')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        `Issued: ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
        left,
        42,
        { width: contentWidth, align: 'right' },
      );

    let y = 110;

    // 2. Summary Grid Box
    doc
      .roundedRect(left, y, contentWidth, 66, 6)
      .fillAndStroke(LIGHT_BG, BORDER);

    const colW = contentWidth / 4;
    const cells = [
      { label: 'CURRENT STATUS', value: formatLabel(input.complaint.status) },
      {
        label: 'PRIORITY',
        value: formatLabel(input.complaint.priority, 'Normal'),
      },
      {
        label: 'CATEGORY',
        value:
          CATEGORY_LABELS.get(input.complaint.category) ??
          formatLabel(input.complaint.category),
      },
      {
        label: 'REPORTED ON',
        value: new Date(input.complaint.createdAt).toLocaleDateString('en-IN', {
          dateStyle: 'medium',
        }),
      },
    ];

    cells.forEach((cell, i) => {
      const cx = left + 12 + i * colW;
      doc
        .fillColor(MUTED)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(cell.label, cx, y + 14, { width: colW - 18 });
      doc
        .fillColor(INK)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(cell.value, cx, y + 30, { width: colW - 18 });
    });

    y += 84;

    const sectionTitle = (text: string) => {
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(text.toUpperCase(), left, y);
      y += 16;
      doc
        .moveTo(left, y)
        .lineTo(left + contentWidth, y)
        .lineWidth(1)
        .strokeColor(BORDER)
        .stroke();
      y += 10;
    };

    // 3. Issue Details
    sectionTitle('1. Complaint Details');
    doc
      .fillColor(INK)
      .font('Helvetica-Bold')
      .fontSize(13.5)
      .text(input.complaint.title, left, y, { width: contentWidth });
    y = doc.y + 8;

    doc
      .fillColor(INK)
      .font('Helvetica')
      .fontSize(10.5)
      .text(input.complaint.description, left, y, {
        width: contentWidth,
        lineGap: 3,
      });
    y = doc.y + 12;

    // Priority guidance box
    doc
      .fillColor(MUTED)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(
        `Suggested Priority: ${formatLabel(input.advice.suggestedPriority)}  —  Next Step: ${input.advice.brief.recommendedStep}`,
        left,
        y,
        { width: contentWidth },
      );
    y = doc.y + 16;

    // 4. Exact Location & Directions
    sectionTitle('2. Exact Problem Location');
    const addr =
      input.complaint.formattedAddress ?? 'Street / landmark address not added';
    doc
      .fillColor(INK)
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(`Address / Landmark: `, left, y, { continued: true })
      .font('Helvetica')
      .text(addr, { width: contentWidth });
    y = doc.y + 5;

    if (
      input.complaint.latitude !== null &&
      input.complaint.longitude !== null
    ) {
      const lat = input.complaint.latitude.toFixed(6);
      const lng = input.complaint.longitude.toFixed(6);
      const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      doc
        .fillColor(INK)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Coordinates: `, left, y, { continued: true })
        .font('Helvetica')
        .text(`${lat}, ${lng}`);
      y = doc.y + 4;
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`Open in Google Maps: ${mapsUrl}`, left, y, {
          link: mapsUrl,
          underline: true,
        });
      y = doc.y + 14;
    } else {
      y += 10;
    }

    // 5. Officer Issuing Details (no citizen private email/phone)
    sectionTitle('3. Issuing Officer');
    doc
      .fillColor(INK)
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Issued By: ${input.officerName} (${input.officerEmail})`,
        left,
        y,
        { width: contentWidth },
      );
    y = doc.y + 4;
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'Note: Citizen personal email and account details are kept private and omitted from this ground-work copy.',
        left,
        y,
        { width: contentWidth },
      );
    y = doc.y + 16;

    // 6. Recent Progress / Dispatch Notes
    if (input.updates.length > 0) {
      if (y > 620) {
        doc.addPage();
        y = 48;
      }
      sectionTitle('4. Recent Notes & Updates');
      for (const upd of input.updates.slice(0, 5)) {
        const when = new Date(upd.createdAt).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
        doc
          .fillColor(INK)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text(
            `${formatLabel(upd.status)}  ·  ${when}${upd.updatedByName ? `  ·  ${upd.updatedByName}` : ''}`,
            left,
            y,
          );
        y = doc.y + 2;
        if (upd.note) {
          doc
            .fillColor(MUTED)
            .font('Helvetica')
            .fontSize(9.5)
            .text(upd.note, left + 10, y, { width: contentWidth - 10 });
          y = doc.y + 8;
        } else {
          y += 6;
        }
      }
      y += 8;
    }

    // 7. Embedded Photos (if local images exist on disk)
    if (loadedPhotos.length > 0) {
      if (y > 540) {
        doc.addPage();
        y = 48;
      }
      sectionTitle('Attached Field Photos');
      const imgW = (contentWidth - 14) / 2;
      const imgH = 140;
      loadedPhotos.forEach((p, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = left + col * (imgW + 14);
        const py = y + row * (imgH + 22);
        if (py + imgH > doc.page.height - 80) return;
        try {
          doc.image(p.buffer, px, py, {
            fit: [imgW, imgH],
            align: 'center',
            valign: 'center',
          });
          doc
            .rect(px, py, imgW, imgH)
            .lineWidth(0.6)
            .strokeColor(BORDER)
            .stroke();
          doc
            .fillColor(MUTED)
            .font('Helvetica')
            .fontSize(8)
            .text(
              p.kind === 'resolution_proof'
                ? 'After-work proof'
                : 'Citizen photo',
              px,
              py + imgH + 3,
              { width: imgW, align: 'center' },
            );
        } catch {
          // Skip unreadable image gracefully without breaking PDF export.
        }
      });
      const rows = Math.ceil(loadedPhotos.length / 2);
      y += rows * (imgH + 24) + 8;
    }

    // 8. Ground Supervisor Assignment & Sign-off Box
    if (y > 650) {
      doc.addPage();
      y = 48;
    }
    sectionTitle('Field Assignment & Completion Sign-Off');
    const boxH = 108;
    doc.roundedRect(left, y, contentWidth, boxH, 6).strokeColor(BORDER).stroke();

    doc
      .fillColor(INK)
      .font('Helvetica')
      .fontSize(9.5)
      .text('Assigned Supervisor / Worker: ______________________________', left + 14, y + 18)
      .text('Dispatch Date: ______________', left + contentWidth - 180, y + 18);

    doc
      .text('Work Completed Date: ______________', left + 14, y + 46)
      .text('Before / After Photos Taken:  [  ] Yes   [  ] No', left + contentWidth - 230, y + 46);

    doc.text(
      'Field Remarks: ___________________________________________________________',
      left + 14,
      y + 72,
    );
    doc
      .fillColor(MUTED)
      .fontSize(8.5)
      .text('Supervisor Signature: ____________________', left + contentWidth - 200, y + 90);

    // Footer
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8)
      .text(
        `BETTERBLOCK Civic Platform  ·  Work Order ID: ${input.complaint.id}`,
        left,
        doc.page.height - 34,
        { width: contentWidth, align: 'center' },
      );

    doc.end();
  });
}

import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import {
  assignOrTransferComplaint,
  changeComplaintStatus,
  getAssignedDepartmentForOfficer,
  getAuthorityComplaintDetail,
  getAuthorityInsights,
  getAuthorityMapPins,
  getAuthorityOverview,
  getDepartments,
  listAuthorityComplaints,
  uploadResolutionProofPhoto,
} from '../services/authority.service.js';
import { generateWorkOrderPdf } from '../services/workOrderPdf.service.js';
import { findDepartmentById } from '../validators/authority.validator.js';
import {
  validateAssignComplaintBody,
  validateAuthorityListQuery,
  validateComplaintIdParam,
  validateDepartmentQuery,
  validateUpdateStatusBody,
  validateUploadProofBody,
} from '../validators/authority.validator.js';

export async function handleGetDepartments(
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({
    ok: true,
    data: {
      departments: getDepartments(),
    },
  });
}

export async function handleGetAuthorityOverview(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const deptId = validateDepartmentQuery(
    (req.query as Record<string, unknown>).department,
  );
  const data = await getAuthorityOverview(req.user!.id, deptId);
  res.json({
    ok: true,
    data: {
      ...data,
      message: `Welcome, ${req.user!.name}.`,
    },
  });
}

export async function handleListAuthorityComplaints(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const query = validateAuthorityListQuery(
    req.query as Record<string, unknown>,
  );
  const result = await listAuthorityComplaints(req.user!.id, query);
  res.json({
    ok: true,
    data: result,
  });
}

export async function handleGetAuthorityMapPins(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const deptId = validateDepartmentQuery(
    (req.query as Record<string, unknown>).department,
  );
  const result = await getAuthorityMapPins(req.user!.id, deptId);
  res.json({
    ok: true,
    data: result,
  });
}

export async function handleGetAuthorityComplaintDetail(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = validateComplaintIdParam(req.params.id);
  const detail = await getAuthorityComplaintDetail(req.user!.id, id);
  res.json({
    ok: true,
    data: detail,
  });
}

export async function handleUpdateComplaintStatus(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = validateComplaintIdParam(req.params.id);
  const body = validateUpdateStatusBody(req.body);
  const complaint = await changeComplaintStatus(req.user!.id, id, body);
  res.json({
    ok: true,
    data: { complaint },
  });
}

export async function handleAssignComplaint(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = validateComplaintIdParam(req.params.id);
  const body = validateAssignComplaintBody(req.body);
  const complaint = await assignOrTransferComplaint(req.user!.id, id, body);
  res.json({
    ok: true,
    data: { complaint },
  });
}

export async function handleGetAuthorityInsights(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const deptId = validateDepartmentQuery(
    (req.query as Record<string, unknown>).department,
  );
  const data = await getAuthorityInsights(req.user!.id, deptId);
  res.json({
    ok: true,
    data,
  });
}

export async function handleUploadProofPhoto(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = validateComplaintIdParam(req.params.id);
  const body = validateUploadProofBody(req.body);
  const photo = await uploadResolutionProofPhoto(req.user!.id, id, body);
  res.status(201).json({
    ok: true,
    data: { photo },
  });
}

export async function handleDownloadWorkOrderPdf(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = validateComplaintIdParam(req.params.id);
  const [detail, assignedDept] = await Promise.all([
    getAuthorityComplaintDetail(req.user!.id, id),
    getAssignedDepartmentForOfficer(req.user!.id),
  ]);

  const effectiveDept =
    assignedDept ??
    getDepartments().find((d) =>
      d.categories.includes(detail.complaint.category),
    ) ??
    findDepartmentById('general_civic');

  const pdfBuffer = await generateWorkOrderPdf({
    complaint: detail.complaint,
    department: effectiveDept,
    updates: detail.updates,
    photos: detail.photos,
    advice: detail.advice,
    officerName: req.user!.name,
    officerEmail: req.user!.email,
  });

  const safeRef = id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 24) || 'complaint';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="betterblock-work-order-${safeRef}.pdf"`,
  );
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdfBuffer);
}

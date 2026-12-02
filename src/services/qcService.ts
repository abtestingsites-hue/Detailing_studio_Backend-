import { prisma } from '../prisma';

export interface QCInspectionInput {
  inspectorName?: string;
  paintFinishPassed?: boolean;
  cleanlinessPassed?: boolean;
  coatingPassed?: boolean;
  alignmentPassed?: boolean;
  interiorPassed?: boolean;
  exteriorPassed?: boolean;
  overallStatus: 'PASSED' | 'REWORK_REQUIRED';
  reworkNotes?: string | null;
  inspectionPhotos?: string[];
}

export class QCService {
  /**
   * Submit Quality Inspection with automated workflow routing
   */
  static async submitInspection(tenantId: string, jobCardId: string, input: QCInspectionInput) {
    const jobCard = await prisma.jobCard.findFirst({
      where: { id: jobCardId, tenantId },
      include: { customer: true, vehicle: true },
    });
    if (!jobCard) throw new Error('Job Card not found');

    return prisma.$transaction(async (tx) => {
      // 1. Delete previous inspection if re-inspecting
      await tx.qualityInspection.deleteMany({
        where: { jobCardId },
      });

      // 2. Create Quality Inspection record
      const qc = await tx.qualityInspection.create({
        data: {
          jobCardId,
          inspectorName: input.inspectorName || 'Chief Quality Inspector',
          paintFinishPassed: input.paintFinishPassed !== false,
          cleanlinessPassed: input.cleanlinessPassed !== false,
          coatingPassed: input.coatingPassed !== false,
          alignmentPassed: input.alignmentPassed !== false,
          interiorPassed: input.interiorPassed !== false,
          exteriorPassed: input.exteriorPassed !== false,
          overallStatus: input.overallStatus,
          reworkNotes: input.overallStatus === 'REWORK_REQUIRED' ? input.reworkNotes : null,
          inspectionPhotos: input.inspectionPhotos ? JSON.stringify(input.inspectionPhotos) : null,
        },
      });

      // 3. Automated Stage Routing
      if (input.overallStatus === 'REWORK_REQUIRED') {
        await tx.jobCard.update({
          where: { id: jobCardId },
          data: { status: 'REWORK_REQUIRED' },
        });

        // Automatically assign an urgent rework correction task
        await tx.task.create({
          data: {
            jobCardId,
            title: 'REWORK REQUIRED: Correct flagged QC defects',
            description: input.reworkNotes || 'Correct flagged defects from Quality Inspection.',
            assignedTo: 'Lead Technician',
            priority: 'URGENT',
            status: 'PENDING',
          },
        });

        // Add timeline note
        await tx.projectUpdate.create({
          data: {
            jobCardId,
            stage: 'REWORK_REQUIRED',
            title: 'Quality Inspection Audit: Defect Flagged',
            description: input.reworkNotes || 'Vehicle routed for rework pass to satisfy 100% gloss and cleanliness standard.',
            mediaFiles: JSON.stringify([]),
            uploadedBy: input.inspectorName || 'QC Lead',
            isCustomerVisible: false, // Internal audit note
          },
        });
      } else {
        // Passed QC -> Ready for Delivery
        await tx.jobCard.update({
          where: { id: jobCardId },
          data: { status: 'READY_FOR_DELIVERY' },
        });

        await tx.projectUpdate.create({
          data: {
            jobCardId,
            stage: 'READY_FOR_DELIVERY',
            title: 'Quality Inspection Audit: 100% PASSED',
            description: 'Master studio quality inspection completed. Paint depth, surface gloss and cleanliness certified. Vehicle ready for customer handover!',
            mediaFiles: JSON.stringify([]),
            uploadedBy: input.inspectorName || 'QC Lead',
            isCustomerVisible: true,
          },
        });
      }

      return qc;
    });
  }
}


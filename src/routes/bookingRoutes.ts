import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';

const router = Router();

router.get('/bookings', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, date } = req.query;
    const where: any = { tenantId };
    if (status) where.status = String(status);

    const bookings = await prisma.booking.findMany({
      where,
      orderBy: { bookingDate: 'asc' }
    });
    return res.json(bookings);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/bookings', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { customerName, customerPhone, vehicleModel, registrationNumber, services, bookingDate, timeSlot, bayAssigned, notes } = req.body;

    if (!customerName || !customerPhone || !vehicleModel || !bookingDate) {
      return res.status(400).json({ error: 'Customer name, phone, vehicle, and date are required' });
    }

    const existing = await prisma.booking.count({
      where: {
        tenantId,
        bookingDate: new Date(bookingDate),
        timeSlot: timeSlot || '09:00 AM - 12:00 PM',
        status: 'CONFIRMED'
      }
    });

    if (existing >= 4) {
      return res.status(400).json({ error: 'Studio capacity full for this time slot. Please select another slot.' });
    }

    const count = await prisma.booking.count({ where: { tenantId } });
    const bookingNumber = `BK-26-${(count + 101).toString()}`;

    const booking = await prisma.booking.create({
      data: {
        tenantId,
        bookingNumber,
        customerName,
        customerPhone,
        vehicleModel,
        registrationNumber: registrationNumber || null,
        services: typeof services === 'string' ? services : (Array.isArray(services) ? services.join(', ') : 'Car Detailing'),
        bookingDate: new Date(bookingDate),
        timeSlot: timeSlot || '09:00 AM - 12:00 PM',
        bayAssigned: bayAssigned || 'Bay 1 (Detailing)',
        status: 'CONFIRMED',
        notes: notes || null
      }
    });

    // Send automated WhatsApp confirmation
    await prisma.communicationLog.create({
      data: {
        tenantId,
        recipient: customerPhone,
        channel: 'WHATSAPP',
        template: 'booking_confirmed',
        content: `Booking Confirmed #${bookingNumber}: Dear ${customerName}, your studio appointment for ${vehicleModel} is booked for ${new Date(bookingDate).toDateString()} (${timeSlot || '09:00 AM'}). See you at AutoStudio 360!`,
        status: 'SIMULATED',
        relatedId: booking.id
      }
    });

    return res.status(201).json(booking);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/bookings/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const booking = await prisma.booking.update({
      where: { id },
      data: { status }
    });
    return res.json(booking);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;

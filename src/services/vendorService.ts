import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { InventoryService } from './inventoryService';
import { realtimeHub } from './realtimeService';

export interface CreateVendorInput {
  name: string;
  code?: string;
  vendorCategory?: string;
  contactPerson?: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  gstin?: string;
  state?: string;
  address?: string;
  bankName?: string;
  bankAccount?: string;
  bankIfsc?: string;
  paymentTerms?: string;
}

export interface CreatePOInput {
  vendorId: string;
  deliveryDate?: string;
  notes?: string;
  items: Array<{
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    orderedQuantity: number;
    unitCost: number;
    gstRate?: number;
    totalAmount: number;
  }>;
}

export interface CreateGRNInput {
  poId?: string;
  vendorId: string;
  receivedBy?: string;
  notes?: string;
  items: Array<{
    productId: string;
    orderedQuantity: number;
    receivedQuantity: number;
    damagedQuantity?: number;
    costPerUnit: number;
    batchNumber?: string;
    expiryDate?: string;
  }>;
}

export interface CreatePurchaseBillInput {
  billNumber: string;
  poId?: string;
  vendorId: string;
  billDate?: string;
  dueDate?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  notes?: string;
}

export interface RecordVendorPaymentInput {
  vendorId: string;
  purchaseBillId?: string;
  amount: number;
  paymentMethod: string;
  transactionRef?: string;
  notes?: string;
}

export class VendorService {
  /**
   * List vendors with summary metrics
   */
  static async listVendors(tenantId: string) {
    const vendors = await prisma.supplier.findMany({
      where: { tenantId },
      include: {
        purchaseOrders: {
          orderBy: { orderDate: 'desc' },
          take: 5,
        },
        purchaseBills: {
          where: { balanceDue: { gt: 0 } },
        },
      },
      orderBy: { name: 'asc' },
    });

    return vendors.map((v: any) => {
      const pendingPayable = v.purchaseBills.reduce(
        (sum: number, b: any) => sum + Number(b.balanceDue),
        0
      );
      return {
        ...v,
        pendingPayable,
        activeOrdersCount: v.purchaseOrders.filter((p: any) => p.status !== 'RECEIVED' && p.status !== 'CANCELLED').length,
      };
    });
  }

  /**
   * Create new vendor master
   */
  static async createVendor(tenantId: string, input: CreateVendorInput) {
    if (!input.name || !input.phone) {
      throw new Error('Vendor name and primary phone number are required');
    }

    return prisma.supplier.create({
      data: {
        tenantId,
        name: input.name.trim(),
        vendorCategory: input.vendorCategory || 'Chemicals & Consumables',
        contactPerson: input.contactPerson || input.name.trim(),
        phone: input.phone.trim(),
        whatsapp: input.whatsapp || input.phone.trim(),
        email: input.email || '',
        gstin: input.gstin || null,
        state: input.state || 'Karnataka',
        address: input.address || null,
        bankName: input.bankName || null,
        bankAccountNo: input.bankAccount || null,
        bankIfsc: input.bankIfsc || null,
        paymentTerms: input.paymentTerms || 'Net 30',
        status: 'ACTIVE',
      },
    });
  }

  /**
   * List purchase orders
   */
  static async listPurchaseOrders(tenantId: string) {
    return prisma.purchaseOrder.findMany({
      where: { tenantId },
      include: {
        supplier: true,
        goodsReceipts: true,
        purchaseBills: true,
      },
      orderBy: { orderDate: 'desc' },
    });
  }

  /**
   * Create Purchase Order (PO)
   */
  static async createPurchaseOrder(tenantId: string, input: CreatePOInput) {
    if (!input.vendorId || !input.items || input.items.length === 0) {
      throw new Error('Vendor and at least one order line item are required');
    }

    const count = await prisma.purchaseOrder.count({ where: { tenantId } });
    const poNumber = `PO-26-${(count + 4001).toString()}`;

    const totalAmount = input.items.reduce((sum, item) => sum + item.totalAmount, 0);

    return prisma.purchaseOrder.create({
      data: {
        tenantId,
        poNumber,
        supplierId: input.vendorId,
        totalAmount: new Prisma.Decimal(totalAmount),
        itemsJson: JSON.stringify(input.items),
        deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : null,
        status: 'SENT',
      },
      include: {
        supplier: true,
      },
    });
  }

  /**
   * Goods Receipt Note (GRN) - Increments warehouse stock transactionally
   */
  static async createGoodsReceipt(tenantId: string, input: CreateGRNInput) {
    if (!input.vendorId || !input.items || input.items.length === 0) {
      throw new Error('Vendor and receipt items are required');
    }

    const count = await prisma.goodsReceipt.count({ where: { tenantId } });
    const grnNumber = `GRN-26-${(count + 5001).toString()}`;

    return prisma.$transaction(async (tx) => {
      // 1. Create GRN Header
      const grn = await tx.goodsReceipt.create({
        data: {
          tenantId,
          grnNumber,
          poId: input.poId || null,
          vendorId: input.vendorId,
          receivedBy: input.receivedBy || 'Warehouse Manager',
          notes: input.notes || null,
          items: {
            create: input.items.map((i) => ({
              productId: i.productId,
              orderedQuantity: new Prisma.Decimal(i.orderedQuantity),
              receivedQuantity: new Prisma.Decimal(i.receivedQuantity),
              damagedQuantity: new Prisma.Decimal(i.damagedQuantity || 0),
              costPerUnit: new Prisma.Decimal(i.costPerUnit),
              batchNumber: i.batchNumber || null,
              expiryDate: i.expiryDate ? new Date(i.expiryDate) : null,
            })),
          },
        },
        include: {
          items: { include: { product: true } },
          vendor: true,
        },
      });

      // 2. Increment warehouse inventory stock & record immutable ledger
      for (const item of input.items) {
        if (item.receivedQuantity > 0) {
          const qtyDec = new Prisma.Decimal(item.receivedQuantity);
          const currentProd = await tx.product.findUnique({ where: { id: item.productId } });
          const beforeQty = currentProd ? currentProd.stockQuantity : new Prisma.Decimal(0);
          const afterQty = beforeQty.add(qtyDec);

          // Update product stock
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQuantity: afterQty },
          });

          // Create ProductBatch if batchNumber is provided
          let batchId: string | null = null;
          if (item.batchNumber) {
            const batch = await tx.productBatch.create({
              data: {
                tenantId,
                productId: item.productId,
                batchNumber: item.batchNumber,
                quantity: qtyDec,
                costPerUnit: new Prisma.Decimal(item.costPerUnit),
                expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
              },
            });
            batchId = batch.id;
          }

          // Record Inventory Movement
          await tx.inventoryMovement.create({
            data: {
              tenantId,
              productId: item.productId,
              type: 'STOCK_IN',
              movementType: 'PURCHASE_RECEIVED',
              quantity: qtyDec,
              beforeQuantity: beforeQty,
              afterQuantity: afterQty,
              unit: currentProd?.unit || 'Units',
              costPerUnit: new Prisma.Decimal(item.costPerUnit),
              batchId,
              notes: `Goods received against GRN ${grnNumber} (${grn.vendor.name})`,
            },
          });
        }
      }

      // 3. Mark PO as RECEIVED if PO linked
      if (input.poId) {
        await tx.purchaseOrder.update({
          where: { id: input.poId },
          data: {
            status: 'RECEIVED',
            deliveryDate: new Date(),
          },
        });
      }

      return grn;
    }).then(async (grn) => {
      realtimeHub.broadcast({
        type: 'GRN_RECORDED',
        tenantId,
        data: {
          receiptNumber: grn.grnNumber,
          vendorName: grn.vendor?.name,
          itemsCount: input.items.length,
        },
        timestamp: new Date().toISOString(),
      });

      // Re-evaluate stock alerts
      for (const item of input.items) {
        realtimeHub.broadcast({
          type: 'STOCK_UPDATED',
          tenantId,
          data: {
            productId: item.productId,
            changeQuantity: Number(item.receivedQuantity),
            reason: 'PURCHASE_RECEIVED',
            receiptNumber: grn.grnNumber,
          },
          timestamp: new Date().toISOString(),
        });
        await InventoryService.evaluateStockAlerts(tenantId, item.productId).catch(() => null);
      }
      return grn;
    });
  }

  /**
   * Create Purchase Bill (Vendor Invoice)
   */
  static async createPurchaseBill(tenantId: string, input: CreatePurchaseBillInput) {
    const existing = await prisma.purchaseBill.findUnique({
      where: { tenantId_billNumber: { tenantId, billNumber: input.billNumber } },
    });
    if (existing) {
      throw new Error(`Purchase Bill #${input.billNumber} already exists for this studio`);
    }

    const totalDec = new Prisma.Decimal(input.totalAmount);
    const subtotalDec = new Prisma.Decimal(input.subtotal);
    const taxDec = new Prisma.Decimal(input.taxAmount);

    return prisma.purchaseBill.create({
      data: {
        tenantId,
        billNumber: input.billNumber,
        poId: input.poId || null,
        vendorId: input.vendorId,
        billDate: input.billDate ? new Date(input.billDate) : new Date(),
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        subtotal: subtotalDec,
        taxAmount: taxDec,
        totalAmount: totalDec,
        paidAmount: new Prisma.Decimal(0),
        balanceDue: totalDec,
        status: 'PENDING',
        notes: input.notes || null,
      },
      include: {
        vendor: true,
        purchaseOrder: true,
      },
    });
  }

  /**
   * List purchase bills
   */
  static async listPurchaseBills(tenantId: string) {
    return prisma.purchaseBill.findMany({
      where: { tenantId },
      include: {
        vendor: true,
        purchaseOrder: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Record payment to vendor
   */
  static async recordVendorPayment(tenantId: string, input: RecordVendorPaymentInput) {
    if (!input.vendorId || !input.amount || input.amount <= 0) {
      throw new Error('Valid vendor and payment amount are required');
    }

    const count = await prisma.vendorPayment.count({ where: { tenantId } });
    const paymentNumber = `VPAY-26-${(count + 3001).toString()}`;
    const amountDec = new Prisma.Decimal(input.amount);

    return prisma.$transaction(async (tx) => {
      // 1. Create payment record
      const payment = await tx.vendorPayment.create({
        data: {
          tenantId,
          paymentNumber,
          vendorId: input.vendorId,
          purchaseBillId: input.purchaseBillId || null,
          amount: amountDec,
          paymentMethod: input.paymentMethod || 'BANK_TRANSFER',
          transactionRef: input.transactionRef || null,
          notes: input.notes || 'Vendor disbursement payment',
        },
        include: { vendor: true, purchaseBill: true },
      });

      // 2. If purchaseBillId, update bill balance
      if (input.purchaseBillId) {
        const bill = await tx.purchaseBill.findUnique({ where: { id: input.purchaseBillId } });
        if (bill) {
          const newPaid = bill.paidAmount.add(amountDec);
          const newBalance = Prisma.Decimal.max(0, bill.totalAmount.sub(newPaid));
          const newStatus = newBalance.isZero() ? 'PAID' : 'PARTIALLY_PAID';

          await tx.purchaseBill.update({
            where: { id: input.purchaseBillId },
            data: {
              paidAmount: newPaid,
              balanceDue: newBalance,
              status: newStatus,
            },
          });
        }
      }

      return payment;
    });
  }
}

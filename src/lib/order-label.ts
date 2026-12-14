const labels: Record<string, [string, string]> = {
  PAID: ['Pagada', 'Paid'],
  READY_TO_SHIP: ['Lista para enviar', 'Ready to ship'],
  PRINTING: ['En impresión', 'Printing'],
  SHIPPED: ['Enviada', 'Shipped'],
  DELIVERED: ['Entregada', 'Delivered'],
  PROCESSING: ['En proceso', 'Processing'],
  REFUNDED: ['Reembolsada', 'Refunded'],
  PARTIALLY_REFUNDED: ['Reembolso parcial', 'Partially refunded'],
  CANCELLED: ['Cancelada', 'Cancelled'],
  PENDING: ['Pendiente', 'Pending'],
  AWAITING_PAYMENT: ['Pendiente de pago', 'Awaiting payment'],
  FAILED: ['Fallida', 'Failed'],
  SUBMITTED: ['Recibida', 'Submitted'],
  UNDER_REVIEW: ['En revisión', 'Under review'],
  NEEDS_INFORMATION: ['Falta información', 'Needs information'],
  QUOTED: ['Cotizada', 'Quoted'],
  APPROVED: ['Aprobada', 'Approved'],
  REJECTED: ['Rechazada', 'Rejected'],
  IN_PRODUCTION: ['En producción', 'In production'],
  READY: ['Lista', 'Ready'],
  COMPLETED: ['Completada', 'Completed'],
  COMING_SOON: ['Próximamente', 'Coming soon'],
  MADE_TO_ORDER: ['Por encargo', 'Made to order'],
};
export function label(value: string, english = false) {
  return labels[value]?.[english ? 1 : 0] ?? value;
}

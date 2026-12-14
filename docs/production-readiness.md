# Preparación comercial MY3D.PR

El catálogo se fabrica por encargo. Aplicar la migración 20261214000000_made_to_order.sql antes de publicar. La tarifa de la tienda es $4.99 para subtotales menores de $50 y $0 desde $50. El tránsito de USPS se estima aparte de la fabricación.

Stripe exige STRIPE_ENVIRONMENT=live en Vercel Production y test fuera de producción. Usar secretos separados por entorno y el destino /api/payments/stripe/webhook con eventos completos checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed y charge.refunded. PayPal solo admite sandbox fuera de producción.

Verificar que el webhook reciba eventos firmados y que el importe coincida con la orden. No guardar claves en el repositorio. Evitar que una sesión de prueba pendiente se interprete como una venta al cambiar de entorno.

## Gate comercial pendiente
- Compra exitosa, rechazo, cancelación, reintento, webhook duplicado, reembolso parcial/total y reserva vencida: comprobar estado en proveedor, pedido e inventario.
- Cron desplegado: verificar ejecuciones reales y liberación/reconciliación; una expresión de cron no prueba ejecución.
- Verificar correos recibidos y flujo de preparación/envío/seguimiento.
- Probar funciones anunciadas (cuenta, formularios, carrito, Build-a-Box), ES/EN, móvil y accesibilidad. Las pruebas administrativas no cubren toda la tienda.
- Revisar secretos, tests completos, TypeScript, lint, build y revisión independiente; verificar commit/deployment y dominio después de publicar.

## Límites
No se autorizaron compras reales, nuevas suscripciones de pago, cambios fiscales ni borrado de cuentas reales. No se afirma 100% de cobertura ni entrega de correo sin evidencia. Las comprobaciones de esta entrega deben informarse separando local, publicado y bloqueado.

-- Store shipping rule for new orders: $4.99 below $50,
-- free at $50 and above. The quote RPC uses the same rate and trusted catalog data.

CREATE OR REPLACE FUNCTION public.create_pending_order_atomic(
  p_email text,
  p_address jsonb,
  p_lines jsonb,
  p_payment_method text,
  p_idempotency_key uuid
) RETURNS SETOF public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
AS $$
DECLARE
  v_order orders%ROWTYPE;
  v_line jsonb;
  v_product products%ROWTYPE;
  v_variant product_variants%ROWTYPE;
  v_qty int;
  v_unit numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_shipping numeric(10,2);
  v_tax_rate numeric := COALESCE(NULLIF(current_setting('app.sales_tax_rate', true), '')::numeric, 0);
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF p_payment_method NOT IN ('STRIPE', 'PAYPAL') THEN RAISE EXCEPTION 'payment method not configured'; END IF;
  IF jsonb_array_length(p_lines) < 1 THEN RAISE EXCEPTION 'empty cart'; END IF;
  SELECT * INTO v_order FROM orders WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF lower(v_order.guest_email) <> lower(p_email) OR v_order.payment_method <> p_payment_method THEN
      RAISE EXCEPTION 'idempotency key conflict';
    END IF;
    RETURN NEXT v_order; RETURN;
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_qty := (v_line->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 25 THEN RAISE EXCEPTION 'invalid quantity'; END IF;
    SELECT * INTO STRICT v_product FROM products
      WHERE id = (v_line->>'product_id')::uuid AND archived_at IS NULL AND status NOT IN ('OUT_OF_STOCK','COMING_SOON');
    IF v_line->>'variant_id' IS NOT NULL THEN
      SELECT * INTO STRICT v_variant FROM product_variants
        WHERE id = (v_line->>'variant_id')::uuid AND product_id = v_product.id AND active FOR UPDATE;
      v_unit := COALESCE(v_variant.sale_price, v_variant.price, v_product.sale_price, v_product.price);
    ELSE
      RAISE EXCEPTION 'variant required';
    END IF;
    IF COALESCE(v_line->>'custom_text','') <> '' AND NOT v_product.is_customizable THEN
      RAISE EXCEPTION 'customization not allowed';
    END IF;
    v_subtotal := v_subtotal + (v_unit * v_qty);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'made_to_order',true,'product_id',v_product.id,'variant_id',v_variant.id,'product_name',v_product.name_es,
      'sku',v_variant.sku,'unit_price',v_unit,'quantity',v_qty,'item_total',v_unit*v_qty,
      'custom_text',v_line->>'custom_text','custom_notes',v_line->>'custom_notes'));
  END LOOP;

  v_shipping := CASE WHEN v_subtotal >= 50 THEN 0 ELSE 4.99 END;
  INSERT INTO orders(order_number, guest_email, status, subtotal, discount, shipping_cost, tax_amount,
    total_amount, currency, shipping_address, shipping_method, payment_status, payment_method, items, idempotency_key)
  VALUES ('MY3D-' || to_char(now(),'YYYY') || '-' || upper(substr(encode(gen_random_bytes(6),'hex'),1,8)),
    lower(p_email), 'AWAITING_PAYMENT', v_subtotal, 0, v_shipping, round(v_subtotal*v_tax_rate,2),
    v_subtotal+v_shipping+round(v_subtotal*v_tax_rate,2), 'USD', p_address, 'STANDARD', 'PENDING',
    p_payment_method, v_items, p_idempotency_key)
  RETURNING * INTO v_order;

  RETURN NEXT v_order;
END $$;

CREATE OR REPLACE FUNCTION public.quote_order_totals(p_lines jsonb)
RETURNS TABLE (
  subtotal numeric(10,2),
  shipping_cost numeric(10,2),
  tax_amount numeric(10,2),
  total_amount numeric(10,2),
  currency text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
AS $$
DECLARE
  v_line jsonb;
  v_product products%ROWTYPE;
  v_variant product_variants%ROWTYPE;
  v_qty int;
  v_unit numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_shipping numeric(10,2);
  v_tax_rate numeric := COALESCE(NULLIF(current_setting('app.sales_tax_rate', true), '')::numeric, 0);
BEGIN
  IF p_lines IS NULL OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid cart';
  END IF;
  IF jsonb_array_length(p_lines) < 1 OR jsonb_array_length(p_lines) > 100 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid cart size';
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_qty := (v_line->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 25 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid quantity';
    END IF;
    SELECT * INTO STRICT v_product FROM products
      WHERE id = (v_line->>'product_id')::uuid AND archived_at IS NULL AND status NOT IN ('OUT_OF_STOCK','COMING_SOON');
    IF v_line->>'variant_id' IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'variant required';
    END IF;
    SELECT * INTO STRICT v_variant FROM product_variants
      WHERE id = (v_line->>'variant_id')::uuid AND product_id = v_product.id AND active;
    IF COALESCE(v_line->>'custom_text','') <> '' AND NOT v_product.is_customizable THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'customization not allowed';
    END IF;
    v_unit := COALESCE(v_variant.sale_price, v_variant.price, v_product.sale_price, v_product.price);
    IF v_unit IS NULL OR v_unit < 0 THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid product price';
    END IF;
    v_subtotal := v_subtotal + (v_unit * v_qty);
  END LOOP;

  v_subtotal := round(v_subtotal, 2);
  v_shipping := CASE WHEN v_subtotal >= 50 THEN 0 ELSE 4.99 END;
  RETURN QUERY SELECT v_subtotal, v_shipping, round(v_subtotal*v_tax_rate,2),
    v_subtotal+v_shipping+round(v_subtotal*v_tax_rate,2), 'USD'::text;
END $$;

REVOKE ALL ON FUNCTION public.create_pending_order_atomic(text,jsonb,jsonb,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_pending_order_atomic(text,jsonb,jsonb,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.quote_order_totals(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quote_order_totals(jsonb) TO service_role;

-- Only restore stock for historical orders which actually reserved units.
CREATE OR REPLACE FUNCTION public.release_order_inventory(p_order_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order orders%ROWTYPE; v_item jsonb;
BEGIN
  SELECT * INTO STRICT v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF v_order.status NOT IN ('AWAITING_PAYMENT','FAILED') THEN
    RAISE EXCEPTION 'order inventory cannot be released from current state';
  END IF;
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items) LOOP
    CONTINUE WHEN v_item->>'made_to_order' = 'true';
    UPDATE product_variants
       SET stock_quantity = stock_quantity + (v_item->>'quantity')::int
     WHERE id = (v_item->>'variant_id')::uuid;
  END LOOP;
  UPDATE orders SET status = 'CANCELLED', updated_at = now() WHERE id = p_order_id;
END $$;
REVOKE ALL ON FUNCTION release_order_inventory(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION release_order_inventory(uuid) TO service_role;

UPDATE public.products SET status = 'MADE_TO_ORDER'
WHERE archived_at IS NULL AND status IN ('AVAILABLE','READY_TO_SHIP','LOW_STOCK','PRE_ORDER');

-- Update only untranslated public copy matching the catalog reviewed on Dec 14.
UPDATE public.products p SET name_en = t.title, description_en = t.description
FROM (VALUES
  ('piagio-marco-de-tablilla', 'Piagio marco de tablilla', 'Marco de tablilla para el tamaño estandar de motora', 'Piaggio Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('margo-suzuki-para-motora', 'Margo suzuki para motora', 'Marco para em tamaño clasico de la tablilla de la motora', 'Suzuki Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('can-am-marco-de-tablilla', 'Can-am marco de tablilla', 'Marco de tablilla para el tamaño estandar de motora', 'Can-Am Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('veloce-marco-de-tablilla-de-motora', 'Veloce marco de tablilla de motora', 'Marco de tablilla para el tamaño estandar de motora', 'Veloce Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('chuma-marco-de-tablilla', 'Chuma marco de tablilla', 'Marco de tablilla para el tamaño estandar de motora', 'Chuma Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('ktm-marco-de-tablilla-de-motora', 'Ktm marco de tablilla de motora', 'Marco de tablilla para el tamaño estandar de motora', 'KTM Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('husqvarna-marco-de-tablilla-para-motora', 'Husqvarna marco de tablilla para motora', 'Marco de tablilla para el tamaño estandar de motora', 'Husqvarna Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('harley-davidson-marco-de-tablilla', 'Harley davidson marco de tablilla', 'Marco de tablilla para el tamaño estandar de motora', 'Harley-Davidson Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('dragon-articulado', 'Dragon articulado', 'Dragon articulado de 13 pulgadas varios colores a escojer', 'Articulated Dragon', '13-inch articulated dragon in your choice of colors.'),
  ('honda-marco-de-tablilla', 'Honda marco de tablilla', 'Marco de tablilla para el tamaño estandar de motora', 'Honda Motorcycle License Plate Frame', 'Frame for a standard motorcycle license plate.'),
  ('foto-litofania', 'Foto(litofania)', 'Ten un recuerdo único una foto que se revela al encender su panel led(incluido). Incluye su clable usb', 'Lithophane Photo', 'Light up the included LED panel to reveal your photo. USB cable included.'),
  ('conga-puerto-rico', 'Conga puerto rico', 'Conga de puerto rico para lata slim de 10oz ó botella de cerveza  de 7oz', 'Puerto Rico Conga Drink Holder', 'Puerto Rico conga for a 10 oz slim can or 7 oz beer bottle.')
) AS t(slug, previous_title, previous_description, title, description)
WHERE p.slug = t.slug AND p.name_en = t.previous_title AND p.description_en = t.previous_description
  AND p.archived_at IS NULL;

-- Keep the test listing in admin but remove it from sale.
UPDATE public.products SET status = 'COMING_SOON'
WHERE slug = 'custom-figurine' AND description_es = 'producto de prueba' AND description_en = 'product de test' AND archived_at IS NULL;

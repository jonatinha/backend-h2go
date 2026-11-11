INSERT INTO public.system_settings (key, value, description, is_public)
VALUES
  ('SHIPPING_ORIGIN_LAT', '-24.2209', 'Latitude da sede H2Go (CEP 18430-049)', false),
  ('SHIPPING_ORIGIN_LNG', '-48.7656', 'Longitude da sede H2Go (CEP 18430-049)', false)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description,
  updated_at = NOW();

UPDATE public.system_settings
SET value = '4.99',
    description = 'Frete mínimo (zona 1 · até 5 km) — demais faixas por distância',
    updated_at = NOW()
WHERE key = 'SHIPPING_FEE';

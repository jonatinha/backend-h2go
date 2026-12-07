INSERT INTO public.system_settings (key, value, description, is_public)
VALUES
  ('SHIPPING_MODE', 'distance', 'Modo do frete: distance (por km) ou fixed (valor único)', true),
  ('SHIPPING_MAX_KM', '30', 'Acima desta distância o frete vira orçamento', true),
  (
    'SHIPPING_ZONES',
    '[{"maxKm":5,"fee":4.99},{"maxKm":8,"fee":6.99},{"maxKm":12,"fee":9.99},{"maxKm":15,"fee":12.99},{"maxKm":20,"fee":16.99},{"maxKm":25,"fee":21.99},{"maxKm":30,"fee":26.99}]',
    'Faixas de frete por distância',
    false
  )
ON CONFLICT (key) DO NOTHING;

UPDATE public.system_settings
SET
  description = 'Frete fixo, usado quando o modo do frete é valor único',
  updated_at = NOW()
WHERE key = 'SHIPPING_FEE';

UPDATE public.system_settings
SET
  value = '0',
  description = 'Margem de venda. 0 vende o estoque inteiro. Negativa segura unidades. Positiva é ignorada.',
  updated_at = NOW()
WHERE key = 'LOW_STOCK_THRESHOLD'
  AND value ~ '^[0-9]+([.][0-9]+)?$'
  AND value::numeric > 0;

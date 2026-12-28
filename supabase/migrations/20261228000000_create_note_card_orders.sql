-- Create persistent owner-managed card order table for subject/notes pages
CREATE TABLE IF NOT EXISTS public.note_card_orders (
  scope_key text PRIMARY KEY,
  ordered_keys text[] NOT NULL DEFAULT '{}'::text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.note_card_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read note_card_orders" ON public.note_card_orders;
CREATE POLICY "Public read note_card_orders"
  ON public.note_card_orders
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Owner write note_card_orders" ON public.note_card_orders;
CREATE POLICY "Owner write note_card_orders"
  ON public.note_card_orders
  FOR ALL
  TO authenticated
  USING (public.is_active_owner())
  WITH CHECK (public.is_active_owner());

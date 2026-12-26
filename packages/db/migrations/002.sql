-- Preserve original quotation units for pre-1968 London fixes and BIS exchange rates.
do $$
begin
  if not exists (select 1 from pg_constraint
                 where conrelid='series'::regclass and conname='series_asset_unit_check') then
    alter table series
      drop constraint series_asset_check,
      drop constraint series_unit_check,
      add constraint series_asset_unit_check check (
        (asset in ('dow', 'sp') and unit = 'points')
        or (asset = 'gold' and unit in ('USD/oz', 'GBP/oz'))
        or (asset = 'fx' and unit = 'GBP/USD')
      );
  end if;
end $$;

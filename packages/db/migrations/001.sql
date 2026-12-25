create table if not exists providers(code text primary key);
create table if not exists datasets(
  id text primary key, provider text not null references providers
);
create table if not exists series(
  id text primary key, dataset_id text not null references datasets,
  code text not null, asset text not null check(asset in ('dow','sp','gold')),
  frequency text not null check(frequency in ('Y','M','D')),
  unit text not null check(unit in ('points','USD/oz')),
  basis text not null, source_url text not null,
  first_period date, last_period date, last_updated_at timestamptz
);
create table if not exists ingestion_runs(
  id serial primary key, job text not null, series_id text not null references series,
  started_at timestamptz not null default now(), finished_at timestamptz,
  rows integer, status text not null, error text
);
create table if not exists raw_payloads(
  run_id integer primary key references ingestion_runs,
  fetched_at timestamptz not null default clock_timestamp(), endpoint text not null, body text not null
);
create table if not exists observations(
  series_id text not null references series, period_start date not null, period_end date not null,
  vintage_date date not null, available_at timestamptz not null, value numeric,
  status text not null check(status in ('ok','missing')), run_id integer not null references raw_payloads,
  primary key(series_id,period_end,available_at)
);
create index if not exists latest_observation on observations(series_id,period_end,available_at desc);
create index if not exists latest_runs on ingestion_runs(series_id,id desc);
create table if not exists data_issues(
  id serial primary key, run_id integer not null references ingestion_runs,
  detected_at timestamptz not null default now(), detail text not null
);

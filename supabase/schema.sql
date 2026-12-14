-- AZH: схема базы данных.
-- Выполнить один раз: Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Повторный запуск безопасен: существующие таблицы и данные не трогаются.

create table if not exists public.purchases (
  id          text primary key,
  date        date not null,
  title       text not null,
  -- [{ "color": "Чёрный", "qty": 3, "unitCny": 100 }]
  items       jsonb not null,
  -- [{ "label": "Карго в Казахстан", "kzt": 5350 }]
  costs       jsonb not null default '[]'::jsonb,
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.sales (
  id            text primary key,
  date          date not null,
  color         text not null,
  qty           integer not null check (qty > 0),
  price         numeric(14, 2) not null check (price >= 0),
  channel       text not null,
  status        text not null check (status in ('paid', 'reserved')),
  buyer         text not null default '',
  delivery      text not null default 'buyer' check (delivery in ('buyer', 'us')),
  delivery_cost numeric(14, 2) not null default 0 check (delivery_cost >= 0),
  note          text not null default '',
  created_by    text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.expenses (
  id          text primary key,
  date        date not null,
  category    text not null,
  amount      numeric(14, 2) not null check (amount >= 0),
  note        text not null default '',
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- общие настройки: всегда одна строка с id = 1
create table if not exists public.settings (
  id            smallint primary key default 1 check (id = 1),
  target_price  numeric(14, 2) not null default 20000,
  min_price     numeric(14, 2) not null default 17000
);

-- журнал действий для вкладки «История»
create table if not exists public.activity (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  user_name  text not null,
  action     text not null,
  details    text not null default ''
);

create index if not exists sales_date_idx on public.sales (date);
create index if not exists expenses_date_idx on public.expenses (date);
create index if not exists activity_at_idx on public.activity (at desc);

-- Доступ только через сервер AZH (service_role обходит RLS).
-- Политик нет, поэтому напрямую из браузера с anon-ключом таблицы недоступны.
alter table public.purchases enable row level security;
alter table public.sales     enable row level security;
alter table public.expenses  enable row level security;
alter table public.settings  enable row level security;
alter table public.activity  enable row level security;

-- Начальные данные (только если база пустая)
insert into public.settings (id, target_price, min_price)
values (1, 20000, 17000)
on conflict (id) do nothing;

insert into public.purchases (id, date, title, items, costs, created_by)
select
  'p-1',
  '2026-11-01',
  'Партия №1',
  '[{"color":"Тёмно-синий","qty":2,"unitCny":100},{"color":"Бежевый","qty":3,"unitCny":100},{"color":"Чёрный","qty":3,"unitCny":100},{"color":"Коричневый","qty":2,"unitCny":100}]'::jsonb,
  '[{"label":"Товар 1000 ¥ + доставка до карго 16 ¥","kzt":73975.08},{"label":"Карго в Казахстан","kzt":5350},{"label":"Пакеты Jacquemus 10 шт","kzt":7201},{"label":"Доставка пакетов из Китая","kzt":2822}]'::jsonb,
  'AZH'
where not exists (select 1 from public.purchases);

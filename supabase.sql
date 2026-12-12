-- Bloomelle: таблиці для Supabase
-- відкрити Supabase -> SQL Editor -> вставити весь цей файл -> Run

create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  salt text not null,
  hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token text primary key,
  email text not null references users (email) on delete cascade,
  expires_at timestamptz not null
);

-- замовлення з кошика; email заповнюється, якщо покупець увійшов у кабінет
create table if not exists orders (
  id bigint generated always as identity primary key,
  name text not null,
  phone text not null,
  email text references users (email) on delete set null,
  items jsonb not null,
  total integer not null,
  created_at timestamptz not null default now()
);

-- у нових проєктах Supabase таблиці не відкриті для REST API автоматично,
-- тому даємо доступ ролі service_role (це наш сервер із секретним ключем)
grant select, insert, update, delete on table users to service_role;
grant select, insert, update, delete on table sessions to service_role;
grant select, insert, update, delete on table orders to service_role;

-- RLS без жодного правила: публічний ключ не може ні читати, ні писати ці таблиці.
-- Працює з ними тільки наш сервер, бо в нього секретний ключ.
alter table users enable row level security;
alter table sessions enable row level security;
alter table orders enable row level security;

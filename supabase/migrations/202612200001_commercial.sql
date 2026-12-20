-- Optional sandbox reporting mirror. No contact details or payment credentials.
create table public.studio_commercial_versions (
 receipt text not null,
 version integer not null check(version>0),
 currency text not null check(currency='USD'),
 quoted bigint not null check(quoted>0),
 accepted boolean not null,
 invoiced bigint not null check(invoiced>=0),
 received bigint not null check(received>=0),
 refunded bigint not null check(refunded between 0 and received),
 delivered boolean not null,
 cancelled boolean not null,
 mirrored_at timestamptz not null default now(),
 primary key(receipt,version)
);
alter table public.studio_commercial_versions enable row level security;
revoke all on public.studio_commercial_versions from public, anon, authenticated;
grant select,insert on public.studio_commercial_versions to service_role;

create table public.web_popup_config (
 id integer primary key check (id=1),
 campaign_name text not null check (length(campaign_name) between 1 and 120),
 enabled boolean not null default false,
 image_url text not null check (length(image_url) between 1 and 2048),
 button_label text not null check (length(button_label) between 1 and 80),
 button_type text not null check(button_type in ('link','whatsapp')),
 button_url text not null default '',
 whatsapp_phone text not null default '',
 whatsapp_message text not null default '',
 starts_at timestamptz,
 ends_at timestamptz,
 updated_at timestamptz not null default now(),
 check(starts_at is null or ends_at is null or ends_at>starts_at)
);
alter table public.web_popup_config enable row level security;
revoke all on public.web_popup_config from public,anon,authenticated;
grant select on public.web_popup_config to anon,authenticated;
grant select,insert,update,delete on public.web_popup_config to service_role;
create policy web_popup_public_read on public.web_popup_config for select to anon,authenticated using(id=1);
create table public.web_popup_publish_credentials (
 id integer primary key check(id=1),
 key_sha256 text not null check(key_sha256 ~ '^[0-9a-f]{64}$')
);
alter table public.web_popup_publish_credentials enable row level security;
revoke all on public.web_popup_publish_credentials from public,anon,authenticated;
grant select,insert,update,delete on public.web_popup_publish_credentials to service_role;
insert into public.web_popup_config (id,campaign_name,enabled,image_url,button_label,button_type,whatsapp_phone,whatsapp_message,ends_at)
values(1,'Dog Pilates & Dog Yoga',true,'/campanas/dog-pilates-2026/flyer.jpg','Inscríbete por WhatsApp','whatsapp','573052216538','¡Hola! Quiero inscribirme a Dog Pilates o Dog Yoga de Latido y Huella × AURA el 20 de diciembre. ¿Me comparten la información para reservar mi cupo?','2026-12-20T13:00:00-05:00');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('web-popup-images','web-popup-images',true,2097152,array['image/jpeg','image/png','image/webp']);


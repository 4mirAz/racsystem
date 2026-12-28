-- Seed awal ikut DATABASE.md Section 3, 4 dan 14.
-- Idempotent: boleh dijalankan semula tanpa cipta pendua dan tanpa tulis ganti perubahan Admin.
-- Tiada seed pengguna, tiada tempahan demo, tiada akaun demo.

insert into public.rooms (code, name, capacity, floor, location, facilities)
values
  ('BM-01', 'Bilik Mesyuarat 1', 6, 1, 'Level 1', array['Whiteboard', 'TV']),
  ('BM-02', 'Bilik Mesyuarat 2', 8, 1, 'Level 1', array['Whiteboard']),
  ('BM-03', 'Bilik Mesyuarat 3', 8, 2, 'Level 2', array['Whiteboard', 'TV']),
  ('BM-04', 'Bilik Mesyuarat 4', 10, 2, 'Level 2', array['Whiteboard', 'TV']),
  ('BM-05', 'Bilik Mesyuarat 5', 10, 2, 'Level 2', array['TV']),
  ('BM-06', 'Bilik Mesyuarat 6', 12, 3, 'Level 3', array['Whiteboard', 'TV', 'Video conferencing']),
  ('BM-07', 'Bilik Mesyuarat 7', 12, 3, 'Level 3', array['Whiteboard']),
  ('BM-08', 'Bilik Mesyuarat 8', 20, 3, 'Level 3', array['Whiteboard', 'TV', 'PA system']),
  ('BM-09', 'Bilik Mesyuarat 9', 30, 4, 'Level 4', array['TV', 'PA system', 'Video conferencing']),
  ('BM-10', 'Bilik Mesyuarat 10 / Dewan', 50, 4, 'Level 4', array['Stage', 'PA system', 'Ceiling projector'])
on conflict (code) do nothing;

insert into public.equipments (name, total_units, specs)
values
  ('Projector', 5, 'HDMI, 3500 lumen'),
  ('Laptop', 8, 'Windows 11, Microsoft Office'),
  ('Camera', 3, 'DSLR with tripod'),
  ('Green Screen', 2, '2m x 2.5m, with frame'),
  ('Lighting Kit', 4, 'Set of 3 LED lights')
on conflict (name) do nothing;

-- Gambar contoh (public/resources, lesen CC0 / domain awam, sumber dalam public/resources/SUMBER.md).
-- Hanya isi yang masih kosong supaya gambar yang Admin tetapkan tidak ditimpa.
update public.rooms r
set image_url = '/resources/rooms/' || lower(r.code) || '.jpg'
where r.image_url is null and r.code in ('BM-01','BM-02','BM-03','BM-04','BM-05','BM-06','BM-07','BM-08','BM-09','BM-10');

update public.equipments e
set image_url = v.url
from (values
  ('Projector', '/resources/equipment/projector.jpg'),
  ('Laptop', '/resources/equipment/laptop.jpg'),
  ('Camera', '/resources/equipment/kamera.jpg'),
  ('Green Screen', '/resources/equipment/green-screen.jpg'),
  ('Lighting Kit', '/resources/equipment/lampu.jpg')
) as v(name, url)
where e.name = v.name and e.image_url is null;

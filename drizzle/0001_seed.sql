-- Idempotent seed data for Perpustakaan Freedom (Freedom Institute)
-- Demo password for all seeded accounts: freedom123

INSERT OR IGNORE INTO users (id, nik_npm, full_name, email, password_hash, phone_number, institution, role, status, employee_code, max_loan_quota) VALUES
  ('usr-admin-001', 'LIB-001', 'Pustakawan Freedom', 'admin@freedom.or.id', '$2b$10$m.jfadmInMIFC/XN3Oj02O9tq4QMS5qqyV3UVEg8B/caAo8.3dYkK', '08111000222', 'Freedom Institute', 'LIBRARIAN', 'ACTIVE', 'LIB-001', 3),
  ('usr-mem-0019', 'MEM-0019', 'Ernst Wijaya', 'ernst@freedom.or.id', '$2b$10$m.jfadmInMIFC/XN3Oj02O9tq4QMS5qqyV3UVEg8B/caAo8.3dYkK', '081234567890', 'Universitas Indonesia', 'MEMBER', 'ACTIVE', NULL, 3),
  ('usr-mem-1001', 'MEMBER-1001', 'Budi Santoso', 'budi@ui.ac.id', '$2b$10$m.jfadmInMIFC/XN3Oj02O9tq4QMS5qqyV3UVEg8B/caAo8.3dYkK', '081298765432', 'Universitas Indonesia', 'MEMBER', 'ACTIVE', NULL, 3),
  ('usr-mem-1002', 'MEMBER-1002', 'Sari Kusuma', 'sari@ugm.ac.id', '$2b$10$m.jfadmInMIFC/XN3Oj02O9tq4QMS5qqyV3UVEg8B/caAo8.3dYkK', '081345678901', 'Universitas Gadjah Mada', 'MEMBER', 'ACTIVE', NULL, 3);

INSERT OR IGNORE INTO collections (id, title, author, publisher, publish_year, isbn, ddc_code, collection_type, synopsis, cover_image_url, is_reference_only) VALUES
  ('col-001', 'Ekonomi Politik Indonesia', 'Faisal Basri', 'Penerbit KPG', 2022, '978-602-03-8812-0', '330.9598', 'BOOK', 'Kajian komprehensif mengenai struktur pasar, kebijakan fiskal, dan dinamika ekonomi politik Indonesia pasca-reformasi.', '', 0),
  ('col-002', 'A Theory of Justice', 'John Rawls', 'Harvard University Press', 1999, '978-067-40-0078-0', '320.011', 'BOOK', 'Karya klasik filsafat politik modern yang merumuskan prinsip keadilan sebagai kewajaran (justice as fairness) dalam tatanan masyarakat demokratis.', '', 0),
  ('col-003', 'Kebebasan dan Konstitusi', 'F.A. Hayek', 'Freedom Institute Press', 2018, '978-602-81-1102-1', '320.51', 'BOOK', 'Edisi terjemahan The Constitution of Liberty yang menguraikan fondasi supremasi hukum, pembatasan kekuasaan, dan kebebasan individu.', '', 0),
  ('col-004', 'Freedom Review Vol. 14', 'Freedom Institute', 'Freedom Institute', 2024, '977-208-89-0014-0', '305.05', 'JOURNAL', 'Jurnal berkala penelitian sosial-politik dan kebijakan publik Indonesia. Tersedia sebagai koleksi referensi baca di tempat.', '', 1),
  ('col-005', 'Demokrasi dan Pasar Terbuka', 'Rizal Mallarangeng', 'Freedom Institute', 2021, '978-602-92-1209-4', '321.8', 'BOOK', 'Analisis hubungan antara institusi demokrasi konstitusional, keterbukaan ekonomi, dan kualitas tata kelola pemerintahan.', '', 0),
  ('col-006', 'The Wealth of Nations', 'Adam Smith', 'Modern Library', 2003, '978-067-97-8336-7', '330.15', 'BOOK', 'Teks fundamental ekonomi politik klasik tentang pembagian kerja, produktivitas pasar, dan peran institusi publik.', '', 0),
  ('col-007', 'The Road to Serfdom', 'F.A. Hayek', 'University of Chicago Press', 2007, '978-022-63-2055-7', '330.122', 'BOOK', 'Edisi definitif kritik terhadap perencanaan ekonomi terpusat dan pentingnya menjaga kebebasan sipil serta ekonomi.', '', 0),
  ('col-008', 'Tempo Edisi Khusus Kebijakan Fiskal', 'Tim Redaksi Tempo', 'Tempo Media', 2025, '977-012-64-2730-8', '336.05', 'MAGAZINE', 'Liputan mendalam arsitektur APBN, disiplin fiskal, dan pembiayaan riset nasional. Koleksi majalah baca di tempat.', '', 1);

INSERT OR IGNORE INTO book_copies (id, collection_id, barcode, rack_location, status) VALUES
  ('cpy-001-1', 'col-001', 'FI-330-001-A', 'Rak A2', 'AVAILABLE'),
  ('cpy-001-2', 'col-001', 'FI-330-001-B', 'Rak A2', 'AVAILABLE'),
  ('cpy-001-3', 'col-001', 'FI-330-001-C', 'Rak A2', 'BORROWED'),
  ('cpy-002-1', 'col-002', 'FI-320-002-A', 'Rak B1', 'BORROWED'),
  ('cpy-003-1', 'col-003', 'FI-320-003-A', 'Rak A4', 'AVAILABLE'),
  ('cpy-003-2', 'col-003', 'FI-320-003-B', 'Rak A4', 'AVAILABLE'),
  ('cpy-004-1', 'col-004', 'FI-305-004-A', 'Rak J1', 'AVAILABLE'),
  ('cpy-005-1', 'col-005', 'FI-321-005-A', 'Rak A1', 'AVAILABLE'),
  ('cpy-005-2', 'col-005', 'FI-321-005-B', 'Rak A1', 'AVAILABLE'),
  ('cpy-006-1', 'col-006', 'FI-330-006-A', 'Rak C3', 'MAINTENANCE'),
  ('cpy-007-1', 'col-007', 'FI-330-007-A', 'Rak A4', 'AVAILABLE'),
  ('cpy-008-1', 'col-008', 'FI-336-008-A', 'Rak M1', 'AVAILABLE');

INSERT OR IGNORE INTO borrow_records (id, member_id, librarian_id, book_copy_id, borrow_date, due_date, return_date, extension_count, status) VALUES
  ('brw-001', 'usr-mem-0019', 'usr-admin-001', 'cpy-002-1', '2026-12-03', '2026-12-10', NULL, 0, 'ACTIVE'),
  ('brw-002', 'usr-mem-0019', 'usr-admin-001', 'cpy-001-3', '2026-12-01', '2026-12-15', NULL, 1, 'ACTIVE');

INSERT OR IGNORE INTO reviews (id, collection_id, member_id, rating, review_text, status) VALUES
  ('rev-001', 'col-001', 'usr-mem-0019', 5, 'Referensi wajib untuk analisis kebijakan fiskal dan struktur pasar Indonesia.', 'PUBLISHED'),
  ('rev-002', 'col-002', 'usr-mem-1001', 5, 'Argumentasi kontrak sosial dan veil of ignorance dijelaskan sangat sistematis.', 'PUBLISHED'),
  ('rev-003', 'col-003', 'usr-mem-1002', 5, 'Terjemahan Bahasa Indonesia yang rapi dan mudah dipahami mahasiswa hukum tata negara.', 'PUBLISHED');

INSERT OR IGNORE INTO book_requests (id, member_id, reviewed_by, title, author, publisher, publish_year, isbn_estimate, academic_reason, status, admin_note) VALUES
  ('req-001', 'usr-mem-0019', 'usr-admin-001', 'Thinking, Fast and Slow', 'Daniel Kahneman', 'Farrar, Straus and Giroux', 2011, '978-0374275631', 'Dibutuhkan untuk riset ekonomi perilaku dan pengambilan keputusan kebijakan publik.', 'APPROVED', 'Disetujui dalam daftar pengadaan triwulan berjalan.'),
  ('req-002', 'usr-mem-1001', 'usr-admin-001', 'Why Nations Fail', 'Daron Acemoglu & James A. Robinson', 'Crown Business', 2012, '978-0307719218', 'Literatur kunci perbandingan institusi ekonomi inklusif dan ekstraktif.', 'APPROVED', 'Sedang diproses pengadaan dengan distributor resmi.'),
  ('req-003', 'usr-mem-1002', 'usr-admin-001', 'The Narrow Corridor', 'Daron Acemoglu & James A. Robinson', 'Penguin Press', 2019, '978-0735224384', 'Referensi lanjutan mengenai keseimbangan negara dan masyarakat sipil.', 'COMPLETED', 'Koleksi telah tiba dan sedang dikatalogisasi ke rak.');

INSERT OR IGNORE INTO discussion_rooms (id, room_code, room_name, max_capacity, is_active) VALUES
  ('room-a', 'RD-A', 'Ruang Diskusi A (Lantai 2)', 8, 1),
  ('room-b', 'RD-B', 'Ruang Diskusi B (Lantai 2)', 8, 1);

INSERT OR IGNORE INTO visitor_logs (id, user_id, guest_name, guest_institution, purpose, is_registered_member) VALUES
  ('vis-001', 'usr-mem-0019', 'Ernst Wijaya', 'Universitas Indonesia', 'Riset Literatur Ekonomi Politik', 1),
  ('vis-002', 'usr-mem-1001', 'Budi Santoso', 'Universitas Indonesia', 'Membaca di Tempat & Pinjam Buku', 1),
  ('vis-003', NULL, 'Nadia Putri', 'Peneliti Independen', 'Kunjungan OPAC & Referensi Jurnal', 0);

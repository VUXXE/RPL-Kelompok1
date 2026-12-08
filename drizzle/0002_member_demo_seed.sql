-- Additional demo records for Member Portal history and discussion room bookings

INSERT OR IGNORE INTO borrow_records (id, member_id, librarian_id, book_copy_id, borrow_date, due_date, return_date, extension_count, status) VALUES
  ('brw-hist-01', 'usr-mem-0019', 'usr-admin-001', 'cpy-007-1', '2026-11-02', '2026-11-09', '2026-11-09', 0, 'RETURNED'),
  ('brw-hist-02', 'usr-mem-0019', 'usr-admin-001', 'cpy-003-1', '2026-10-15', '2026-10-22', '2026-10-22', 0, 'RETURNED');

INSERT OR IGNORE INTO room_bookings (id, room_id, user_id, booking_date, start_time, end_time, participants_count, purpose, status) VALUES
  ('bkg-001', 'room-a', 'usr-mem-0019', date('now', '+7 hours'), '10:00', '12:00', 6, 'Riset Kebijakan Fiskal', 'SCHEDULED'),
  ('bkg-002', 'room-a', 'usr-mem-1001', date('now', '+7 hours'), '14:00', '16:00', 5, 'Bedah Buku Ekonomi Politik', 'SCHEDULED'),
  ('bkg-003', 'room-b', 'usr-mem-1002', date('now', '+7 hours'), '16:00', '18:00', 4, 'Kajian Literatur Demokrasi', 'SCHEDULED');

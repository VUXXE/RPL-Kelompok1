CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`old_value` text,
	`new_value` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `book_copies` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`barcode` text NOT NULL,
	`rack_location` text NOT NULL,
	`status` text DEFAULT 'AVAILABLE' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `book_copies_barcode_unique` ON `book_copies` (`barcode`);--> statement-breakpoint
CREATE INDEX `book_copies_collection_idx` ON `book_copies` (`collection_id`,`status`);--> statement-breakpoint
CREATE TABLE `book_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`reviewed_by` text,
	`title` text NOT NULL,
	`author` text NOT NULL,
	`publisher` text NOT NULL,
	`publish_year` integer NOT NULL,
	`isbn_estimate` text,
	`academic_reason` text NOT NULL,
	`status` text DEFAULT 'SUBMITTED' NOT NULL,
	`admin_note` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `book_requests_member_status_idx` ON `book_requests` (`member_id`,`status`);--> statement-breakpoint
CREATE TABLE `borrow_records` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`librarian_id` text NOT NULL,
	`book_copy_id` text NOT NULL,
	`borrow_date` text NOT NULL,
	`due_date` text NOT NULL,
	`return_date` text,
	`extension_count` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`librarian_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`book_copy_id`) REFERENCES `book_copies`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `borrow_records_member_status_idx` ON `borrow_records` (`member_id`,`status`);--> statement-breakpoint
CREATE INDEX `borrow_records_copy_status_idx` ON `borrow_records` (`book_copy_id`,`status`);--> statement-breakpoint
CREATE TABLE `collections` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`author` text NOT NULL,
	`publisher` text NOT NULL,
	`publish_year` integer NOT NULL,
	`isbn` text NOT NULL,
	`ddc_code` text NOT NULL,
	`collection_type` text DEFAULT 'BOOK' NOT NULL,
	`synopsis` text NOT NULL,
	`cover_image_url` text DEFAULT '' NOT NULL,
	`is_reference_only` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `collections_isbn_unique` ON `collections` (`isbn`);--> statement-breakpoint
CREATE INDEX `collections_search_idx` ON `collections` (`title`,`author`,`ddc_code`);--> statement-breakpoint
CREATE TABLE `discussion_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`room_code` text NOT NULL,
	`room_name` text NOT NULL,
	`max_capacity` integer DEFAULT 8 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `discussion_rooms_code_unique` ON `discussion_rooms` (`room_code`);--> statement-breakpoint
CREATE TABLE `fine_records` (
	`id` text PRIMARY KEY NOT NULL,
	`borrow_record_id` text NOT NULL,
	`verified_by` text,
	`days_overdue` integer NOT NULL,
	`fine_amount` integer NOT NULL,
	`payment_status` text DEFAULT 'UNPAID' NOT NULL,
	`paid_at` integer,
	FOREIGN KEY (`borrow_record_id`) REFERENCES `borrow_records`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`verified_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fine_records_borrow_unique` ON `fine_records` (`borrow_record_id`);--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`failed_count` integer DEFAULT 0 NOT NULL,
	`first_attempt_at` integer NOT NULL,
	`locked_until` integer
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`member_id` text NOT NULL,
	`rating` integer NOT NULL,
	`review_text` text NOT NULL,
	`status` text DEFAULT 'PUBLISHED' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`member_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `reviews_collection_status_idx` ON `reviews` (`collection_id`,`status`);--> statement-breakpoint
CREATE TABLE `room_bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`user_id` text NOT NULL,
	`booking_date` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`participants_count` integer NOT NULL,
	`purpose` text NOT NULL,
	`status` text DEFAULT 'SCHEDULED' NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `discussion_rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `room_bookings_room_date_idx` ON `room_bookings` (`room_id`,`booking_date`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`last_activity_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `stock_opname_items` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`book_copy_id` text NOT NULL,
	`scanned_by` text NOT NULL,
	`scanned_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`verification_status` text DEFAULT 'MATCHED' NOT NULL,
	`notes` text,
	FOREIGN KEY (`session_id`) REFERENCES `stock_opname_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`book_copy_id`) REFERENCES `book_copies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`scanned_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stock_opname_session_copy_unique` ON `stock_opname_items` (`session_id`,`book_copy_id`);--> statement-breakpoint
CREATE TABLE `stock_opname_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`conducted_by` text NOT NULL,
	`session_name` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text,
	`status` text DEFAULT 'OPEN' NOT NULL,
	`notes` text,
	FOREIGN KEY (`conducted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`nik_npm` text NOT NULL,
	`full_name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`phone_number` text NOT NULL,
	`institution` text NOT NULL,
	`role` text DEFAULT 'MEMBER' NOT NULL,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`employee_code` text,
	`max_loan_quota` integer DEFAULT 3 NOT NULL,
	`avatar_url` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_nik_npm_unique` ON `users` (`nik_npm`);--> statement-breakpoint
CREATE TABLE `visitor_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`guest_name` text NOT NULL,
	`guest_institution` text NOT NULL,
	`purpose` text NOT NULL,
	`visit_timestamp` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`is_registered_member` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `visitor_logs_ts_idx` ON `visitor_logs` (`visit_timestamp`);
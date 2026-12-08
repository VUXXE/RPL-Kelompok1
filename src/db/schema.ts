import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const USER_ROLES = ['MEMBER', 'LIBRARIAN'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

export const COLLECTION_TYPES = ['BOOK', 'JOURNAL', 'MAGAZINE'] as const
export type CollectionType = (typeof COLLECTION_TYPES)[number]

export const COPY_STATUSES = [
  'AVAILABLE',
  'BORROWED',
  'MAINTENANCE',
  'LOST',
] as const
export type CopyStatus = (typeof COPY_STATUSES)[number]

export const BORROW_STATUSES = ['ACTIVE', 'RETURNED', 'OVERDUE'] as const
export type BorrowStatus = (typeof BORROW_STATUSES)[number]

export const FINE_STATUSES = ['UNPAID', 'PAID'] as const
export type FineStatus = (typeof FINE_STATUSES)[number]

export const REQUEST_STATUSES = [
  'SUBMITTED',
  'REVIEWED',
  'APPROVED',
  'COMPLETED',
  'REJECTED',
] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

export const REVIEW_STATUSES = ['PUBLISHED', 'MODERATED'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const OPNAME_SESSION_STATUSES = ['OPEN', 'CLOSED'] as const
export type OpnameSessionStatus = (typeof OPNAME_SESSION_STATUSES)[number]

export const ITEM_STATUSES = ['MATCHED', 'MISSING'] as const
export type ItemStatus = (typeof ITEM_STATUSES)[number]

export const BOOKING_STATUSES = [
  'SCHEDULED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    nikNpm: text('nik_npm').notNull(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    phoneNumber: text('phone_number').notNull(),
    institution: text('institution').notNull(),
    role: text('role', { enum: USER_ROLES }).notNull().default('MEMBER'),
    status: text('status', { enum: USER_STATUSES }).notNull().default('ACTIVE'),
    employeeCode: text('employee_code'),
    maxLoanQuota: integer('max_loan_quota').notNull().default(3),
    avatarUrl: text('avatar_url'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    uniqueIndex('users_nik_npm_unique').on(table.nikNpm),
  ],
)

export const collections = sqliteTable(
  'collections',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    author: text('author').notNull(),
    publisher: text('publisher').notNull(),
    publishYear: integer('publish_year').notNull(),
    isbn: text('isbn').notNull(),
    ddcCode: text('ddc_code').notNull(),
    collectionType: text('collection_type', { enum: COLLECTION_TYPES })
      .notNull()
      .default('BOOK'),
    synopsis: text('synopsis').notNull(),
    coverImageUrl: text('cover_image_url').notNull().default(''),
    isReferenceOnly: integer('is_reference_only', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    uniqueIndex('collections_isbn_unique').on(table.isbn),
    index('collections_search_idx').on(table.title, table.author, table.ddcCode),
  ],
)

export const bookCopies = sqliteTable(
  'book_copies',
  {
    id: text('id').primaryKey(),
    collectionId: text('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    barcode: text('barcode').notNull(),
    rackLocation: text('rack_location').notNull(),
    status: text('status', { enum: COPY_STATUSES })
      .notNull()
      .default('AVAILABLE'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    uniqueIndex('book_copies_barcode_unique').on(table.barcode),
    index('book_copies_collection_idx').on(table.collectionId, table.status),
  ],
)

export const borrowRecords = sqliteTable(
  'borrow_records',
  {
    id: text('id').primaryKey(),
    memberId: text('member_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    librarianId: text('librarian_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    bookCopyId: text('book_copy_id')
      .notNull()
      .references(() => bookCopies.id, { onDelete: 'restrict' }),
    borrowDate: text('borrow_date').notNull(),
    dueDate: text('due_date').notNull(),
    returnDate: text('return_date'),
    extensionCount: integer('extension_count').notNull().default(0),
    status: text('status', { enum: BORROW_STATUSES })
      .notNull()
      .default('ACTIVE'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index('borrow_records_member_status_idx').on(table.memberId, table.status),
    index('borrow_records_copy_status_idx').on(table.bookCopyId, table.status),
  ],
)

export const fineRecords = sqliteTable(
  'fine_records',
  {
    id: text('id').primaryKey(),
    borrowRecordId: text('borrow_record_id')
      .notNull()
      .references(() => borrowRecords.id, { onDelete: 'cascade' }),
    verifiedBy: text('verified_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    daysOverdue: integer('days_overdue').notNull(),
    fineAmount: integer('fine_amount').notNull(),
    paymentStatus: text('payment_status', { enum: FINE_STATUSES })
      .notNull()
      .default('UNPAID'),
    paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    uniqueIndex('fine_records_borrow_unique').on(table.borrowRecordId),
  ],
)

export const bookRequests = sqliteTable(
  'book_requests',
  {
    id: text('id').primaryKey(),
    memberId: text('member_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reviewedBy: text('reviewed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    author: text('author').notNull(),
    publisher: text('publisher').notNull(),
    publishYear: integer('publish_year').notNull(),
    isbnEstimate: text('isbn_estimate'),
    academicReason: text('academic_reason').notNull(),
    status: text('status', { enum: REQUEST_STATUSES })
      .notNull()
      .default('SUBMITTED'),
    adminNote: text('admin_note'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index('book_requests_member_status_idx').on(table.memberId, table.status),
  ],
)

export const reviews = sqliteTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    collectionId: text('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    reviewText: text('review_text').notNull(),
    status: text('status', { enum: REVIEW_STATUSES })
      .notNull()
      .default('PUBLISHED'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index('reviews_collection_status_idx').on(table.collectionId, table.status),
  ],
)

export const stockOpnameSessions = sqliteTable('stock_opname_sessions', {
  id: text('id').primaryKey(),
  conductedBy: text('conducted_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  sessionName: text('session_name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  status: text('status', { enum: OPNAME_SESSION_STATUSES })
    .notNull()
    .default('OPEN'),
  notes: text('notes'),
})

export const stockOpnameItems = sqliteTable(
  'stock_opname_items',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => stockOpnameSessions.id, { onDelete: 'cascade' }),
    bookCopyId: text('book_copy_id')
      .notNull()
      .references(() => bookCopies.id, { onDelete: 'cascade' }),
    scannedBy: text('scanned_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    scannedAt: integer('scanned_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    verificationStatus: text('verification_status', { enum: ITEM_STATUSES })
      .notNull()
      .default('MATCHED'),
    notes: text('notes'),
  },
  (table) => [
    uniqueIndex('stock_opname_session_copy_unique').on(
      table.sessionId,
      table.bookCopyId,
    ),
  ],
)

export const visitorLogs = sqliteTable(
  'visitor_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    guestName: text('guest_name').notNull(),
    guestInstitution: text('guest_institution').notNull(),
    purpose: text('purpose').notNull(),
    visitTimestamp: integer('visit_timestamp', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    isRegisteredMember: integer('is_registered_member', { mode: 'boolean' })
      .notNull()
      .default(false),
  },
  (table) => [index('visitor_logs_ts_idx').on(table.visitTimestamp)],
)

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    oldValue: text('old_value'),
    newValue: text('new_value'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('audit_logs_entity_idx').on(table.entityType, table.entityId)],
)

export const discussionRooms = sqliteTable(
  'discussion_rooms',
  {
    id: text('id').primaryKey(),
    roomCode: text('room_code').notNull(),
    roomName: text('room_name').notNull(),
    maxCapacity: integer('max_capacity').notNull().default(8),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    uniqueIndex('discussion_rooms_code_unique').on(table.roomCode),
  ],
)

export const roomBookings = sqliteTable(
  'room_bookings',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => discussionRooms.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookingDate: text('booking_date').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    participantsCount: integer('participants_count').notNull(),
    purpose: text('purpose').notNull(),
    status: text('status', { enum: BOOKING_STATUSES })
      .notNull()
      .default('SCHEDULED'),
  },
  (table) => [
    index('room_bookings_room_date_idx').on(table.roomId, table.bookingDate),
  ],
)

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastActivityAt: integer('last_activity_at', { mode: 'timestamp_ms' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('sessions_user_idx').on(table.userId)],
)

export const loginAttempts = sqliteTable('login_attempts', {
  key: text('key').primaryKey(),
  failedCount: integer('failed_count').notNull().default(0),
  firstAttemptAt: integer('first_attempt_at', { mode: 'timestamp_ms' }).notNull(),
  lockedUntil: integer('locked_until', { mode: 'timestamp_ms' }),
})

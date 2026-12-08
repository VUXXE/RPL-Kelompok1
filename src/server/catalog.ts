import { and, desc, eq, inArray, like, ne, or } from 'drizzle-orm'
import { z } from 'zod'
import type {
  AppDatabase,
  CollectionType,
  CopyStatus,
} from '#/db/index'
import {
  bookCopies,
  bookRequests,
  collections,
  discussionRooms,
  reviews,
  users,
  visitorLogs,
} from '#/db/index'

export interface CatalogItemSummary {
  id: string
  title: string
  author: string
  publisher: string
  publishYear: number
  isbn: string
  ddcCode: string
  collectionType: CollectionType
  synopsis: string
  isReferenceOnly: boolean
  totalCopies: number
  availableCopies: number
  borrowedCopies: number
  maintenanceCopies: number
  lostCopies: number
  primaryRack: string
  availabilityLabel: string
  availabilityTone: 'success' | 'warning' | 'info' | 'danger'
  avgRating: number | null
  reviewCount: number
}

export interface ApprovedBookRequestSummary {
  id: string
  title: string
  author: string
  status: string
}

export interface CatalogResponse {
  items: CatalogItemSummary[]
  counts: {
    all: number
    BOOK: number
    JOURNAL: number
    MAGAZINE: number
    available: number
  }
  approvedRequests: ApprovedBookRequestSummary[]
  approvedRequestsCount: number
}

export interface CollectionDetailResponse {
  collection: CatalogItemSummary
  copies: Array<{
    id: string
    barcode: string
    rackLocation: string
    status: CopyStatus
  }>
  reviews: Array<{
    id: string
    rating: number
    reviewText: string
    memberName: string
    institution: string
    createdAt: number
  }>
  related: CatalogItemSummary[]
  approvedRequests: ApprovedBookRequestSummary[]
}

function buildAvailabilityMeta(
  isReferenceOnly: boolean,
  available: number,
  borrowed: number,
  maintenance: number,
): { label: string; tone: 'success' | 'warning' | 'info' | 'danger' } {
  if (isReferenceOnly && available > 0) {
    return { label: 'Baca di Tempat', tone: 'info' }
  }
  if (available > 0) {
    return { label: 'Tersedia di Rak', tone: 'success' }
  }
  if (borrowed > 0) {
    return { label: `Dipinjam (${borrowed})`, tone: 'warning' }
  }
  if (maintenance > 0) {
    return { label: 'Perbaikan', tone: 'danger' }
  }
  return { label: 'Tidak Tersedia', tone: 'danger' }
}

function summarizeCollection(
  col: typeof collections.$inferSelect,
  copies: Array<typeof bookCopies.$inferSelect>,
  revStats: { sum: number; count: number } | undefined,
): CatalogItemSummary {
  const availableCopies = copies.filter((c) => c.status === 'AVAILABLE').length
  const borrowedCopies = copies.filter((c) => c.status === 'BORROWED').length
  const maintenanceCopies = copies.filter(
    (c) => c.status === 'MAINTENANCE',
  ).length
  const lostCopies = copies.filter((c) => c.status === 'LOST').length
  const primaryRack = copies[0]?.rackLocation ?? 'Rak Utama'
  const availMeta = buildAvailabilityMeta(
    col.isReferenceOnly,
    availableCopies,
    borrowedCopies,
    maintenanceCopies,
  )

  return {
    id: col.id,
    title: col.title,
    author: col.author,
    publisher: col.publisher,
    publishYear: col.publishYear,
    isbn: col.isbn,
    ddcCode: col.ddcCode,
    collectionType: col.collectionType,
    synopsis: col.synopsis,
    isReferenceOnly: col.isReferenceOnly,
    totalCopies: copies.length,
    availableCopies,
    borrowedCopies,
    maintenanceCopies,
    lostCopies,
    primaryRack,
    availabilityLabel: availMeta.label,
    availabilityTone: availMeta.tone,
    avgRating: revStats
      ? Math.round((revStats.sum / revStats.count) * 10) / 10
      : null,
    reviewCount: revStats?.count ?? 0,
  }
}

async function listApprovedRequests(
  db: AppDatabase,
): Promise<ApprovedBookRequestSummary[]> {
  return db
    .select({
      id: bookRequests.id,
      title: bookRequests.title,
      author: bookRequests.author,
      status: bookRequests.status,
    })
    .from(bookRequests)
    .where(inArray(bookRequests.status, ['APPROVED', 'COMPLETED']))
    .orderBy(desc(bookRequests.createdAt))
}

export async function listCatalog(
  db: AppDatabase,
  options: {
    query?: string
    type?: 'ALL' | CollectionType
    onlyAvailable?: boolean
  } = {},
): Promise<CatalogResponse> {
  const [allCollections, allCopies, allReviews, approvedRequests] =
    await Promise.all([
      db.select().from(collections).orderBy(collections.title),
      db.select().from(bookCopies),
      db.select().from(reviews).where(eq(reviews.status, 'PUBLISHED')),
      listApprovedRequests(db),
    ])

  const copyMap = new Map<string, Array<typeof bookCopies.$inferSelect>>()
  for (const copy of allCopies) {
    const list = copyMap.get(copy.collectionId) ?? []
    list.push(copy)
    copyMap.set(copy.collectionId, list)
  }

  const reviewMap = new Map<string, { sum: number; count: number }>()
  for (const rev of allReviews) {
    const prev = reviewMap.get(rev.collectionId) ?? { sum: 0, count: 0 }
    prev.sum += rev.rating
    prev.count += 1
    reviewMap.set(rev.collectionId, prev)
  }

  const q = options.query?.trim().toLowerCase() ?? ''

  const summarizedAll: CatalogItemSummary[] = allCollections
    .filter((col) => {
      if (!q) return true
      return (
        col.title.toLowerCase().includes(q) ||
        col.author.toLowerCase().includes(q) ||
        col.ddcCode.toLowerCase().includes(q) ||
        col.isbn.toLowerCase().includes(q) ||
        col.synopsis.toLowerCase().includes(q)
      )
    })
    .map((col) =>
      summarizeCollection(col, copyMap.get(col.id) ?? [], reviewMap.get(col.id)),
    )

  const counts = {
    all: summarizedAll.length,
    BOOK: summarizedAll.filter((i) => i.collectionType === 'BOOK').length,
    JOURNAL: summarizedAll.filter((i) => i.collectionType === 'JOURNAL').length,
    MAGAZINE: summarizedAll.filter((i) => i.collectionType === 'MAGAZINE')
      .length,
    available: summarizedAll.filter((i) => i.availableCopies > 0).length,
  }

  let filtered = summarizedAll
  if (options.type && options.type !== 'ALL') {
    filtered = filtered.filter((i) => i.collectionType === options.type)
  }
  if (options.onlyAvailable) {
    filtered = filtered.filter((i) => i.availableCopies > 0)
  }

  return {
    items: filtered,
    counts,
    approvedRequests,
    approvedRequestsCount: approvedRequests.length,
  }
}

export async function getCollectionDetail(
  db: AppDatabase,
  collectionId: string,
): Promise<CollectionDetailResponse | null> {
  const targetRows = await db
    .select()
    .from(collections)
    .where(eq(collections.id, collectionId))
    .limit(1)

  const target = targetRows.at(0)
  if (!target) return null

  const ddcPrefix = target.ddcCode.slice(0, 3)

  const [copies, reviewRows, relatedRows, approvedRequests] = await Promise.all([
    db
      .select()
      .from(bookCopies)
      .where(eq(bookCopies.collectionId, collectionId)),
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        reviewText: reviews.reviewText,
        createdAt: reviews.createdAt,
        memberName: users.fullName,
        institution: users.institution,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.memberId, users.id))
      .where(
        and(
          eq(reviews.collectionId, collectionId),
          eq(reviews.status, 'PUBLISHED'),
        ),
      )
      .orderBy(desc(reviews.createdAt)),
    db
      .select()
      .from(collections)
      .where(
        and(
          ne(collections.id, collectionId),
          or(
            like(collections.ddcCode, `${ddcPrefix}%`),
            eq(collections.author, target.author),
          ),
        ),
      )
      .orderBy(collections.title)
      .limit(3),
    listApprovedRequests(db),
  ])

  const relatedIds = relatedRows.map((r) => r.id)
  const relatedCopies =
    relatedIds.length > 0
      ? await db
          .select()
          .from(bookCopies)
          .where(inArray(bookCopies.collectionId, relatedIds))
      : []

  const relatedCopyMap = new Map<string, Array<typeof bookCopies.$inferSelect>>()
  for (const copy of relatedCopies) {
    const list = relatedCopyMap.get(copy.collectionId) ?? []
    list.push(copy)
    relatedCopyMap.set(copy.collectionId, list)
  }

  const revSum = reviewRows.reduce((acc, r) => acc + r.rating, 0)
  const collectionSummary = summarizeCollection(
    target,
    copies,
    reviewRows.length > 0 ? { sum: revSum, count: reviewRows.length } : undefined,
  )

  return {
    collection: collectionSummary,
    copies: copies.map((c) => ({
      id: c.id,
      barcode: c.barcode,
      rackLocation: c.rackLocation,
      status: c.status,
    })),
    reviews: reviewRows.map((r) => ({
      id: r.id,
      rating: r.rating,
      reviewText: r.reviewText,
      memberName: r.memberName,
      institution: r.institution,
      createdAt: r.createdAt.getTime(),
    })),
    related: relatedRows.map((r) =>
      summarizeCollection(r, relatedCopyMap.get(r.id) ?? [], undefined),
    ),
    approvedRequests,
  }
}

export async function getLandingSummary(db: AppDatabase) {
  const [catalog, rooms] = await Promise.all([
    listCatalog(db),
    db
      .select()
      .from(discussionRooms)
      .where(eq(discussionRooms.isActive, true)),
  ])

  return {
    featuredCollections: catalog.items.slice(0, 4),
    totalCollections: catalog.counts.all,
    availableCollections: catalog.counts.available,
    activeRoomsCount: rooms.length,
    approvedRequestsCount: catalog.approvedRequestsCount,
  }
}

export const visitorGuestbookSchema = z.object({
  memberCodeOrNik: z.string().trim().optional(),
  guestName: z.string().trim().min(2, 'Nama pengunjung minimal 2 karakter').max(150),
  guestInstitution: z
    .string()
    .trim()
    .min(2, 'Instansi atau asal wajib diisi')
    .max(150),
  purpose: z.string().trim().min(3, 'Keperluan kunjungan wajib diisi').max(255),
})

export async function recordVisitorGuestbook(
  db: AppDatabase,
  input: z.infer<typeof visitorGuestbookSchema>,
) {
  const parsed = visitorGuestbookSchema.parse(input)

  let matchedUserId: string | null = null
  if (parsed.memberCodeOrNik && parsed.memberCodeOrNik.length > 0) {
    const matched = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.nikNpm, parsed.memberCodeOrNik))
      .limit(1)
    matchedUserId = matched.at(0)?.id ?? null
  }

  const id = `vis-${crypto.randomUUID()}`
  await db.insert(visitorLogs).values({
    id,
    userId: matchedUserId,
    guestName: parsed.guestName,
    guestInstitution: parsed.guestInstitution,
    purpose: parsed.purpose,
    isRegisteredMember: Boolean(matchedUserId),
    visitTimestamp: new Date(),
  })

  return { id, isRegisteredMember: Boolean(matchedUserId) }
}

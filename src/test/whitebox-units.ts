// ID, jalur, dan V(G) mengikuti Test_Case_White_Box_Sirkulasi.docx.
export const units = {
  WB1: {
    title: 'Hak akses pustakawan',
    rule: 'FR-5',
    complexity: 3,
    functions: ['assertLibrarianSessionUser'],
  },
  WB2: {
    title: 'Peminjaman buku',
    rule: 'BR-1, BR-4, BR-5',
    complexity: 9,
    functions: ['processBorrowByAdmin'],
  },
  WB3: {
    title: 'Pengembalian dan denda',
    rule: 'BR-3, BR-4',
    complexity: 6,
    functions: ['processReturnByAdmin', 'verifyFinePaidByAdmin'],
  },
  WB4: {
    title: 'Perpanjangan mandiri',
    rule: 'BR-2, BR-4',
    complexity: 5,
    functions: ['extendMemberLoan'],
  },
  WB5: {
    title: 'Reservasi ruang diskusi',
    rule: 'BR-6',
    complexity: 7,
    functions: ['createBookingByAdmin', 'createMemberRoomBooking'],
  },
  WB6: {
    title: 'Stock opname',
    rule: 'FR-31, FR-32',
    complexity: 6,
    functions: ['scanOpnameCopyByAdmin', 'closeOpnameSessionByAdmin'],
  },
  WB7: {
    title: 'Ekspor CSV dan dasbor',
    rule: 'FR-33–35',
    complexity: 3,
    functions: ['escapeCsvCell', 'buildCsvExport', 'getAdminDashboard'],
  },
}

export type UnitId = keyof typeof units

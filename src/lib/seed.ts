import { getDemoStaticAttendanceCode, getISTDateISO } from "./attendance";
import { addDays, formatMonthLabel, todayISO } from "./date";
import { DEMO_JOIN_CODE } from "./join-utils";
import { DEFAULT_WHATSAPP_TEMPLATE, makeSeatId } from "./seat-utils";
import {
  AppState,
  AttendanceRecord,
  ExpenseRecord,
  JoinRequest,
  LibrarySettings,
  PaymentClaim,
  PaymentRecord,
  StaffMember,
  Student,
  WaitingEntry,
} from "./types";

const DEFAULT_BLOCK_ID = "block-hall-a";

export function createDefaultSettings(): LibrarySettings {
  return {
    libraryName: "Nalanda Self-Study Library",
    area: "Musallahpur Hat",
    city: "Patna",
    ownerName: "Rajesh Sharma",
    ownerPhone: "9835099887",
    upiId: "nalandalibrary@upi",
    whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
    joinCode: DEMO_JOIN_CODE,
    attendanceCode: getDemoStaticAttendanceCode(DEMO_JOIN_CODE),
    reportDay: 0, // Sunday
    kioskPin: "1234",
    blocks: [
      {
        id: DEFAULT_BLOCK_ID,
        name: "Hall A",
        seatPrefix: "",
        seatStart: 1,
        seatCount: 40,
        seatsPerRow: 10,
        disabledSeats: [],
        layout: [
          {
            id: "row-table-1",
            name: "Table 1",
            layoutType: "double",
            seatsPerSide: 10,
            seatStart: 1,
            sectionLabel: "AC",
          },
          {
            id: "row-table-2",
            name: "Table 2",
            layoutType: "double",
            seatsPerSide: 10,
            seatStart: 21,
          },
        ],
        seatSections: {},
      },
    ],
    shifts: [
      {
        id: "morning",
        name: "Morning",
        startTime: "06:00",
        endTime: "12:00",
        defaultFee: 600,
      },
      {
        id: "evening",
        name: "Evening",
        startTime: "12:00",
        endTime: "18:00",
        defaultFee: 600,
      },
      {
        id: "full_day",
        name: "Full Day",
        startTime: "06:00",
        endTime: "22:00",
        defaultFee: 1000,
      },
    ],
  };
}

function seedStudent(
  s: Omit<Student, "blockId" | "seatId" | "portalToken">
): Student {
  return {
    ...s,
    blockId: DEFAULT_BLOCK_ID,
    seatId: makeSeatId(DEFAULT_BLOCK_ID, s.seatNumber),
    portalToken: `demo-token-${s.id}`,
  };
}

function seedPayment(
  p: Omit<PaymentRecord, "blockId" | "seatId">
): PaymentRecord {
  return {
    ...p,
    blockId: DEFAULT_BLOCK_ID,
    seatId: makeSeatId(DEFAULT_BLOCK_ID, p.seatNumber),
  };
}

export function createSeedState(): AppState {
  const today = todayISO();

  const students: Student[] = [
    // Morning shift (8 students) — seats 1..5 shared with Evening
    seedStudent({
      id: "st-1",
      name: "Aman Kumar",
      phone: "9835011201",
      seatNumber: 1,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -120),
      feeDueDate: addDays(today, 14),
      examTarget: "BPSC",
      examName: "BPSC 71st Prelims",
      examDate: addDays(today, 24),
      dailyGoalMinutes: 360,
      gender: "male",
    }),
    seedStudent({
      id: "st-2",
      name: "Priya Kumari",
      phone: "9431022302",
      seatNumber: 2,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -95),
      feeDueDate: addDays(today, -3), // expired
      examTarget: "NEET",
      examName: "NEET UG 2027",
      examDate: addDays(today, 125),
      dailyGoalMinutes: 480,
      gender: "female",
    }),
    seedStudent({
      id: "st-3",
      name: "Rohit Ranjan",
      phone: "7903033403",
      seatNumber: 3,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -62),
      feeDueDate: addDays(today, 2), // expiring
      examTarget: "SSC",
      gender: "male",
      paidTowardsDue: 300,
    }),
    seedStudent({
      id: "st-4",
      name: "Sneha Jha",
      phone: "8789044504",
      seatNumber: 4,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -88),
      feeDueDate: addDays(today, 18),
      examTarget: "Banking",
      gender: "female",
    }),
    seedStudent({
      id: "st-5",
      name: "Vikash Yadav",
      phone: "9934055605",
      seatNumber: 5,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -45),
      feeDueDate: addDays(today, 6), // due this week
      examTarget: "SSC",
      gender: "male",
    }),
    seedStudent({
      id: "st-6",
      name: "Anjali Verma",
      phone: "7004066706",
      seatNumber: 6,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -150),
      feeDueDate: addDays(today, 22),
      examTarget: "BPSC",
      gender: "female",
    }),
    seedStudent({
      id: "st-7",
      name: "Saurabh Mishra",
      phone: "9122077807",
      seatNumber: 7,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -33),
      feeDueDate: addDays(today, 0), // expiring today
      examTarget: "JEE",
      gender: "male",
    }),
    seedStudent({
      id: "st-8",
      name: "Pooja Sinha",
      phone: "8809088908",
      seatNumber: 8,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -75),
      feeDueDate: addDays(today, 11),
      examTarget: "Banking",
      gender: "female",
    }),

    // Evening shift (8 students — seats 1..5 shared with Morning, 9..11 evening only)
    seedStudent({
      id: "st-9",
      name: "Deepak Raj",
      phone: "9570099109",
      seatNumber: 1,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -80),
      feeDueDate: addDays(today, 16),
      examTarget: "SSC",
    }),
    seedStudent({
      id: "st-10",
      name: "Neha Choudhary",
      phone: "9334100210",
      seatNumber: 2,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -64),
      feeDueDate: addDays(today, 1), // expiring
      examTarget: "UPSC",
    }),
    seedStudent({
      id: "st-11",
      name: "Manish Tiwari",
      phone: "8210111311",
      seatNumber: 3,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -50),
      feeDueDate: addDays(today, 19),
      examTarget: "SSC",
    }),
    seedStudent({
      id: "st-12",
      name: "Ritu Sharma",
      phone: "9708122412",
      seatNumber: 4,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -40),
      feeDueDate: addDays(today, -5), // expired
      examTarget: "NEET",
    }),
    seedStudent({
      id: "st-13",
      name: "Arjun Singh",
      phone: "7488133513",
      seatNumber: 5,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -100),
      feeDueDate: addDays(today, 25),
      examTarget: "Banking",
    }),
    seedStudent({
      id: "st-14",
      name: "Kavita Kumari",
      phone: "9801144614",
      seatNumber: 9,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -52),
      feeDueDate: addDays(today, 5), // due this week
      examTarget: "BPSC",
    }),
    seedStudent({
      id: "st-15",
      name: "Pankaj Mandal",
      phone: "8544155715",
      seatNumber: 10,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -29),
      feeDueDate: addDays(today, 12),
      examTarget: "SSC",
    }),
    seedStudent({
      id: "st-16",
      name: "Shweta Pandey",
      phone: "9471166816",
      seatNumber: 11,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -110),
      feeDueDate: addDays(today, 20),
      examTarget: "NEET",
    }),

    // Full Day shift (12 students)
    seedStudent({
      id: "st-17",
      name: "Aditya Narayan",
      phone: "9939177917",
      seatNumber: 13,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -180),
      feeDueDate: addDays(today, 15),
      examTarget: "UPSC",
    }),
    seedStudent({
      id: "st-18",
      name: "Nidhi Bharti",
      phone: "7979188018",
      seatNumber: 14,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -140),
      feeDueDate: addDays(today, -1), // expired
      examTarget: "BPSC",
      notes: "Corner seat preferred",
    }),
    seedStudent({
      id: "st-19",
      name: "Harsh Vardhan",
      phone: "8877199119",
      seatNumber: 15,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -90),
      feeDueDate: addDays(today, 3), // expiring
      examTarget: "BPSC",
    }),
    seedStudent({
      id: "st-20",
      name: "Komal Gupta",
      phone: "9113200220",
      seatNumber: 16,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -60),
      feeDueDate: addDays(today, 21),
      examTarget: "NEET",
    }),
    seedStudent({
      id: "st-21",
      name: "Rakesh Kumar",
      phone: "7654211321",
      seatNumber: 17,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -112),
      feeDueDate: addDays(today, 4), // due this week
      examTarget: "SSC",
    }),
    seedStudent({
      id: "st-22",
      name: "Swati Raj",
      phone: "9608222422",
      seatNumber: 18,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -70),
      feeDueDate: addDays(today, 24),
      examTarget: "UPSC",
    }),
    seedStudent({
      id: "st-23",
      name: "Gaurav Prakash",
      phone: "8986233523",
      seatNumber: 19,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -55),
      feeDueDate: addDays(today, 10),
      examTarget: "Banking",
    }),
    seedStudent({
      id: "st-24",
      name: "Meenakshi Das",
      phone: "9430244624",
      seatNumber: 20,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -135),
      feeDueDate: addDays(today, 17),
      examTarget: "BPSC",
    }),
    seedStudent({
      id: "st-25",
      name: "Abhishek Anand",
      phone: "7762255725",
      seatNumber: 21,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -42),
      feeDueDate: addDays(today, 7), // due this week
      examTarget: "JEE",
    }),
    seedStudent({
      id: "st-26",
      name: "Pallavi Jha",
      phone: "9304266826",
      seatNumber: 22,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -84),
      feeDueDate: addDays(today, 13),
      examTarget: "NEET",
    }),
    seedStudent({
      id: "st-27",
      name: "Nitesh Kumar",
      phone: "8083277927",
      seatNumber: 25,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -65),
      feeDueDate: addDays(today, 26),
      examTarget: "SSC",
    }),
    seedStudent({
      id: "st-28",
      name: "Divya Kriti",
      phone: "9955288028",
      seatNumber: 26,
      shift: "full_day",
      monthlyFee: 1000,
      joinDate: addDays(today, -160),
      feeDueDate: addDays(today, 9),
      examTarget: "BPSC",
    }),
  ];

  const monthLabel = formatMonthLabel(today);
  const year = today.slice(0, 4);
  const payments: PaymentRecord[] = [
    seedPayment({
      id: "pay-1",
      receiptNo: `SS-${year}-001`,
      studentId: "st-1",
      studentName: "Aman Kumar",
      seatNumber: 1,
      shift: "morning",
      amount: 600,
      paidDate: addDays(today, -4),
      monthLabel,
      method: "UPI",
      dueDateSnapshot: addDays(today, -16),
    }),
    seedPayment({
      id: "pay-2",
      receiptNo: `SS-${year}-002`,
      studentId: "st-4",
      studentName: "Sneha Jha",
      seatNumber: 4,
      shift: "morning",
      amount: 600,
      paidDate: addDays(today, -2),
      monthLabel,
      method: "UPI",
      dueDateSnapshot: addDays(today, -12),
    }),
    seedPayment({
      id: "pay-3",
      receiptNo: `SS-${year}-003`,
      studentId: "st-17",
      studentName: "Aditya Narayan",
      seatNumber: 13,
      shift: "full_day",
      amount: 1000,
      paidDate: addDays(today, -3),
      monthLabel,
      method: "Cash",
      dueDateSnapshot: addDays(today, -15),
    }),
    seedPayment({
      id: "pay-4",
      receiptNo: `SS-${year}-004`,
      studentId: "st-20",
      studentName: "Komal Gupta",
      seatNumber: 16,
      shift: "full_day",
      amount: 1000,
      paidDate: addDays(today, -1),
      monthLabel,
      method: "UPI",
      dueDateSnapshot: addDays(today, -9),
    }),
    seedPayment({
      id: "pay-5",
      receiptNo: `SS-${year}-005`,
      studentId: "st-22",
      studentName: "Swati Raj",
      seatNumber: 18,
      shift: "full_day",
      amount: 1000,
      paidDate: today,
      monthLabel,
      method: "UPI",
      dueDateSnapshot: addDays(today, -6),
    }),
    seedPayment({
      id: "pay-6",
      receiptNo: `SS-${year}-006`,
      studentId: "st-13",
      studentName: "Arjun Singh",
      seatNumber: 5,
      shift: "evening",
      amount: 600,
      paidDate: addDays(today, -5),
      monthLabel,
      method: "Cash",
      dueDateSnapshot: addDays(today, -5),
    }),
    seedPayment({
      id: "pay-7",
      receiptNo: `SS-${year}-007`,
      studentId: "st-27",
      studentName: "Nitesh Kumar",
      seatNumber: 25,
      shift: "full_day",
      amount: 1000,
      paidDate: addDays(today, -2),
      monthLabel,
      method: "UPI",
      dueDateSnapshot: addDays(today, -4),
    }),
    seedPayment({
      id: "pay-8",
      receiptNo: `SS-${year}-008`,
      studentId: "st-3",
      studentName: "Rohit Ranjan",
      seatNumber: 3,
      shift: "morning",
      amount: 300,
      paidDate: addDays(today, -1),
      monthLabel,
      method: "Cash",
      dueDateSnapshot: addDays(today, 2),
      isPartial: true,
      note: "Part payment (₹300 balance due)",
    }),
  ];

  const paymentClaims: PaymentClaim[] = [
    {
      id: "claim-1",
      studentId: "st-2",
      studentName: "Priya Kumari",
      seatLabel: "2 · Table 1",
      shift: "morning",
      amount: 600,
      utrRef: "436512349876",
      note: "Paid via PhonePe",
      status: "pending",
      createdAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    },
  ];

  const waitingList: WaitingEntry[] = [
    {
      id: "wl-1",
      name: "Prashant Kumar",
      phone: "9852012341",
      preferredShift: "full_day",
      examTarget: "BPSC",
      requestedDate: addDays(today, -5),
      budgetFee: 1000,
      notes: "Boring Road se shift ho rahe hain",
    },
    {
      id: "wl-2",
      name: "Muskan Kumari",
      phone: "7903456782",
      preferredShift: "morning",
      examTarget: "NEET",
      requestedDate: addDays(today, -4),
      budgetFee: 600,
    },
    {
      id: "wl-3",
      name: "Vivek Ranjan",
      phone: "8709123453",
      preferredShift: "evening",
      examTarget: "SSC",
      requestedDate: addDays(today, -2),
      budgetFee: 600,
      notes: "College ke baad 12 PM shift",
    },
    {
      id: "wl-4",
      name: "Soniya Verma",
      phone: "9431876544",
      preferredShift: "full_day",
      examTarget: "UPSC",
      requestedDate: addDays(today, -1),
      budgetFee: 1000,
    },
    {
      id: "wl-5",
      name: "Rahul Dev",
      phone: "9162345675",
      preferredShift: "morning",
      examTarget: "Banking",
      requestedDate: today,
      budgetFee: 600,
    },
  ];

  const leftStudents: Student[] = [
    seedStudent({
      id: "st-left-1",
      name: "Kunal Kashyap",
      phone: "9102123401",
      seatNumber: 23,
      shift: "morning",
      monthlyFee: 600,
      joinDate: addDays(today, -110),
      feeDueDate: addDays(today, -6),
      leftDate: addDays(today, -3),
      examTarget: "SSC",
      notes: "Exam complete, home town gaye",
    }),
    seedStudent({
      id: "st-left-2",
      name: "Riya Verma",
      phone: "7903987612",
      seatNumber: 24,
      shift: "evening",
      monthlyFee: 600,
      joinDate: addDays(today, -75),
      feeDueDate: addDays(today, -2),
      leftDate: addDays(today, -1),
      examTarget: "Banking",
    }),
  ];

  const now = Date.now();
  const joinRequests: JoinRequest[] = [
    {
      id: "jr-1",
      name: "Aarti Kumari",
      phone: "9334512301",
      preferredShift: "evening",
      examTarget: "BPSC",
      gender: "female",
      preferredJoinDate: today,
      notes: "AC row preferred if available",
      status: "pending",
      createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
    },
    {
      id: "jr-2",
      name: "Ravi Shankar",
      phone: "8709623402",
      preferredShift: "morning",
      examTarget: "SSC",
      gender: "male",
      preferredJoinDate: addDays(today, 1),
      status: "pending",
      createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "jr-3",
      name: "Tanya Roy",
      phone: "7903734503",
      preferredShift: "full_day",
      examTarget: "NEET",
      gender: "female",
      preferredJoinDate: addDays(today, 2),
      notes: "Quiet corner seat chahiye",
      status: "pending",
      createdAt: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const todayIST = getISTDateISO();
  const makeISTTime = (dateISO: string, hour: number, minute: number) =>
    new Date(`${dateISO}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:30`).toISOString();

  const attendance: AttendanceRecord[] = [];
  const streakProfiles: { id: string; days: number[]; startH: number; endH: number; insideToday?: boolean }[] = [
    { id: "st-1", days: [0, 1, 2, 3, 4, 5, 6], startH: 6, endH: 12, insideToday: true },
    { id: "st-2", days: [0, 1, 2, 4, 5], startH: 6, endH: 11, insideToday: false },
    { id: "st-3", days: [0, 1, 2, 3, 4], startH: 7, endH: 12, insideToday: true },
    { id: "st-4", days: [1, 2, 3, 5, 6], startH: 6, endH: 12, insideToday: false },
    { id: "st-5", days: [0, 1, 2, 3], startH: 6, endH: 11, insideToday: true },
    { id: "st-6", days: [0, 1, 2, 3, 4, 5], startH: 6, endH: 12, insideToday: false },
    { id: "st-9", days: [0, 1, 2, 3, 4, 5, 6], startH: 12, endH: 18, insideToday: true },
    { id: "st-10", days: [1, 2, 3, 4], startH: 13, endH: 18, insideToday: false },
    { id: "st-14", days: [0, 2, 3, 5], startH: 12, endH: 17, insideToday: false },
    { id: "st-17", days: [0, 1, 2, 3, 4, 5, 6], startH: 7, endH: 19, insideToday: true },
    { id: "st-18", days: [0, 1, 2, 3, 4], startH: 8, endH: 18, insideToday: false },
    { id: "st-19", days: [0, 1, 2, 3, 4, 5], startH: 7, endH: 17, insideToday: true },
    { id: "st-20", days: [0, 1, 2, 4, 5, 6], startH: 8, endH: 18, insideToday: false },
    { id: "st-21", days: [1, 2, 3, 4, 5], startH: 7, endH: 16, insideToday: false },
  ];

  let attCounter = 1;
  for (const prof of streakProfiles) {
    for (const dayAgo of prof.days) {
      const dateStr = addDays(todayIST, -dayAgo);
      const isLiveToday = dayAgo === 0 && prof.insideToday;
      const isSampleFlagged = prof.id === "st-14" && dayAgo === 0;
      attendance.push({
        id: `att-${attCounter++}`,
        studentId: prof.id,
        attendanceDate: dateStr,
        checkIn: makeISTTime(dateStr, prof.startH, (attCounter * 7) % 25),
        checkOut: isLiveToday ? null : makeISTTime(dateStr, prof.endH, (attCounter * 11) % 30),
        source: attCounter % 5 === 0 ? "manual" : "qr",
        flagged: isSampleFlagged,
        flagReason: isSampleFlagged ? "Outside shift (12:00–18:00)" : null,
      });
    }
  }

  const staff: StaffMember[] = [
    {
      id: "staff-1",
      email: "anjali.verma@example.com",
      name: "Anjali Verma",
      permissions: {
        admission: true,
        fees: true,
        attendance: true,
        reports: false,
      },
      status: "active",
      createdAt: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString(),
      acceptedAt: new Date(now - 19 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "staff-2",
      email: "deepak.kumar@example.com",
      name: "Deepak Kumar",
      permissions: {
        admission: false,
        fees: false,
        attendance: true,
        reports: false,
      },
      status: "active",
      createdAt: new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString(),
      acceptedAt: new Date(now - 6 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  // Attach light audit collector names to seeded payments
  const auditedPayments = payments.map((p, idx) => ({
    ...p,
    collectedByName: idx % 3 === 1 ? "Anjali Verma" : "Rajesh Sharma",
  }));

  const expenses: ExpenseRecord[] = [
    {
      id: "exp-1",
      category: "rent",
      amount: 12000,
      expenseDate: `${today.slice(0, 7)}-01`,
      note: "Hall A monthly rent",
      createdByName: "Rajesh Sharma",
    },
    {
      id: "exp-2",
      category: "electricity",
      amount: 2450,
      expenseDate: addDays(today, -6),
      note: "AC + inverter electricity bill",
      createdByName: "Rajesh Sharma",
    },
    {
      id: "exp-3",
      category: "staff_salary",
      amount: 5000,
      expenseDate: addDays(today, -3),
      note: "Caretaker salary",
      createdByName: "Rajesh Sharma",
    },
    {
      id: "exp-4",
      category: "internet",
      amount: 799,
      expenseDate: addDays(today, -5),
      note: "Broadband WiFi recharge",
      createdByName: "Rajesh Sharma",
    },
    {
      id: "exp-5",
      category: "other",
      amount: 450,
      expenseDate: addDays(today, -1),
      note: "RO water & cleaning",
      createdByName: "Rajesh Sharma",
    },
  ];

  return {
    settings: createDefaultSettings(),
    students,
    leftStudents,
    payments: auditedPayments,
    paymentClaims,
    waitingList,
    joinRequests,
    attendance,
    staff,
    expenses,
  };
}

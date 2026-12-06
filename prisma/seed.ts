import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { calculateGradeInfo } from "../src/lib/gpa";

function createSamplePdfBuffer(title: string, subtitle: string, bodyLine: string): Buffer {
  const safe = (s: string) => s.replace(/[()\\]/g, "");
  const streamContent = `BT
/F1 18 Tf
50 740 Td
(${safe(title)}) Tj
/F1 12 Tf
0 -28 Td
(${safe(subtitle)}) Tj
0 -28 Td
(${safe(bodyLine)}) Tj
0 -24 Td
(CHI Institute - Computer Science Department (Academic Year 2026/2027)) Tj
ET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function ensureUploadDirs() {
  const dirs = [
    path.join(process.cwd(), "public", "uploads", "lectures"),
    path.join(process.cwd(), "public", "uploads", "sheets"),
    path.join(process.cwd(), "public", "uploads", "submissions"),
    path.join(process.cwd(), "public", "uploads", "avatars"),
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

interface QuestionSeed {
  type: "MCQ" | "TRUE_FALSE";
  prompt: string;
  options: string[];
  correct: number;
  marks: number;
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DESTRUCTIVE_SEED !== "true") {
    throw new Error(
      "Refusing to run the destructive demo seed in production. " +
        "Set ALLOW_DESTRUCTIVE_SEED=true only if you intend to erase all portal data."
    );
  }

  console.log("Seeding CHI Institute Portal database...");
  ensureUploadDirs();

  // Idempotent clean reset in dependency order
  await prisma.examAttempt.deleteMany();
  await prisma.examQuestion.deleteMany();
  await prisma.exam.deleteMany();
  await prisma.sheetSubmission.deleteMany();
  await prisma.courseMaterial.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.courseAnnouncement.deleteMany();
  await prisma.scheduleSlot.deleteMany();
  await prisma.finalExamSchedule.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.semesterRegistrationLock.deleteMany();
  await prisma.course.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.doctorProfile.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();

  const defaultPassHash = await bcrypt.hash("Chi@2026", 10);

  // 1. Admin Account (1)
  const admin = await prisma.user.create({
    data: {
      academicId: "ADMIN01",
      email: "admin@chi.edu.eg",
      passwordHash: defaultPassHash,
      role: "ADMIN",
      name: "أ.د. طارق عبد المنعم (Dr. Tarek Abdel-Moneim)",
      phone: "+20 100 100 0001",
      bio: "System Administrator & Academic Registrar at CHI Institute.",
    },
  });

  // 2. Faculty / Doctor Accounts (5)
  const doctorsInput = [
    {
      academicId: "DOC-101",
      email: "hazem.mokhtar@chi.edu.eg",
      name: "د. حازم مختار (Dr. Hazem Mokhtar)",
      phone: "+20 100 200 1011",
      title: "Professor of Web & Low-Level Systems",
      officeRoom: "Faculty Wing - Room 204",
      bio: "Specializes in Web Programming, Assembly Language, and Compilers.",
    },
    {
      academicId: "DOC-102",
      email: "farouk.ibrahim@chi.edu.eg",
      name: "د. فاروق إبراهيم (Dr. Farouk Ibrahim)",
      phone: "+20 100 200 1022",
      title: "Associate Professor of Software Engineering",
      officeRoom: "Faculty Wing - Room 208",
      bio: "Specializes in Software Engineering, OOP, and Graduation Projects.",
    },
    {
      academicId: "DOC-103",
      email: "khaled.elsayed@chi.edu.eg",
      name: "د. خالد السيد (Dr. Khaled El-Sayed)",
      phone: "+20 100 200 1033",
      title: "Associate Professor of AI & Logic Programming",
      officeRoom: "Faculty Wing - Room 215",
      bio: "Specializes in AI, Machine Learning, Logical Programming, and Algorithms.",
    },
    {
      academicId: "DOC-104",
      email: "hossam.elsoufany@chi.edu.eg",
      name: "د. حسام السوفاني (Dr. Hossam El-Soufany)",
      phone: "+20 100 200 1044",
      title: "Professor of Databases & Data Science",
      officeRoom: "Faculty Wing - Room 302",
      bio: "Specializes in Database Systems, Data Science, and Cloud Computing.",
    },
    {
      academicId: "DOC-105",
      email: "ezz.farouk@chi.edu.eg",
      name: "د. عز الدين فاروق (Dr. Ezz El-Din Farouk)",
      phone: "+20 100 200 1055",
      title: "Associate Professor of Computer Networks & Security",
      officeRoom: "Faculty Wing - Room 310",
      bio: "Specializes in Computer Networks, Information Security, and Operating Systems.",
    },
  ];

  const doctors: Record<string, string> = {};
  for (const d of doctorsInput) {
    const user = await prisma.user.create({
      data: {
        academicId: d.academicId,
        email: d.email,
        passwordHash: defaultPassHash,
        role: "DOCTOR",
        name: d.name,
        phone: d.phone,
        bio: d.bio,
        doctorProfile: {
          create: {
            title: d.title,
            department: "Computer Science",
            officeRoom: d.officeRoom,
          },
        },
      },
    });
    doctors[d.academicId] = user.id;
  }

  // 3. Full 8-Semester Computer Science Curriculum (35 Courses)
  const curriculum = [
    // Year 1 - Sem 1
    { code: "CS101", name: "Introduction to Computer Science", creditHours: 3, academicYear: 1, semesterNumber: 1, doc: "DOC-101", lecFile: "CS101_Intro_Lectures.pdf", sheetFile: "CS101_Sheet_1.pdf" },
    { code: "MATH101", name: "Mathematics 0", creditHours: 3, academicYear: 1, semesterNumber: 1, doc: "DOC-103", lecFile: "MATH101_Lectures.pdf", sheetFile: "MATH101_Sheet_1.pdf" },
    { code: "PHY101", name: "Physics", creditHours: 3, academicYear: 1, semesterNumber: 1, doc: "DOC-105", lecFile: "PHY101_Lectures.pdf", sheetFile: "PHY101_Sheet_1.pdf" },
    { code: "ENG101", name: "English Language", creditHours: 3, academicYear: 1, semesterNumber: 1, doc: "DOC-102", lecFile: "ENG101_Lectures.pdf", sheetFile: "ENG101_Sheet_1.pdf" },
    { code: "IT101", name: "Information Technology Fundamentals", creditHours: 3, academicYear: 1, semesterNumber: 1, doc: "DOC-104", lecFile: "IT101_Lectures.pdf", sheetFile: "IT101_Sheet_1.pdf" },

    // Year 1 - Sem 2
    { code: "CS102", name: "Structured Programming in C++", creditHours: 3, academicYear: 1, semesterNumber: 2, doc: "DOC-101", lecFile: "CS102_Cpp_Lectures.pdf", sheetFile: "CS102_Sheet_1.pdf" },
    { code: "MATH102", name: "Mathematics 1", creditHours: 3, academicYear: 1, semesterNumber: 2, doc: "DOC-103", lecFile: "MATH102_Lectures.pdf", sheetFile: "MATH102_Sheet_1.pdf" },
    { code: "ETH102", name: "Computer Ethics", creditHours: 3, academicYear: 1, semesterNumber: 2, doc: "DOC-102", lecFile: "ETH102_Lectures.pdf", sheetFile: "ETH102_Sheet_1.pdf" },
    { code: "ELEC102", name: "Digital Electronics", creditHours: 3, academicYear: 1, semesterNumber: 2, doc: "DOC-105", lecFile: "ELEC102_Lectures.pdf", sheetFile: "ELEC102_Sheet_1.pdf" },

    // Year 2 - Sem 1
    { code: "CS201", name: "Object-Oriented Programming", creditHours: 3, academicYear: 2, semesterNumber: 1, doc: "DOC-102", lecFile: "CS201_OOP_Lectures.pdf", sheetFile: "CS201_Sheet_1.pdf" },
    { code: "CS202", name: "Logic Design", creditHours: 3, academicYear: 2, semesterNumber: 1, doc: "DOC-101", lecFile: "CS202_Logic_Lectures.pdf", sheetFile: "CS202_Sheet_1.pdf" },
    { code: "BUS201", name: "Business Administration", creditHours: 3, academicYear: 2, semesterNumber: 1, doc: "DOC-104", lecFile: "BUS201_Lectures.pdf", sheetFile: "BUS201_Sheet_1.pdf" },
    { code: "MATH201", name: "Discrete Mathematics", creditHours: 3, academicYear: 2, semesterNumber: 1, doc: "DOC-103", lecFile: "MATH201_Lectures.pdf", sheetFile: "MATH201_Sheet_1.pdf" },

    // Year 2 - Sem 2
    { code: "CS203", name: "Introduction to Database Systems", creditHours: 3, academicYear: 2, semesterNumber: 2, doc: "DOC-104", lecFile: "CS203_DB_Lectures.pdf", sheetFile: "CS203_Sheet_1.pdf" },
    { code: "STAT202", name: "Statistics & Probabilities", creditHours: 3, academicYear: 2, semesterNumber: 2, doc: "DOC-103", lecFile: "STAT202_Lectures.pdf", sheetFile: "STAT202_Sheet_1.pdf" },
    { code: "QA204", name: "Quality Control & Assurance", creditHours: 3, academicYear: 2, semesterNumber: 2, doc: "DOC-102", lecFile: "QA204_Lectures.pdf", sheetFile: "QA204_Sheet_1.pdf" },
    { code: "CS205", name: "Data Structures & Algorithms", creditHours: 3, academicYear: 2, semesterNumber: 2, doc: "DOC-103", lecFile: "CS205_DSA_Lectures.pdf", sheetFile: "CS205_Sheet_1.pdf" },

    // Year 3 - Sem 1 (Current Active Term for Basmala — Prototype Filenames Preserved)
    { code: "CS331", name: "Assembly Language", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-101", lecFile: "Assembly_Lectures.pdf", sheetFile: "Assembly_Sheet_1.pdf" },
    { code: "CS333", name: "Web Programming", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-101", lecFile: "Web_Dev_Ch1.pdf", sheetFile: "Web_Sheet_1.pdf" },
    { code: "CS334", name: "Software Engineering", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-102", lecFile: "SE_Notes.pdf", sheetFile: "SE_Sheet.pdf" },
    { code: "CS338", name: "Logical Programming", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-103", lecFile: "Logic_Prog.pdf", sheetFile: "Logic_Sheet.pdf" },
    { code: "CS381", name: "Advanced Database", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-104", lecFile: "Adv_DB_Lectures.pdf", sheetFile: "DB_Sheet_1.pdf" },
    { code: "CS337", name: "Computer Networks", creditHours: 3, academicYear: 3, semesterNumber: 1, doc: "DOC-105", lecFile: "Networks_Ch1.pdf", sheetFile: "Networks_Sheet.pdf" },

    // Year 3 - Sem 2
    { code: "CS341", name: "Operating Systems", creditHours: 3, academicYear: 3, semesterNumber: 2, doc: "DOC-105", lecFile: "OS_Lectures.pdf", sheetFile: "OS_Sheet_1.pdf" },
    { code: "CS342", name: "Computer Architecture", creditHours: 3, academicYear: 3, semesterNumber: 2, doc: "DOC-101", lecFile: "Arch_Lectures.pdf", sheetFile: "Arch_Sheet_1.pdf" },
    { code: "CS343", name: "Analysis & Design of Algorithms", creditHours: 3, academicYear: 3, semesterNumber: 2, doc: "DOC-103", lecFile: "Algo_Lectures.pdf", sheetFile: "Algo_Sheet_1.pdf" },
    { code: "CS344", name: "Human-Computer Interaction", creditHours: 3, academicYear: 3, semesterNumber: 2, doc: "DOC-102", lecFile: "HCI_Lectures.pdf", sheetFile: "HCI_Sheet_1.pdf" },

    // Year 4 - Sem 1
    { code: "CS401", name: "Artificial Intelligence", creditHours: 3, academicYear: 4, semesterNumber: 1, doc: "DOC-103", lecFile: "AI_Lectures.pdf", sheetFile: "AI_Sheet_1.pdf" },
    { code: "CS402", name: "Information & Network Security", creditHours: 3, academicYear: 4, semesterNumber: 1, doc: "DOC-105", lecFile: "Security_Lectures.pdf", sheetFile: "Security_Sheet_1.pdf" },
    { code: "CS403", name: "Cloud Computing & Distributed Systems", creditHours: 3, academicYear: 4, semesterNumber: 1, doc: "DOC-104", lecFile: "Cloud_Lectures.pdf", sheetFile: "Cloud_Sheet_1.pdf" },
    { code: "GRAD401", name: "Graduation Project I", creditHours: 3, academicYear: 4, semesterNumber: 1, doc: "DOC-102", lecFile: "Grad1_Guide.pdf", sheetFile: "Grad1_Proposal_Sheet.pdf" },

    // Year 4 - Sem 2
    { code: "CS404", name: "Machine Learning", creditHours: 3, academicYear: 4, semesterNumber: 2, doc: "DOC-103", lecFile: "ML_Lectures.pdf", sheetFile: "ML_Sheet_1.pdf" },
    { code: "CS405", name: "Compiler Design", creditHours: 3, academicYear: 4, semesterNumber: 2, doc: "DOC-101", lecFile: "Compiler_Lectures.pdf", sheetFile: "Compiler_Sheet_1.pdf" },
    { code: "CS406", name: "Mobile Application Development", creditHours: 3, academicYear: 4, semesterNumber: 2, doc: "DOC-102", lecFile: "Mobile_Lectures.pdf", sheetFile: "Mobile_Sheet_1.pdf" },
    { code: "GRAD402", name: "Graduation Project II", creditHours: 3, academicYear: 4, semesterNumber: 2, doc: "DOC-104", lecFile: "Grad2_Defense_Guide.pdf", sheetFile: "Grad2_Final_Sheet.pdf" },
  ];

  const courseMap: Record<
    string,
    { id: string; code: string; name: string; academicYear: number; semesterNumber: number; doctorId: string }
  > = {};

  for (const c of curriculum) {
    const created = await prisma.course.create({
      data: {
        code: c.code,
        name: c.name,
        description: `${c.name} — CHI Institute Computer Science Department (Year ${c.academicYear}, Semester ${c.semesterNumber}).`,
        creditHours: c.creditHours,
        academicYear: c.academicYear,
        semesterNumber: c.semesterNumber,
        doctorId: doctors[c.doc],
      },
    });
    courseMap[c.code] = created;
  }

  // 4. Physical Placeholder PDFs in /public/uploads/{lectures,sheets}
  const materialByCourse: Record<string, { lectureId: string; sheetId: string }> = {};
  for (const c of curriculum) {
    const course = courseMap[c.code];
    const docName = doctorsInput.find((d) => d.academicId === c.doc)?.name ?? "CHI Faculty";

    fs.writeFileSync(
      path.join(process.cwd(), "public", "uploads", "lectures", c.lecFile),
      createSamplePdfBuffer(
        `${c.code}: ${c.name}`,
        "Lecture 01 - Core Concepts & Course Syllabus",
        `Instructor: ${docName}`
      )
    );

    fs.writeFileSync(
      path.join(process.cwd(), "public", "uploads", "sheets", c.sheetFile),
      createSamplePdfBuffer(
        `${c.code}: ${c.name} - Sheet 1`,
        "Solve all exercises and upload your PDF solution via the CHI Portal.",
        "Total Marks: 20 | Academic Year 2026/2027"
      )
    );

    const lec = await prisma.courseMaterial.create({
      data: {
        courseId: course.id,
        type: "LECTURE",
        title: `Lecture 1: ${c.name}`,
        fileName: c.lecFile,
        fileUrl: `/uploads/lectures/${c.lecFile}`,
        fileSize: 1024,
        uploadedById: course.doctorId,
      },
    });

    const sheet = await prisma.courseMaterial.create({
      data: {
        courseId: course.id,
        type: "SHEET",
        title: `Sheet 1: ${c.name}`,
        fileName: c.sheetFile,
        fileUrl: `/uploads/sheets/${c.sheetFile}`,
        fileSize: 1024,
        uploadedById: course.doctorId,
      },
    });

    materialByCourse[c.code] = { lectureId: lec.id, sheetId: sheet.id };
  }

  // 5. Complete Weekly Timetables (Saturday - Thursday) for all 8 semesters
  const days = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
  const slots = [
    { start: "09:00 AM", end: "11:00 AM" },
    { start: "11:15 AM", end: "01:15 PM" },
    { start: "01:30 PM", end: "03:30 PM" },
  ];

  for (let y = 1; y <= 4; y++) {
    for (let s = 1; s <= 2; s++) {
      const termCourses = curriculum.filter((c) => c.academicYear === y && c.semesterNumber === s);
      for (let idx = 0; idx < termCourses.length; idx++) {
        const c = termCourses[idx];
        const course = courseMap[c.code];

        await prisma.scheduleSlot.create({
          data: {
            courseId: course.id,
            dayOfWeek: days[idx % days.length],
            startTime: slots[idx % slots.length].start,
            endTime: slots[idx % slots.length].end,
            sessionType: "LECTURE",
            room: idx % 2 === 0 ? "Lac 212" : "Hall 101",
            academicYear: y,
            semesterNumber: s,
          },
        });

        await prisma.scheduleSlot.create({
          data: {
            courseId: course.id,
            dayOfWeek: days[(idx + 3) % days.length],
            startTime: slots[(idx + 1) % slots.length].start,
            endTime: slots[(idx + 1) % slots.length].end,
            sessionType: "LAB",
            room: idx % 2 === 0 ? "Lab 112" : "Lab 211",
            academicYear: y,
            semesterNumber: s,
          },
        });
      }
    }
  }

  // 6. Official Final Exam Schedules for all 35 courses
  for (let i = 0; i < curriculum.length; i++) {
    const c = curriculum[i];
    await prisma.finalExamSchedule.create({
      data: {
        courseId: courseMap[c.code].id,
        examDate: new Date(2027, 0, 10 + (i % 16), 10, 0, 0),
        timeSlot: i % 2 === 0 ? "10:00 AM - 12:00 PM" : "12:30 PM - 02:30 PM",
        hall: `Hall ${101 + (i % 4)}`,
      },
    });
  }

  // 7. Strictly Scoped 8 Student Accounts (1 per semester Y1S1..Y4S2)
  const studentsInput = [
    { academicId: "2026010011", email: "youssef.y1s1@chi.edu.eg", name: "يوسف أحمد محمود", year: 1, sem: 1, batch: "2026", mode: "UNLOCKED_EMPTY" as const },
    { academicId: "2026010042", email: "mariam.y1s2@chi.edu.eg", name: "مريم خالد حسن", year: 1, sem: 2, batch: "2026", mode: "LOCKED_FULL" as const },
    { academicId: "2025020015", email: "omar.y2s1@chi.edu.eg", name: "عمر طارق إبراهيم", year: 2, sem: 1, batch: "2025", mode: "LOCKED_FULL" as const },
    { academicId: "2025020089", email: "noureldin.y2s2@chi.edu.eg", name: "نور الدين مصطفى", year: 2, sem: 2, batch: "2025", mode: "LOCKED_FULL" as const },
    { academicId: "2024030027", email: "basmala@example.com", name: "بسملة وائل علي", year: 3, sem: 1, batch: "2024", mode: "UNLOCKED_PARTIAL" as const },
    { academicId: "2024030064", email: "salma.y3s2@chi.edu.eg", name: "سلمى هشام عادل", year: 3, sem: 2, batch: "2024", mode: "LOCKED_FULL" as const },
    { academicId: "2023040008", email: "kareem.y4s1@chi.edu.eg", name: "كريم محمد عبد الله", year: 4, sem: 1, batch: "2023", mode: "LOCKED_FULL" as const },
    { academicId: "2023040053", email: "habiba.y4s2@chi.edu.eg", name: "حبيبة سامح فؤاد", year: 4, sem: 2, batch: "2023", mode: "LOCKED_FULL" as const },
  ];

  const studentByAcademicId: Record<string, string> = {};
  const summaryRows: Array<{
    Role: string;
    Name: string;
    AcademicID: string;
    Email: string;
    Semester: string;
    Password: string;
    LockStatus: string;
  }> = [];

  summaryRows.push({
    Role: "ADMIN",
    Name: admin.name,
    AcademicID: admin.academicId,
    Email: admin.email,
    Semester: "All",
    Password: "Chi@2026",
    LockStatus: "N/A",
  });

  for (const d of doctorsInput) {
    summaryRows.push({
      Role: "DOCTOR",
      Name: d.name,
      AcademicID: d.academicId,
      Email: d.email,
      Semester: "Assigned Courses",
      Password: "Chi@2026",
      LockStatus: "N/A",
    });
  }

  for (const s of studentsInput) {
    const user = await prisma.user.create({
      data: {
        academicId: s.academicId,
        email: s.email,
        passwordHash: defaultPassHash,
        role: "STUDENT",
        name: s.name,
        phone: `+20 111 ${s.academicId.slice(-7)}`,
        bio: `Computer Science Undergraduate — Year ${s.year}, Semester ${s.sem} (Batch ${s.batch}).`,
        studentProfile: {
          create: {
            academicYear: s.year,
            currentSemester: s.sem,
            department: "Computer Science",
            batch: s.batch,
          },
        },
      },
    });
    studentByAcademicId[s.academicId] = user.id;

    // Historical Grades for prior semesters (1 .. N-1)
    for (let py = 1; py <= s.year; py++) {
      for (let ps = 1; ps <= 2; ps++) {
        if (py === s.year && ps >= s.sem) continue;

        const priorCourses = curriculum.filter((c) => c.academicYear === py && c.semesterNumber === ps);
        await prisma.semesterRegistrationLock.create({
          data: {
            studentId: user.id,
            academicYear: py,
            semesterNumber: ps,
            isLocked: true,
            lockedAt: new Date(2025, ps === 1 ? 8 : 1, 15),
          },
        });

        for (let idx = 0; idx < priorCourses.length; idx++) {
          const c = priorCourses[idx];
          const sheetScore = 17 + ((idx + py) % 4);
          const midtermScore = 16 + ((idx + ps) % 5);
          const finalExamScore = 47 + ((idx * 3 + py + ps) % 13);
          const totalScore = sheetScore + midtermScore + finalExamScore;
          const { letter, passed } = calculateGradeInfo(totalScore);

          await prisma.enrollment.create({
            data: {
              studentId: user.id,
              courseId: courseMap[c.code].id,
              academicYear: py,
              semesterNumber: ps,
              status: passed ? "COMPLETED" : "FAILED",
              sheetScore,
              midtermScore,
              finalExamScore,
              totalScore,
              letterGrade: letter,
            },
          });
        }
      }
    }

    // Current Semester Registration Lock & Active Enrollments
    const currentCourses = curriculum.filter((c) => c.academicYear === s.year && c.semesterNumber === s.sem);
    const isLocked = s.mode === "LOCKED_FULL";

    await prisma.semesterRegistrationLock.create({
      data: {
        studentId: user.id,
        academicYear: s.year,
        semesterNumber: s.sem,
        isLocked,
        lockedAt: isLocked ? new Date() : null,
      },
    });

    const coursesToEnroll =
      s.mode === "LOCKED_FULL"
        ? currentCourses
        : s.mode === "UNLOCKED_PARTIAL"
        ? currentCourses.filter((c) => c.code === "CS333" || c.code === "CS381")
        : [];

    for (let idx = 0; idx < coursesToEnroll.length; idx++) {
      const c = coursesToEnroll[idx];
      const courseId = courseMap[c.code].id;

      await prisma.enrollment.create({
        data: {
          studentId: user.id,
          courseId,
          academicYear: s.year,
          semesterNumber: s.sem,
          status: "ENROLLED",
          sheetScore: idx === 0 ? 18.5 : null,
        },
      });

      // Seed sheet submissions + physical submission PDF
      const subFileName = `${s.academicId}_${c.code}_Solution.pdf`;
      fs.writeFileSync(
        path.join(process.cwd(), "public", "uploads", "submissions", subFileName),
        createSamplePdfBuffer(
          `${c.code} Sheet 1 Solution`,
          `Submitted by ${s.name} (${s.academicId})`,
          "Complete answers attached."
        )
      );

      await prisma.sheetSubmission.create({
        data: {
          materialId: materialByCourse[c.code].sheetId,
          courseId,
          studentId: user.id,
          fileName: subFileName,
          fileUrl: `/uploads/submissions/${subFileName}`,
          fileSize: 980,
          notes: "Completed Sheet 1 exercises.",
          status: idx === 0 ? "GRADED" : "SUBMITTED",
          grade: idx === 0 ? 18.5 : null,
          maxGrade: 20,
          feedback: idx === 0 ? "Excellent work and clean explanations." : null,
          gradedAt: idx === 0 ? new Date() : null,
          gradedById: idx === 0 ? courseMap[c.code].doctorId : null,
        },
      });

      // Seed Attendance records (95% Present / 2 Absences style for Basmala)
      const sessions = s.academicId === "2024030027" ? 10 : 4;
      for (let d = 0; d < sessions; d++) {
        const isAbsent = s.academicId === "2024030027" ? idx === 0 && d === 8 : d === 3 && idx === 1;
        await prisma.attendanceRecord.create({
          data: {
            courseId,
            studentId: user.id,
            date: new Date(2026, 9, 3 + d * 7),
            status: isAbsent ? "ABSENT" : "PRESENT",
            recordedById: courseMap[c.code].doctorId,
          },
        });
      }
    }

    summaryRows.push({
      Role: "STUDENT",
      Name: s.name,
      AcademicID: s.academicId,
      Email: s.email,
      Semester: `Y${s.year} S${s.sem}`,
      Password: "Chi@2026",
      LockStatus:
        s.mode === "LOCKED_FULL"
          ? "LOCKED (Enrolled)"
          : s.mode === "UNLOCKED_PARTIAL"
          ? "UNLOCKED (2/6 Selected)"
          : "UNLOCKED (0 Selected)",
    });
  }

  // 8. Course Announcements
  for (const code of ["CS333", "CS381", "CS331", "CS201", "CS401", "CS101"]) {
    const course = courseMap[code];
    await prisma.courseAnnouncement.create({
      data: {
        courseId: course.id,
        authorId: course.doctorId,
        title: `${code} — Welcome & First Week Materials`,
        content: `Lecture 1 slides and Sheet 1 PDF are now live. Check Online Exams for upcoming assessments.`,
      },
    });
  }

  // 9. Rich Automated Exams & Question Banks (6 Exams, 8-10 Questions Each)
  const now = Date.now();
  const oneHourAgo = new Date(now - 60 * 60 * 1000);
  const sevenDaysLater = new Date(now + 7 * 24 * 60 * 60 * 1000);
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000);
  const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000);

  const examBanks: Array<{
    code: string;
    title: string;
    description: string;
    durationMinutes: number;
    startAt: Date;
    deadlineAt: Date;
    countsTowardGrade: string;
    isPast: boolean;
    questions: QuestionSeed[];
  }> = [
    // 4 Active Exams
    {
      code: "CS333",
      title: "Midterm Assessment: Modern Web Programming",
      description: "Covers HTTP, REST APIs, Next.js App Router, TypeScript, and Web Security.",
      durationMinutes: 25,
      startAt: oneHourAgo,
      deadlineAt: sevenDaysLater,
      countsTowardGrade: "MIDTERM",
      isPast: false,
      questions: [
        { type: "MCQ", prompt: "Which HTTP status code indicates a newly created resource?", options: ["200 OK", "201 Created", "204 No Content", "304 Not Modified"], correct: 1, marks: 2 },
        { type: "TRUE_FALSE", prompt: "HTTP-only cookies cannot be accessed via document.cookie in browser JavaScript.", options: ["True", "False"], correct: 0, marks: 2 },
        { type: "MCQ", prompt: "Which HTTP method is idempotent and used to replace an entire resource?", options: ["POST", "PUT", "PATCH", "CONNECT"], correct: 1, marks: 2 },
        { type: "MCQ", prompt: "In Next.js App Router, which directive marks a Client Component?", options: ["'use server'", "'use client'", "'use browser'", "'client-only'"], correct: 1, marks: 2 },
        { type: "TRUE_FALSE", prompt: "Server Actions in Next.js execute exclusively on the client browser.", options: ["True", "False"], correct: 1, marks: 2 },
        { type: "MCQ", prompt: "Which header prevents a page from being embedded in an iframe (clickjacking)?", options: ["X-Frame-Options", "Content-Length", "Accept-Encoding", "ETag"], correct: 0, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "Zod validates TypeScript schemas at runtime.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which CSS layout model is best suited for two-dimensional rows and columns?", options: ["Float", "CSS Grid", "Inline-block", "Position absolute"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "bcrypt is a symmetric encryption algorithm.", options: ["True", "False"], correct: 1, marks: 2.5 },
      ],
    },
    {
      code: "CS381",
      title: "Quiz 1: Advanced Database & Indexing",
      description: "Covers B+ Trees, ACID properties, Normalization, and Query Optimization.",
      durationMinutes: 20,
      startAt: oneHourAgo,
      deadlineAt: sevenDaysLater,
      countsTowardGrade: "QUIZ",
      isPast: false,
      questions: [
        { type: "MCQ", prompt: "Which ACID property guarantees that a transaction leaves the database in a valid state?", options: ["Atomicity", "Consistency", "Isolation", "Durability"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "A B+ Tree stores actual data pointers only in its leaf nodes.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which normal form eliminates transitive functional dependencies?", options: ["1NF", "2NF", "3NF", "UNF"], correct: 2, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "Dirty reads occur when a transaction reads uncommitted changes from another transaction.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which isolation level prevents phantom reads in standard SQL?", options: ["Read Uncommitted", "Read Committed", "Repeatable Read", "Serializable"], correct: 3, marks: 2.5 },
        { type: "MCQ", prompt: "What does WAL stand for in relational database recovery?", options: ["Write-Ahead Logging", "Wide-Area Locking", "Write-Access Layer", "Weighted Allocation Log"], correct: 0, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "Adding indexes speeds up SELECT queries but can slightly slow down INSERT/UPDATE operations.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which SQL clause filters grouped rows after aggregation?", options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], correct: 1, marks: 2.5 },
      ],
    },
    {
      code: "CS331",
      title: "Midterm Quiz: x86 Assembly & Registers",
      description: "Covers x86 architecture, registers, addressing modes, and stack operations.",
      durationMinutes: 20,
      startAt: oneHourAgo,
      deadlineAt: sevenDaysLater,
      countsTowardGrade: "MIDTERM",
      isPast: false,
      questions: [
        { type: "MCQ", prompt: "Which 32-bit x86 register acts as the Stack Pointer?", options: ["EAX", "EBX", "ESP", "ESI"], correct: 2, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "The MOV instruction alters the Zero Flag (ZF).", options: ["True", "False"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "Which instruction pushes the return address onto the stack and transfers control?", options: ["JMP", "CALL", "RET", "LEA"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "In x86, the x86 stack grows toward:", options: ["Higher memory addresses", "Lower memory addresses", "Heap base", "Code segment"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "EAX is commonly used to hold integer return values from functions.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which instruction computes an effective memory address without accessing memory?", options: ["MOV", "LEA", "ADD", "CMP"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "CMP subtracts operands and discards the result while updating CPU flags.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "How many bits are in the AL register?", options: ["8 bits", "16 bits", "32 bits", "64 bits"], correct: 0, marks: 2.5 },
      ],
    },
    {
      code: "CS201",
      title: "OOP Principles & Design Quiz",
      description: "Covers Encapsulation, Inheritance, Polymorphism, and SOLID basics.",
      durationMinutes: 20,
      startAt: oneHourAgo,
      deadlineAt: sevenDaysLater,
      countsTowardGrade: "MIDTERM",
      isPast: false,
      questions: [
        { type: "MCQ", prompt: "Which OOP mechanism allows a subclass to redefine a parent method?", options: ["Overloading", "Overriding", "Encapsulation", "Aggregation"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "An abstract class can be instantiated directly using the 'new' keyword.", options: ["True", "False"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "Bundling data and methods into a single unit while restricting direct access is:", options: ["Polymorphism", "Encapsulation", "Inheritance", "Coupling"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "A class can implement multiple interfaces in Java and TypeScript.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which keyword refers to the immediate parent class constructor?", options: ["this", "super", "baseof", "static"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "Method overloading is resolved at compile time (static polymorphism).", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which relationship represents 'has-a' with independent object lifecycles?", options: ["Inheritance", "Aggregation", "Composition", "Realization"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "Private members of a base class are directly accessible inside derived classes.", options: ["True", "False"], correct: 1, marks: 2.5 },
      ],
    },

    // 2 Completed/Past Exams (with pre-seeded auto-graded attempts)
    {
      code: "CS337",
      title: "Completed Quiz: OSI Model & TCP/IP",
      description: "Past assessment covering OSI layers, IPv4 subnetting, and TCP handshakes.",
      durationMinutes: 20,
      startAt: tenDaysAgo,
      deadlineAt: threeDaysAgo,
      countsTowardGrade: "MIDTERM",
      isPast: true,
      questions: [
        { type: "MCQ", prompt: "At which OSI layer does a standard network router operate?", options: ["Layer 1", "Layer 2", "Layer 3", "Layer 4"], correct: 2, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "TCP is a connectionless protocol.", options: ["True", "False"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "What is the default port for HTTPS?", options: ["21", "80", "443", "8080"], correct: 2, marks: 2.5 },
        { type: "MCQ", prompt: "Which protocol resolves an IPv4 address to a MAC address?", options: ["DNS", "ARP", "DHCP", "ICMP"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "A TCP connection is established via a 3-way handshake (SYN, SYN-ACK, ACK).", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "How many bits are in an IPv4 address?", options: ["16", "32", "64", "128"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "UDP guarantees ordered packet delivery.", options: ["True", "False"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "Which DNS record maps a domain name to an IPv4 address?", options: ["MX", "CNAME", "A", "PTR"], correct: 2, marks: 2.5 },
      ],
    },
    {
      code: "CS101",
      title: "Completed Quiz: Binary & Computer Architecture Basics",
      description: "Past assessment covering binary/hex conversion, logic gates, and CPU cycle.",
      durationMinutes: 15,
      startAt: tenDaysAgo,
      deadlineAt: threeDaysAgo,
      countsTowardGrade: "QUIZ",
      isPast: true,
      questions: [
        { type: "MCQ", prompt: "What is the decimal value of binary 10110?", options: ["18", "20", "22", "24"], correct: 2, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "1 Byte equals 8 bits.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which memory is volatile and loses data on power off?", options: ["ROM", "SSD", "RAM", "Flash"], correct: 2, marks: 2.5 },
        { type: "MCQ", prompt: "What is hexadecimal F equal to in decimal?", options: ["14", "15", "16", "17"], correct: 1, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "The ALU (Arithmetic Logic Unit) performs arithmetic and bitwise operations.", options: ["True", "False"], correct: 0, marks: 2.5 },
        { type: "MCQ", prompt: "Which gate outputs 1 only when BOTH inputs are 1?", options: ["OR", "XOR", "AND", "NAND"], correct: 2, marks: 2.5 },
        { type: "TRUE_FALSE", prompt: "SSD drives have spinning magnetic platters.", options: ["True", "False"], correct: 1, marks: 2.5 },
        { type: "MCQ", prompt: "What does CPU stand for?", options: ["Central Processing Unit", "Core Program Utility", "Central Power Unit", "Compute Peripheral Unit"], correct: 0, marks: 2.5 },
      ],
    },
  ];

  for (const bank of examBanks) {
    const course = courseMap[bank.code];
    const totalMarks = bank.questions.reduce((acc, q) => acc + q.marks, 0);

    const createdExam = await prisma.exam.create({
      data: {
        courseId: course.id,
        createdById: course.doctorId,
        title: bank.title,
        description: bank.description,
        durationMinutes: bank.durationMinutes,
        totalMarks,
        startAt: bank.startAt,
        deadlineAt: bank.deadlineAt,
        countsTowardGrade: bank.countsTowardGrade,
        isPublished: true,
        questions: {
          create: bank.questions.map((q, idx) => ({
            type: q.type,
            prompt: q.prompt,
            optionsJson: JSON.stringify(q.options),
            correctOptionIndex: q.correct,
            marks: q.marks,
            orderIndex: idx,
          })),
        },
      },
      include: { questions: true },
    });

    // Seed pre-graded attempts for the 2 completed/past exams
    if (bank.isPast) {
      const sampleStudentIds = [
        studentByAcademicId["2024030027"],
        studentByAcademicId["2025020015"],
        studentByAcademicId["2023040008"],
      ].filter(Boolean);

      for (let sIdx = 0; sIdx < sampleStudentIds.length; sIdx++) {
        const sid = sampleStudentIds[sIdx];
        const answers: Record<string, number> = {};
        let score = 0;
        createdExam.questions.forEach((q, qIdx) => {
          const picked = qIdx === 0 && sIdx === 1 ? (q.correctOptionIndex + 1) % 2 : q.correctOptionIndex;
          answers[q.id] = picked;
          if (picked === q.correctOptionIndex) score += q.marks;
        });

        await prisma.examAttempt.create({
          data: {
            examId: createdExam.id,
            studentId: sid,
            startedAt: new Date(threeDaysAgo.getTime() - 20 * 60 * 1000),
            submittedAt: new Date(threeDaysAgo.getTime() - 5 * 60 * 1000),
            status: "SUBMITTED",
            score,
            maxScore: totalMarks,
            answersJson: JSON.stringify(answers),
          },
        });
      }
    }
  }

  console.log("\n=== CHI Institute Portal Seed Summary (14 Scoped Accounts) ===");
  console.table(summaryRows);
  console.log(
    `Seeded ${curriculum.length} Courses, ${examBanks.length} Online Exams (4 Active, 2 Completed), PDFs, Timetables, and Transcripts.\n`
  );
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

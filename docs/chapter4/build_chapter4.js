// Bina Chapter4_Iteration1.docx. Jalankan: node docs/chapter4/build_chapter4.js (perlu pakej "docx")
const fs = require("fs");
const path = require("path");
const d = require("docx");

const FIG = path.join(__dirname, "figures");
const PORTRAIT = 8306, LANDSCAPE = 13238;

// Teks dalam [[...]] diserlahkan kuning: maklumat yang pelajar perlu isi atau sahkan
const runs = (s, o = {}) =>
  s.split(/(\[\[.*?\]\])/).filter(Boolean).map((t) =>
    t.startsWith("[[")
      ? new d.TextRun({ ...o, text: "[" + t.slice(2, -2) + "]", highlight: "yellow" })
      : new d.TextRun({ ...o, text: t }));

const P = (s, o = {}) => new d.Paragraph({ children: runs(s), alignment: d.AlignmentType.JUSTIFIED, indent: { firstLine: 720 }, spacing: { after: 160, line: 360, lineRule: "auto" }, ...o });
const H = (s, level) => new d.Paragraph({ text: s, heading: level });
const CENTER = (s) => new d.Paragraph({ children: runs(s, { bold: true, size: 28 }), alignment: d.AlignmentType.CENTER, spacing: { after: 360 } });
const LI = (s, level = 0) => new d.Paragraph({ children: runs(s), numbering: { reference: "list", level }, alignment: d.AlignmentType.JUSTIFIED, spacing: { after: 80, line: 360, lineRule: "auto" } });
const caption = (label, title, above) => new d.Paragraph({ alignment: d.AlignmentType.CENTER, keepNext: above, spacing: { before: 120, after: 160 }, children: [new d.TextRun({ text: label + " ", bold: true }), new d.TextRun(title)] });

const cellP = (s) => String(s).split("\n").map((l) => new d.Paragraph({ children: runs(l, { size: 20 }), spacing: { after: 40 } }));
const cell = (content, width, o = {}) => new d.TableCell({ width: { size: width, type: d.WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: Array.isArray(content) ? content : cellP(content), ...o });

function table(widths, head, rows) {
  const total = widths.reduce((a, b) => a + b, 0);
  return new d.Table({
    width: { size: total, type: d.WidthType.DXA }, columnWidths: widths,
    rows: [
      new d.TableRow({ tableHeader: true, children: head.map((h, i) => cell([new d.Paragraph({ children: runs(h, { bold: true, size: 20 }) })], widths[i], { shading: { fill: "D9D9D9", type: d.ShadingType.CLEAR, color: "auto" } })) }),
      ...rows.map((r) => typeof r === "string"
        ? new d.TableRow({ children: [cell(r, total, { columnSpan: widths.length, shading: { fill: "EDEDED", type: d.ShadingType.CLEAR, color: "auto" } })] })
        : new d.TableRow({ children: r.map((c, i) => cell(c, widths[i])) })),
    ],
  });
}
const T = (label, title, widths, head, rows) => [caption(label, title, true), table(widths, head, rows), new d.Paragraph({ spacing: { after: 120 } })];

function image(file, maxW) {
  const data = fs.readFileSync(path.join(FIG, file));
  const png = file.endsWith(".png");
  let w, h;
  if (png) { w = data.readUInt32BE(16); h = data.readUInt32BE(20); }
  else for (let i = 2; i < data.length;) {
    const m = data[i + 1], len = data.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) { h = data.readUInt16BE(i + 5); w = data.readUInt16BE(i + 7); break; }
    i += 2 + len;
  }
  return new d.ImageRun({ type: png ? "png" : "jpg", data, transformation: { width: maxW, height: Math.round(maxW * h / w) } });
}

// ---------- Bahagian 1: 4.1 ----------
const part1 = [
  CENTER("CHAPTER 4"),
  CENTER("ANALYSIS AND DISCUSSIONS"),
  P("This chapter presents the analysis and results of the first iteration of the Shared Resource Reservation System for the Railway Assets Corporation (RAC). It covers the initial requirements, the design of the first prototype and the user feedback obtained on that prototype."),

  H("4.1\tThe Initial Requirement of Shared Resource Reservation System for RAC", d.HeadingLevel.HEADING_1),
  P("The initial requirements were gathered from a preliminary interview with a RAC representative and from a review of similar systems. Both sources were then analysed using the user goal technique and CRUD mapping."),

  H("4.1.1\tFindings from Interview with RAC Representative", d.HeadingLevel.HEADING_2),
  P("A preliminary interview was conducted to understand how meeting rooms and IT equipment are currently booked at the RAC headquarters in Kuala Lumpur. The details of the interviewee are shown in Table 4.1 and the interview record is shown in Table 4.2."),
  ...T("Table 4.1", "Preliminary Interviewee Details", [2400, 5906], ["Item", "Details"], [
    ["Name", "Wan Norfaktiah Binti Abdullah"],
    ["Position", "IT Executive"],
    ["Organisation", "Railway Assets Corporation (RAC)"],
    ["Date", "[[fill in the interview date]]"],
    ["Method", "[[face to face / online platform]]"],
  ]),
  ...T("Table 4.2", "Preliminary Interview Record", [900, 3000, 4406], ["ID", "Question", "Response (summary)"], [
    ["PI-Q1", "How do staff currently book a meeting room?", "Staff send a WhatsApp message to the admin officer or text a colleague to ask whether a room is free, or walk over to check the room."],
    ["PI-Q2", "How is IT equipment such as a projector or laptop borrowed?", "Staff go to the IT counter and fill in a separate form."],
    ["PI-Q3", "When an activity needs both a room and equipment, how many parties must be contacted?", "Two. The admin officer for the room and the IT counter for the equipment. If the schedule changes, both must be informed manually."],
    ["PI-Q4", "Has double booking happened before?", "Yes. Meeting Room A was double booked because one person booked by text message while another wrote in the physical logbook."],
    ["PI-Q5", "Where are booking and borrowing records kept?", "In a paper logbook, which is sometimes lost."],
    ["PI-Q6", "How do you know who borrowed equipment and when it must be returned?", "It is difficult to trace who borrowed which laptop and when it should be returned."],
    ["PI-Q7", "What reports does management need about room and equipment usage?", "Usage reports to support decisions on buying new equipment. The paper records do not give reliable figures."],
    ["PI-Q8", "Who approves room bookings and equipment requests?", "[[fill in the actual answer]]"],
    ["PI-Q9", "What happens when a booking is cancelled at the last minute?", "[[fill in the actual answer]]"],
  ]),
  P("The interview shows that the main problems are double booking, two separate manual processes for rooms and equipment, records that can be lost, and the lack of reliable usage data."),

  H("4.1.2\tFindings from Review of Similar System", d.HeadingLevel.HEADING_2),
  P("Similar systems that were reviewed in the literature review were studied to identify functionalities suitable for this project. The systems are [[list the similar systems from your Chapter 2]]. The functionalities considered are listed in Table 4.3."),
  ...T("Table 4.3", "List of Functionalities from Similar Systems", [700, 2600, 5006], ["ID", "Functionality", "Description"], [
    ["S1", "User authentication", "Users log in before they can use the system."],
    ["S2", "Availability calendar", "Users view booked and free time slots in a calendar."],
    ["S3", "Room booking", "Users reserve a meeting room for a chosen date and time."],
    ["S4", "Equipment booking", "Users reserve equipment by quantity."],
    ["S5", "Conflict detection", "The system prevents overlapping reservations."],
    ["S6", "Approval workflow", "An administrator approves or rejects a reservation."],
    ["S7", "Waiting list", "Users queue for a slot that is already taken."],
    ["S8", "Notification", "Users are informed of changes to their reservations."],
    ["S9", "Resource management", "An administrator adds and updates rooms and equipment."],
    ["S10", "Usage report", "An administrator views and exports usage statistics."],
  ]),
  P("Table 4.4 compares these functionalities across the reviewed systems."),
  ...T("Table 4.4", "Comparison between Similar Systems", [3506, 1600, 1600, 1600], ["System Feature", "[[System A]]", "[[System B]]", "[[System C]]"],
    ["User authentication", "Availability calendar", "Room booking", "Equipment booking", "Conflict detection", "Approval workflow", "Waiting list", "Notification", "Resource management", "Usage report"].map((f) => [f, "[[/ or X]]", "[[/ or X]]", "[[/ or X]]"])),

  H("4.1.3\tInitial Requirement Analysis", d.HeadingLevel.HEADING_2),
  P("The requirements were analysed using the user goal technique. The user goals were derived from the preliminary interview (PI) and the similar system review (S). Two actors were identified in this iteration, which are Staff and Admin. The user goals are listed in Table 4.5."),
  ...T("Table 4.5", "List of User Goals", [700, 1200, 5006, 1400], ["#", "Actor", "User Goal", "Source"], [
    ["UG1", "Staff, Admin", "“I want to log in with my RAC email.”", "S1"],
    ["UG2", "Staff, Admin", "“I want to manage my profile.”", "S1"],
    ["UG3", "Staff", "“I want to book a room and equipment in one form.”", "PI-Q2, PI-Q3, S3, S4"],
    ["UG4", "Staff", "“I want to know whether a resource is free so that there is no double booking.”", "PI-Q4, S5"],
    ["UG5", "Staff", "“I want to join a waiting list when a resource is full.”", "S7"],
    ["UG6", "Staff, Admin", "“I want to see all reservations in a calendar.”", "PI-Q1, S2"],
    ["UG7", "Staff, Admin", "“I want to be notified about changes to reservations.”", "PI-Q3, S8"],
    ["UG8", "Admin", "“I want to manage meeting rooms and IT equipment.”", "PI-Q6, S9"],
    ["UG9", "Admin", "“I want to approve, reject and confirm the return of reservations.”", "PI-Q5, PI-Q6, S6"],
    ["UG10", "Admin", "“I want to generate usage reports.”", "PI-Q7, S10"],
  ]),
  P("CRUD mapping was then applied to each user goal to detail the requirements, as shown in Table 4.6."),
  ...T("Table 4.6", "CRUD Mapping on User Goals and Requirements", [800, 800, 4506, 2200], ["#", "User Goal", "CRUD", "Requirement"], [
    ["RE1", "UG1", "C – Not applicable\nR – User can log in to their account\nU – Not applicable\nD – Not applicable", "Login"],
    ["RE2", "UG2", "C – Profile is created automatically at first login\nR – User can view their profile\nU – User can update their profile, language and theme\nD – Not applicable", "Manage Profile"],
    ["RE3", "UG3", "C – Staff can create a reservation\nR – Staff can view their reservations\nU – Not applicable\nD – Staff can cancel a reservation", "Manage Reservation"],
    ["RE4", "UG4", "C – Not applicable\nR – System reads the availability of the resource\nU – Not applicable\nD – Not applicable", "Check Resource Availability"],
    ["RE5", "UG5", "C – Staff can join a waiting list\nR – Staff can view their queue position\nU – Staff can claim a free slot\nD – Staff can leave the queue", "Manage Waiting List"],
    ["RE6", "UG6", "C – Not applicable\nR – User can view the calendar by day, week or month\nU – Not applicable\nD – Not applicable", "View Reservation Calendar"],
    ["RE7", "UG7", "C – System creates notifications\nR – User can view notifications\nU – User can mark notifications as read\nD – Not applicable", "View Notifications"],
    ["RE8", "UG8", "C – Admin can add a resource\nR – Admin can view resources\nU – Admin can update a resource\nD – Admin can deactivate a resource", "Manage Resources"],
    ["RE9", "UG9", "C – Not applicable\nR – Admin can view pending reservations and returns\nU – Admin can approve, reject or confirm a return\nD – Admin can cancel a reservation", "Process Reservation"],
    ["RE10", "UG10", "C – Admin can export a report\nR – Admin can view usage statistics\nU – Not applicable\nD – Not applicable", "Generate Usage Report"],
  ]),
  P("Each requirement in Table 4.6 was mapped to a use case and its actor, as shown in Table 4.7."),
  ...T("Table 4.7", "List of Use Cases with Respective Requirements", [1100, 3306, 900, 3000], ["Use Case ID", "Use Case", "RE#", "Actor"], [
    ["UC01", "Login", "RE1", "Staff, Admin"],
    ["UC02", "Manage Profile", "RE2", "Staff, Admin"],
    ["UC03", "Manage Reservation", "RE3", "Staff"],
    ["UC04", "Check Resource Availability", "RE4", "Staff (performed by the system)"],
    ["UC05", "Manage Waiting List", "RE5", "Staff"],
    ["UC06", "View Reservation Calendar", "RE6", "Staff, Admin"],
    ["UC07", "View Notifications", "RE7", "Staff, Admin"],
    ["UC08", "Manage Resources", "RE8", "Admin"],
    ["UC09", "Process Reservation", "RE9", "Admin"],
    ["UC10", "Generate Usage Report", "RE10", "Admin"],
  ]),
  P("Based on these use cases, the initial use case diagram in Figure 4.1 was developed as a guideline for designing the prototype. Manage Reservation includes Check Resource Availability, while Manage Waiting List extends Manage Reservation."),
  new d.Paragraph({ alignment: d.AlignmentType.CENTER, keepNext: true, children: [image("figure-4-2-use-case.png", 550)] }),
  caption("Figure 4.1", "Initial Use Case Diagram"),

  H("4.2\tThe Design of the 1st Prototype", d.HeadingLevel.HEADING_1),
  P("The first prototype was built as a working web application using Next.js, TypeScript, Tailwind CSS and shadcn/ui, with Supabase for authentication and the database. All use cases in Table 4.7 were prototyped so that the stakeholders could try the complete booking flow:"),
  LI("Login and Manage Profile (UC01, UC02)"),
  LI("To confirm that login with a RAC email and a password given by the administrator is acceptable.", 1),
  LI("Manage Reservation, Check Resource Availability and Manage Waiting List (UC03 to UC05)"),
  LI("To confirm that a room and equipment can be booked in one form and that conflicts are handled clearly.", 1),
  LI("View Reservation Calendar and View Notifications (UC06, UC07)"),
  LI("To confirm that availability and status changes are easy to follow.", 1),
  LI("Manage Resources, Process Reservation and Generate Usage Report (UC08 to UC10)"),
  LI("To confirm that the approval, return and reporting work of the administrator is supported.", 1),
];

// ---------- Bahagian 2: jadual UI (landscape) ----------
const UW = [1100, 1600, 7338, 3200];
let fig = 2;
const ui = (uc, name, file, title, desc) => new d.TableRow({
  cantSplit: true,
  children: [cell(uc, UW[0]), cell(name, UW[1]), cell([
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [image(file, 420)] }),
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ text: `Figure 4.${fig++} `, bold: true, size: 20 }), new d.TextRun({ text: title, size: 20 })] }),
  ], UW[2]), cell(desc, UW[3])],
});
const uiRows = [
  ui("UC01", "Login", "figure-4-8-login.jpg", "Login Page", "Users sign in with their @rac.gov.my email and a password given by the system administrator. There is no self registration. The page supports BM/EN and dark mode."),
  ui("UC01", "Login", "figure-4-33-forgot-password.jpg", "Forgot Password Page", "The page only gives instructions to contact the system administrator, who sets a new password. No reset email is sent."),
  ui("UC02", "Manage Profile", "figure-4-34-profile.jpg", "Profile Page", "Users update their name, department, phone number, language and theme. Email and role are read only."),
  ui("UC06", "View Reservation Calendar", "figure-4-9-calendar-staff.jpg", "Staff Calendar Page", "The week view is the default and can be changed to day or month. Staff see other people's bookings only as Reserved."),
  ui("UC03", "Manage Reservation", "figure-4-10-room-booking.jpg", "Room Booking Page", "Staff choose a date and then 30 minute time slots. A summary is shown before the booking is submitted."),
  ui("UC03", "Manage Reservation", "figure-4-11-equipment-dialog.jpg", "Choose IT Equipment Dialog", "Equipment is added to a room booking with a quantity. The number of units available is shown."),
  ui("UC03", "Manage Reservation", "figure-4-12-equipment-form.jpg", "Equipment Booking Form", "Staff can borrow equipment without a room and can select up to 10 dates."),
  ui("UC04, UC05", "Check Resource Availability", "figure-4-19-conflict.jpg", "Schedule Conflict Message", "When the slot is taken, the system blocks the submission and offers the waiting list or a change of time."),
  ui("UC03", "Manage Reservation", "figure-4-13-my-bookings.jpg", "My Bookings Page", "Staff view, search and filter their bookings by status, date and resource type."),
  ui("UC03", "Manage Reservation", "figure-4-22-booking-detail.jpg", "Booking Details Page", "The room section and equipment section are shown separately. Cancellation less than 2 hours before the start needs Admin confirmation."),
  ui("UC05", "Manage Waiting List", "figure-4-27-waiting-list.jpg", "Waiting List Page", "Staff see their queue position and can leave the queue. Slots are offered on a first come, first served basis."),
  ui("UC07", "View Notifications", "figure-4-29-notifications.jpg", "Notifications Page", "Notifications are shown inside the system only and can be marked as read."),
  ui("UC09", "Process Reservation", "figure-4-14-approvals.jpg", "Approvals Page", "Admin approves or rejects the room and equipment sections separately. A rejection needs a reason."),
  ui("UC09", "Process Reservation", "figure-4-28-returns.jpg", "Equipment Returns List", "Admin confirms returned equipment. Late returns are flagged."),
  ui("UC08", "Manage Resources", "figure-4-30-manage-resources.jpg", "Manage Resources Page", "Admin adds, edits and deactivates meeting rooms and IT equipment."),
  ui("UC10", "Generate Usage Report", "figure-4-15-reports.jpg", "Reports Page", "Admin views usage statistics for a selected period and exports them as CSV."),
];
const part2 = [
  H("4.2.1\tUser Interface (UI) Design of the 1st Prototype", d.HeadingLevel.HEADING_2),
  P(`During the first iteration, ${uiRows.length} user interfaces were prepared for demonstration. They are high fidelity screens taken from the working prototype, using demonstration data. Table 4.8 lists the designs.`),
  caption("Table 4.8", "Initial Prototype UI Design", true),
  new d.Table({
    width: { size: LANDSCAPE, type: d.WidthType.DXA }, columnWidths: UW,
    rows: [new d.TableRow({ tableHeader: true, children: ["Use Case ID", "Use Case", "UI Design", "Description"].map((h, i) => cell([new d.Paragraph({ children: [new d.TextRun({ text: h, bold: true, size: 20 })] })], UW[i])) }), ...uiRows],
  }),
];

// ---------- Bahagian 3: maklum balas ----------
const part3 = [
  H("4.2.2\tUser Feedback of the 1st Prototype", d.HeadingLevel.HEADING_2),
  P("The first prototype was demonstrated to [[number]] stakeholders through [[face to face / Google Meet / other]]. Each screen was shown and feedback was asked for. Details of the interviewees are listed in Table 4.9, the feedback is recorded in Table 4.10 and the additional requirements are recorded in Table 4.11."),
  ...T("Table 4.9", "List of Interviewees (1st Iteration)", [1300, 2900, 1800, 2306], ["Interviewee", "Interviewee Name", "Organisation", "User Perspective"], [
    ["IV 1", "[[name]]", "RAC", "[[Staff / Admin]]"],
    ["IV 2", "[[name]]", "RAC", "[[Staff / Admin]]"],
  ]),
  ...T("Table 4.10", "User Feedback on 1st Prototype", [1300, 1300, 5706], ["Feedback ID", "Interviewee", "Feedback"], [
    "UC01 Login",
    ["F1", "[[IV]]", "[[feedback on the login page, in the interviewee's words]]"],
    ["F2", "[[IV]]", "Users should be able to reset a forgotten password on their own through email, without depending on the system administrator. [[check the wording against your notes]]"],
    "UC07 View Notifications",
    ["F3", "[[IV]]", "Notifications should also be sent to the user's email, not only shown inside the system. [[check the wording against your notes]]"],
    "UC03 to UC06 Reservation, Waiting List and Calendar",
    ["F4", "[[IV]]", "[[feedback]]"],
    "UC08 to UC10 Resources, Approval and Report",
    ["F5", "[[IV]]", "[[feedback]]"],
  ]),
  ...T("Table 4.11", "Additional Requirements on 1st Prototype", [800, 700, 3000, 3806], ["ID", "IV#", "Question", "Answer"], [
    ["RE11", "[[IV]]", "[[question asked]]", "[[answer]]"],
    ["RE12", "[[IV]]", "[[question asked]]", "[[answer]]"],
  ]),
  P("In summary, the first prototype showed the complete flow from booking a resource to approval and reporting. The feedback recorded so far asks for two changes, which are self-service password reset through email (F2) and email notifications (F3). [[add the stakeholders' overall opinion of the prototype]]. These changes will be considered in the next iteration."),

  H("4.3\tSummary", d.HeadingLevel.HEADING_1),
  P("This chapter presented the initial requirements and the first prototype of the Shared Resource Reservation System for RAC. The requirements were obtained from a preliminary interview and a review of similar systems, and were analysed into ten use cases with two actors. A working prototype was then built and demonstrated, and the feedback obtained forms the input for the next iteration."),
];

const head = (size, extra = {}) => ({ run: { font: "Times New Roman", size, bold: true, color: "000000" }, paragraph: { spacing: { before: 240, after: 200 }, keepNext: true, indent: { left: 720, hanging: 720 }, ...extra } });
const section = (children, landscape) => ({
  properties: { page: { size: { width: 11906, height: 16838, orientation: landscape ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT }, margin: { top: 1440, bottom: 1440, left: 2160, right: 1440 } } },
  footers: { default: new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ children: [d.PageNumber.CURRENT] })] })] }) },
  children,
});
const level = (l, format, text, left) => ({ level: l, format, text, alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging: 360 } } } });
const doc = new d.Document({
  styles: { default: { document: { run: { font: "Times New Roman", size: 24 } }, heading1: head(24), heading2: head(24) } },
  numbering: { config: [{ reference: "list", levels: [level(0, d.LevelFormat.DECIMAL, "%1)", 1080), level(1, d.LevelFormat.LOWER_LETTER, "%2.", 1800)] }] },
  sections: [section(part1), section(part2, true), section(part3)],
});
d.Packer.toBuffer(doc).then((b) => fs.writeFileSync(path.join(__dirname, "Chapter4_Iteration1.docx"), b));

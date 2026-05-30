import type {
  Activity,
  Block,
  BuildRecord,
  CalendarEvent,
  Milestone,
  Page,
  Project,
  Subsystem,
  Subteam,
  TaskComment,
  TaskRow,
  User,
  Vendor,
} from "@helios/pm-ui";
import type { BaselineOrg, ProjectData } from "./pmStore";
import { embedSubteams } from "./subteamEmbed";

// Placeholder data layer. Each getter is what the live Supabase query should
// resolve to — keep the shapes in sync once the Vault rework lands.

// The fully-seeded example project. The two live builds (SDM27 / SDM27e) start
// empty but inherit the same subteam org structure.
export const PROJECT_ID = "00000000-0000-0000-0000-000000000002";
export const PROJECT_NAME = "FSAE EXAMPLE";
export const PROJECT_DESCRIPTION = "Worked example — sample tasks, vendors, and pages";
export const PROJECT_CAR_YEAR = 2027;
export const PROJECT_CAR_CODE = "SDM27";

export const PROJECT_ID_SDM27 = "00000000-0000-0000-0000-000000000003";
export const PROJECT_ID_SDM27E = "00000000-0000-0000-0000-000000000004";


// ID helpers — keep stable so URLs work across sessions
const team = (n: number) => `10000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const sub  = (n: number) => `11000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const u    = (n: number) => `20000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const t    = (n: number) => `30000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const ms   = (n: number) => `40000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const p    = (n: number) => `50000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const b    = (n: number) => `60000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const vn   = (n: number) => `70000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const cm   = (n: number) => `80000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
const ev   = (n: number) => `90000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;

// ---------------------------------------------------------------------------
// Subteams
// ---------------------------------------------------------------------------

export const subteams = {
  aeroDesign: { id: team(1), name: "Aero Design", code: "AED", slug: "aero-design", color: "#34D399" },
  aeroMfg:    { id: team(2), name: "Aero Manufacturing", code: "AEM", slug: "aero-mfg", color: "#10B981" },
  brakes:     { id: team(3), name: "Brakes", code: "BRK", slug: "brakes", color: "#F87171" },
  chassis:    { id: team(4), name: "Chassis", code: "CHA", slug: "chassis", color: "#A78BFA" },
  daq:        { id: team(5), name: "Data Acquisition", code: "DAQ", slug: "daq", color: "#22D3EE" },
  drivetrain: { id: team(6), name: "Drivetrain", code: "DRV", slug: "drivetrain", color: "#FB923C" },
  driverIface:{ id: team(7), name: "Driver Interface", code: "DRI", slug: "driver-interface", color: "#F472B6" },
  engine:     { id: team(8), name: "Engine", code: "ENG", slug: "engine", color: "#FBBF24" },
  suspension: { id: team(9), name: "Suspension", code: "SUS", slug: "suspension", color: "#60A5FA" },
} as const satisfies Record<string, Subteam>;

// Subsystems (nested under each subteam). parent_subsystem_id supports
// subassembly hierarchy.
export const subsystems = {
  // Aero Design
  aedFrontWing: { id: sub(1), subteam_ids: [subteams.aeroDesign.id], parent_subsystem_id: null, name: "Front wing", code: "AED-FW", color: null },
  aedRearWing:  { id: sub(2), subteam_ids: [subteams.aeroDesign.id], parent_subsystem_id: null, name: "Rear wing",  code: "AED-RW", color: null },
  aedUndertray: { id: sub(3), subteam_ids: [subteams.aeroDesign.id], parent_subsystem_id: null, name: "Undertray",  code: "AED-UT", color: null },

  // Aero Manufacturing
  aemTooling:   { id: sub(4), subteam_ids: [subteams.aeroMfg.id], parent_subsystem_id: null, name: "Layup tooling",     code: "AEM-TL", color: null },
  aemBagging:   { id: sub(5), subteam_ids: [subteams.aeroMfg.id], parent_subsystem_id: null, name: "Vacuum bagging",    code: "AEM-VB", color: null },
  aemFinish:    { id: sub(6), subteam_ids: [subteams.aeroMfg.id], parent_subsystem_id: null, name: "Trim and finish",   code: "AEM-TF", color: null },

  // Brakes
  brkFrontCal:  { id: sub(7), subteam_ids: [subteams.brakes.id], parent_subsystem_id: null, name: "Front calipers",  code: "BRK-FC", color: null },
  brkRearCal:   { id: sub(8), subteam_ids: [subteams.brakes.id], parent_subsystem_id: null, name: "Rear calipers",   code: "BRK-RC", color: null },
  brkMaster:    { id: sub(9), subteam_ids: [subteams.brakes.id], parent_subsystem_id: null, name: "Master cylinder", code: "BRK-MC", color: null },

  // Chassis
  chaBulkhead:  { id: sub(10), subteam_ids: [subteams.chassis.id], parent_subsystem_id: null, name: "Front bulkhead", code: "CHA-FB", color: null },
  chaMainHoop:  { id: sub(11), subteam_ids: [subteams.chassis.id], parent_subsystem_id: null, name: "Main hoop",      code: "CHA-MH", color: null },
  chaMounts:    { id: sub(12), subteam_ids: [subteams.chassis.id], parent_subsystem_id: null, name: "Mounts",         code: "CHA-MT", color: null },
  // Subassembly under Front bulkhead
  chaBulkheadBrackets: { id: sub(13), subteam_ids: [subteams.chassis.id], parent_subsystem_id: sub(10), name: "Bulkhead brackets", code: "CHA-FB-BR", color: null },

  // DAQ
  daqTelemetry: { id: sub(14), subteam_ids: [subteams.daq.id], parent_subsystem_id: null, name: "Telemetry",       code: "DAQ-TM", color: null },
  daqHarness:   { id: sub(15), subteam_ids: [subteams.daq.id], parent_subsystem_id: null, name: "Sensor harness",  code: "DAQ-SH", color: null },
  daqLogging:   { id: sub(16), subteam_ids: [subteams.daq.id], parent_subsystem_id: null, name: "Logging",         code: "DAQ-LG", color: null },

  // Drivetrain
  drvDiff:      { id: sub(17), subteam_ids: [subteams.drivetrain.id], parent_subsystem_id: null, name: "Differential", code: "DRV-DF", color: null },
  drvDriveshafts:{id: sub(18), subteam_ids: [subteams.drivetrain.id], parent_subsystem_id: null, name: "Driveshafts",  code: "DRV-DS", color: null },
  drvSprockets: { id: sub(19), subteam_ids: [subteams.drivetrain.id], parent_subsystem_id: null, name: "Sprockets",    code: "DRV-SP", color: null },

  // Driver Interface
  driSteering:  { id: sub(20), subteam_ids: [subteams.driverIface.id], parent_subsystem_id: null, name: "Steering wheel", code: "DRI-SW", color: null },
  driSeat:      { id: sub(21), subteam_ids: [subteams.driverIface.id], parent_subsystem_id: null, name: "Seat",           code: "DRI-ST", color: null },
  driPedalBox:  { id: sub(22), subteam_ids: [subteams.driverIface.id], parent_subsystem_id: null, name: "Pedal box",      code: "DRI-PB", color: null },

  // Engine
  engIntake:    { id: sub(23), subteam_ids: [subteams.engine.id], parent_subsystem_id: null, name: "Intake",  code: "ENG-IN", color: null },
  engExhaust:   { id: sub(24), subteam_ids: [subteams.engine.id], parent_subsystem_id: null, name: "Exhaust", code: "ENG-EX", color: null },
  engECU:       { id: sub(25), subteam_ids: [subteams.engine.id], parent_subsystem_id: null, name: "ECU",     code: "ENG-EC", color: null },

  // Suspension
  susFrontUp:   { id: sub(26), subteam_ids: [subteams.suspension.id], parent_subsystem_id: null, name: "Front upright", code: "SUS-FU", color: null },
  susRearUp:    { id: sub(27), subteam_ids: [subteams.suspension.id], parent_subsystem_id: null, name: "Rear upright",  code: "SUS-RU", color: null },
  susDampers:   { id: sub(28), subteam_ids: [subteams.suspension.id], parent_subsystem_id: null, name: "Dampers",       code: "SUS-DM", color: null },
  susAArms:     { id: sub(29), subteam_ids: [subteams.suspension.id], parent_subsystem_id: null, name: "A-arms",        code: "SUS-AA", color: null },

  // Cross-team subsystem: the outboard corner assembly pulls components from
  // Suspension, Drivetrain, Brakes, and DAQ. Demonstrates a multi-subteam subsystem.
  outboards:    { id: sub(30), subteam_ids: [subteams.suspension.id, subteams.drivetrain.id, subteams.brakes.id, subteams.daq.id], parent_subsystem_id: null, name: "Outboards", code: "OUT", color: "#FFC627" },
} as const satisfies Record<string, Subsystem>;

// ---------------------------------------------------------------------------
// Users — one lead per subteam plus Chief Engineer
// ---------------------------------------------------------------------------

export const users = {
  lin:    { id: u(1), name: "Lin Patel",       email: "lpatel@asu.edu" },   // Chief Engineer (acts as current user)
  alex:   { id: u(2), name: "Alex Reyes",      email: "areyes@asu.edu" },   // Chassis lead
  sam:    { id: u(3), name: "Sam Okafor",      email: "sokafor@asu.edu" },  // Engine lead
  jo:     { id: u(4), name: "Jo Marquez",      email: "jmarquez@asu.edu" }, // Aero Design lead
  kai:    { id: u(5), name: "Kai Tanaka",      email: "ktanaka@asu.edu" },  // Suspension lead
  maya:   { id: u(6), name: "Maya Whitfield",  email: "mwhitfield@asu.edu" }, // Brakes lead
  devon:  { id: u(7), name: "Devon Cole",      email: "dcole@asu.edu" },    // Drivetrain lead
  river:  { id: u(8), name: "River Diaz",      email: "rdiaz@asu.edu" },    // Driver Interface lead
  yara:   { id: u(9), name: "Yara Khoury",     email: "ykhoury@asu.edu" },  // Aero Manufacturing lead
} as const satisfies Record<string, User>;

// The "current user" until auth wires in. Activity rows from local mutations
// stamp this actor_id by default.
export const CURRENT_USER_ID = users.lin.id;

// ---------------------------------------------------------------------------
// Task builder helper to cut boilerplate
// ---------------------------------------------------------------------------

type Subsystems = typeof subsystems;
type Subteams = typeof subteams;
type Users = typeof users;

interface TaskSeed {
  n: number;
  title: string;
  type: TaskRow["type"];
  subsystem: keyof Subsystems;
  // Explicit multi-subteam membership. When omitted, the task inherits its
  // subsystem's PRIMARY subteam (preserves single-subteam behavior). First entry
  // is the primary (drives the card's primary color).
  subteams?: Array<keyof Subteams>;
  parent?: number;
  owner: keyof Users | null;
  status: TaskRow["status"];
  priority: TaskRow["priority"];
  start: string | null;
  due: string | null;
  estimate: number | null;
  mrl: number | null;
  // Vault file link by filename convention (optional). Mirrors the filenames in
  // buildRecordsData so the Desk view resolves live Vault status off the task.
  part_file?: string;
  drawing_file?: string;
}

function buildTask(s: TaskSeed): TaskRow {
  const sub = subsystems[s.subsystem];
  const subteamIds = s.subteams
    ? s.subteams.map((k) => subteams[k].id)
    : [sub.subteam_ids[0]!];
  const embedded = embedSubteams(subteamIds, Object.values(subteams));
  const owner = s.owner ? users[s.owner] : null;
  return {
    id: t(s.n),
    project_id: PROJECT_ID,
    subteam_id: embedded.subteam_id,
    subteam_ids: subteamIds,
    subsystem_id: sub.id,
    parent_task_id: s.parent ? t(s.parent) : null,
    title: s.title,
    description: null,
    type: s.type,
    status: s.status,
    priority: s.priority,
    owner_id: owner ? owner.id : null,
    start_date: s.start,
    due_date: s.due,
    estimate_days: s.estimate,
    mrl: s.mrl,
    on_critical_path: false,
    part_file_name: s.part_file ?? null,
    drawing_file_name: s.drawing_file ?? null,
    subteam: embedded.subteam,
    subteams: embedded.subteams,
    subsystem: sub,
    owner,
  };
}

const taskSeeds: TaskSeed[] = [
  // ── Chassis ────────────────────────────────────────────────────────────
  { n: 1,  title: "Front bulkhead — final geometry",         type: "drawing",    subsystem: "chaBulkhead",       owner: "alex",  status: "designing",    priority: "high",     start: "2026-05-20", due: "2026-06-10", estimate: 14, mrl: 3 },
  { n: 2,  title: "Bulkhead FEA load case",                   type: "simulation", subsystem: "chaBulkhead",       parent: 1, owner: "alex",  status: "designing",    priority: "high",     start: "2026-05-22", due: "2026-06-05", estimate: 7,  mrl: 3 },
  { n: 3,  title: "Bulkhead bracket pattern review",          type: "analysis",   subsystem: "chaBulkheadBrackets", parent: 1, owner: "jo",   status: "backlog",      priority: "medium",   start: "2026-06-01", due: "2026-06-08", estimate: 3,  mrl: 2 },
  { n: 4,  title: "Main hoop tube bending",                   type: "part",       subsystem: "chaMainHoop",       owner: "alex",  status: "backlog",      priority: "high",     start: "2026-06-10", due: "2026-06-24", estimate: 10, mrl: 4, part_file: "main-hoop.sldprt", drawing_file: "main-hoop-dwg.pdf" },
  { n: 5,  title: "Roll hoop weld inspection",                type: "test",       subsystem: "chaMainHoop",       owner: "alex",  status: "done",         priority: "high",     start: "2026-04-20", due: "2026-05-15", estimate: 3,  mrl: 8 },
  { n: 6,  title: "Engine + diff mount bracket part",         type: "part",       subsystem: "chaMounts",         owner: "alex",  status: "designing",    priority: "high",     start: "2026-06-05", due: "2026-06-25", estimate: 12, mrl: 3, part_file: "mount-bracket.sldprt", drawing_file: "mount-bracket-dwg.pdf" },

  // ── Suspension ─────────────────────────────────────────────────────────
  { n: 7,  title: "Front upright machining drawing",          type: "drawing",    subsystem: "susFrontUp",        owner: "kai",   status: "needs_review", priority: "high",     start: "2026-05-15", due: "2026-06-01", estimate: 7,  mrl: 4, drawing_file: "front-upright-dwg.pdf" },
  { n: 8,  title: "Front upright part",                       type: "part",       subsystem: "susFrontUp",        owner: "kai",   status: "backlog",      priority: "high",     start: "2026-06-01", due: "2026-06-25", estimate: 14, mrl: 3, part_file: "front-upright.sldprt", drawing_file: "front-upright-dwg.pdf" },
  { n: 9,  title: "A-arm tube cut + weld",                    type: "part",       subsystem: "susAArms",          owner: "kai",   status: "backlog",      priority: "medium",   start: "2026-06-01", due: "2026-06-20", estimate: 14, mrl: 3, part_file: "a-arm-weldment.sldprt" },
  { n: 10, title: "Damper dyno characterization",             type: "test",       subsystem: "susDampers",        owner: "kai",   status: "testing",      priority: "medium",   start: "2026-05-25", due: "2026-06-15", estimate: 12, mrl: 6 },
  { n: 11, title: "Rear suspension geometry analysis",        type: "analysis",   subsystem: "susRearUp",         owner: "kai",   status: "designing",    priority: "medium",   start: "2026-05-30", due: "2026-06-18", estimate: 10, mrl: 2 },

  // ── Engine ────────────────────────────────────────────────────────────
  { n: 12, title: "Intake runner length sweep",               type: "simulation", subsystem: "engIntake",         owner: "sam",   status: "testing",      priority: "medium",   start: "2026-05-10", due: "2026-06-15", estimate: 21, mrl: 5 },
  { n: 13, title: "Intake plenum CAD",                        type: "drawing",    subsystem: "engIntake",         owner: "sam",   status: "designing",    priority: "high",     start: "2026-06-15", due: "2026-07-01", estimate: 10, mrl: 3 },
  { n: 14, title: "Intake plenum part",                       type: "part",       subsystem: "engIntake",         owner: "sam",   status: "backlog",      priority: "high",     start: "2026-07-01", due: "2026-07-20", estimate: 12, mrl: 2, part_file: "intake-plenum.sldprt", drawing_file: "intake-plenum-dwg.pdf" },
  { n: 15, title: "Exhaust header fabrication",               type: "part",       subsystem: "engExhaust",        owner: "sam",   status: "designing",    priority: "high",     start: "2026-06-15", due: "2026-07-05", estimate: 14, mrl: 3 },
  { n: 16, title: "ECU calibration bench test",               type: "test",       subsystem: "engECU",            owner: "sam",   status: "backlog",      priority: "medium",   start: "2026-07-05", due: "2026-07-20", estimate: 10, mrl: 4 },

  // ── Aero Design ──────────────────────────────────────────────────────
  { n: 17, title: "Front wing endplate CFD baseline",         type: "simulation", subsystem: "aedFrontWing",      owner: null,    status: "backlog",      priority: "medium",   start: null,         due: "2026-07-01", estimate: 10, mrl: null },
  { n: 18, title: "Undertray geometry iteration 2",           type: "drawing",    subsystem: "aedUndertray",      owner: "jo",    status: "designing",    priority: "low",      start: "2026-06-01", due: "2026-06-30", estimate: 18, mrl: 2 },
  { n: 19, title: "Undertray exhaust clearance analysis",     type: "analysis",   subsystem: "aedUndertray",      owner: "jo",    status: "backlog",      priority: "high",     start: "2026-07-08", due: "2026-07-18", estimate: 6,  mrl: null },
  { n: 20, title: "Rear wing structural FEA",                 type: "simulation", subsystem: "aedRearWing",       owner: "jo",    status: "designing",    priority: "medium",   start: "2026-06-10", due: "2026-06-30", estimate: 14, mrl: 3 },

  // ── Aero Manufacturing ───────────────────────────────────────────────
  { n: 21, title: "Front wing female layup tool",             type: "part",       subsystem: "aemTooling",        owner: "yara",  status: "backlog",      priority: "high",     start: "2026-07-01", due: "2026-07-22", estimate: 14, mrl: 4, part_file: "fw-layup-tool.sldprt", drawing_file: "fw-layup-tool-dwg.pdf" },
  { n: 22, title: "Vacuum bagging process card",              type: "general",    subsystem: "aemBagging",        owner: "yara",  status: "designing",    priority: "medium",   start: "2026-06-15", due: "2026-07-01", estimate: 7,  mrl: 3 },
  { n: 23, title: "Trim fixture for rear wing endplates",     type: "part",       subsystem: "aemFinish",         owner: "yara",  status: "backlog",      priority: "medium",   start: "2026-07-10", due: "2026-07-25", estimate: 8,  mrl: 3, part_file: "trim-fixture.sldprt" },

  // ── Brakes ───────────────────────────────────────────────────────────
  { n: 24, title: "Front caliper mount bracket part",         type: "part",       subsystem: "brkFrontCal",       owner: "maya",  status: "designing",    priority: "high",     start: "2026-06-08", due: "2026-06-22", estimate: 8,  mrl: 3, part_file: "caliper-mount.sldprt", drawing_file: "caliper-mount-dwg.pdf" },
  { n: 25, title: "Master cylinder selection analysis",       type: "analysis",   subsystem: "brkMaster",         owner: "maya",  status: "done",         priority: "high",     start: "2026-04-15", due: "2026-05-01", estimate: 6,  mrl: 8 },
  { n: 26, title: "Brake balance bench test",                 type: "test",       subsystem: "brkMaster",         owner: "maya",  status: "backlog",      priority: "medium",   start: "2026-07-15", due: "2026-07-25", estimate: 5,  mrl: 4 },

  // ── Drivetrain ───────────────────────────────────────────────────────
  { n: 27, title: "Differential housing CAD",                 type: "drawing",    subsystem: "drvDiff",           owner: "devon", status: "designing",    priority: "high",     start: "2026-05-25", due: "2026-06-15", estimate: 14, mrl: 3 },
  { n: 28, title: "Driveshaft length + spline analysis",      type: "analysis",   subsystem: "drvDriveshafts",    owner: "devon", status: "needs_review", priority: "high",     start: "2026-06-01", due: "2026-06-12", estimate: 6,  mrl: 4 },
  { n: 29, title: "Sprocket carrier part",                    type: "part",       subsystem: "drvSprockets",      owner: "devon", status: "backlog",      priority: "medium",   start: "2026-06-20", due: "2026-07-05", estimate: 10, mrl: 3, part_file: "sprocket-carrier.sldprt", drawing_file: "sprocket-carrier-dwg.pdf" },

  // ── Driver Interface ─────────────────────────────────────────────────
  { n: 30, title: "Steering wheel button mapping",            type: "general",    subsystem: "driSteering",       owner: "river", status: "designing",    priority: "medium",   start: "2026-06-15", due: "2026-06-30", estimate: 6,  mrl: 3 },
  { n: 31, title: "Seat insert mold",                         type: "part",       subsystem: "driSeat",           owner: "river", status: "backlog",      priority: "medium",   start: "2026-07-01", due: "2026-07-15", estimate: 8,  mrl: 3 },
  { n: 32, title: "Pedal box weldment drawing",               type: "drawing",    subsystem: "driPedalBox",       owner: "river", status: "designing",    priority: "high",     start: "2026-06-05", due: "2026-06-20", estimate: 8,  mrl: 3 },

  // ── Data Acquisition ─────────────────────────────────────────────────
  { n: 33, title: "HV interlock loop wiring diagram",         type: "drawing",    subsystem: "daqHarness",        owner: "lin",   status: "blocked",      priority: "critical", start: "2026-05-01", due: "2026-05-30", estimate: 5,  mrl: 2 },
  { n: 34, title: "BMS firmware bring-up",                    type: "analysis",   subsystem: "daqLogging",        owner: "lin",   status: "designing",    priority: "critical", start: "2026-05-30", due: "2026-07-15", estimate: 30, mrl: 3 },
  { n: 35, title: "Driver telemetry dash UI",                 type: "general",    subsystem: "daqTelemetry",      owner: "lin",   status: "backlog",      priority: "medium",   start: "2026-07-01", due: "2026-07-20", estimate: 12, mrl: 2 },

  // ── Cross-subteam assemblies ─────────────────────────────────────────
  // Pedal box assembly pulls master cylinder (Brakes) + pedal weldment (Driver Iface)
  { n: 36, title: "Pedal box + master cylinder assembly",     type: "assembly",   subsystem: "driPedalBox",       owner: "river", status: "backlog",      priority: "high",     start: "2026-06-25", due: "2026-07-10", estimate: 10, mrl: 3 },
  // Front corner assembly pulls upright (Sus) + caliper mount (Brakes) + steering link (DRI… proxied as DRV-DS)
  { n: 37, title: "Front corner assembly",                    type: "assembly",   subsystem: "susFrontUp",        owner: "kai",   status: "backlog",      priority: "high",     start: "2026-06-25", due: "2026-07-12", estimate: 10, mrl: 3 },
  // Powertrain rear-end assembly: engine intake + exhaust + diff
  { n: 38, title: "Rear powertrain dry-fit assembly",         type: "assembly",   subsystem: "engExhaust",        owner: "sam",   status: "backlog",      priority: "high",     start: "2026-07-22", due: "2026-08-05", estimate: 12, mrl: 3 },
  // Aero front-end assembly: undertray + front wing + bulkhead clearance
  { n: 39, title: "Aero front-end fit-up",                    type: "assembly",   subsystem: "aedFrontWing",      owner: "jo",    status: "backlog",      priority: "medium",   start: "2026-07-25", due: "2026-08-10", estimate: 10, mrl: 3 },

  // ── Outboards (cross-team subsystem: Suspension + Drivetrain + Brakes + DAQ) ──
  { n: 40, title: "Outboard corner integration",              type: "assembly",   subsystem: "outboards", subteams: ["suspension", "brakes", "drivetrain", "daq"], owner: "kai", status: "designing", priority: "high",   start: "2026-06-20", due: "2026-07-15", estimate: 12, mrl: 3 },
  { n: 41, title: "Wheel-speed sensor bracket",               type: "part",       subsystem: "outboards", subteams: ["suspension", "daq"],                          owner: "lin", status: "backlog",   priority: "medium", start: "2026-06-25", due: "2026-07-10", estimate: 6,  mrl: 3, part_file: "ws-sensor-bracket.sldprt" },
];

const tasksData: ReadonlyArray<TaskRow> = taskSeeds.map(buildTask);

// ---------------------------------------------------------------------------
// Dependencies — intentionally crossing subteam boundaries to exercise the
// per-subteam dependency view.
// ---------------------------------------------------------------------------

const depPairs: Array<[number, number, number?]> = [
  // Chassis internal
  [1, 4],   // bulkhead geometry → main hoop
  [4, 5],   // main hoop → roll hoop weld inspection
  [2, 4],   // bulkhead FEA → main hoop
  [1, 6],   // bulkhead geometry → mount bracket part

  // Suspension internal
  [7, 8],   // upright drawing → upright part
  [11, 8],  // rear geometry → front upright part (sanity check)

  // Engine internal
  [12, 13], // intake sweep → plenum CAD
  [13, 14], // plenum CAD → plenum part
  [14, 15], // plenum part → exhaust header (manifold integration)
  [13, 16], // plenum CAD → ECU calibration

  // Aero design internal
  [17, 19], // front wing CFD → undertray clearance analysis
  [18, 19], // undertray geometry → undertray clearance analysis
  [20, 39], // rear wing FEA → aero front-end fit-up

  // Aero design → Aero manufacturing
  [18, 21], // undertray geometry → female layup tool
  [20, 23], // rear wing FEA → trim fixture

  // Engine → Aero (intake plenum clearance affects undertray)
  [13, 19, 2], // plenum CAD → undertray clearance analysis (2-day lag)

  // Chassis → Engine (mount bracket required for engine fit)
  [6, 38],  // engine mount bracket → rear powertrain dry-fit

  // Chassis → DAQ (HV interlock blocks BMS work)
  [33, 34], // wiring diagram → BMS firmware
  [1, 34, 5], // bulkhead geometry → BMS firmware (mount real-estate, 5-day lag)

  // Brakes → Driver Interface (pedal-box assembly)
  [25, 36], // master cylinder selection → pedal box assembly
  [32, 36], // pedal box drawing → pedal box assembly
  [24, 37], // front caliper mount → front corner assembly

  // Suspension → Front corner assembly
  [8, 37],  // front upright part → front corner assembly

  // Drivetrain → rear powertrain assembly
  [27, 38], // diff CAD → rear powertrain dry-fit
  [29, 38], // sprocket carrier → rear powertrain dry-fit

  // Aero → final aero fit-up
  [21, 39], // layup tool → aero fit-up
  [18, 39], // undertray geometry → aero fit-up

  // Driver Interface → DAQ
  [30, 35], // steering wheel button mapping → driver dash UI

  // Outboards (cross-team) — corner integration pulls from sus/brk/drv/daq
  [8, 40],  // front upright part → outboard corner integration
  [24, 40], // front caliper mount → outboard corner integration
  [29, 40], // sprocket carrier → outboard corner integration
  [41, 40], // wheel-speed sensor bracket → outboard corner integration
];

const dependenciesData = depPairs.map(([predN, succN, lag = 0]) => ({
  predecessor_id: t(predN),
  successor_id: t(succN),
  dep_type: "FS" as const,
  lag_days: lag,
}));

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

const milestonesData: ReadonlyArray<Milestone> = [
  { id: ms(1), project_id: PROJECT_ID, name: "PDR",                target_date: "2026-08-15", type: "design_review", description: "Preliminary design review" },
  { id: ms(2), project_id: PROJECT_ID, name: "CDR",                target_date: "2026-10-15", type: "design_review", description: "Critical design review" },
  { id: ms(3), project_id: PROJECT_ID, name: "Roller car",         target_date: "2026-12-20", type: "integration",   description: "Rolling chassis with all major subsystems installed" },
  { id: ms(4), project_id: PROJECT_ID, name: "Test-ready car",     target_date: "2027-02-01", type: "validation",    description: "All systems operational, ready to begin track testing" },
  { id: ms(5), project_id: PROJECT_ID, name: "Southwest Shootout", target_date: "2027-03-28", type: "comp_event",    description: "SDM-hosted competition at home" },
  { id: ms(6), project_id: PROJECT_ID, name: "Unveil",             target_date: "2027-04-11", type: "gate",          description: "Public car reveal event" },
  { id: ms(7), project_id: PROJECT_ID, name: "Competition",        target_date: "2027-05-19", type: "comp_event",    description: "Formula SAE competition" },
];

// ---------------------------------------------------------------------------
// Pages — some at project level, some per-subteam
// ---------------------------------------------------------------------------

const pagesData: ReadonlyArray<Page> = [
  { id: p(1), project_id: PROJECT_ID, subteam_id: null,                       title: "SDM27 Charter",            icon: null, type: "doc",            parent_page_id: null, order_key: "a0" },
  { id: p(2), project_id: PROJECT_ID, subteam_id: subteams.chassis.id,        title: "Chassis PDR notes",        icon: null, type: "design_review",  parent_page_id: null, order_key: "a1" },
  { id: p(3), project_id: PROJECT_ID, subteam_id: null,                       title: "Last comp post-mortem",    icon: null, type: "post_mortem",    parent_page_id: null, order_key: "a2" },
  { id: p(4), project_id: PROJECT_ID, subteam_id: null,                       title: "Weekly standup — 5/27",    icon: null, type: "meeting_notes",  parent_page_id: null, order_key: "a3" },
  { id: p(5), project_id: PROJECT_ID, subteam_id: subteams.aeroDesign.id,     title: "Aero strategy 2026",       icon: null, type: "doc",            parent_page_id: null, order_key: "a4" },
  { id: p(6), project_id: PROJECT_ID, subteam_id: subteams.engine.id,         title: "Intake plenum design notes", icon: null, type: "design_review", parent_page_id: null, order_key: "a5" },
  { id: p(7), project_id: PROJECT_ID, subteam_id: subteams.brakes.id,         title: "Master cylinder sizing memo", icon: null, type: "doc",         parent_page_id: null, order_key: "a6" },
];

const blocksData: ReadonlyArray<Block> = [
  // SDM27 Charter
  { id: b(1),  page_id: p(1), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "SDM27 Charter" } },
  { id: b(2),  page_id: p(1), parent_block_id: null, order_key: "a1", type: "text",      props: { text: "Captures the SDM26 car's headline goals, competition targets, and team commitments." } },
  { id: b(3),  page_id: p(1), parent_block_id: null, order_key: "a2", type: "h2",        props: { text: "Goals" } },
  { id: b(4),  page_id: p(1), parent_block_id: null, order_key: "a3", type: "list_item", props: { text: "Pass tech at first competition without re-inspection" } },
  { id: b(5),  page_id: p(1), parent_block_id: null, order_key: "a4", type: "list_item", props: { text: "Score in the top half of endurance" } },
  { id: b(6),  page_id: p(1), parent_block_id: null, order_key: "a5", type: "list_item", props: { text: "Ship a rolling chassis by 9/15" } },
  { id: b(7),  page_id: p(1), parent_block_id: null, order_key: "a6", type: "callout",   props: { text: "Hard deadline: first start by 11/1. Every subteam owns a shakedown-ready part by that date." } },
  { id: b(8),  page_id: p(1), parent_block_id: null, order_key: "a7", type: "divider",   props: {} },
  { id: b(9),  page_id: p(1), parent_block_id: null, order_key: "a8", type: "h2",        props: { text: "Open items" } },
  { id: b(10), page_id: p(1), parent_block_id: null, order_key: "a9", type: "todo",      props: { text: "Confirm subteam taxonomy with leads", checked: true } },
  { id: b(11), page_id: p(1), parent_block_id: null, order_key: "aa", type: "todo",      props: { text: "Lock in competition registrations", checked: true } },

  // Chassis PDR notes
  { id: b(12), page_id: p(2), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Chassis PDR notes" } },
  { id: b(13), page_id: p(2), parent_block_id: null, order_key: "a1", type: "text",      props: { text: "Review covered front bulkhead geometry, main hoop tube selection, and engine-mount integration." } },
  { id: b(14), page_id: p(2), parent_block_id: null, order_key: "a2", type: "h3",        props: { text: "Action items" } },
  { id: b(15), page_id: p(2), parent_block_id: null, order_key: "a3", type: "todo",      props: { text: "Re-run bulkhead FEA with updated load case", checked: false } },
  { id: b(16), page_id: p(2), parent_block_id: null, order_key: "a4", type: "todo",      props: { text: "Send weld qual paperwork to mfg lead", checked: true } },
  { id: b(17), page_id: p(2), parent_block_id: null, order_key: "a5", type: "code",      props: { lang: "python", code: "# bulkhead frame load summary\nload_n = 8500  # N, FSAE 8.5 g forward\nsf = 1.5\nallowable = load_n * sf" } },

  // Post-mortem
  { id: b(18), page_id: p(3), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Last comp post-mortem" } },
  { id: b(19), page_id: p(3), parent_block_id: null, order_key: "a1", type: "callout",   props: { text: "What went well, what to keep, what to change for SDM26." } },
  { id: b(20), page_id: p(3), parent_block_id: null, order_key: "a2", type: "h2",        props: { text: "Keep" } },
  { id: b(21), page_id: p(3), parent_block_id: null, order_key: "a3", type: "list_item", props: { text: "Weekly subteam standups" } },
  { id: b(22), page_id: p(3), parent_block_id: null, order_key: "a4", type: "h2",        props: { text: "Change" } },
  { id: b(23), page_id: p(3), parent_block_id: null, order_key: "a5", type: "list_item", props: { text: "Lock dependency chains earlier in the year" } },

  // Standup notes
  { id: b(24), page_id: p(4), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Weekly standup — 5/27" } },
  { id: b(25), page_id: p(4), parent_block_id: null, order_key: "a1", type: "h3",        props: { text: "Subteam updates" } },
  { id: b(26), page_id: p(4), parent_block_id: null, order_key: "a2", type: "list_item", props: { text: "Chassis: bulkhead CAD on track, FEA pending" } },
  { id: b(27), page_id: p(4), parent_block_id: null, order_key: "a3", type: "list_item", props: { text: "Suspension: upright drawings out for review" } },
  { id: b(28), page_id: p(4), parent_block_id: null, order_key: "a4", type: "list_item", props: { text: "DAQ: HV interlock blocked on vendor lead time" } },
  { id: b(29), page_id: p(4), parent_block_id: null, order_key: "a5", type: "list_item", props: { text: "Aero Design: undertray clearance analysis waiting on Engine plenum CAD" } },

  // Aero strategy
  { id: b(30), page_id: p(5), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Aero strategy 2026" } },
  { id: b(31), page_id: p(5), parent_block_id: null, order_key: "a1", type: "text",      props: { text: "Hold drag down, hit a measured 200 N rear downforce target at 60 km/h, lock packaging with Engine and Chassis by CDR." } },
  { id: b(32), page_id: p(5), parent_block_id: null, order_key: "a2", type: "h3",        props: { text: "Cross-team checks" } },
  { id: b(33), page_id: p(5), parent_block_id: null, order_key: "a3", type: "todo",      props: { text: "Undertray vs. exhaust clearance review with Engine", checked: false } },
  { id: b(34), page_id: p(5), parent_block_id: null, order_key: "a4", type: "todo",      props: { text: "Rear wing mount load case with Chassis", checked: false } },

  // Engine intake plenum design notes
  { id: b(35), page_id: p(6), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Intake plenum design notes" } },
  { id: b(36), page_id: p(6), parent_block_id: null, order_key: "a1", type: "text",      props: { text: "Outputs from the runner length sweep, baseline plenum volume target, packaging constraints from Aero." } },
  { id: b(37), page_id: p(6), parent_block_id: null, order_key: "a2", type: "callout",   props: { text: "Final volume: 2.4 L. Runner length: 305 mm. Restrictor: 20 mm." } },

  // Brakes memo
  { id: b(38), page_id: p(7), parent_block_id: null, order_key: "a0", type: "h1",        props: { text: "Master cylinder sizing memo" } },
  { id: b(39), page_id: p(7), parent_block_id: null, order_key: "a1", type: "text",      props: { text: "Sizing chose 19 mm front and 17 mm rear master cylinders based on caliper bore + pedal force target of 250 N peak." } },
];

// ---------------------------------------------------------------------------
// Activity — seed events. New events from store mutations are appended with
// actor_id = CURRENT_USER_ID and subteam_ids derived from the target task.
// ---------------------------------------------------------------------------

const activityData: ReadonlyArray<Activity> = [
  {
    id: crypto.randomUUID(), project_id: PROJECT_ID, actor_id: users.kai.id,
    action: "status_changed", target_type: "task", target_id: t(7),
    target_name: "Front upright machining drawing",
    subteam_ids: [subteams.suspension.id],
    payload: { from: "designing", to: "needs_review" },
    created_at: "2026-05-26T17:42:00Z",
  },
  {
    id: crypto.randomUUID(), project_id: PROJECT_ID, actor_id: users.alex.id,
    action: "completed", target_type: "task", target_id: t(5),
    target_name: "Roll hoop weld inspection",
    subteam_ids: [subteams.chassis.id],
    payload: null,
    created_at: "2026-05-15T19:12:00Z",
  },
  {
    id: crypto.randomUUID(), project_id: PROJECT_ID, actor_id: users.lin.id,
    action: "created", target_type: "task", target_id: t(34),
    target_name: "BMS firmware bring-up",
    subteam_ids: [subteams.daq.id],
    payload: null,
    created_at: "2026-05-12T15:01:00Z",
  },
  {
    id: crypto.randomUUID(), project_id: PROJECT_ID, actor_id: users.jo.id,
    action: "linked", target_type: "task_dependency", target_id: t(19),
    target_name: "Undertray exhaust clearance analysis",
    subteam_ids: [subteams.aeroDesign.id, subteams.engine.id],
    payload: { predecessor: "Intake plenum CAD" },
    created_at: "2026-05-22T11:30:00Z",
  },
  {
    id: crypto.randomUUID(), project_id: PROJECT_ID, actor_id: users.maya.id,
    action: "reviewed", target_type: "task", target_id: t(25),
    target_name: "Master cylinder selection analysis",
    subteam_ids: [subteams.brakes.id],
    payload: { reason: "auto-flag from rev bump", rev: "C" },
    created_at: "2026-05-08T16:05:00Z",
  },
];

// ---------------------------------------------------------------------------
// Vendors (Build workspace)
// ---------------------------------------------------------------------------

const vendorsData: ReadonlyArray<Vendor> = [
  {
    id: vn(1), project_id: PROJECT_ID, name: "Cardinal CNC",
    category: "machining", contact_name: "Reza Haddad", email: "shop@cardinalcnc.com",
    phone: "480-555-0142", website: "cardinalcnc.com", location: "Tempe, AZ",
    processes: ["CNC", "Anodizing"],
    machining: { types: ["Mill", "Lathe"], features: ["Tool changer", "Auto feed"], axis_count: 5 },
    lead_time_days: 10, status: "preferred", notes: "5-axis mill; tight tolerance uprights. Student-team discount.",
  },
  {
    id: vn(2), project_id: PROJECT_ID, name: "Desert Waterjet",
    category: "waterjet", contact_name: "Priya Nadkarni", email: "cut@desertwaterjet.com",
    phone: "602-555-0188", website: "desertwaterjet.com", location: "Phoenix, AZ",
    processes: ["Waterjet", "Sheet metal"],
    machining: null,
    lead_time_days: 5, status: "active", notes: "Good for bracket blanks and gussets.",
  },
  {
    id: vn(3), project_id: PROJECT_ID, name: "Sun Valley Sheet Metal",
    category: "sheet_metal", contact_name: "Marcus Webb", email: "quotes@svsheetmetal.com",
    phone: "480-555-0210", website: null, location: "Mesa, AZ",
    processes: ["Laser", "Press brake", "Welding"],
    machining: null,
    lead_time_days: 7, status: "active", notes: null,
  },
  {
    id: vn(4), project_id: PROJECT_ID, name: "Apex Additive",
    category: "3d_print", contact_name: "Dana Liu", email: "hello@apexadditive.io",
    phone: "480-555-0301", website: "apexadditive.io", location: "Chandler, AZ",
    processes: ["SLS", "FDM", "SLA"],
    machining: null,
    lead_time_days: 4, status: "active", notes: "Nylon SLS for intake plenum prototypes.",
  },
  {
    id: vn(5), project_id: PROJECT_ID, name: "Carbon Forge Composites",
    category: "composites", contact_name: "Theo Marsh", email: "layup@carbonforge.com",
    phone: "623-555-0119", website: "carbonforge.com", location: "Glendale, AZ",
    processes: ["Prepreg layup", "Autoclave"],
    machining: null,
    lead_time_days: 21, status: "active", notes: "Autoclave capacity limited near comp season — book early.",
  },
  {
    id: vn(6), project_id: PROJECT_ID, name: "Grand Canyon Fasteners",
    category: "fasteners", contact_name: null, email: "sales@gcfasteners.com",
    phone: "602-555-0400", website: "gcfasteners.com", location: "Phoenix, AZ",
    processes: ["Hardware", "Aerospace fasteners"],
    machining: null,
    lead_time_days: 3, status: "inactive", notes: "Net-30 not set up yet.",
  },
];

// ---------------------------------------------------------------------------
// Build records — one per part-type task. Placeholder for Vault file state.
// ---------------------------------------------------------------------------

const f = (name: string): { name: string; present: boolean } => ({ name, present: true });
const missing = { name: "", present: false };

const buildRecordsData: ReadonlyArray<BuildRecord> = [
  { task_id: t(4),  part_file: f("main-hoop.sldprt"),       drawing_file: f("main-hoop-dwg.pdf"),       drawing_review: "pass" },
  { task_id: t(6),  part_file: f("mount-bracket.sldprt"),   drawing_file: f("mount-bracket-dwg.pdf"),   drawing_review: "pending" },
  { task_id: t(8),  part_file: f("front-upright.sldprt"),   drawing_file: f("front-upright-dwg.pdf"),   drawing_review: "fail" },
  { task_id: t(9),  part_file: f("a-arm-weldment.sldprt"),  drawing_file: missing,                      drawing_review: "not_submitted" },
  { task_id: t(14), part_file: f("intake-plenum.sldprt"),   drawing_file: f("intake-plenum-dwg.pdf"),   drawing_review: "pending" },
  { task_id: t(15), part_file: missing,                     drawing_file: missing,                      drawing_review: "not_submitted" },
  { task_id: t(21), part_file: f("fw-layup-tool.sldprt"),   drawing_file: f("fw-layup-tool-dwg.pdf"),   drawing_review: "pass" },
  { task_id: t(23), part_file: f("trim-fixture.sldprt"),    drawing_file: missing,                      drawing_review: "not_submitted" },
  { task_id: t(24), part_file: f("caliper-mount.sldprt"),   drawing_file: f("caliper-mount-dwg.pdf"),   drawing_review: "fail" },
  { task_id: t(29), part_file: f("sprocket-carrier.sldprt"),drawing_file: f("sprocket-carrier-dwg.pdf"),drawing_review: "pending" },
  { task_id: t(31), part_file: missing,                     drawing_file: missing,                      drawing_review: "not_submitted" },
];

// ---------------------------------------------------------------------------
// Comments — seeded drawing-review feedback surfaces on the task detail sheet.
// ---------------------------------------------------------------------------

const commentsData: ReadonlyArray<TaskComment> = [
  {
    id: cm(1), task_id: t(8), author_id: users.lin.id, kind: "drawing_review",
    body: "Datum scheme on sheet 2 is ambiguous — call out the bore as primary datum and re-dimension the bolt circle from it.",
    created_at: "2026-05-27T18:20:00Z",
  },
  {
    id: cm(2), task_id: t(24), author_id: users.lin.id, kind: "drawing_review",
    body: "Caliper mount drawing is missing the surface finish callout on the pad face and a title-block revision letter. Please revise and resubmit.",
    created_at: "2026-05-27T19:05:00Z",
  },
];

// ---------------------------------------------------------------------------
// Events — calendar entries that are not tasks (no start/end, free-text tags,
// taggable to one/many/all subteams).
// ---------------------------------------------------------------------------

const eventsData: ReadonlyArray<CalendarEvent> = [
  {
    id: ev(1), project_id: PROJECT_ID, title: "All-team kickoff",
    date: "2026-08-20", all_subteams: true, subteam_ids: [],
    type_tags: ["meeting"], description: "Season kickoff and goals review.",
  },
  {
    id: ev(2), project_id: PROJECT_ID, title: "Chassis weld day",
    date: "2026-09-05", all_subteams: false, subteam_ids: [subteams.chassis.id],
    type_tags: ["build day", "shop"], description: null,
  },
  {
    id: ev(3), project_id: PROJECT_ID, title: "Aero + Engine packaging sync",
    date: "2026-09-12", all_subteams: false,
    subteam_ids: [subteams.aeroDesign.id, subteams.engine.id],
    type_tags: ["review"], description: "Resolve intake-to-sidepod clearance.",
  },
];

// ---------------------------------------------------------------------------
// Getters
// ---------------------------------------------------------------------------

export async function getTasks(): Promise<ReadonlyArray<TaskRow>> { return tasksData; }
export async function getSubteams(): Promise<ReadonlyArray<Subteam>> { return Object.values(subteams); }
export async function getSubsystems(): Promise<ReadonlyArray<Subsystem>> { return Object.values(subsystems); }
export async function getUsers(): Promise<ReadonlyArray<User>> { return Object.values(users); }
export async function getDependencies() { return dependenciesData; }
export async function getMilestones(): Promise<ReadonlyArray<Milestone>> { return milestonesData; }
export async function getPages(): Promise<ReadonlyArray<Page>> { return pagesData; }
export async function getBlocks(): Promise<ReadonlyArray<Block>> { return blocksData; }
export async function getActivity(): Promise<ReadonlyArray<Activity>> { return activityData; }
export async function getVendors(): Promise<ReadonlyArray<Vendor>> { return vendorsData; }
export async function getComments(): Promise<ReadonlyArray<TaskComment>> { return commentsData; }
export async function getBuildRecords(): Promise<ReadonlyArray<BuildRecord>> { return buildRecordsData; }
export async function getEvents(): Promise<ReadonlyArray<CalendarEvent>> { return eventsData; }

// ---------------------------------------------------------------------------
// Projects — one fully-seeded example plus two empty live builds that keep the
// subteam org structure.
// ---------------------------------------------------------------------------

export function getProjectsSync(): ReadonlyArray<Project> {
  return [
    { id: PROJECT_ID, name: PROJECT_NAME, description: PROJECT_DESCRIPTION },
    { id: PROJECT_ID_SDM27, name: "SDM27", description: "Sun Devil Motorsports · 2026–27 build" },
    { id: PROJECT_ID_SDM27E, name: "SDM27e", description: "Sun Devil Motorsports · 2026–27 EV build" },
  ];
}

export async function getProjects(): Promise<ReadonlyArray<Project>> {
  return getProjectsSync();
}

// The org structure copied into every new/empty project.
export function getBaselineOrg(): BaselineOrg {
  return {
    subteams: Object.values(subteams),
    subsystems: Object.values(subsystems),
    users: Object.values(users),
  };
}

// All project working sets, keyed by project id. The example project gets the
// full seed; the live builds get the org structure only.
export function getAllProjectDataSync(): Record<string, ProjectData> {
  const org = getBaselineOrg();
  const emptyData = (): ProjectData => ({
    tasks: [],
    subteams: org.subteams.map((x) => ({ ...x })),
    subsystems: org.subsystems.map((x) => ({ ...x })),
    users: org.users.map((x) => ({ ...x })),
    dependencies: [],
    milestones: [],
    pages: [],
    blocks: [],
    activity: [],
    vendors: [],
    comments: [],
    buildRecords: [],
    events: [],
  });

  return {
    [PROJECT_ID]: {
      tasks: [...tasksData],
      subteams: org.subteams.map((x) => ({ ...x })),
      subsystems: org.subsystems.map((x) => ({ ...x })),
      users: org.users.map((x) => ({ ...x })),
      dependencies: [...dependenciesData],
      milestones: [...milestonesData],
      pages: [...pagesData],
      blocks: [...blocksData],
      activity: [...activityData],
      vendors: [...vendorsData],
      comments: [...commentsData],
      buildRecords: [...buildRecordsData],
      events: [...eventsData],
    },
    [PROJECT_ID_SDM27]: emptyData(),
    [PROJECT_ID_SDM27E]: emptyData(),
  };
}

export async function getAllProjectData(): Promise<Record<string, ProjectData>> {
  return getAllProjectDataSync();
}

// Synchronous seed payload for client-side hydration (the desktop tab and the
// PmApp root have no server component to await the async getters in).
export function seedHydrateInput() {
  return {
    projects: getProjectsSync(),
    projectData: getAllProjectDataSync(),
    activeProjectId: PROJECT_ID,
    currentUserId: CURRENT_USER_ID,
    baselineOrg: getBaselineOrg(),
  };
}

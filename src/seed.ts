import type { Db } from "./db.js";
import { hashPassword, id, nowIso, todaySP } from "./util.js";

/** Dados fictícios de demonstração, identificados como exemplo. Só entra com SEED_DEMO=1 ou npm run seed. */
export function seedDemo(db: Db, now = new Date()) {
  if (db.get("SELECT id FROM users WHERE email = 'capturas@velmia.example.com'")) return;
  const clinicId = id("cli");
  const userId = id("usr");
  const today = todaySP(now);
  const day = (offset: number) => todaySP(new Date(now.getTime() + offset * 864e5));
  const photo = (initials: string, bg: string) =>
    "data:image/svg+xml;base64," +
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="${bg}"/><text x="48" y="58" font-family="Arial" font-size="30" fill="#fff" text-anchor="middle">${initials}</text></svg>`,
    ).toString("base64");
  // Foto fictícia de demonstração (iniciais sobre neutro). Upload real continua
  // validado no servidor para PNG, JPEG ou WebP.
  db.tx(() => {
    db.run(
      "INSERT INTO clinics (id, name, plan, created_at) VALUES (?,?, 'clinica', ?)",
      clinicId,
      "Clínica Exemplo (dados fictícios)",
      nowIso(),
    );
    db.run(
      "INSERT INTO users (id, clinic_id, name, email, password_hash, created_at) VALUES (?,?,?,?,?,?)",
      userId,
      clinicId,
      "Edson Exemplo",
      "capturas@velmia.example.com",
      hashPassword("velmia-exemplo-2026"),
      nowIso(),
    );
    const ins1 = id("ins");
    const ins2 = id("ins");
    db.run(
      "INSERT INTO insurances (id, clinic_id, name, ans_code, payment_days, created_at) VALUES (?,?,?,?,?,?)",
      ins1,
      clinicId,
      "Saúde Exemplo",
      "000001",
      30,
      nowIso(),
    );
    db.run(
      "INSERT INTO insurances (id, clinic_id, name, ans_code, payment_days, created_at) VALUES (?,?,?,?,?,?)",
      ins2,
      clinicId,
      "Odonto Exemplo",
      "000002",
      20,
      nowIso(),
    );
    const proc: Record<string, string> = {};
    const procedures: [string, string, string, number][] = [
      ["consulta", "10101012", "Consulta médica", 25000],
      ["retorno", "10101039", "Retorno", 15000],
      ["limpeza", "81000030", "Profilaxia odontológica", 18000],
      ["restauracao", "85100031", "Restauração em resina", 32000],
      ["ecg", "40101010", "Eletrocardiograma", 12000],
    ];
    for (const [key, code, name, price] of procedures) {
      proc[key] = id("prc");
      db.run(
        "INSERT INTO procedures (id, clinic_id, code, name, base_price_cents, created_at) VALUES (?,?,?,?,?,?)",
        proc[key],
        clinicId,
        code,
        name,
        price,
        nowIso(),
      );
    }
    const prices: [string, string, number][] = [
      [ins1, proc.consulta, 14000],
      [ins1, proc.retorno, 9000],
      [ins1, proc.ecg, 7000],
      [ins2, proc.limpeza, 9000],
      [ins2, proc.restauracao, 16000],
    ];
    for (const [ins, prc, price] of prices)
      db.run(
        "INSERT INTO insurance_prices (id, clinic_id, insurance_id, procedure_id, price_cents) VALUES (?,?,?,?,?)",
        id("ipr"),
        clinicId,
        ins,
        prc,
        price,
      );
    const profs: Record<string, string> = {};
    const professionals: [string, string, string, string][] = [
      ["marina", "Dra. Marina Duarte", "Cardiologia", "CRM-EX 10001"],
      ["rafael", "Dr. Rafael Sales", "Odontologia", "CRO-EX 20002"],
      ["beatriz", "Dra. Beatriz Lima", "Clínica geral", "CRM-EX 10003"],
    ];
    for (const [key, name, specialty, council] of professionals) {
      profs[key] = id("pro");
      db.run(
        `INSERT INTO professionals (id, clinic_id, name, specialty, council, email, phone, photo, active, created_at)
        VALUES (?,?,?,?,?,?,?,?,1,?)`,
        profs[key],
        clinicId,
        name,
        specialty,
        council,
        `${key}@velmia.example.com`,
        "21 98888-0000",
        photo(
          name
            .replace(/^(Dra?\.)\s+/, "")
            .split(" ")
            .slice(0, 2)
            .map((w) => w[0])
            .join(""),
          "#5F6B7A",
        ),
        nowIso(),
      );
    }
    const rooms: Record<string, string> = {};
    for (const [key, name, kind] of [
      ["s1", "Sala 1", "Consultório"],
      ["s2", "Sala 2", "Odontologia"],
      ["s3", "Sala 3", "Exames"],
    ] as const) {
      rooms[key] = id("rom");
      db.run(
        "INSERT INTO rooms (id, clinic_id, name, kind, created_at) VALUES (?,?,?,?,?)",
        rooms[key],
        clinicId,
        name,
        kind,
        nowIso(),
      );
    }
    const patients: Record<string, string> = {};
    const patientRows: [string, string, string, string][] = [
      ["ana", "Ana Beatriz Costa", ins1, "ana@velmia.example.com"],
      ["carlos", "Carlos Eduardo Melo", ins2, "carlos@velmia.example.com"],
      ["fernanda", "Fernanda Rocha", ins1, "fernanda@velmia.example.com"],
      ["joao", "João Pedro Almeida", "", "joao@velmia.example.com"],
      ["luciana", "Luciana Prado", ins2, "luciana@velmia.example.com"],
      ["marcos", "Marcos Vinícius Dias", ins1, "marcos@velmia.example.com"],
    ];
    for (const [key, name, insuranceId, email] of patientRows) {
      patients[key] = id("pat");
      db.run(
        `INSERT INTO patients (id, clinic_id, name, document, birth_date, phone, email, insurance_id, insurance_card, notes, photo, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        patients[key],
        clinicId,
        name,
        "000.000.000-00",
        "1990-05-12",
        "21 97777-0000",
        email,
        insuranceId,
        insuranceId ? "EX-123456" : "",
        "Paciente fictício de demonstração.",
        photo(
          name
            .split(" ")
            .slice(0, 2)
            .map((w) => w[0])
            .join(""),
          "#8A94A3",
        ),
        nowIso(),
      );
    }
    const apts: [string, string, string, string, string, string, string, string, number][] = [
      // patient, prof, room, proc, ins, dayOffset+time, end, status, fitIn
      ["ana", "marina", "s1", "consulta", ins1, `${today}T08:00`, `${today}T08:40`, "atendido", 0],
      ["carlos", "rafael", "s2", "limpeza", ins2, `${today}T08:30`, `${today}T09:10`, "confirmado", 0],
      ["fernanda", "beatriz", "s3", "ecg", ins1, `${today}T09:00`, `${today}T09:30`, "confirmado", 0],
      ["joao", "marina", "s1", "retorno", "", `${today}T09:20`, `${today}T09:50`, "agendado", 1],
      ["luciana", "rafael", "s2", "restauracao", ins2, `${today}T10:00`, `${today}T11:00`, "agendado", 0],
      ["marcos", "beatriz", "s1", "consulta", ins1, `${today}T10:30`, `${today}T11:10`, "agendado", 0],
      ["ana", "marina", "s1", "retorno", ins1, `${day(-7)}T08:00`, `${day(-7)}T08:30`, "atendido", 0],
      ["carlos", "rafael", "s2", "limpeza", ins2, `${day(-6)}T09:00`, `${day(-6)}T09:40`, "faltou", 0],
      ["fernanda", "beatriz", "s1", "consulta", ins1, `${day(-5)}T10:00`, `${day(-5)}T10:40`, "atendido", 0],
      ["luciana", "rafael", "s2", "restauracao", ins2, `${day(1)}T08:00`, `${day(1)}T09:00`, "agendado", 0],
    ];
    const aptIds: string[] = [];
    for (const [pat, prof, room, prc, ins, starts, ends, status, fitIn] of apts) {
      const aptId = id("apt");
      aptIds.push(aptId);
      db.run(
        `INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, procedure_id,
        insurance_id, starts_at, ends_at, status, fit_in, notes, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        aptId,
        clinicId,
        patients[pat],
        profs[prof],
        rooms[room],
        proc[prc],
        ins,
        starts,
        ends,
        status,
        fitIn,
        fitIn ? "Encaixe autorizado pela recepção." : "",
        nowIso(),
      );
    }
    db.run(
      `INSERT INTO records (id, clinic_id, patient_id, appointment_id, professional_id, evolution, procedures_done, created_at)
      VALUES (?,?,?,?,?,?,?,?)`,
      id("rec"),
      clinicId,
      patients.ana,
      aptIds[0],
      profs.marina,
      "Paciente relata melhora da dispneia. Pressão 120/80, ausculta sem sopros. Medicação mantida; retorno em 30 dias.",
      "Consulta cardiológica e revisão de exames.",
      nowIso(),
    );
    db.run(
      `INSERT INTO records (id, clinic_id, patient_id, appointment_id, professional_id, evolution, procedures_done, created_at)
      VALUES (?,?,?,?,?,?,?,?)`,
      id("rec"),
      clinicId,
      patients.fernanda,
      aptIds[8],
      profs.beatriz,
      "Queixa de cefaleia há 3 dias, sem sinais de alarme. Oriento hidratação e retorno se piorar.",
      "Consulta clínica e aferição de pressão.",
      nowIso(),
    );
    const billRows: [number, string, string, number, number, string][] = [
      [6, "ana", ins1, 9000, 9000, day(-2)],
      [8, "fernanda", ins1, 14000, 0, day(10)],
      [0, "ana", ins1, 14000, 0, day(25)],
      [4, "luciana", ins2, 16000, 8000, day(-3)],
    ];
    const billIds: string[] = [];
    billRows.forEach(([aptIdx, pat, ins, amount, paid, due], i) => {
      const billId = id("bil");
      billIds.push(billId);
      db.run(
        `INSERT INTO bills (id, clinic_id, appointment_id, patient_id, insurance_id, guide_number,
        amount_cents, paid_cents, due_date, paid_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        billId,
        clinicId,
        aptIds[aptIdx],
        patients[pat],
        ins,
        `GUIA-${String(i + 1).padStart(5, "0")}`,
        amount,
        paid,
        due,
        paid ? day(-1) : "",
        nowIso(),
      );
    });
    db.run(
      `INSERT INTO glosas (id, clinic_id, bill_id, reason, amount_cents, status, appeal, created_at)
      VALUES (?,?,?,?,?, 'em_recurso', ?, ?)`,
      id("glo"),
      clinicId,
      billIds[3],
      "Código do procedimento divergente da tabela do convênio.",
      4000,
      "Reenviei a guia com o código corrigido e o relatório do atendimento.",
      nowIso(),
    );
  });
}

if (process.argv[1]?.endsWith("seed.js")) {
  const { Db } = await import("./db.js");
  const { demoBlockedInProduction } = await import("./env.js");
  if (demoBlockedInProduction()) {
    process.stderr.write(
      "Seed de demonstração bloqueado em produção (ALLOW_DEMO_IN_PRODUCTION=1 libera de propósito).\n",
    );
    process.exit(1);
  }
  seedDemo(new Db(process.env.DATABASE_PATH ?? "./velmia.db"));
}

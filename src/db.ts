import { DatabaseSync } from "node:sqlite";

export class Db {
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
    this.migrate();
  }
  run(sql: string, ...params: (string | number | null)[]) {
    return this.db.prepare(sql).run(...params);
  }
  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.db.prepare(sql).get(...params) as T | undefined;
  }
  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }
  tx<T>(fn: () => T): T {
    this.db.exec("BEGIN");
    try {
      const out = fn();
      this.db.exec("COMMIT");
      return out;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private migrate() {
    this.db.exec(`
CREATE TABLE IF NOT EXISTS clinics (id TEXT PRIMARY KEY, name TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'essencial', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS patients (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, document TEXT NOT NULL DEFAULT '', birth_date TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', insurance_id TEXT NOT NULL DEFAULT '', insurance_card TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS professionals (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, specialty TEXT NOT NULL DEFAULT '', council TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS insurances (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, ans_code TEXT NOT NULL DEFAULT '', payment_days INTEGER NOT NULL DEFAULT 30, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS procedures (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, code TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, base_price_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS insurance_prices (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, insurance_id TEXT NOT NULL, procedure_id TEXT NOT NULL, price_cents INTEGER NOT NULL, UNIQUE(insurance_id, procedure_id));
CREATE TABLE IF NOT EXISTS appointments (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, patient_id TEXT NOT NULL, professional_id TEXT NOT NULL, room_id TEXT NOT NULL, procedure_id TEXT NOT NULL DEFAULT '', insurance_id TEXT NOT NULL DEFAULT '', starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'agendado', fit_in INTEGER NOT NULL DEFAULT 0, notes TEXT NOT NULL DEFAULT '', reminder_sent_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, patient_id TEXT NOT NULL, appointment_id TEXT NOT NULL DEFAULT '', professional_id TEXT NOT NULL DEFAULT '', evolution TEXT NOT NULL, procedures_done TEXT NOT NULL DEFAULT '', attachment_name TEXT NOT NULL DEFAULT '', attachment_data TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bills (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, appointment_id TEXT NOT NULL DEFAULT '', patient_id TEXT NOT NULL, insurance_id TEXT NOT NULL DEFAULT '', guide_number TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_cents INTEGER NOT NULL DEFAULT 0, due_date TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS glosas (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, bill_id TEXT NOT NULL, reason TEXT NOT NULL, amount_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'aberta', appeal TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, resolved_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS charges (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, purpose TEXT NOT NULL, ref_id TEXT NOT NULL, provider TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', amount_cents INTEGER NOT NULL, installments INTEGER NOT NULL DEFAULT 1, checkout_url TEXT NOT NULL DEFAULT '', pix_code TEXT NOT NULL DEFAULT '', external_id TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS bill_payments (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, bill_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_on TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(provider, event_id));
`);
    this.addColumn("bills", "canceled_at", "TEXT NOT NULL DEFAULT ''");
    for (const table of ["patients", "rooms", "insurances", "procedures"])
      this.addColumn(table, "archived_at", "TEXT NOT NULL DEFAULT ''");
    this.addColumn("bill_payments", "method", "TEXT NOT NULL DEFAULT ''");
    this.addColumn("bill_payments", "reversed_at", "TEXT NOT NULL DEFAULT ''");
  }
  /** Bancos antigos ganham a coluna sem perder dados; banco novo já nasce sem ela e recebe aqui. */
  private addColumn(table: string, column: string, definition: string) {
    const has = this.all<{ name: string }>(`PRAGMA table_info(${table})`).some((c) => c.name === column);
    if (!has) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

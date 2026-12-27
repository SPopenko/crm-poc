import type {
  DatabaseConnection,
  Driver,
  QueryResult,
} from "https://esm.sh/kysely@0.27.2";
import {
  CompiledQuery,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type Generated,
} from "https://esm.sh/kysely@0.27.2";

export { CompiledQuery };
import type { PoolClient } from "https://deno.land/x/postgres@v0.17.0/mod.ts";
import { Pool } from "https://deno.land/x/postgres@v0.17.0/mod.ts";

// Database schema types
export interface CandidatesTable {
  id: Generated<number>;
  first_name: string | null;
  last_name: string | null;
  gender: string | null;
  title: string | null;
  email_jsonb: unknown | null; // JSONB array
  phone_jsonb: unknown | null; // JSONB array
  background: string | null;
  avatar: unknown | null; // JSONB
  first_seen: Date | null;
  last_seen: Date | null;
  has_newsletter: boolean | null;
  status: string | null;
  tags: number[] | null;
  unit_id: number | null;
  staff_id: number | null;
  linkedin_url: string | null;
  current_company: string | null;
  location: string | null;
  skills: string[];
  expected_salary: number | null;
  available_from: string | null;
  source: string | null;
  consent_legal_basis: string | null;
  consent_date: string | null;
  resume: unknown | null; // JSONB
  resume_text: string | null;
  pronouns: string | null;
  date_of_birth: string | null;
  citizenship: string | null;
  civilian_job: string | null;
  city: string | null;
  document_type: string | null;
  document_number: string | null;
  consent_source: string | null;
  candidate_code: string | null;
  intake: unknown | null;
}

interface CandidateIdAliasesTable {
  alias_code: string;
  candidate_id: number;
}

interface AuditLogTable {
  id: Generated<number>;
  entity: string;
  entity_id: number | null;
  action: string;
  field: string | null;
  old_value: unknown | null; // JSONB
  new_value: unknown | null; // JSONB
  staff_id: number | null;
}

interface TasksTable {
  id: Generated<number>;
  candidate_id: number;
  type: string | null;
  text: string | null;
  due_date: Date;
  done_date: Date | null;
  staff_id: number | null;
  application_id: number | null;
}

interface CandidateNotesTable {
  id: Generated<number>;
  candidate_id: number;
  text: string | null;
  date: Date | null;
  staff_id: number | null;
  status: string | null;
  attachments: unknown[] | null; // JSONB array
  application_id: number | null;
}

interface ApplicationsTable {
  id: Generated<number>;
  vacancy_id: number;
  candidate_id: number;
  stage_id: number;
  stage_entered_at: Date;
  rejection_reason: string | null;
  rejected_at: Date | null;
  submitted_at: Date | null;
  submitted_by: number | null;
}

interface PipelineStagesTable {
  id: Generated<number>;
  kind: string;
  position: number;
}

/** Stage history and interviews of an application */
interface ApplicationRecordsTable {
  id: Generated<number>;
  application_id: number;
}

interface RecommendationLettersTable {
  id: Generated<number>;
  application_id: number;
  candidate_id: number;
}

interface VacanciesTable {
  id: Generated<number>;
}

interface Database {
  candidates: CandidatesTable;
  tasks: TasksTable;
  candidate_notes: CandidateNotesTable;
  applications: ApplicationsTable;
  pipeline_stages: PipelineStagesTable;
  application_stage_changes: ApplicationRecordsTable;
  interviews: ApplicationRecordsTable;
  vacancies: VacanciesTable;
  recommendation_letters: RecommendationLettersTable;
  candidate_id_aliases: CandidateIdAliasesTable;
  audit_log: AuditLogTable;
}

// Deno Postgres Driver for Kysely
class DenoPostgresDriver implements Driver {
  private pool: Pool;
  private connections = new WeakMap<PoolClient, DatabaseConnection>();

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async init(): Promise<void> {
    // Connection pool is already initialized
  }

  async acquireConnection(): Promise<DatabaseConnection> {
    const client = await this.pool.connect();
    let connection = this.connections.get(client);

    if (!connection) {
      connection = new DenoPostgresConnection(client);
      this.connections.set(client, connection);
    }

    return connection;
  }

  async beginTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("begin"));
  }

  async commitTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("commit"));
  }

  async rollbackTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("rollback"));
  }

  async releaseConnection(connection: DatabaseConnection): Promise<void> {
    (connection as DenoPostgresConnection).release();
  }

  async destroy(): Promise<void> {
    await this.pool.end();
  }
}

class DenoPostgresConnection implements DatabaseConnection {
  private client: PoolClient;

  constructor(client: PoolClient) {
    this.client = client;
  }

  async executeQuery<O>(compiledQuery: CompiledQuery): Promise<QueryResult<O>> {
    const result = await this.client.queryObject<O>({
      text: compiledQuery.sql,
      args: compiledQuery.parameters as unknown[],
    });

    if (
      result.command === "INSERT" ||
      result.command === "UPDATE" ||
      result.command === "DELETE"
    ) {
      return {
        numAffectedRows: BigInt(result.rowCount ?? 0),
        rows: result.rows ?? [],
      };
    }

    return {
      rows: result.rows ?? [],
    };
  }

  streamQuery<O>(
    _compiledQuery: CompiledQuery,
    _chunkSize?: number,
  ): AsyncIterableIterator<QueryResult<O>> {
    throw new Error("Deno Postgres driver does not support streaming");
  }

  release() {
    this.client.release();
  }
}

// Create connection pool
// Use SUPABASE_DB_URL if available (production), otherwise fall back to local dev connection string
const connectionString =
  Deno.env.get("SUPABASE_DB_URL") ||
  "postgresql://postgres:postgres@db:5432/postgres";

const pool = new Pool(connectionString, 1); // Single connection for edge functions

// Create and export Kysely instance
export const db = new Kysely<Database>({
  dialect: {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => new DenoPostgresDriver(pool),
    createIntrospector: (db: Kysely<any>) => new PostgresIntrospector(db),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  },
});

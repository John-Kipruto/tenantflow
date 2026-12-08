import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
  Param,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  actor,
  requireRole,
  parse,
  pool,
  tx,
  hash,
  credentials,
} from "./common";
import { register, login } from "./auth";
import { canTransition } from "./workflow";
import { z } from "zod";
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 1,
});
const id = z.string().uuid();
const title = z.string().trim().min(1).max(200);
@Controller()
export class Api {
  @Get("health") health() {
    return { ok: true };
  }
  @Post("register") register(@Body() b: unknown) {
    return register(b);
  }
  @Post("login") login(@Body() b: unknown) {
    return login(b);
  }
  @Get("dashboard") async dashboard(@Headers("authorization") h: string) {
    const a = actor(h);
    const key = "dashboard:" + a.tenant;
    const cached = await redis.get(key).catch(() => null);
    if (cached) return JSON.parse(cached);
    const data = {
      workflows: (
        await pool.query(
          "SELECT status,count(*)::int AS count FROM workflows WHERE tenant_id=$1 GROUP BY status",
          [a.tenant],
        )
      ).rows,
      employees: (
        await pool.query(
          "SELECT count(*)::int AS count FROM users WHERE tenant_id=$1",
          [a.tenant],
        )
      ).rows[0].count,
    };
    await redis.set(key, JSON.stringify(data), "EX", 15).catch(() => null);
    return data;
  }
  @Get("employees") async employees(@Headers("authorization") h: string) {
    const a = actor(h);
    requireRole(a, "ADMIN");
    return (
      await pool.query(
        "SELECT id,email,role FROM users WHERE tenant_id=$1 ORDER BY email",
        [a.tenant],
      )
    ).rows;
  }
  @Post("employees") async employee(
    @Headers("authorization") h: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    requireRole(a, "ADMIN");
    const b = parse(
      credentials.extend({ role: z.enum(["MEMBER", "REVIEWER"]) }),
      body,
    );
    return tx(async (c) => {
      const u = (
        await c.query(
          "INSERT INTO users(tenant_id,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,email,role",
          [a.tenant, b.email, hash(b.password), b.role],
        )
      ).rows[0];
      await c.query(
        "INSERT INTO audit(tenant_id,actor_id,action,details) VALUES($1,$2,$3,$4)",
        [a.tenant, a.sub, "EMPLOYEE_CREATED", JSON.stringify({ id: u.id })],
      );
      return u;
    });
  }
  @Get("workflows") async workflows(@Headers("authorization") h: string) {
    const a = actor(h);
    return (
      await pool.query(
        "SELECT * FROM workflows WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100",
        [a.tenant],
      )
    ).rows;
  }
  @Post("workflows") async create(
    @Headers("authorization") h: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    const b = parse(
      z.object({ title, description: z.string().max(10000) }),
      body,
    );
    return tx(async (c) => {
      const w = (
        await c.query(
          "INSERT INTO workflows(tenant_id,created_by,title,description) VALUES($1,$2,$3,$4) RETURNING *",
          [a.tenant, a.sub, b.title, b.description],
        )
      ).rows[0];
      await c.query(
        "INSERT INTO audit(tenant_id,actor_id,action,details) VALUES($1,$2,$3,$4)",
        [a.tenant, a.sub, "WORKFLOW_CREATED", JSON.stringify({ id: w.id })],
      );
      return w;
    });
  }
  @Patch("workflows/:id") async transition(
    @Headers("authorization") h: string,
    @Param("id") raw: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    const wid = parse(id, raw);
    const b = parse(
      z.object({ status: z.enum(["SUBMITTED", "APPROVED", "REJECTED"]) }),
      body,
    );
    const result = await tx(async (c) => {
      const w = (
        await c.query(
          "SELECT * FROM workflows WHERE id=$1 AND tenant_id=$2 FOR UPDATE",
          [wid, a.tenant],
        )
      ).rows[0];
      if (!w) throw new NotFoundException();
      if (!canTransition(w.status, b.status))
        throw new ConflictException("Invalid transition");
      if (b.status === "SUBMITTED") {
        if (w.created_by !== a.sub) throw new ForbiddenException();
      } else {
        requireRole(a, "ADMIN", "REVIEWER");
        if (w.created_by === a.sub)
          throw new ForbiddenException("Self approval is forbidden");
      }
      const updated = (
        await c.query(
          "UPDATE workflows SET status=$1 WHERE id=$2 AND tenant_id=$3 RETURNING *",
          [b.status, wid, a.tenant],
        )
      ).rows[0];
      await c.query(
        "INSERT INTO audit(tenant_id,actor_id,action,details) VALUES($1,$2,$3,$4)",
        [
          a.tenant,
          a.sub,
          "WORKFLOW_" + b.status,
          JSON.stringify({ id: wid, previous: w.status }),
        ],
      );
      await c.query(
        "INSERT INTO notification_outbox(tenant_id,message) VALUES($1,$2)",
        [a.tenant, w.title + " " + b.status],
      );
      return updated;
    });
    await redis.del("dashboard:" + a.tenant).catch(() => null);
    return result;
  }
  @Get("documents") async docs(@Headers("authorization") h: string) {
    const a = actor(h);
    return (
      await pool.query(
        "SELECT id,name,content,created_at FROM documents WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100",
        [a.tenant],
      )
    ).rows;
  }
  @Post("documents") async doc(
    @Headers("authorization") h: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    const b = parse(
      z.object({ name: title, content: z.string().min(1).max(50000) }),
      body,
    );
    return (
      await pool.query(
        "INSERT INTO documents(tenant_id,name,content) VALUES($1,$2,$3) RETURNING id,name",
        [a.tenant, b.name, b.content],
      )
    ).rows[0];
  }
  @Get("notifications") async notifications(
    @Headers("authorization") h: string,
  ) {
    const a = actor(h);
    return (
      await pool.query(
        "SELECT * FROM notifications WHERE tenant_id=$1 ORDER BY id DESC LIMIT 100",
        [a.tenant],
      )
    ).rows;
  }
  @Get("audit") async audit(@Headers("authorization") h: string) {
    const a = actor(h);
    requireRole(a, "ADMIN", "REVIEWER");
    return (
      await pool.query(
        "SELECT * FROM audit WHERE tenant_id=$1 ORDER BY id DESC LIMIT 100",
        [a.tenant],
      )
    ).rows;
  }
  @Get("subscription") async subscription(@Headers("authorization") h: string) {
    const a = actor(h);
    return (
      (
        await pool.query("SELECT plan FROM subscriptions WHERE tenant_id=$1", [
          a.tenant,
        ])
      ).rows[0] || { plan: "FREE" }
    );
  }
  @Post("subscription") async plan(
    @Headers("authorization") h: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    requireRole(a, "ADMIN");
    const b = parse(z.object({ plan: z.enum(["FREE", "PRO"]) }), body);
    return tx(async (c) => {
      await c.query(
        "INSERT INTO subscriptions(tenant_id,plan) VALUES($1,$2) ON CONFLICT(tenant_id) DO UPDATE SET plan=EXCLUDED.plan,updated_at=now()",
        [a.tenant, b.plan],
      );
      await c.query(
        "INSERT INTO audit(tenant_id,actor_id,action,details) VALUES($1,$2,$3,$4)",
        [a.tenant, a.sub, "DEMO_PLAN_CHANGED", JSON.stringify(b)],
      );
      return b;
    });
  }
  @Get("tasks") async tasks(@Headers("authorization") h: string) {
    const a = actor(h);
    return (
      await pool.query(
        "SELECT * FROM tasks WHERE tenant_id=$1 ORDER BY due_at NULLS LAST",
        [a.tenant],
      )
    ).rows;
  }
  @Post("tasks") async task(
    @Headers("authorization") h: string,
    @Body() body: unknown,
  ) {
    const a = actor(h);
    requireRole(a, "ADMIN");
    const b = parse(
      z.object({
        title,
        assigneeId: id,
        dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
      body,
    );
    const row = (
      await pool.query(
        "INSERT INTO tasks(tenant_id,title,assignee_id,due_at) SELECT $1,$2,id,$4::date FROM users WHERE tenant_id=$1 AND id=$3 RETURNING *",
        [a.tenant, b.title, b.assigneeId, b.dueAt],
      )
    ).rows[0];
    if (!row) throw new NotFoundException("Assignee not found");
    return row;
  }
  @Patch("tasks/:id") async complete(
    @Headers("authorization") h: string,
    @Param("id") raw: string,
  ) {
    const a = actor(h);
    const row = (
      await pool.query(
        "UPDATE tasks SET status='DONE' WHERE tenant_id=$1 AND id=$2 AND ($3 OR assignee_id=$4) RETURNING *",
        [a.tenant, parse(id, raw), a.role === "ADMIN", a.sub],
      )
    ).rows[0];
    if (!row) throw new NotFoundException();
    return row;
  }
}

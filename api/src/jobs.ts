import { Queue, Worker } from "bullmq";
import { pool, tx } from "./common";
export function startJobs() {
  const url = new URL(process.env.REDIS_URL || "redis://localhost:6379");
  const connection = {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
  const queue = new Queue("tenant-notifications", { connection });
  const worker = new Worker(
    "tenant-notifications",
    async (job) => {
      await pool.query(
        "INSERT INTO notifications(tenant_id,message,event_id) VALUES($1,$2,$3) ON CONFLICT(event_id) DO NOTHING",
        [job.data.tenant_id, job.data.message, job.data.id],
      );
    },
    { connection },
  );
  worker.on("error", (e) => console.error("Worker", e.message));
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await tx(async (c) => {
        const rows = (
          await c.query(
            "SELECT * FROM notification_outbox WHERE (queued_at IS NULL OR queued_at<now()-interval '5 minutes') AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.event_id=notification_outbox.id) ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED",
          )
        ).rows;
        for (const row of rows) {
          await queue.add("notify", row, {
            jobId: row.id,
            attempts: 5,
            removeOnFail: true,
            removeOnComplete: true,
            backoff: { type: "exponential", delay: 1000 },
          });
          await c.query(
            "UPDATE notification_outbox SET queued_at=now() WHERE id=$1",
            [row.id],
          );
        }
      });
    } catch (e) {
      console.error("Notification relay", String(e));
    } finally {
      busy = false;
    }
  }, 2000);
}

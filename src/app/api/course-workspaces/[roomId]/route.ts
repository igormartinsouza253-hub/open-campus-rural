import { z } from "zod";
import { getPool } from "@/db";
import { requireRegisteredDevice } from "@/lib/auth";

const roomIdSchema = z.string().trim().min(3).max(120).regex(/^[a-z0-9.-]+$/i);
const workspaceSchema = z.object({
  courseCode: z.string().trim().min(2).max(30),
  courseName: z.string().trim().min(2).max(240),
  notes: z.string().max(30_000),
  tasks: z.array(z.object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(160),
    completed: z.boolean(),
    createdAt: z.iso.datetime(),
  })).max(250),
});

type WorkspaceRow = {
  notes: string;
  tasks: Array<{ id: string; title: string; completed: boolean; createdAt: string }>;
  updated_at: Date;
};

async function sessionAndRoom(context: RouteContext<"/api/course-workspaces/[roomId]">) {
  const [session, params] = await Promise.all([requireRegisteredDevice(), context.params]);
  return { session, roomId: roomIdSchema.parse(params.roomId) };
}

export async function GET(
  _request: Request,
  context: RouteContext<"/api/course-workspaces/[roomId]">,
) {
  try {
    const { session, roomId } = await sessionAndRoom(context);
    const result = await getPool().query<WorkspaceRow>(
      `SELECT notes, tasks, updated_at
       FROM course_workspaces
       WHERE user_id = $1 AND room_id = $2`,
      [session.userId, roomId],
    );
    const workspace = result.rows[0];
    return Response.json({
      workspace: workspace
        ? { notes: workspace.notes, tasks: workspace.tasks, updatedAt: workspace.updated_at.toISOString() }
        : null,
    });
  } catch (error) {
    const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message);
    return Response.json(
      { error: unauthorized ? "Sua sessão expirou." : "Não foi possível carregar seu espaço." },
      { status: unauthorized ? 401 : 400 },
    );
  }
}

export async function PUT(
  request: Request,
  context: RouteContext<"/api/course-workspaces/[roomId]">,
) {
  try {
    const [{ session, roomId }, workspace] = await Promise.all([
      sessionAndRoom(context),
      request.json().then((body) => workspaceSchema.parse(body)),
    ]);
    const result = await getPool().query<WorkspaceRow>(
      `INSERT INTO course_workspaces
         (user_id, room_id, course_code, course_name, notes, tasks, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, now())
       ON CONFLICT (user_id, room_id) DO UPDATE SET
         course_code = EXCLUDED.course_code,
         course_name = EXCLUDED.course_name,
         notes = EXCLUDED.notes,
         tasks = EXCLUDED.tasks,
         updated_at = now()
       RETURNING notes, tasks, updated_at`,
      [
        session.userId,
        roomId,
        workspace.courseCode,
        workspace.courseName,
        workspace.notes,
        JSON.stringify(workspace.tasks),
      ],
    );
    const saved = result.rows[0];
    return Response.json({
      workspace: { notes: saved.notes, tasks: saved.tasks, updatedAt: saved.updated_at.toISOString() },
    });
  } catch (error) {
    const invalid = error instanceof z.ZodError;
    return Response.json(
      { error: invalid ? "Os dados do seu espaço são inválidos." : "Não foi possível salvar seu espaço." },
      { status: invalid ? 400 : 500 },
    );
  }
}

import { clerkClient } from "@clerk/nextjs/server";
import { getPool } from "@/db";
import { requireAppUser } from "@/lib/auth";
import { deleteOneDriveAppFolder } from "@/lib/onedrive";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await requireAppUser();
    const pool = getPool();
    const userId = session.userId;
    const [
      account, profile, courses, meetings, assessments, events, complementary,
      notes, courseWorkspaces, noticeStates, materialFolders, materials, recordings, materialReferences, push,
    ] = await Promise.all([
      pool.query("SELECT email, created_at FROM app_users WHERE id=$1", [userId]),
      pool.query("SELECT course_name, current_period, entry_period, curriculum_code, required_hours, updated_at FROM academic_profiles WHERE user_id=$1", [userId]),
      pool.query("SELECT id, code, name, period, class_code, professor, status, hours, schedule_code, attendance_percent, start_date, end_date, created_at, updated_at FROM manual_courses WHERE user_id=$1 ORDER BY period, code", [userId]),
      pool.query("SELECT id, course_id, day, day_label, start_time, end_time, location, created_at FROM manual_course_meetings WHERE user_id=$1", [userId]),
      pool.query("SELECT id, course_id, group_label, label, grade, weight, max_grade, due_date, created_at, updated_at FROM manual_course_assessments WHERE user_id=$1", [userId]),
      pool.query("SELECT id, course_id, title, description, start_date, end_date, category, course_code, created_at, updated_at FROM manual_calendar_events WHERE user_id=$1", [userId]),
      pool.query("SELECT id, submitted_at, category, type, description, hours, status, created_at, updated_at FROM manual_complementary_activities WHERE user_id=$1", [userId]),
      pool.query("SELECT data, revision, created_at, updated_at FROM notes_workspaces WHERE user_id=$1", [userId]),
      pool.query("SELECT id, room_id, course_code, course_name, notes, tasks, created_at, updated_at FROM course_workspaces WHERE user_id=$1", [userId]),
      pool.query("SELECT notice_id, read_at, archived, updated_at FROM notice_states WHERE user_id=$1", [userId]),
      pool.query("SELECT id, notebook_id, parent_id, name, created_at, updated_at FROM notebook_material_folders WHERE user_id=$1", [userId]),
      pool.query("SELECT id, notebook_id, notebook_name, course_code, period, folder_id, object_id, display_name, original_name, mime_type, size_bytes, source, deleted_at, created_at, updated_at FROM notebook_material_files WHERE user_id=$1", [userId]),
      pool.query("SELECT id, note_id, course_code, course_name, period, lesson_label, title, file_name, mime_type, object_id, size_bytes, duration_seconds, transcript, summary, status, created_at, updated_at FROM lecture_recordings WHERE user_id=$1", [userId]),
      pool.query("SELECT id, material_id, note_id, kind, created_at FROM notebook_material_references WHERE user_id=$1", [userId]),
      pool.query("SELECT preferences, created_at FROM push_subscriptions WHERE user_id=$1", [userId]),
    ]);
    const clerkUser = await clerkClient()
      .then((client) => client.users.getUser(session.clerkUserId))
      .catch(() => null);

    return Response.json({
      exportedAt: new Date().toISOString(),
      formatVersion: 1,
      account: account.rows[0] ?? null,
      clerkIdentity: clerkUser ? {
        id: clerkUser.id,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        username: clerkUser.username,
        primaryEmailAddressId: clerkUser.primaryEmailAddressId,
        emailAddresses: clerkUser.emailAddresses.map(({ id, emailAddress }) => ({ id, emailAddress })),
      } : null,
      academicProfile: profile.rows[0] ?? null,
      courses: courses.rows,
      meetings: meetings.rows,
      assessments: assessments.rows,
      calendarEvents: events.rows,
      complementaryActivities: complementary.rows,
      notebooks: notes.rows[0] ?? null,
      courseWorkspaces: courseWorkspaces.rows,
      noticeStates: noticeStates.rows,
      materialFolders: materialFolders.rows,
      materials: materials.rows,
      recordings: recordings.rows,
      materialReferences: materialReferences.rows,
      notificationPreferences: push.rows,
      limitations: [
        "O JSON inclui metadados dos materiais e gravações, mas não incorpora os bytes dos arquivos armazenados no banco.",
        "Arquivos guardados no OneDrive permanecem na conta Microsoft do usuário e devem ser exportados separadamente.",
      ],
    }, {
      headers: {
        "content-disposition": 'attachment; filename="campus-rural-dados.json"',
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return Response.json({ error: "Não foi possível exportar os dados desta conta." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAppUser();
    const body = await request.json().catch(() => null) as { confirmation?: unknown } | null;
    if (body?.confirmation !== "EXCLUIR") {
      return Response.json({ error: 'Confirme a exclusão digitando "EXCLUIR".' }, { status: 400 });
    }

    try {
      await deleteOneDriveAppFolder(session.userId);
    } catch {
      return Response.json({
        error: "Não foi possível remover a pasta do aplicativo no OneDrive. Nenhum dado local foi excluído; reconecte o OneDrive ou remova a pasta do aplicativo e tente novamente.",
      }, { status: 502 });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("DELETE FROM notebook_material_references WHERE user_id=$1", [session.userId]);
      await client.query("DELETE FROM lecture_recordings WHERE user_id=$1", [session.userId]);
      await client.query("DELETE FROM notebook_material_files WHERE user_id=$1", [session.userId]);
      await client.query("DELETE FROM notebook_material_objects WHERE user_id=$1", [session.userId]);
      await client.query("DELETE FROM notebook_material_folders WHERE user_id=$1", [session.userId]);
      await client.query("DELETE FROM app_users WHERE id=$1", [session.userId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    try {
      const clerk = await clerkClient();
      await clerk.users.deleteUser(session.clerkUserId);
      return Response.json({ deleted: true, identityDeleted: true });
    } catch {
      return Response.json({
        deleted: true,
        identityDeleted: false,
        warning: "Os dados da aplicação foram excluídos, mas a conta de autenticação não pôde ser removida automaticamente. Solicite a exclusão ao suporte do operador.",
      }, { status: 202 });
    }
  } catch {
    return Response.json({ error: "Não foi possível concluir a exclusão da conta." }, { status: 500 });
  }
}

import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isAdmin } from "@/lib/admin/auth";
import { uploadRules, uploadsEnabled } from "@/lib/admin/uploads";

// Gives the signed-in admin's browser the permission to send one file straight
// to the file store: the file itself never passes through this server. The
// permission is limited to one kind of file, its formats and its size. The
// file's address comes back to the browser, which keeps it in the draft.
export async function POST(request: Request): Promise<Response> {
  // Like every admin address, it does not exist for anyone else.
  if (!(await isAdmin())) return new Response(null, { status: 404 });
  if (!uploadsEnabled()) return Response.json({ error: "Stockage des fichiers non configuré." }, { status: 503 });

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return Response.json({ error: "Envoi refusé." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const rules = uploadRules(clientPayload, pathname);
        if (!rules) throw new Error("upload refused");
        return rules;
      },
    });
    return Response.json(result);
  } catch (error) {
    console.error("upload", error instanceof Error ? error.name : error);
    return Response.json({ error: "Envoi refusé." }, { status: 400 });
  }
}

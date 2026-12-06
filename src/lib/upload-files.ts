import { prisma } from "@/lib/prisma";
import { getSupabaseObjectPath, getSupabaseStorage } from "@/lib/supabase-storage";

export async function removeUnreferencedUpload(fileUrl: string | null | undefined): Promise<void> {
  if (!fileUrl) return;
  const objectPath = getSupabaseObjectPath(fileUrl);

  const [materials, submissions, avatars] = await Promise.all([
    prisma.courseMaterial.count({ where: { fileUrl } }),
    prisma.sheetSubmission.count({ where: { fileUrl } }),
    prisma.user.count({ where: { avatarUrl: fileUrl } }),
  ]);
  if (materials + submissions + avatars > 0) return;

  const { client, bucket } = getSupabaseStorage();
  const { error } = await client.storage.from(bucket).remove([objectPath]);
  if (error) throw error;
}

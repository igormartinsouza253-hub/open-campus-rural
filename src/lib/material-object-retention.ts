export const MATERIAL_OBJECT_RETENTION_SQL = `NOT EXISTS (SELECT 1 FROM notebook_material_files file WHERE file.object_id=object.id) AND NOT EXISTS (SELECT 1 FROM lecture_recordings recording WHERE recording.object_id=object.id)`;

export function canDeleteMaterialObject(references: { materialFiles: number; recordings: number }) {
  return references.materialFiles === 0 && references.recordings === 0;
}

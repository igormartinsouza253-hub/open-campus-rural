import type { Metadata } from "next";
import { NotesCampus } from "@/components/notes-campus";

export const metadata: Metadata = {
  title: "Notes Campus",
  description: "Cadernos e notas conectados às suas matérias.",
};

export default function NotesCampusPage() {
  return <NotesCampus />;
}

"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const DAYS = [
  { value: "1", label: "Segunda-feira" },
  { value: "2", label: "Terça-feira" },
  { value: "3", label: "Quarta-feira" },
  { value: "4", label: "Quinta-feira" },
  { value: "5", label: "Sexta-feira" },
  { value: "6", label: "Sábado" },
] as const;

export function CreateCourseDialog({
  defaultPeriod = "2026.1",
  triggerLabel = "Cadastrar disciplina",
  triggerVariant = "default",
}: {
  defaultPeriod?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
}) {
  const { createCourse, addMeeting, syncing } = useAcademic();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [period, setPeriod] = useState(defaultPeriod);
  const [classCode, setClassCode] = useState("");
  const [professor, setProfessor] = useState("");
  const [hours, setHours] = useState("60");
  const [status, setStatus] = useState<"CURSANDO" | "APROVADO" | "REPROVADO" | "TRANCADO">("CURSANDO");
  const [includeMeeting, setIncludeMeeting] = useState(true);
  const [day, setDay] = useState("1");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const courseId = await createCourse({
      code: code.trim(),
      name: name.trim(),
      period: period.trim(),
      classCode: classCode.trim(),
      professor: professor.trim() || null,
      hours: hours ? Number(hours) : null,
      status,
    });
    if (!courseId) return;
    if (includeMeeting && startTime && endTime && endTime > startTime) {
      await addMeeting({
        courseId,
        day: Number(day),
        startTime,
        endTime,
        location: location.trim() || null,
      });
    }
    setCode("");
    setName("");
    setClassCode("");
    setProfessor("");
    setLocation("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={triggerVariant} />}>
        <Plus />
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl p-5 sm:max-w-xl sm:p-6">
        <DialogHeader>
          <DialogTitle>Cadastrar disciplina</DialogTitle>
          <DialogDescription>Adicione uma disciplina manualmente para acompanhar horários, notas e anotações.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="course-code">Código</Label>
              <Input id="course-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: EX101" required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="course-period">Período</Label>
              <Input id="course-period" value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="Ex.: 2026.1" required />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="course-name">Nome da disciplina</Label>
            <Input id="course-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Algoritmos e Estruturas de Dados" required />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="course-class">Turma</Label>
              <Input id="course-class" value={classCode} onChange={(e) => setClassCode(e.target.value)} placeholder="Ex.: T01" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="course-hours">Carga horária (h)</Label>
              <Input id="course-hours" type="number" min={1} max={600} value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
            <div className="col-span-2 grid gap-1.5 sm:col-span-1">
              <Label>Situação</Label>
              <Select value={status} onValueChange={(v) => setStatus((v || "CURSANDO") as typeof status)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CURSANDO">Cursando</SelectItem>
                  <SelectItem value="APROVADO">Aprovado</SelectItem>
                  <SelectItem value="REPROVADO">Reprovado</SelectItem>
                  <SelectItem value="TRANCADO">Trancado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="course-professor">Docente (opcional)</Label>
            <Input id="course-professor" value={professor} onChange={(e) => setProfessor(e.target.value)} placeholder="Nome do professor" />
          </div>
          <div className="rounded-2xl border bg-muted/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="include-meeting" className="cursor-pointer font-medium">Adicionar horário inicial</Label>
              <input id="include-meeting" type="checkbox" checked={includeMeeting} onChange={(e) => setIncludeMeeting(e.target.checked)} className="size-4 accent-primary" />
            </div>
            {includeMeeting && (
              <div className="mt-3 grid gap-3">
                <div className="grid gap-1.5">
                  <Label>Dia da semana</Label>
                  <Select value={day} onValueChange={(v) => setDay(v || "1")}>
                    <SelectTrigger className="w-full"><SelectValue>{DAYS.find((d) => d.value === day)?.label}</SelectValue></SelectTrigger>
                    <SelectContent>
                      {DAYS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="meeting-start">Início</Label>
                    <Input id="meeting-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required={includeMeeting} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="meeting-end">Término</Label>
                    <Input id="meeting-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required={includeMeeting} />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="meeting-location">Sala / local (opcional)</Label>
                  <Input id="meeting-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ex.: P1 · Sala 101" />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={syncing || !code.trim() || !name.trim() || !period.trim()}>Salvar disciplina</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMeetingDialog({ courseId }: { courseId: string }) {
  const { addMeeting, syncing } = useAcademic();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState("1");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ok = await addMeeting({
      courseId,
      day: Number(day),
      startTime,
      endTime,
      location: location.trim() || null,
    });
    if (ok) {
      setLocation("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Plus />
        Adicionar horário
      </DialogTrigger>
      <DialogContent className="rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle>Novo horário semanal</DialogTitle>
          <DialogDescription>Adicione um dia e horário de aula para esta disciplina.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Dia da semana</Label>
            <Select value={day} onValueChange={(v) => setDay(v || "1")}>
              <SelectTrigger className="w-full"><SelectValue>{DAYS.find((d) => d.value === day)?.label}</SelectValue></SelectTrigger>
              <SelectContent>
                {DAYS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="add-meeting-start">Início</Label>
              <Input id="add-meeting-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="add-meeting-end">Término</Label>
              <Input id="add-meeting-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-meeting-location">Sala / local</Label>
            <Input id="add-meeting-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ex.: ICE · Sala 202" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={syncing || endTime <= startTime}>Salvar horário</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddAssessmentDialog({ courseId }: { courseId: string }) {
  const { addAssessment, syncing } = useAcademic();
  const [open, setOpen] = useState(false);
  const [groupLabel, setGroupLabel] = useState("Geral");
  const [label, setLabel] = useState("");
  const [grade, setGrade] = useState("");
  const [weight, setWeight] = useState("1");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ok = await addAssessment({
      courseId,
      groupLabel: groupLabel.trim() || "Geral",
      label: label.trim(),
      grade: grade.trim() === "" ? null : Number(grade),
      weight: weight ? Number(weight) : 1,
    });
    if (ok) {
      setLabel("");
      setGrade("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Plus />
        Adicionar avaliação
      </DialogTrigger>
      <DialogContent className="rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle>Nova avaliação</DialogTitle>
          <DialogDescription>Cadastre provas ou trabalhos e acompanhe sua média calculada.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="assess-label">Nome da avaliação</Label>
            <Input id="assess-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: P1" required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="assess-grade">Nota (0–10)</Label>
              <Input id="assess-grade" type="number" step="0.1" min={0} max={100} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="Opcional" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="assess-weight">Peso</Label>
              <Input id="assess-weight" type="number" step="0.1" min={0.1} max={100} value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="assess-group">Unidade</Label>
              <Input id="assess-group" value={groupLabel} onChange={(e) => setGroupLabel(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={syncing || !label.trim()}>Salvar avaliação</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteCourseButton({ courseId, onDeleted }: { courseId: string; onDeleted?: () => void }) {
  const { deleteCourse, syncing } = useAcademic();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
      disabled={syncing}
      onClick={() => void deleteCourse(courseId).then((ok) => { if (ok) onDeleted?.(); })}
    >
      <Trash2 />
      Remover disciplina
    </Button>
  );
}

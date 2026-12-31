import assert from "node:assert/strict";
import test from "node:test";
import { upcomingOfficialEvents } from "./official-events.ts";

test("mostra somente datas de hoje em diante, da mais próxima para a mais distante", () => {
  const events = [
    { startDate: "10/12/2026", endDate: "12/12/2026", title: "Passado" },
    { startDate: "20/01/2027", endDate: "20/01/2027", title: "Depois" },
    { startDate: "31/12/2026", endDate: "31/12/2026", title: "Hoje" },
    { startDate: "05/01/2027", endDate: "08/01/2027", title: "Próximo" },
  ];
  const result = upcomingOfficialEvents(events, new Date(2026, 11, 31));
  assert.deepEqual(result.map((event) => event.title), ["Hoje", "Próximo", "Depois"]);
});

test("mantém evento em andamento, remove encerrado ontem e mantém futuro", () => {
  const events = [
    { startDate: "20/12/2026", endDate: "30/12/2026", title: "Encerrado ontem" },
    { startDate: "28/12/2026", endDate: "31/12/2026", title: "Em andamento" },
    { startDate: "28/12/2026", endDate: "02/01/2027", title: "Em andamento longo" },
    { startDate: "05/01/2027", endDate: "06/01/2027", title: "Futuro" },
  ];
  const result = upcomingOfficialEvents(events, new Date(2026, 11, 31));
  assert.deepEqual(result.map((event) => event.title), ["Em andamento", "Em andamento longo", "Futuro"]);
});

import assert from "node:assert/strict";
import test from "node:test";
import { campusPlacePhoto, compactCampusClassroomLabel } from "./campus-locations.ts";

test("não usa a ilustração do P1 como imagem genérica de outros prédios", () => {
  assert.equal(campusPlacePhoto("pap"), undefined);
  assert.equal(campusPlacePhoto("local-desconhecido"), undefined);
  assert.equal(campusPlacePhoto("pavilhao-central")?.label, "Pavilhão Central (P1)");
});

test("associa ilustrações conceituais aos prédios identificados", () => {
  assert.equal(campusPlacePhoto("pitagoras")?.src, "/campus/pitagoras-ilustracao.svg");
  assert.equal(campusPlacePhoto("ice")?.src, "/campus/ice-ilustracao.svg");
  assert.equal(campusPlacePhoto("instituto-educacao")?.src, "/campus/instituto-educacao-ilustracao.svg");
});

test("resume o local de aula para o card móvel", () => {
  assert.equal(compactCampusClassroomLabel("PAVILHÃO DE AULAS TEÓRICAS - 999"), "PAT · 999");
  assert.equal(compactCampusClassroomLabel("Pavilhão de Aulas Práticas - Sala 999"), "PAP · 999");
  assert.equal(compactCampusClassroomLabel("Instituto de Ciências Exatas - Sala 999A"), "ICE · 999A");
  assert.equal(compactCampusClassroomLabel("Pavilhão de Aulas Teóricas"), "PAT");
});

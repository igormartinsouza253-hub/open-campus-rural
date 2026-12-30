import assert from "node:assert/strict";
import test from "node:test";
import { CAMPUS_CONFIG } from "./campus-config.ts";
import { campusPlacePhoto, compactCampusClassroomLabel, resolveCampusPlace } from "./campus-locations.ts";

test("configuração define instituição, campus, centro, zoom e locais", () => {
  assert.ok(CAMPUS_CONFIG.institutionName.length > 0);
  assert.ok(CAMPUS_CONFIG.campusName.length > 0);
  assert.ok(CAMPUS_CONFIG.center.latitude >= -90 && CAMPUS_CONFIG.center.latitude <= 90);
  assert.ok(CAMPUS_CONFIG.center.longitude >= -180 && CAMPUS_CONFIG.center.longitude <= 180);
  assert.ok(CAMPUS_CONFIG.initialZoom > 0);
  assert.ok(CAMPUS_CONFIG.places.length > 0);
});

test("resolve locais e ilustrações somente a partir da configuração", () => {
  assert.equal(resolveCampusPlace("Pavilhão de Aulas Teóricas")?.id, "pat");
  assert.equal(campusPlacePhoto("pap"), undefined);
  assert.equal(campusPlacePhoto("local-desconhecido"), undefined);
  assert.equal(campusPlacePhoto("pavilhao-central")?.label, "Pavilhão Central (P1)");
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

import assert from "node:assert/strict";
import test from "node:test";
import { recordingExtension } from "./notes-recordings.ts";

test("escolhe extensões compactas compatíveis com o gravador", () => {
  assert.equal(recordingExtension("audio/webm;codecs=opus"), "webm");
  assert.equal(recordingExtension("audio/mp4"), "m4a");
  assert.equal(recordingExtension("audio/ogg"), "ogg");
});

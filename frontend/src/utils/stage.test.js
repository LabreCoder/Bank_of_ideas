import test from "node:test";
import assert from "node:assert/strict";
import { ideaStage, planningStatusByIdea, stageFromPlanningStatus } from "./stage.js";

test("planning status maps to the maturity stage", () => {
  assert.equal(stageFromPlanningStatus("Not Started"), "shaping");
  assert.equal(stageFromPlanningStatus("Under Review"), "shaping");
  assert.equal(stageFromPlanningStatus("Started"), "progress");
  assert.equal(stageFromPlanningStatus("In Development"), "progress");
  assert.equal(stageFromPlanningStatus("Completed"), "shipped");
  assert.equal(stageFromPlanningStatus("Cancelled"), "archived");
  assert.equal(stageFromPlanningStatus("Unknown"), "shaping");
});

test("idea without planning is a draft", () => {
  assert.equal(ideaStage({ execution_status: "Free" }, undefined), "draft");
  assert.equal(ideaStage({ execution_status: "In Planning" }, undefined), "shaping");
  assert.equal(ideaStage({ execution_status: "In Planning" }, "Completed"), "shipped");
});

test("planningStatusByIdea reads idea_id or idea.id", () => {
  const map = planningStatusByIdea([
    { idea_id: 1, status: "Started" },
    { idea: { id: 2 }, status: "Completed" },
  ]);
  assert.equal(map.get(1), "Started");
  assert.equal(map.get(2), "Completed");
});

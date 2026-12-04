import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCategoryAverages,
  calculateStudentPeriodSummary,
  formatAverageScore,
} from "../src/lib/gradeCalculations.js";
import { getCriteriaType } from "../src/lib/pedagogicalReportEngine.js";

test("getCriteriaType classifies Clases, TPs (including TP1/TP°2/TP Evaluativo) and Exámenes accurately", () => {
  assert.equal(getCriteriaType("[Examen] Ecuaciones"), "exam");
  assert.equal(getCriteriaType("[TP] Polinomios"), "assignment");
  assert.equal(getCriteriaType("[Clase] Participación"), "class");

  // Unprefixed TP variants that previously failed word-boundary matching or collided with 'evaluación'
  assert.equal(getCriteriaType("TP1"), "assignment");
  assert.equal(getCriteriaType("TP 2 - Fracciones"), "assignment");
  assert.equal(getCriteriaType("TP°3 Funciones"), "assignment");
  assert.equal(getCriteriaType("TPN1 Diagnóstico"), "assignment");
  assert.equal(getCriteriaType("TP Evaluativo"), "assignment");
  assert.equal(getCriteriaType("Trabajo Práctico N° 4"), "assignment");
  assert.equal(getCriteriaType("Guía de ejercicios 1"), "assignment");
  assert.equal(getCriteriaType("Entrega de carpeta"), "assignment");

  // Unprefixed Exam variants
  assert.equal(getCriteriaType("Examen Parcial 1"), "exam");
  assert.equal(getCriteriaType("Evaluación Integradora"), "exam");
  assert.equal(getCriteriaType("Prueba escrita"), "exam");
  assert.equal(getCriteriaType("Recuperatorio 1C"), "exam");

  // Regular class criteria
  assert.equal(getCriteriaType("Participación en clase"), "class");
  assert.equal(getCriteriaType("Resolución en pizarrón"), "class");
});

test("calculateCategoryAverages normalizes mixed scales (/10 and /100) to base 10 per criterion", () => {
  const criteria = [
    { id: "e1", name: "[Examen] Parcial 1", max_score: 10 },
    { id: "e2", name: "[Examen] Parcial 2", max_score: 100 },
  ];
  const scores = { e1: 8, e2: 50 }; // 8.0 and 5.0 -> 6.5

  const res = calculateCategoryAverages(criteria, (c) => scores[c.id]);
  assert.equal(res.examAvg, 6.5);
  assert.equal(res.classAvg, null);
  assert.equal(res.tpAvg, null);
  assert.equal(res.overallAvg, 6.5);
});

test("calculateCategoryAverages separates Clases, TPs and Exámenes and averages active categories equally", () => {
  // Simulate 10 daily classes with 9/10, 2 TPs with 7/10, and 1 Exam with 5/10
  const criteria = [
    ...Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`,
      name: `Clase ${i + 1}`,
      max_score: 10,
    })),
    { id: "tp1", name: "TP1", max_score: 10 },
    { id: "tp2", name: "[TP] Guía 2", max_score: 20 },
    { id: "ex1", name: "[Examen] Trimestral", max_score: 10 },
  ];
  const scores = {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c${i}`, 9])),
    tp1: 6, // 6.0 / 10
    tp2: 16, // 8.0 / 10 -> tpAvg = 7.0
    ex1: 5, // 5.0 / 10 -> examAvg = 5.0
  };

  const res = calculateCategoryAverages(criteria, (c) => scores[c.id]);
  assert.equal(res.classAvg, 9);
  assert.equal(res.tpAvg, 7);
  assert.equal(res.examAvg, 5);
  // Equal weight across the 3 active categories: (9 + 7 + 5) / 3 = 7.0
  assert.equal(res.overallAvg, 7);
  assert.equal(res.activeCategoriesCount, 3);
});

test("calculateCategoryAverages ignores empty cells (null/undefined/'') while counting explicit 0 grades", () => {
  const criteria = [
    { id: "tp1", name: "[TP] Entrega 1", max_score: 10 },
    { id: "tp2", name: "[TP] Entrega 2", max_score: 10 },
    { id: "tp3", name: "[TP] Entrega 3", max_score: 10 },
  ];
  // tp1 = 10, tp2 = "0" (explicit zero), tp3 = "" (ungraded)
  const scores = { tp1: 10, tp2: "0", tp3: "" };

  const res = calculateCategoryAverages(criteria, (c) => scores[c.id]);
  assert.equal(res.tpGradedCount, 2);
  assert.equal(res.tpTotalCount, 3);
  assert.equal(res.tpAvg, 5);
  assert.equal(res.overallAvg, 5);
});

test("calculateStudentPeriodSummary computes 1C, 2C and Annual averages consistently", () => {
  const sessions = [
    {
      id: "s1",
      cuatrimestre: 1,
      criteria: [
        { id: "c1", name: "Participación", max_score: 10 },
        { id: "ex1", name: "[Examen] Parcial 1", max_score: 10 },
      ],
    },
    {
      id: "s2",
      cuatrimestre: 2,
      criteria: [
        { id: "c2", name: "Participación 2", max_score: 10 },
        { id: "tp1", name: "TP1 Integrador", max_score: 10 },
        { id: "ex2", name: "[Examen] Parcial 2", max_score: 10 },
      ],
    },
  ];
  const grades = {
    c1: 8,
    ex1: 6, // 1C: classAvg=8, examAvg=6 -> overallAvg = 7.0
    c2: 9,
    tp1: 9,
    ex2: 9, // 2C: classAvg=9, tpAvg=9, examAvg=9 -> overallAvg = 9.0
  };

  const summary = calculateStudentPeriodSummary(
    sessions,
    (crit) => grades[crit.id],
    () => ({ is_present: true, status: "present" })
  );

  assert.equal(summary.c1.classAvg, 8);
  assert.equal(summary.c1.tpAvg, null);
  assert.equal(summary.c1.examAvg, 6);
  assert.equal(summary.c1.overallAvg, 7);

  assert.equal(summary.c2.classAvg, 9);
  assert.equal(summary.c2.tpAvg, 9);
  assert.equal(summary.c2.examAvg, 9);
  assert.equal(summary.c2.overallAvg, 9);

  // Annual overallAvg is average of active cuatrimestres: (7 + 9) / 2 = 8.0
  assert.equal(summary.annual.overallAvg, 8);
  assert.equal(formatAverageScore(summary.annual.overallAvg), "8.0");
  assert.equal(formatAverageScore(null), "—");
});

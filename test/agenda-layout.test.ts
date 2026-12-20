import { describe, expect, it } from "vitest";
import { dayRange, fromMinutes, placeSpans, slotAt, toMinutes } from "../web/src/agenda-layout";

describe("agenda-layout", () => {
  it("converte horário em minutos e volta", () => {
    expect(toMinutes("09:20")).toBe(560);
    expect(fromMinutes(560)).toBe("09:20");
  });

  it("faixa do dia começa às 08:00 e cobre no mínimo 4 horas", () => {
    expect(dayRange([])).toEqual({ from: 480, to: 720 });
    expect(dayRange([{ id: "a", start: 8 * 60, end: 8 * 60 + 40 }])).toEqual({ from: 480, to: 720 });
  });

  it("faixa do dia cresce para antes e depois das consultas", () => {
    const range = dayRange([
      { id: "a", start: 7 * 60 + 30, end: 8 * 60 },
      { id: "b", start: 15 * 60, end: 16 * 60 + 10 },
    ]);
    expect(range).toEqual({ from: 420, to: 1020 });
  });

  it("consultas separadas ficam em uma faixa só", () => {
    const placed = placeSpans([
      { id: "a", start: 480, end: 520 },
      { id: "b", start: 520, end: 560 },
    ]);
    expect(placed.map((p) => [p.lane, p.lanes])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  it("encaixe sobreposto divide a largura em duas faixas", () => {
    const placed = placeSpans([
      { id: "a", start: 480, end: 540 },
      { id: "b", start: 500, end: 530 },
      { id: "c", start: 600, end: 630 },
    ]);
    const byId = Object.fromEntries(placed.map((p) => [p.id, p]));
    expect([byId.a.lane, byId.a.lanes]).toEqual([0, 2]);
    expect([byId.b.lane, byId.b.lanes]).toEqual([1, 2]);
    expect([byId.c.lane, byId.c.lanes]).toEqual([0, 1]);
  });

  it("alinha o clique ao bloco de 30 minutos e respeita os limites", () => {
    expect(slotAt(0, 480, 720)).toBe(480);
    expect(slotAt(1.9 * 65, 480, 720)).toBe(540);
    expect(slotAt(9999, 480, 720)).toBe(690);
  });
});

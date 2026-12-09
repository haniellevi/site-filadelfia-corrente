import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularPrecos, idadeNoEvento, montarParcelas, hojeBrasilia } from "./precos.ts";

test("idade no dia do evento", () => {
  assert.equal(idadeNoEvento("05/02/2017"), 10);
  assert.equal(idadeNoEvento("06/02/2017"), 9);
  assert.equal(idadeNoEvento("31/02/2000"), null);
  assert.equal(idadeNoEvento("1985-03-10"), null);
  assert.equal(idadeNoEvento("10/03/2030"), null);
});

test("dezembro: todo mundo a partir de 10 anos paga R$ 270", () => {
  const r = calcularPrecos("individual", [30], "2026-12-31");
  assert.equal(r.total, 27000);
});

test("janeiro individual paga R$ 320", () => {
  assert.equal(calcularPrecos("individual", [30], "2027-01-01").total, 32000);
});

test("crianças: grátis até 4, R$ 180 de 5 a 9", () => {
  const r = calcularPrecos("familia", [40, 38, 4, 9], "2027-01-10");
  assert.deepEqual(r.itens.map((i) => i.valor), [32000, 32000, 0, 18000]);
  assert.equal(r.descontoFamilia, false);
});

test("desconto família com 3 pessoas a partir de 10 anos", () => {
  const r = calcularPrecos("familia", [40, 38, 12, 3], "2027-01-10");
  assert.equal(r.descontoFamilia, true);
  assert.equal(r.total, 27000 * 3);
});

test("inscrição individual não ganha desconto família", () => {
  assert.equal(calcularPrecos("individual", [40], "2027-01-10").descontoFamilia, false);
});

test("2x: entrada em 5 dias e 2ª parcela 30 dias depois", () => {
  const p = montarParcelas(45000, "2x", "2026-12-09");
  assert.deepEqual(p, [
    { numero: 1, valor: 22500, vencimento: "2026-12-14" },
    { numero: 2, valor: 22500, vencimento: "2027-01-13" },
  ]);
});

test("2x com valor ímpar fecha o total", () => {
  const p = montarParcelas(27001, "2x", "2026-12-09");
  assert.equal(p[0].valor + p[1].valor, 27001);
});

test("2x não vale em 2027: vira à vista", () => {
  assert.equal(montarParcelas(32000, "2x", "2027-01-02").length, 1);
});

test("valor zero não gera boleto", () => {
  assert.deepEqual(montarParcelas(0, "avista", "2026-12-09"), []);
});

test("hoje em Brasília", () => {
  assert.equal(hojeBrasilia(new Date("2027-01-01T02:00:00Z")), "2026-12-31");
});

// Pruebas unitarias (QA IC-6831). Resultados esperados según reglas D&D 5e, escritos antes de ejecutar.
import { describe, it, expect } from "vitest";
import {
  computeProficiencyBonus, serializeAbilityScores, serializeSaveProficiencies,
  serializeSkillProficiencies, serializeSpellSlots, fromDatabase, toDatabase, SKILLS,
} from "../../src/utils/characterDataAdapter.js";
import { getSpellcastingStats } from "../../src/utils/spellUtils.js";

const row = (over = {}) => ({
  id: 1, name: "Test", level: 1, abilityScores: "141813101508",
  saveProficiencies: "010100", skillProficiencies: "100001010010100200",
  spellSlots: "433200000000000000", hpMax: 10, currentHp: 10, tempHp: 0, ...over,
});

describe("UT-RF09 bono de competencia (frontera por nivel 1-20)", () => {
  it.each([[1, 2], [4, 2], [5, 3], [8, 3], [9, 4], [12, 4], [13, 5], [16, 5], [17, 6], [20, 6]])(
    "nivel %i -> +%i", (lvl, bonus) => expect(computeProficiencyBonus(lvl)).toBe(bonus));
});

describe("UT-RF09 características y modificadores", () => {
  it("decodifica el formato compacto y calcula modificadores", () => {
    const c = fromDatabase(row());
    expect(c.abilityScores).toEqual({ str: 14, dex: 18, con: 13, int: 10, wis: 15, cha: 8 });
    expect(c.abilityModifiers).toEqual({ str: 2, dex: 4, con: 1, int: 0, wis: 2, cha: -1 });
  });
  it.each([[1, -5], [30, 10], [9, -1], [10, 0]])("frontera: puntaje %i -> mod %i", (score, mod) => {
    const c = fromDatabase(row({ abilityScores: serializeAbilityScores({ str: score, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }) }));
    expect(c.abilityModifiers.str).toBe(mod);
  });
  it("ida y vuelta de puntajes", () => {
    const s = { str: 1, dex: 30, con: 9, int: 10, wis: 15, cha: 8 };
    expect(serializeAbilityScores(s)).toBe("013009101508");
  });
  it("salvaciones: suma competencia solo donde hay '1'", () => {
    const c = fromDatabase(row());
    expect(c.saveProficiencies).toEqual(["dex", "int"]);
    expect(c.savingThrows.dex).toBe(6);
    expect(c.savingThrows.str).toBe(2);
    expect(serializeSaveProficiencies(["dex", "int"])).toBe("010100");
  });
  it("habilidades: experto suma doble competencia", () => {
    const c = fromDatabase(row());
    const acro = c.skillProficiencies.find(s => s.id === "acrobatics");
    const stealth = c.skillProficiencies.find(s => s.id === "sleight_of_hand");
    expect(acro).toMatchObject({ level: "proficient", totalMod: 6 });
    expect(stealth).toMatchObject({ level: "expert", totalMod: 8 });
    expect(serializeSkillProficiencies(c.skillProficiencies)).toBe("100001010010100200");
    expect(SKILLS).toHaveLength(18);
  });
});

describe("UT-RF10 CA con objetos equipados", () => {
  it("solo los objetos equipados suman a la CA", () => {
    const c = fromDatabase(row({ inventory: [
      { equipped: true, effect: { ac_bonus: 2 } },
      { equipped: false, effect: { ac_bonus: 5 } },
    ] }));
    expect(c.combatInfo.ac).toBe(16); // 10 + DES 4 + escudo 2
  });
});

describe("UT-RF09 ranuras de conjuro", () => {
  it("decodifica max/actual por nivel", () => {
    expect(fromDatabase(row()).spellSlots).toEqual({ 1: { max: 4, current: 3 }, 2: { max: 3, current: 2 } });
  });
  it("frontera: un nivel con 10 o más ranuras no debe corromper los demás niveles", () => {
    const s = serializeSpellSlots({ 1: { max: 10, current: 10 } });
    expect(s).toHaveLength(18);
  });
});

describe("UT-RF09 conjuros", () => {
  it("CD = 8 + mod + competencia", () => {
    expect(getSpellcastingStats("wis", { wis: 15 }, 2)).toEqual({ spellMod: 2, spellSaveDC: 12 });
  });
});

describe("UT-RF08 toDatabase", () => {
  it("ida y vuelta conserva los formatos compactos", () => {
    const r = row();
    const back = toDatabase(fromDatabase(r));
    expect(back.abilityScores).toBe(r.abilityScores);
    expect(back.saveProficiencies).toBe(r.saveProficiencies);
    expect(back.skillProficiencies).toBe(r.skillProficiencies);
    expect(back.spellSlots).toBe(r.spellSlots);
  });
});

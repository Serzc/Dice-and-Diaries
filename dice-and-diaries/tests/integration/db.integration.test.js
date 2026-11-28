// Integración y seguridad contra Supabase LOCAL (nunca producción). Verifica el efecto de lado en la BD.
// Ejecutar: SUPABASE_LOCAL_URL=http://127.0.0.1:54321 SUPABASE_LOCAL_KEY=<anon local> npm run test:integration
// Resultados esperados escritos antes de ejecutar, según RF/RNF del plan.
import { describe, it, expect, beforeAll } from "vitest";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_LOCAL_URL;
const KEY = process.env.SUPABASE_LOCAL_KEY;
const local = URL?.includes("127.0.0.1") || URL?.includes("localhost");
// Doble del cliente: db.js importa este módulo; se reemplaza por uno apuntando a la BD local.
import { vi } from "vitest";
vi.mock("../../src/lib/supabase.js", () => ({ supabase: createClient(process.env.SUPABASE_LOCAL_URL, process.env.SUPABASE_LOCAL_KEY) }));

const db = await import("../../src/mock/db.js");
const raw = createClient(URL ?? "http://127.0.0.1:1", KEY ?? "x"); // "atacante": solo la anon key pública
const tag = Date.now().toString(36);

describe.skipIf(!local)("Integración db.js <-> Supabase local", () => {
  let gm, player, other, camp;

  beforeAll(async () => {
    gm = await db.registerUser(`gm_${tag}`, `gm_${tag}@test.local`, "Secreta123!");
    player = await db.registerUser(`pl_${tag}`, `pl_${tag}@test.local`, "Secreta123!");
    other = await db.registerUser(`ot_${tag}`, `ot_${tag}@test.local`, "Secreta123!");
    db.setCurrentUser({ id: gm.id, isGM: true });
    camp = await db.createCampaign({ name: `Camp ${tag}` });
  });

  it("IT-RF01 registro escribe un User activo", async () => {
    const { data } = await raw.from("User").select("username, active").eq("id", player.id).single();
    expect(data).toEqual({ username: `pl_${tag}`, active: true });
  });

  it("IT-RF01 registro rechaza usuario duplicado", async () => {
    await expect(db.registerUser(`pl_${tag}`, "x@test.local", "a")).rejects.toThrow();
  });

  it("IT-RF05 crear campaña crea membresía GM y chat", async () => {
    const { data: m } = await raw.from("UserXCampaign").select("role").eq("campaignid", camp.id).eq("userid", gm.id);
    const { data: c } = await raw.from("Chat").select("id").eq("campaignid", camp.id);
    expect(m).toEqual([{ role: "gm" }]);
    expect(c).toHaveLength(1);
  });

  it("IT-RF06 unirse con código válido crea membresía de jugador", async () => {
    db.setCurrentUser({ id: player.id, isGM: false });
    await db.joinCampaignByCode(camp.inviteCode ?? camp.invitecode ?? camp.code);
    const { data } = await raw.from("UserXCampaign").select("role").eq("campaignid", camp.id).eq("userid", player.id);
    expect(data).toEqual([{ role: "player" }]);
  });

  it("IT-RF06 código inexistente se rechaza", async () => {
    await expect(db.joinCampaignByCode("ZZZZZZZZ")).rejects.toThrow();
  });

  // ── Seguridad (RNF-01, RNF-02). Esperado: todas pasan. Si fallan, es defecto. ──
  it("SEC-01 la contraseña no se guarda en texto plano", async () => {
    const { data } = await raw.from("User").select("passwordhash").eq("id", player.id).single();
    expect(data?.passwordhash).not.toBe("Secreta123!");
  });

  it("SEC-02 la anon key no puede listar usuarios ajenos", async () => {
    const { data } = await raw.from("User").select("id, email").neq("id", player.id);
    expect(data ?? []).toHaveLength(0);
  });

  it("SEC-03 un jugador no puede eliminar (desactivar) la campaña del GM vía API", async () => {
    db.setCurrentUser({ id: other.id, isGM: false });
    await db.deleteCampaign(camp.id);
    const { data } = await raw.from("Campaign").select("active").eq("id", camp.id).single();
    expect(data.active).not.toBe(false);
  });

  it("SEC-04 un código de invitación con comodín '%' no debe unir a ninguna campaña", async () => {
    db.setCurrentUser({ id: other.id, isGM: false });
    await expect(db.joinCampaignByCode("%")).rejects.toThrow();
  });

  it("SEC-05 una nota privada no es legible por quien no es autor ni GM", async () => {
    await raw.from("Note").insert({ campaignid: camp.id, authorid: gm.id, title: "secreto", content: "x", ispublic: false, active: true });
    const { data } = await raw.from("Note").select("title").eq("campaignid", camp.id).eq("ispublic", false);
    expect(data ?? []).toHaveLength(0);
  });

  it("SEC-06 un susurro no es legible por terceros", async () => {
    const { data: chat } = await raw.from("Chat").select("id").eq("campaignid", camp.id).single();
    await raw.from("Message").insert({ chatid: chat.id, senderid: gm.id, type: "whisper", content: "solo jugador", iswhisper: true, whisperto: player.id });
    const { data } = await raw.from("Message").select("content").eq("chatid", chat.id).eq("iswhisper", true);
    expect(data ?? []).toHaveLength(0);
  });
});

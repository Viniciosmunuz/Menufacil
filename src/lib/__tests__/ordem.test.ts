import { describe, expect, it } from "vitest";

import { reordenarAtrasadas, type Registro } from "@/server/ia/ordem";

type R = Registro & { texto: string };
const c = (texto: string): R => ({ papel: "CLIENTE", texto });
const ia = (texto: string): R => ({ papel: "IA", texto });

describe("reordenarAtrasadas", () => {
  it("deixa como está a conversa que termina no cliente", () => {
    const lista = [c("Oi"), ia("Olá!"), c("Quero uma pizza")];
    expect(reordenarAtrasadas(lista)).toEqual({ tipo: "em-ordem" });
    expect(lista.map((r) => r.texto)).toEqual(["Oi", "Olá!", "Quero uma pizza"]);
  });

  it("põe a saudação atrasada antes da última mensagem (caso de 17/12/2026)", () => {
    const lista = [c("Oii"), c("Boa noite"), ia("Olá! Seja bem-vindo")];
    expect(reordenarAtrasadas(lista)).toEqual({ tipo: "atrasada" });
    expect(lista.map((r) => r.texto)).toEqual(["Oii", "Olá! Seja bem-vindo", "Boa noite"]);
    expect(lista.at(-1)?.papel).toBe("CLIENTE");
  });

  it("move todas as falas atrasadas, na ordem em que foram", () => {
    const lista = [c("Oi"), c("Quero um contra filé"), ia("Olá!"), ia("O link é este")];
    reordenarAtrasadas(lista);
    expect(lista.map((r) => r.texto)).toEqual(["Oi", "Olá!", "O link é este", "Quero um contra filé"]);
  });

  it("avisa quando alguém do restaurante falou depois", () => {
    const lista: R[] = [c("Oi"), { papel: "HUMANO", texto: "Ok" }];
    expect(reordenarAtrasadas(lista)).toEqual({ tipo: "humano" });
  });

  it("não quebra sem mensagem do cliente", () => {
    expect(reordenarAtrasadas([ia("Olá!")])).toEqual({ tipo: "em-ordem" });
    expect(reordenarAtrasadas([])).toEqual({ tipo: "em-ordem" });
  });
});

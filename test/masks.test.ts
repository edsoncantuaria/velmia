import { describe, expect, it } from "vitest";
import { shiftEnd } from "../web/src/agenda-layout";
import {
  maskCpf,
  maskDate,
  maskMoney,
  maskPhone,
  normalizePastedMoney,
  parseDate,
  showPhone,
  telHref,
  validCpf,
} from "../web/src/masks";

describe("máscaras", () => {
  it("telefone brasileiro, com ou sem +55", () => {
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("1134567890")).toBe("(11) 3456-7890");
    expect(maskPhone("+55 11 98765-4321")).toBe("(11) 98765-4321");
    expect(maskPhone("5511987654321")).toBe("(11) 98765-4321");
  });

  it("DDD 55 não é confundido com o código do país e apagar não trava", () => {
    expect(maskPhone("(55) 99999-99991")).toBe("(55) 99999-9999");
    expect(maskPhone("(21) ")).toBe("(21");
    expect(maskPhone("+5")).toBe("+5");
    expect(maskPhone("+1 202 555 0100")).toBe("+1 202 555 0100");
  });

  it("telefone gravado só muda quando é reconhecível; link só com dígitos", () => {
    expect(showPhone("21 97777-0000")).toBe("(21) 97777-0000");
    expect(showPhone("ramal 12")).toBe("ramal 12");
    expect(showPhone("123456789012345")).toBe("123456789012345");
    expect(telHref("(21) 97777-0000")).toBe("tel:+5521977770000");
    expect(telHref("ramal 12")).toBe("");
  });

  it("CPF", () => {
    expect(maskCpf("52998224725")).toBe("529.982.247-25");
    expect(validCpf("529.982.247-25")).toBe(true);
    expect(validCpf("111.111.111-11")).toBe(false);
  });

  it("dinheiro mantém o valor em reais", () => {
    expect(maskMoney("250")).toBe("250");
    expect(maskMoney("100,00")).toBe("100,00");
    expect(maskMoney("1250,5")).toBe("1.250,5");
    expect(maskMoney(normalizePastedMoney("250.00"))).toBe("250,00");
    expect(maskMoney(normalizePastedMoney("R$ 1.250"))).toBe("1.250");
  });

  it("data digitada", () => {
    expect(maskDate("31121990")).toBe("31/12/1990");
    expect(parseDate("31/12/1990")).toBe("1990-12-31");
    expect(parseDate("31/02/2026")).toBe("");
  });

  it("mudar o início preserva a duração da consulta", () => {
    expect(shiftEnd("08:00", "08:40", "10:00")).toBe("10:40");
    expect(shiftEnd("09:00", "08:00", "10:00")).toBe("10:30");
    expect(shiftEnd("08:00", "09:00", "19:00")).toBe("19:30");
  });
});

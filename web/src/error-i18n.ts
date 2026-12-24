import { lang } from "./lang";

type Row = [en: string, es: string];

/** Mensagens fixas da API (em português) com a versão em inglês e espanhol. */
const FIXED: Record<string, Row> = {
  "Já existe conta com esse e-mail. Entre nela.": [
    "An account with this email already exists. Log in to it.",
    "Ya existe una cuenta con ese correo. Ingrese en ella.",
  ],
  "E-mail ou senha não conferem.": [
    "Email or password do not match.",
    "El correo o la contraseña no coinciden.",
  ],
  "Esse link de recuperação venceu. Peça outro.": [
    "This recovery link has expired. Ask for a new one.",
    "Este enlace de recuperación venció. Pida otro.",
  ],
  "Entre na sua conta para continuar.": ["Log in to continue.", "Ingrese en su cuenta para continuar."],
  "Sua sessão venceu. Entre de novo.": [
    "Your session expired. Log in again.",
    "Su sesión venció. Ingrese de nuevo.",
  ],
  "Registro não encontrado nesta clínica.": [
    "Record not found in this clinic.",
    "Registro no encontrado en esta clínica.",
  ],
  "Parcelamento de 1 a 12 vezes.": ["Installments from 1 to 12.", "Cuotas de 1 a 12."],
  "Cobrança a partir de R$ 1,00.": ["Charges start at R$ 1.00.", "Cobros desde R$ 1,00."],
  "E-mail não configurado: defina SMTP_HOST e SMTP_FROM para enviar.": [
    "Email is not configured: set SMTP_HOST and SMTP_FROM to send.",
    "Correo no configurado: defina SMTP_HOST y SMTP_FROM para enviar.",
  ],
  "Cobrança maior do que o valor do plano escolhido não é aceita.": [
    "A charge above the chosen plan price is not accepted.",
    "No se acepta un cobro mayor al valor del plan elegido.",
  ],
  "Pix não configurado: falta PIX_KEY.": [
    "Pix is not configured: PIX_KEY is missing.",
    "Pix no configurado: falta PIX_KEY.",
  ],
  "Stripe não configurada: falta STRIPE_SECRET_KEY.": [
    "Stripe is not configured: STRIPE_SECRET_KEY is missing.",
    "Stripe no configurada: falta STRIPE_SECRET_KEY.",
  ],
  "Mercado Pago não configurado: falta MERCADOPAGO_ACCESS_TOKEN.": [
    "Mercado Pago is not configured: MERCADOPAGO_ACCESS_TOKEN is missing.",
    "Mercado Pago no configurado: falta MERCADOPAGO_ACCESS_TOKEN.",
  ],
  "Escolha Pix, Stripe ou Mercado Pago.": [
    "Choose Pix, Stripe or Mercado Pago.",
    "Elija Pix, Stripe o Mercado Pago.",
  ],
  "O horário de fim precisa ser depois do início.": [
    "The end time must be after the start time.",
    "La hora de fin debe ser posterior al inicio.",
  ],
  "Esse profissional está inativo e não recebe consultas novas.": [
    "This professional is inactive and takes no new visits.",
    "Este profesional está inactivo y no recibe consultas nuevas.",
  ],
  "Esse horário já está ocupado para esse profissional ou sala. Escolha outro horário ou marque como encaixe.":
    [
      "This slot is already taken for this professional or room. Pick another time or mark it as a fit-in.",
      "Ese horario ya está ocupado para ese profesional o sala. Elija otro horario o márquelo como encaje.",
    ],
  "Paciente com consultas, prontuário ou guias não pode ser excluído. Arquive o cadastro.": [
    "A patient with visits, notes or claims cannot be deleted. Archive the record.",
    "Un paciente con consultas, historia o guías no se puede eliminar. Archive el registro.",
  ],
  "Esse paciente está arquivado. Reative o cadastro para agendar.": [
    "This patient is archived. Restore the record to book.",
    "Este paciente está archivado. Reactive el registro para agendar.",
  ],
  "Essa sala está arquivada. Reative ou escolha outra.": [
    "This room is archived. Restore it or pick another.",
    "Esta sala está archivada. Reactívela o elija otra.",
  ],
  "Consulta com guia não pode ser excluída. Mude o status para cancelado.": [
    "A visit with a claim cannot be deleted. Set it to canceled.",
    "Una consulta con guía no se puede eliminar. Márquela como cancelada.",
  ],
  "Consulta com prontuário não pode ser excluída. Mude o status para cancelado.": [
    "A visit with clinical notes cannot be deleted. Set it to canceled.",
    "Una consulta con evolución no se puede eliminar. Márquela como cancelada.",
  ],
  "Esse cadastro já foi usado e não pode ser excluído. Arquive.": [
    "This entry has been used and cannot be deleted. Archive it.",
    "Este registro ya fue usado y no se puede eliminar. Archívelo.",
  ],
  "A data do recebimento não pode ser no futuro.": [
    "The payment date cannot be in the future.",
    "La fecha del cobro no puede ser futura.",
  ],
  "Recebimento não encontrado.": ["Payment not found.", "Cobro no encontrado."],
  "Esse recebimento já foi estornado.": [
    "This payment has already been reversed.",
    "Ese cobro ya fue anulado.",
  ],
  "Só glosa aberta aceita recurso.": [
    "Only an open denial can be appealed.",
    "Solo una glosa abierta admite recurso.",
  ],
  "Essa glosa já tem decisão registrada.": [
    "This denial already has a decision.",
    "Esta glosa ya tiene decisión.",
  ],
  "A senha atual não confere.": ["The current password does not match.", "La contraseña actual no coincide."],
  "Consulta não encontrada.": ["Visit not found.", "Consulta no encontrada."],
  "Paciente sem e-mail cadastrado para lembrete.": [
    "Patient has no email on file for reminders.",
    "Paciente sin correo registrado para recordatorio.",
  ],
  "Essa consulta é de outro paciente. Escolha a consulta do paciente do prontuário.": [
    "This visit belongs to another patient. Pick the record patient's visit.",
    "Esa consulta es de otro paciente. Elija la consulta del paciente de la historia.",
  ],
  "Esse registro não tem anexo.": ["This record has no attachment.", "Este registro no tiene adjunto."],
  "Exportação não encontrada.": ["Export not found.", "Exportación no encontrada."],
  "Atendimento não encontrado.": ["Visit not found.", "Atención no encontrada."],
  "Consulta cancelada ou com falta não gera guia.": [
    "A canceled or no-show visit does not create a claim.",
    "Una consulta cancelada o con inasistencia no genera guía.",
  ],
  "Esse atendimento já tem guia gerada.": [
    "This visit already has a claim.",
    "Esta atención ya tiene guía generada.",
  ],
  "Sem valor para esse procedimento: cadastre o preço no convênio ou o valor particular.": [
    "No price for this procedure: add the insurer price or the self-pay price.",
    "Sin valor para este procedimiento: registre el precio en el convenio o el valor particular.",
  ],
  "Guia cancelada não recebe pagamento.": [
    "A canceled claim takes no payment.",
    "Una guía cancelada no recibe cobros.",
  ],
  "Recebimento maior do que o saldo dessa guia não é aceito.": [
    "A payment above this claim's balance is not accepted.",
    "No se acepta un cobro mayor al saldo de esta guía.",
  ],
  "Essa guia já está cancelada.": ["This claim is already canceled.", "Esta guía ya está cancelada."],
  "Guia com recebimento não pode ser cancelada. Registre a glosa ou ajuste o saldo.": [
    "A claim with payments cannot be canceled. Record a denial or adjust the balance.",
    "Una guía con cobros no se puede cancelar. Registre la glosa o ajuste el saldo.",
  ],
  "Guia com glosa em andamento não pode ser cancelada. Resolva a glosa antes.": [
    "A claim with an open denial cannot be canceled. Resolve the denial first.",
    "Una guía con glosa en curso no se puede cancelar. Resuelva la glosa antes.",
  ],
  "Guia cancelada não recebe glosa.": [
    "A canceled claim takes no denial.",
    "Una guía cancelada no recibe glosa.",
  ],
  "A glosa não passa do saldo dessa guia.": [
    "A denial cannot exceed this claim's balance.",
    "La glosa no puede superar el saldo de esta guía.",
  ],
  "Cobrança não encontrada.": ["Charge not found.", "Cobro no encontrado."],
  "Confirmação manual só para cobrança Pix.": [
    "Manual confirmation is only for Pix charges.",
    "Confirmación manual solo para cobro Pix.",
  ],
  "Essa cobrança já foi paga ou cancelada.": [
    "This charge was already paid or canceled.",
    "Este cobro ya fue pagado o cancelado.",
  ],
  "Só cobrança aguardando pagamento pode ser cancelada.": [
    "Only a charge awaiting payment can be canceled.",
    "Solo un cobro pendiente de pago se puede cancelar.",
  ],
  "Assinatura inválida.": ["Invalid signature.", "Firma inválida."],
  "Foto aceita em PNG, JPEG ou WebP.": [
    "Photos accepted as PNG, JPEG or WebP.",
    "Foto aceptada en PNG, JPEG o WebP.",
  ],
  "A foto precisa ter no máximo cerca de 1 MB.": [
    "The photo must be about 1 MB or smaller.",
    "La foto debe pesar como máximo 1 MB aprox.",
  ],
  "Informe o nome do anexo.": ["Enter the attachment name.", "Indique el nombre del adjunto."],
  "Anexo aceito em PDF, PNG, JPEG ou WebP.": [
    "Attachments accepted as PDF, PNG, JPEG or WebP.",
    "Adjunto aceptado en PDF, PNG, JPEG o WebP.",
  ],
  "O anexo precisa ter no máximo cerca de 2 MB.": [
    "The attachment must be about 2 MB or smaller.",
    "El adjunto debe pesar como máximo 2 MB aprox.",
  ],
  "Algo falhou aqui dentro. Tente de novo.": [
    "Something failed on our side. Try again.",
    "Algo falló internamente. Intente de nuevo.",
  ],
};

const FIELDS: Record<string, Row> = {
  "data do recebimento": ["payment date", "fecha del cobro"],
  "forma de pagamento": ["payment method", "forma de pago"],
  "senha atual": ["current password", "contraseña actual"],
  paciente: ["patient", "paciente"],
  profissional: ["professional", "profesional"],
  sala: ["room", "sala"],
  nome: ["name", "nombre"],
  "nome da clínica": ["clinic name", "nombre de la clínica"],
  "e-mail": ["email", "correo"],
  "senha (mínimo 8 caracteres)": ["password (at least 8 characters)", "contraseña (mínimo 8 caracteres)"],
  início: ["start", "inicio"],
  fim: ["end", "fin"],
  valor: ["amount", "valor"],
  vencimento: ["due date", "vencimiento"],
  "evolução (mínimo 3 letras)": ["clinical note (at least 3 letters)", "evolución (mínimo 3 letras)"],
  "motivo (mínimo 3 letras)": ["reason (at least 3 letters)", "motivo (mínimo 3 letras)"],
  "texto do recurso": ["appeal text", "texto del recurso"],
  convênio: ["insurer", "convenio"],
  procedimento: ["procedure", "procedimiento"],
  preço: ["price", "precio"],
  prazo: ["term", "plazo"],
};

const DYNAMIC: [RegExp, (m: RegExpMatchArray) => Row][] = [
  [
    /^O plano (.+) guarda até (\d+) pacientes\. Suba de plano para cadastrar mais\.$/,
    (m) => [
      `The ${m[1]} plan holds up to ${m[2]} patients. Upgrade the plan to add more.`,
      `El plan ${m[1]} guarda hasta ${m[2]} pacientes. Suba de plan para registrar más.`,
    ],
  ],
  [
    /^O plano (.+) tem até (\d+) profissionais ativos\. Suba de plano para cadastrar mais\.$/,
    (m) => [
      `The ${m[1]} plan has up to ${m[2]} active professionals. Upgrade the plan to add more.`,
      `El plan ${m[1]} tiene hasta ${m[2]} profesionales activos. Suba de plan para registrar más.`,
    ],
  ],
  [
    /^A Stripe respondeu (\d+) ao criar o checkout\.$/,
    (m) => [
      `Stripe answered ${m[1]} while creating the checkout.`,
      `Stripe respondió ${m[1]} al crear el checkout.`,
    ],
  ],
  [
    /^O Mercado Pago respondeu (\d+) ao criar a preferência\.$/,
    (m) => [
      `Mercado Pago answered ${m[1]} while creating the preference.`,
      `Mercado Pago respondió ${m[1]} al crear la preferencia.`,
    ],
  ],
];

const pick = (row: Row) => (lang() === "en" ? row[0] : row[1]);

/** Mensagem da API no idioma da tela; o que não estiver no dicionário segue em português. */
export function translateError(message: string): string {
  if (lang() === "pt") return message;
  const fixed = FIXED[message];
  if (fixed) return pick(fixed);
  for (const [pattern, build] of DYNAMIC) {
    const match = message.match(pattern);
    if (match) return pick(build(match));
  }
  const prefix = "Confira os campos: ";
  if (message.startsWith(prefix)) {
    const names = message
      .slice(prefix.length)
      .split(", ")
      .map((name) => (FIELDS[name] ? pick(FIELDS[name]) : name));
    return (lang() === "en" ? "Check the fields: " : "Revise los campos: ") + names.join(", ");
  }
  return message;
}

# Decisões

- SolidJS no front (diferente dos sistemas vizinhos em React, Vue e Svelte), Hono + node:sqlite no back: um processo, um arquivo de banco, backup simples.
- Conflito de agenda trava profissional e sala; encaixe é exceção explícita registrada.
- Guia nasce do atendimento com o preço da tabela do convênio; sem preço, erro claro em vez de valor inventado.
- Provedor de pagamento e SMTP só por variável de ambiente; sem configuração, erro visível, nunca cobrança ou e-mail fingido.
- Foto e anexo validados no servidor (tipo e tamanho), guardados como data URI no SQLite.
- Refação visual (20/12/2026): identidade própria em verde-sálvia (Fraunces + Outfit, ícones lucide), sem morphicons. Rail estreito à esquerda em vez de sidebar larga: a grade da agenda ganha ~170 px de largura e o contexto do dia (antes mini-calendário na sidebar) virou faixa da semana dentro da própria agenda.
- Agenda como grade posicionada pelo horário (`agenda-layout.ts`, testado): encaixes sobrepostos dividem a coluna em faixas; a landing reutiliza o mesmo componente com dados de exemplo rotulados.

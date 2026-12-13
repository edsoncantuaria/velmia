# Decisões

- SolidJS no front (diferente dos sistemas vizinhos em React, Vue e Svelte), Hono + node:sqlite no back: um processo, um arquivo de banco, backup simples.
- Conflito de agenda trava profissional e sala; encaixe é exceção explícita registrada.
- Guia nasce do atendimento com o preço da tabela do convênio; sem preço, erro claro em vez de valor inventado.
- Provedor de pagamento e SMTP só por variável de ambiente; sem configuração, erro visível, nunca cobrança ou e-mail fingido.
- Foto e anexo validados no servidor (tipo e tamanho), guardados como data URI no SQLite.

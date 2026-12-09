# Assign multiple reviewers (multipleReviewers)

![Version](https://img.shields.io/badge/version-5.0.0.0-blue) ![OJS](https://img.shields.io/badge/OJS-3.5-green)

Adds the button **"Add multiple reviewers"** next to "Add reviewer" in the review stage, to select several reviewers and send each of them the review request in one go. Requested by the Latin American Journal of Social Sciences (LAJSS) and discussed in [pkp/pkp-lib#6214](https://github.com/pkp/pkp-lib/issues/6214).

[Português](#português)

## Why

OJS assigns reviewers one at a time: for each reviewer the editor opens "Add reviewer", searches, selects, reviews the message, the dates and the review type, and saves. Journals that invite five or more reviewers per round repeat the same form again and again with the same data.

## How it works

- The button is added to the reviewer manager of the workflow through the extension point of its store (`reviewerManager`, `getTopItems`), right after "Add reviewer". It is shown exactly where and to whom the core shows "Add reviewer": never to an author of the submission, never in a closed round.
- It opens a form in the same side panel as "Add reviewer", made of the pieces of the core form: the reviewer search with all its warnings (already assigned, assigned to the submission in another role, affiliation of the authors, reviewers of the previous round), the message to the reviewer, the dates, the files and the review type.
- "Select reviewer" adds the reviewer to the list of selected reviewers instead of replacing the previous one. Reviewers can be removed from the list, and nobody is listed twice.
- On saving, every reviewer of the list is checked as the core checks one reviewer, and then the core form assigns each of them in turn, with the same data. Each reviewer gets the same review assignment, notification, log entry and email (with their own name and access link) as when added one by one. At most 30 reviewers are assigned at once.
- Access follows "Add reviewer": journal managers, section editors and assistants with access to the review stage of the submission. Nothing in the core is changed.

## Compatibility

| Plugin | OJS |
|---|---|
| 5.0.0.0 | 3.5.0-x |

OJS only. Tested in OJS 3.5.0-7; the pieces of the core it relies on are the same since 3.5.0-0.

## Installation

Upload the release package in Settings > Website > Plugins > Upload a new plugin, or extract it to `plugins/generic/multipleReviewers` and run `php lib/pkp/tools/installPluginVersion.php plugins/generic/multipleReviewers/version.xml`. Then enable "Assign multiple reviewers" in the journal.

## Tests

- `tests/`: unit tests for the list of reviewers sent by the form and for the translations (38 locales, the same keys and placeholders as `en`).
- `cypress/tests/functional/`: the button next to "Add reviewer", the core error when saving without reviewers, adding and removing reviewers in the list, assigning two reviewers at once and no form for a reviewer.
- Tested by hand in OJS 3.5.0-7: three reviewers assigned at once (three review assignments, three notifications, three log entries and three emails, each with the name of its reviewer), the template "Review request, subsequent round" for a reviewer of the previous round, and the warnings of the core search.

## Credits

Developed by [OJSBR](https://ojsbr.com) at the request of the Latin American Journal of Social Sciences (LAJSS), whom we thank for the idea and the use cases.

## AI use

Generative AI was used for testing and review.

## License

GNU GPL v3. See `docs/COPYING`.

---

## Português

# Designar vários avaliadores (multipleReviewers)

Adiciona o botão **"Adicionar vários avaliadores"** ao lado de "Adicionar avaliador" na etapa de avaliação, para selecionar vários avaliadores e enviar a cada um a solicitação de avaliação de uma vez. Pedido do Latin American Journal of Social Sciences (LAJSS) e discutido em [pkp/pkp-lib#6214](https://github.com/pkp/pkp-lib/issues/6214).

### Por quê

O OJS designa um avaliador por vez: para cada um, o editor abre "Adicionar avaliador", busca, seleciona, confere mensagem, prazos e tipo de avaliação e salva. Revistas que convidam cinco ou mais avaliadores por rodada repetem o mesmo formulário com os mesmos dados.

### Como funciona

- O botão entra no gerenciador de avaliadores do fluxo pelo ponto de extensão do seu store (`reviewerManager`, `getTopItems`), logo depois de "Adicionar avaliador". Aparece exatamente onde e para quem o núcleo mostra "Adicionar avaliador": nunca para autor da submissão, nunca em rodada encerrada.
- Abre um formulário no mesmo painel lateral, feito com as peças do formulário do núcleo: a busca de avaliadores com todos os avisos (já designado, ligado à submissão em outro papel, afiliação dos autores, avaliadores da rodada anterior), a mensagem, os prazos, os arquivos e o tipo de avaliação.
- "Selecionar avaliador" põe o avaliador na lista de selecionados em vez de trocar o anterior. Dá para tirar avaliadores da lista, e ninguém entra duas vezes.
- Ao salvar, cada avaliador da lista é conferido como o núcleo confere um avaliador, e o próprio formulário do núcleo designa um por um, com os mesmos dados. Cada avaliador recebe a mesma designação, notificação, registro e e-mail (com o seu nome e o seu link de acesso) que receberia sendo adicionado sozinho. No máximo 30 por vez.
- O acesso é o de "Adicionar avaliador": gerentes, editores de seção e assistentes com acesso à etapa de avaliação da submissão. O núcleo não é alterado.

### Compatibilidade

| Plugin | OJS |
|---|---|
| 5.0.0.0 | 3.5.0-x |

Só OJS. Testado no OJS 3.5.0-7; as peças do núcleo usadas são as mesmas desde o 3.5.0-0.

### Testes

Testes unitários em `tests/` (lista de avaliadores enviada pelo formulário e traduções em 38 idiomas) e testes Cypress em `cypress/tests/functional/` (botão, erro sem avaliadores, lista, designação de dois avaliadores de uma vez e nenhum formulário para avaliador). Testado à mão no OJS 3.5.0-7: três avaliadores designados de uma vez, cada um com o seu e-mail, modelo de rodada seguinte para avaliador da rodada anterior e avisos da busca do núcleo.

### Créditos

Desenvolvido pela [OJSBR](https://ojsbr.com) a pedido do Latin American Journal of Social Sciences (LAJSS), a quem agradecemos a ideia e os casos de uso.

### Uso de IA

IA generativa para testes e revisão.

### Licença

GNU GPL v3. Ver `docs/COPYING`.

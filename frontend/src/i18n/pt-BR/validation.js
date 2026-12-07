// Validation messages from the API (422) as readable sentences (utils/validationMessages.js).
// `fields`: the API field names people can get wrong, as words. A field not listed here is
// shown by the English humanizer ("owner_name" -> "Owner name").
// The sentences avoid gender agreement with the field ("em branco", "é um campo obrigatório").
export default {
  thisField: "Este campo",
  fields: {
    name: "Nome",
    description: "Descrição",
    category_id: "Categoria",
    owner_id: "Responsável",
    owner_name: "Nome do responsável",
    owner_user_id: "Conta responsável",
    idea_id: "Ideia",
    planning_id: "Planejamento",
    start_date: "Data de início",
    due_date: "Prazo",
    email: "E-mail",
    password: "Senha",
    current_password: "Senha atual",
    new_password: "Nova senha",
    confirm_password: "Confirmação da senha",
    role: "Função",
    color: "Cor",
    details: "Detalhes",
    status: "Status",
    position: "Posição",
    language: "Idioma",
    checklist_items: "Itens do checklist",
  },
  atMost: "{{field}} deve ter no máximo {{max}} caracteres.",
  empty: "{{field}} não pode ficar em branco.",
  atLeast: "{{field}} deve ter pelo menos {{min}} caracteres.",
  required: "{{field}} é um campo obrigatório.",
  date: "{{field}} deve ser uma data válida.",
  invalid: "{{field}}: valor inválido.",
  enum: "{{field}} tem um valor inválido.",
};

"""Brazilian Portuguese catalog of the server messages (docs/translation/01-analysis-plan-and-execution.md).

Key = the exact English template used in the code (with its {named} placeholders);
value = the Portuguese template, with the same placeholders. Words follow the glossary
of the plan (Part 2 §6): planejamento, ciclo, ideia, responsável, categoria, conta,
convite, administrador. "Due date" is "prazo" and "start date" is "data de início".
Dates inside the messages stay ISO (2026-03-01), as in English.

tests/test_i18n.py checks that every message in the code has an entry here, with the
same placeholders, and that nothing here is left over.
"""

MESSAGES = {
    # ------------------------------------------------------------ main.py (database errors)
    "One of the values is not valid.": "Um dos valores não é válido.",
    "This change conflicts with data saved at the same time. Reload and try again.":
        "Esta alteração conflita com dados salvos ao mesmo tempo. Recarregue e tente de novo.",
    "Text can't contain the NUL character.": "O texto não pode conter o caractere NUL.",

    # ------------------------------------------------------------ auth_deps.py, visibility.py
    "Only admins can do this.": "Só administradores podem fazer isso.",
    "Request blocked: unexpected origin.": "Solicitação bloqueada: origem inesperada.",

    # ------------------------------------------------------------ auth_service.py, routes/auth.py
    "Incorrect email or password.": "E-mail ou senha incorretos.",
    "Too many failed attempts. Try again later, or ask an admin to unlock your account.":
        "Muitas tentativas sem sucesso. Tente de novo mais tarde ou peça a um administrador "
        "para desbloquear sua conta.",
    "Too many attempts from this network. Try again in a few minutes.":
        "Muitas tentativas a partir desta rede. Tente de novo em alguns minutos.",
    "This invitation link is no longer valid. Ask an admin for a new one.":
        "Este link de convite não é mais válido. Peça um novo a um administrador.",
    "This reset link is no longer valid. Ask an admin for a new one.":
        "Este link de redefinição de senha não é mais válido. Peça um novo a um administrador.",
    "Not signed in.": "Você não está conectado.",
    "Current password is incorrect.": "A senha atual está incorreta.",
    "Choose a password different from the current one.": "Escolha uma senha diferente da atual.",
    "Passwords don't match.": "As senhas não coincidem.",
    "Your password was reset by an admin on {date}.": "Sua senha foi redefinida por um administrador em {date}.",
    "Your email was changed by an admin on {date}.": "Seu e-mail foi alterado por um administrador em {date}.",
    "Your password was changed.": "Sua senha foi alterada.",

    # ------------------------------------------------------------ security.py (password policy)
    "Use at least 12 characters.": "Use pelo menos 12 caracteres.",
    "Use at most 128 characters.": "Use no máximo 128 caracteres.",
    "This password is too common. Choose another one.": "Esta senha é muito comum. Escolha outra.",
    "Don't use your name or email in the password.": "Não use seu nome ou e-mail na senha.",

    # ------------------------------------------------------------ user_service.py (accounts)
    "An account with this email already exists.": "Já existe uma conta com este e-mail.",
    "This email belongs to a deactivated account. Reactivate it instead.":
        "Este e-mail pertence a uma conta desativada. Em vez disso, reative essa conta.",
    "This email is already in use.": "Este e-mail já está em uso.",
    "There must be at least one active admin.": "É preciso haver pelo menos um administrador ativo.",
    "You can't do this to your own account. Ask another admin.":
        "Você não pode fazer isso com a sua própria conta. Peça a outro administrador.",
    "This user still has ideas or cycles. Deactivate the account, or anonymize it if their "
    "personal data must be removed.":
        "Este usuário ainda tem ideias ou ciclos. Desative a conta ou, se os dados pessoais dele "
        "precisarem ser removidos, anonimize-a.",
    "This owner is already linked to another account.": "Este responsável já está vinculado a outra conta.",
    "Name is required.": "O nome é obrigatório.",
    "This account is already active. Create a reset link instead.":
        "Esta conta já está ativa. Em vez disso, crie um link de redefinição de senha.",
    "This user hasn't accepted the invitation yet. Create a new invitation link instead.":
        "Este usuário ainda não aceitou o convite. Em vez disso, crie um novo link de convite.",
    "User not found": "Usuário não encontrado",
    "Enter a valid email address.": "Informe um endereço de e-mail válido.",
    "Change your own email in Profile, with your current password.":
        "Altere o seu próprio e-mail em Perfil, com a sua senha atual.",
    "This account already has ideas. Change its owner in Settings → Users instead.":
        "Esta conta já tem ideias. Em vez disso, troque o responsável dela em Configurações → Usuários.",
    "This account is deactivated. Reactivate it first.": "Esta conta está desativada. Reative-a primeiro.",

    # ------------------------------------------------------------ owner_service.py
    "Owner not found": "Responsável não encontrado",
    "Could not create owner": "Não foi possível criar o responsável",
    "Could not update owner": "Não foi possível atualizar o responsável",
    "This owner is linked to {email}'s account. Delete that account first, or rename the owner instead.":
        "Este responsável está vinculado à conta de {email}. Exclua essa conta primeiro ou, "
        "em vez disso, renomeie o responsável.",
    "Cannot delete owner: it is still linked to one or more ideas":
        "Não é possível excluir o responsável: ele ainda está vinculado a uma ou mais ideias",

    # ------------------------------------------------------------ category_service.py
    "Category not found": "Categoria não encontrada",
    "Could not create category": "Não foi possível criar a categoria",
    "Could not update category": "Não foi possível atualizar a categoria",
    "Cannot delete category: it is still linked to one or more ideas":
        "Não é possível excluir a categoria: ela ainda está vinculada a uma ou mais ideias",

    # ------------------------------------------------------------ idea_services.py
    "Idea not found": "Ideia não encontrada",
    "Invalid category_id or owner_id": "Categoria ou responsável inválidos",
    "This owner's account is deactivated.": "A conta deste responsável está desativada.",

    # ------------------------------------------------------------ planning_service.py, checklist_service.py
    "Planning not found": "Planejamento não encontrado",
    "This idea already has a planning. Only one planning per idea is allowed.":
        "Esta ideia já tem um planejamento. Só é permitido um planejamento por ideia.",
    "due_date cannot be earlier than start_date": "O prazo não pode ser anterior à data de início",
    "Checklist item not found": "Item do checklist não encontrado",

    # ------------------------------------------------------------ cycle_service.py
    "A planning you can't see": "Um planejamento que você não pode ver",
    "This planning isn't visible to the cycle owner.": "Este planejamento não é visível para o responsável pelo ciclo.",
    "This cycle belongs to {owner}. You can only remove your own plannings from it.":
        "Este ciclo pertence a {owner}. Você só pode remover dele os seus próprios planejamentos.",
    "another person": "outra pessoa",
    # Origin of a proposed due date, inside the messages below.
    "planning": "planejamento",
    "checklist": "checklist",
    "cycle": "ciclo",
    "Cycle not found": "Ciclo não encontrado",
    # Period of a cycle, inside the messages below.
    "{start_date} to {due_date}": "{start_date} a {due_date}",
    "from {start_date} (no due date)": "a partir de {start_date} (sem prazo)",
    "A planning you can't see has a due date outside the new cycle period ({period}).":
        "Um planejamento que você não pode ver tem prazo fora do novo período do ciclo ({period}).",
    "Planning due_date ({due_date}) falls outside the new cycle period ({period}).":
        "O prazo do planejamento ({due_date}) fica fora do novo período do ciclo ({period}).",
    "Due date {due_date} falls outside cycle '{cycle}' ({period}).":
        "O prazo {due_date} fica fora do ciclo '{cycle}' ({period}).",
    "Cycle due_date cannot be earlier than start_date.": "O prazo do ciclo não pode ser anterior à data de início.",
    "Planning is already bound to this cycle.": "O planejamento já está vinculado a este ciclo.",
    "Planning is not bound to this cycle.": "O planejamento não está vinculado a este ciclo.",
    "Planning due_date ({due_date}) is earlier than the cycle start_date ({start_date}).":
        "O prazo do planejamento ({due_date}) é anterior à data de início do ciclo ({start_date}).",
    "Calculated due_date ({candidate}) from origin '{origin}' falls outside the cycle range "
    "({start_date} to {due_date}).":
        "O prazo calculado ({candidate}, origem: '{origin}') fica fora do período do ciclo "
        "({start_date} a {due_date}).",
    "Calculated due_date ({candidate}) from origin '{origin}' is earlier than the planning "
    "start_date ({start_date}).":
        "O prazo calculado ({candidate}, origem: '{origin}') é anterior à data de início do "
        "planejamento ({start_date}).",
    "Calculated due_date ({candidate}) from origin '{origin}' doesn't fit another cycle this "
    "planning is in. {details}":
        "O prazo calculado ({candidate}, origem: '{origin}') não cabe em outro ciclo de que este "
        "planejamento faz parte. {details}",
    "Planning does not have a due_date. Proposed date is {candidate} (from {origin}). Confirmation required.":
        "O planejamento não tem prazo. A data proposta é {candidate} (origem: {origin}). É preciso confirmar.",
    "Updating cycle due_date creates conflicts with bound plannings.":
        "Alterar o prazo do ciclo cria conflitos com planejamentos vinculados.",
    "Updating cycle start_date creates conflicts with bound plannings.":
        "Alterar a data de início do ciclo cria conflitos com planejamentos vinculados.",
    "Updating cycle start_date and due_date creates conflicts with bound plannings.":
        "Alterar a data de início e o prazo do ciclo cria conflitos com planejamentos vinculados.",
    "Choose an active user as the cycle owner.": "Escolha um usuário ativo como responsável pelo ciclo.",

    # ------------------------------------------------------------ schemas (custom validation, 422)
    "{field} cannot be null": "O campo {field} não pode ficar vazio",

    # ------------------------------------------------------------ trash (UX review Phase 3)
    "Trash item not found": "Item da lixeira não encontrado",
    "The idea of this planning no longer exists.": "A ideia deste planejamento não existe mais.",
    "This idea already has another planning. Delete it first to restore this one.":
        "Esta ideia já tem outro planejamento. Exclua-o primeiro para restaurar este.",
}

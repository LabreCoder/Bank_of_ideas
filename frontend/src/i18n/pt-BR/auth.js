// Screens before sign-in (login, invite, password reset, forgot password, no admin yet),
// the session-expired dialog and the session check.
export default {
  signIn: "Entrar",
  signingIn: "Entrando…",
  signInError: "Não foi possível entrar.",
  fields: {
    email: "E-mail",
    password: "Senha",
    name: "Nome",
    confirmPassword: "Confirmar senha",
  },
  password: {
    show: "Mostrar senha",
    hide: "Ocultar senha",
  },
  login: {
    subtitle: "Boas-vindas de volta ao Bank of Ideas.",
    footer: "As contas são criadas por um administrador. Peça um convite ao seu.",
    signedOut: "Você saiu da sua conta.",
    remember: "Manter conectado neste dispositivo",
  },
  // Session check before the app opens (components/auth/RequireAuth.jsx).
  guard: {
    unreachable: "Não foi possível acessar o Bank of Ideas. Verifique sua conexão e tente de novo.",
    retry: "Tentar de novo",
    loading: "Carregando…",
  },
  sessionExpired: {
    title: "Sua sessão expirou",
    text: "Entre de novo para continuar. O que você digitou continua aqui.",
    signOut: "Sair",
  },
  forgot: {
    title: "Esqueceu a senha?",
    text: "A redefinição de senha é feita pelo seu administrador. Peça a ele um link de redefinição.",
    back: "Voltar ao login",
  },
  noAdmin: {
    title: "Ainda não há administrador",
    subtitle: "Este Bank of Ideas ainda não tem contas.",
    text: "Peça a quem administra o servidor para criar uma com:",
    then: "Depois, recarregue esta página e entre.",
  },
  // Accepting an invite and resetting a password (pages/auth/TokenPasswordPage.jsx).
  token: {
    invite: {
      title: "Boas-vindas ao Bank of Ideas",
      subtitle: "Escolha uma senha para concluir a criação da sua conta.",
      invalid: "Este link de convite não é mais válido. Peça um novo a um administrador.",
      submit: "Criar conta",
      busy: "Criando conta…",
    },
    reset: {
      title: "Escolha uma nova senha",
      subtitle: "Você vai entrar assim que salvá-la.",
      invalid: "Este link de redefinição não é mais válido. Peça um novo a um administrador.",
      submit: "Salvar nova senha",
      busy: "Salvando…",
      newLabel: "Nova senha",
    },
    checking: "Verificando seu link…",
    goToSignIn: "Ir para o login",
    rules: "Use pelo menos 12 caracteres. Não use seu nome nem seu e-mail.",
    mismatch: "As senhas não coincidem.",
    saveError: "Não foi possível salvar a senha.",
  },
};

export const TASK_STATUS = {
  aberta: "Aberta",
  em_andamento: "Em andamento",
  aguardando: "Aguardando",
  concluida: "Concluída",
} as const;

export const PRIORITY = { 1: "Alta", 2: "Média", 3: "Baixa" } as const;

export const PROJECT_KIND = {
  consultivo: "Consultivo",
  contencioso: "Contencioso",
  secondment: "Secondment",
  societario: "Societário",
  interno: "Interno",
  academico: "Acadêmico",
  outro: "Outro",
} as const;

export const PROJECT_STATUS = {
  ativo: "Ativo",
  pausado: "Pausado",
  concluido: "Concluído",
  arquivado: "Arquivado",
} as const;

export const FEE_TYPE = {
  fixo: "Fixo",
  mensal: "Mensal",
  hora: "Por hora",
  exito: "Êxito",
  pro_bono: "Pro bono",
} as const;

export const STAGES = {
  lead: "Lead",
  contato: "Contato feito",
  reuniao: "Reunião",
  proposta: "Proposta enviada",
  negociacao: "Negociação",
  ganho: "Ganho",
  perdido: "Perdido",
} as const;

export function pick<T extends Record<string, string>>(map: T, v: string | null): keyof T | null {
  return v !== null && v in map ? (v as keyof T) : null;
}

"use client";

import { useActionState, useState, useTransition } from "react";
import { MODALIDADES, STATUS_MATRICULA, type Modalidade, type StatusMatricula } from "@/lib/rotulos-turma";
import { alterarMatricula, alterarTurma, criarTurma, liberarTreino, matricularAluno, type EstadoFormulario } from "./actions";

const INICIAL: EstadoFormulario = { ok: false, mensagem: null };

function Mensagem({ estado }: { estado: EstadoFormulario }) {
  if (!estado.mensagem) return null;
  return (
    <p role={estado.ok ? "status" : "alert"} className={`text-sm ${estado.ok ? "text-neutral-300" : "text-[#f4c0af]"}`}>
      {estado.mensagem}
    </p>
  );
}

function SeletorModalidade({ nome = "modalidade", padrao }: { nome?: string; padrao: Modalidade }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-semibold">Modalidade</span>
      <select name={nome} defaultValue={padrao} className="campo">
        {Object.entries(MODALIDADES).map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </select>
    </label>
  );
}

type OpcaoMetodo = { id: string; nome: string };

/** Método da turma: um dos liberados para a academia, ou nenhum (turma só de acompanhamento). */
function SeletorMetodo({
  metodos,
  valor,
  padrao,
  onChange,
  disabled,
}: {
  metodos: OpcaoMetodo[];
  valor?: string;
  padrao?: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-semibold">Método</span>
      <select
        name="metodo_id"
        className="campo"
        value={valor}
        defaultValue={padrao}
        disabled={disabled}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {metodos.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nome}
          </option>
        ))}
        <option value="">Nenhum (só acompanhamento)</option>
      </select>
    </label>
  );
}

/** Cria turma. professores != null: o usuário é admin e escolhe o professor. */
export function FormularioNovaTurma({
  professores,
  usuarioId,
  metodos,
}: {
  professores: { id: string; nome: string }[] | null;
  usuarioId: string;
  metodos: OpcaoMetodo[];
}) {
  const [estado, enviar, enviando] = useActionState(criarTurma, INICIAL);
  return (
    <form action={enviar} className="cartao mt-3 flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Nome da turma</span>
        <input name="nome" className="campo" required minLength={2} maxLength={80} placeholder="Ex.: Piloto 2027 · manhã" />
      </label>
      <SeletorModalidade padrao="virtual" />
      <SeletorMetodo metodos={metodos} padrao={metodos[0]?.id ?? ""} />
      {professores && (
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Professor responsável</span>
          <select name="professor_id" defaultValue={usuarioId} className="campo">
            {professores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      <Mensagem estado={estado} />
      <button type="submit" className="botao-primario" disabled={enviando}>
        {enviando ? "Criando…" : "Criar turma"}
      </button>
    </form>
  );
}

export function FormularioMatricula({ turmaId, modalidadeTurma }: { turmaId: string; modalidadeTurma: Modalidade }) {
  const [estado, enviar, enviando] = useActionState(matricularAluno, INICIAL);
  return (
    <form action={enviar} className="cartao mt-3 flex flex-col gap-4">
      <input type="hidden" name="turma_id" value={turmaId} />
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">E-mail do aluno</span>
        <input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="off"
          className="campo"
          required
          placeholder="aluno@exemplo.com"
        />
      </label>
      <SeletorModalidade padrao={modalidadeTurma} />
      <p className="text-sm text-neutral-400">
        O aluno precisa já ter conta no app. Se ele estava em outra turma sua, passa para esta. Para matricular um
        professor como aluno, peça a um admin.
      </p>
      <Mensagem estado={estado} />
      <button type="submit" className="botao-primario" disabled={enviando}>
        {enviando ? "Matriculando…" : "Matricular"}
      </button>
    </form>
  );
}

/** Modalidade e situação de uma matrícula, salvas ao trocar. */
export function AjustesMatricula({
  matriculaId,
  modalidade,
  status,
}: {
  matriculaId: string;
  modalidade: Modalidade;
  status: StatusMatricula;
}) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [valores, setValores] = useState({ modalidade, status });

  function salvar(mudanca: { modalidade?: Modalidade; status?: StatusMatricula }) {
    const anteriores = valores;
    setValores({ ...valores, ...mudanca });
    setErro(null);
    iniciar(async () => {
      const r = await alterarMatricula({ matriculaId, ...mudanca });
      if (!r.ok) {
        setValores(anteriores);
        setErro(r.erro ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Modalidade"
          className="campo"
          value={valores.modalidade}
          disabled={salvando}
          onChange={(e) => salvar({ modalidade: e.target.value as Modalidade })}
        >
          {Object.entries(MODALIDADES).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
        <select
          aria-label="Situação da matrícula"
          className="campo"
          value={valores.status}
          disabled={salvando}
          onChange={(e) => salvar({ status: e.target.value as StatusMatricula })}
        >
          {Object.entries(STATUS_MATRICULA).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
      </div>
      {erro && (
        <p role="alert" className="text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
    </div>
  );
}

export function BotaoLiberarTreino({ questionarioId }: { questionarioId: number }) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="botao-secundario mt-3 w-full"
        disabled={salvando}
        onClick={() =>
          iniciar(async () => {
            const r = await liberarTreino(questionarioId);
            if (!r.ok) setErro(r.erro ?? "Não foi possível liberar.");
          })
        }
      >
        {salvando ? "Liberando…" : "Avaliação médica ok: liberar treino"}
      </button>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
    </>
  );
}

/** Método, professor responsável (só admin escolhe) e arquivar ou reativar a turma. */
export function AjustesTurma({
  turmaId,
  ativa,
  professorId,
  professores,
  metodoId,
  metodos,
}: {
  turmaId: string;
  ativa: boolean;
  professorId: string;
  professores: { id: string; nome: string }[] | null;
  metodoId: string | null;
  metodos: OpcaoMetodo[];
}) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [professor, setProfessor] = useState(professorId);
  const [metodo, setMetodo] = useState(metodoId ?? "");

  function salvar(mudanca: { ativa?: boolean; professorId?: string; metodoId?: string | null }) {
    setErro(null);
    iniciar(async () => {
      const r = await alterarTurma({ turmaId, ...mudanca });
      if (!r.ok) {
        setProfessor(professorId);
        setMetodo(metodoId ?? "");
        setErro(r.erro ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="cartao mt-3 flex flex-col gap-4">
      <SeletorMetodo
        metodos={metodos}
        valor={metodo}
        disabled={salvando}
        onChange={(id) => {
          setMetodo(id);
          salvar({ metodoId: id || null });
        }}
      />
      {professores && (
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Professor responsável</span>
          <select
            className="campo"
            value={professor}
            disabled={salvando}
            onChange={(e) => {
              setProfessor(e.target.value);
              salvar({ professorId: e.target.value });
            }}
          >
            {professores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" className="botao-secundario" disabled={salvando} onClick={() => salvar({ ativa: !ativa })}>
        {ativa ? "Arquivar turma" : "Reativar turma"}
      </button>
      {erro && (
        <p role="alert" className="text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
    </div>
  );
}

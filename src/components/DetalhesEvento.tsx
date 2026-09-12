import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Clock, MapPin, Video, User, Briefcase, Pencil, Trash2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { adicionarSegundosDataHoraLocal } from '../lib/dateTime';

export interface EventoDetalhes {
  id: string;
  titulo: string;
  dia: string;
  mes: string;
  hora: string;
  dataHoraFormatada?: string;
  dataHoraISO?: string;
  referente: string;
  formato: string;
  local: string;
  associados?: {
    nome_social: string | null;
    nome_completo: string | null;
  } | null;
  projetoVinculado?: string;
  organizador?: string;
  criadoPor?: string | null;
  organizadorId?: string | null;
}

interface UserProfile {
  role?: string | null;
  cargo?: string | null;
}

interface DetalhesEventoProps {
  evento: EventoDetalhes;
  onClose: () => void;
  onUpdated?: (eventoAtualizado: EventoDetalhes) => void;
  onDeleted?: (eventoId: string) => void;
}

const REFERENTES = ['CLUBE', 'DISTRITO', 'ROTARACT BRASIL'];

export function DetalhesEvento({ evento, onClose, onUpdated, onDeleted }: DetalhesEventoProps) {
  const [eventoAtual, setEventoAtual] = useState<EventoDetalhes>(evento);
  const [session, setSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [editTitulo, setEditTitulo] = useState(evento.titulo);
  const [editDataHora, setEditDataHora] = useState(evento.dataHoraISO ? evento.dataHoraISO.slice(0, 16) : '');
  const [editReferente, setEditReferente] = useState(evento.referente);
  const [editLocal, setEditLocal] = useState(evento.local);

  const preencherCamposEdicao = useCallback((source: EventoDetalhes) => {
    setEditTitulo(source.titulo);
    setEditDataHora(source.dataHoraISO ? source.dataHoraISO.slice(0, 16) : '');
    setEditReferente(source.referente);
    setEditLocal(source.local);
  }, []);

  useEffect(() => {
    setEventoAtual(evento);
    preencherCamposEdicao(evento);
  }, [evento, preencherCamposEdicao]);

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Erro ao recuperar sessão atual:', error);
      }
      if (isMounted) {
        setSession(data.session ?? null);
      }
    };

    void loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      if (!session?.user?.id) {
        if (isMounted) {
          setUserProfile(null);
        }
        return;
      }

      const { data, error } = await supabase
        .from('associados')
        .select('role, cargo')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!isMounted) {
        return;
      }

      if (error) {
        console.error('Erro ao carregar perfil para permissão de edição de evento:', error);
        setUserProfile(null);
        return;
      }

      setUserProfile({
        role: typeof data?.role === 'string' ? data.role : null,
        cargo: typeof data?.cargo === 'string' ? data.cargo : null,
      });
    };

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id]);

  const criouEvento =
    !!session?.user?.id &&
    (eventoAtual.criadoPor === session.user.id || eventoAtual.organizadorId === session.user.id);
  const ehConselho =
    userProfile?.role === 'conselho' ||
    (userProfile?.cargo?.toLowerCase().includes('conselho') ?? false);
  const podeGerenciar = criouEvento || ehConselho;

  const isRotary = eventoAtual.referente === 'Distrito 4563';
  const localNormalizado = eventoAtual.local.trim().toLowerCase();
  const isOnline = localNormalizado.startsWith('http');

  const handleSalvar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!podeGerenciar || isSaving) {
      return;
    }

    if (!editTitulo.trim() || !editDataHora || !editReferente) {
      alert('Título, Data e Hora, e Referente a são obrigatórios.');
      return;
    }

    setIsSaving(true);

    try {
      const dataHoraSemConversao = adicionarSegundosDataHoraLocal(editDataHora);
      const payload = {
        titulo: editTitulo.trim(),
        data_hora: dataHoraSemConversao,
        referente_a: editReferente,
        local: editLocal.trim() || null,
      };

      const { error } = await supabase.from('calendario_reunioes').update(payload).eq('id', eventoAtual.id);

      if (error) {
        console.error('Erro ao atualizar evento:', error);
        alert('Erro ao salvar evento: ' + error.message);
        return;
      }

      const eventoAtualizado: EventoDetalhes = {
        ...eventoAtual,
        titulo: payload.titulo,
        dataHoraISO: dataHoraSemConversao,
        referente: payload.referente_a,
        local: payload.local || 'Local a definir',
        formato: (payload.local || '').toLowerCase().startsWith('http') ? 'Online' : 'Presencial',
      };

      setEventoAtual(eventoAtualizado);
      setModoEdicao(false);
      preencherCamposEdicao(eventoAtualizado);
      onUpdated?.(eventoAtualizado);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado ao atualizar evento';
      console.error('Falha ao salvar edição de evento:', error);
      alert('Erro ao salvar evento: ' + message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExcluir = async () => {
    if (!podeGerenciar || isDeleting) {
      return;
    }

    if (!window.confirm('Tem certeza que deseja excluir esta reunião? Esta ação não pode ser desfeita.')) {
      return;
    }

    setIsDeleting(true);

    try {
      const { error } = await supabase.from('calendario_reunioes').delete().eq('id', eventoAtual.id);

      if (error) {
        console.error('Erro ao excluir evento:', error);
        alert('Erro ao excluir evento: ' + error.message);
        return;
      }

      onDeleted?.(eventoAtual.id);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado ao excluir evento';
      console.error('Falha ao excluir evento:', error);
      alert('Erro ao excluir evento: ' + message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-bg md:bg-black/50 md:backdrop-blur-sm md:p-4">
      <div className="flex flex-col bg-brand-bg w-full h-full md:w-[600px] md:max-h-[85vh] md:h-auto md:rounded-2xl md:shadow-2xl overflow-hidden animate-in slide-in-from-right md:slide-in-from-bottom-0 md:zoom-in-95 duration-300">
      <header className="px-4 h-14 border-b border-brand-border flex items-center gap-3 bg-brand-surface shrink-0">
        <button onClick={onClose} className="p-2 -ml-2 text-text-muted hover:text-text-main transition-colors">
          <ArrowLeft size={20} />
        </button>
        <h2 className="font-bold text-lg text-text-main truncate flex-1">Detalhes do Evento</h2>
        {podeGerenciar && !modoEdicao && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => {
                preencherCamposEdicao(eventoAtual);
                setModoEdicao(true);
              }}
              aria-label="Editar reunião"
              className="p-2 text-text-muted hover:text-text-main transition-colors"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={() => void handleExcluir()}
              disabled={isDeleting}
              aria-label="Excluir reunião"
              className="p-2 text-text-muted hover:text-red-600 transition-colors disabled:opacity-50"
            >
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-4 flex flex-col justify-between">
        {modoEdicao ? (
          <form onSubmit={handleSalvar} className="flex flex-col gap-4 max-w-md mx-auto w-full">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Título do Evento</label>
              <input
                type="text"
                value={editTitulo}
                onChange={(e) => setEditTitulo(e.target.value)}
                className="w-full bg-brand-surface border border-brand-border rounded-[12px] h-11 px-3 text-text-main focus:outline-none focus:border-cranberry focus:ring-1 focus:ring-cranberry transition-all"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Data e Hora</label>
              <input
                type="datetime-local"
                value={editDataHora}
                onChange={(e) => setEditDataHora(e.target.value)}
                className="w-full bg-brand-surface border border-brand-border rounded-[12px] h-11 px-3 text-text-main focus:outline-none focus:border-cranberry focus:ring-1 focus:ring-cranberry transition-all"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Referente a</label>
              <select
                value={editReferente}
                onChange={(e) => setEditReferente(e.target.value)}
                className="w-full bg-brand-surface border border-brand-border rounded-[12px] h-11 px-3 text-text-main focus:outline-none focus:border-cranberry focus:ring-1 focus:ring-cranberry transition-all appearance-none"
                required
              >
                {REFERENTES.map((ref) => (
                  <option key={ref} value={ref}>{ref}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Local ou Link</label>
              <input
                type="text"
                value={editLocal}
                onChange={(e) => setEditLocal(e.target.value)}
                placeholder="Ex: Sede do Clube, Sala 302 ou https://meet.google.com/..."
                className="w-full bg-brand-surface border border-brand-border rounded-[12px] h-11 px-3 text-text-main focus:outline-none focus:border-cranberry focus:ring-1 focus:ring-cranberry transition-all"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setModoEdicao(false);
                  preencherCamposEdicao(eventoAtual);
                }}
                className="flex-1 h-11 border border-brand-border text-text-main rounded-[12px] font-semibold text-sm hover:bg-brand-surface-raised transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 h-11 bg-cranberry text-on-cranberry rounded-[12px] font-semibold text-sm hover:bg-cranberry-dark transition-colors disabled:opacity-60"
              >
                {isSaving ? 'Salvando...' : 'Salvar alterações'}
              </button>
            </div>
          </form>
        ) : (
        <div className="flex flex-col gap-6 max-w-md mx-auto w-full">
          <div className="flex flex-col items-start gap-4">
            <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-widest ${
              isRotary
                ? 'bg-rotary-yellow/10 border-rotary-yellow/20 text-[#d97706]'
                : 'bg-brand-surface-raised border-brand-border text-text-muted'
            }`}>
              {eventoAtual.referente}
            </span>

            <h1 className="text-3xl font-bold text-text-main leading-tight">
              {eventoAtual.titulo}
            </h1>
          </div>

          <div className="flex flex-col gap-3 p-4 bg-brand-surface rounded-[12px] border border-brand-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-cranberry/10 flex items-center justify-center text-cranberry shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-main">
                  {eventoAtual.dataHoraFormatada || `${eventoAtual.dia} de ${eventoAtual.mes}, às ${eventoAtual.hora}`}
                </p>
                <p className="text-[12px] text-text-muted">Horário de Brasília</p>
              </div>
            </div>

            <div className="w-full h-px bg-brand-border my-1"></div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-surface-raised flex items-center justify-center text-text-muted shrink-0">
                {isOnline ? <Video size={20} /> : <MapPin size={20} />}
              </div>
              <div>
                <p className="text-sm font-semibold text-text-main">{eventoAtual.local}</p>
                <p className="text-[12px] text-text-muted">{isOnline ? 'Online' : 'Presencial'}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 p-4 bg-brand-surface rounded-[12px] border border-brand-border">
             {eventoAtual.projetoVinculado && (
              <>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">
                    Projeto Vinculado
                  </span>
                  <button className="flex items-center gap-2 text-sm text-text-main hover:text-cranberry transition-colors font-medium">
                    <Briefcase size={16} className="text-text-muted" />
                    {eventoAtual.projetoVinculado}
                  </button>
                </div>
                <div className="w-full h-px bg-brand-border my-1"></div>
              </>
            )}

            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">
                Organizador
              </span>
              <div className="flex items-center gap-2 text-sm text-text-main font-medium">
                <User size={16} className="text-text-muted" />
                {eventoAtual.associados?.nome_social || eventoAtual.associados?.nome_completo || eventoAtual.organizador || 'Diretoria do Clube'}
              </div>
            </div>
          </div>
        </div>
        )}
      </main>

      {isOnline && !modoEdicao ? (
        <footer className="p-4 pb-2 md:pb-4 bg-brand-surface border-t border-brand-border shrink-0 mt-auto">
          <div className="max-w-md mx-auto">
            <a
              href={eventoAtual.local}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-cranberry text-on-cranberry h-14 rounded-[12px] font-bold text-[16px] flex items-center justify-center gap-2 hover:bg-cranberry-dark active:scale-[0.98] transition-all"
            >
              <Video size={20} />
              Acessar Reunião Online
            </a>
          </div>
        </footer>
      ) : null}
      </div>
    </div>
  );
}

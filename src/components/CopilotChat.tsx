import { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, X } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import type { Session } from '@supabase/supabase-js';

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface CopilotChatProps {
  session?: Session | null;
}

const renderFormattedText = (text: string) => {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);

    return (
      <p key={lineIdx} className={line.trim() === '' ? 'h-2' : 'mb-1.5'}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIdx} className="font-semibold text-gray-900">
                {part.slice(2, -2)}
              </strong>
            );
          }

          return part;
        })}
      </p>
    );
  });
};

export function CopilotChat({ session }: CopilotChatProps) {
  const [user, setUser] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (isMounted) {
        setUser(session?.user ?? null);
      }
    };

    void loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Auto-scroll para a última mensagem
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Inicializar conversa com mensagem de boas-vindas
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: '1',
          type: 'assistant',
          content: 'Olá! 👋 Sou o Copilot do MackApp. Como posso ajudá-lo hoje?',
          timestamp: new Date(),
        },
      ]);
    }
  }, [isOpen, messages.length]);

  const sendMessage = async () => {
    if (!inputValue.trim()) return;

    // Adicionar mensagem do usuário
    const userMessage: Message = {
      id: Math.random().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      // Chamar Edge Function do Supabase
      const { data, error } = await supabase.functions.invoke('copilot-chat', {
        body: {
          message: inputValue,
          userId: session?.user?.id,
        },
      });

      if (error) {
        throw error;
      }

      // Adicionar resposta da IA
      const assistantMessage: Message = {
        id: Math.random().toString(),
        type: 'assistant',
        content: data?.reply || 'Desculpe, não consegui processar sua mensagem.',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.error('Erro ao chamar Copilot:', err);
      
      // Mensagem de erro
      const errorMessage: Message = {
        id: Math.random().toString(),
        type: 'assistant',
        content: 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await sendMessage();
  };

  if (!user) return null;

  return (
    <>
      {/* Botão Flutuante */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-24 right-4 md:bottom-8 md:right-8 z-40 w-16 h-16 rounded-full bg-[#E31C59] text-white shadow-xl hover:scale-105 transition-all duration-300 flex items-center justify-center hover:shadow-2xl"
        aria-label="Abrir Copilot Chat"
        title="Copilot MackApp"
      >
        <Sparkles className="w-6 h-6" />
      </button>

      {/* Modal de Chat */}
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex flex-col w-full h-[100dvh] bg-white rounded-none md:inset-auto md:bottom-24 md:right-8 md:w-[400px] md:h-[600px] md:rounded-2xl md:shadow-2xl md:border md:border-gray-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
          {/* Cabeçalho */}
          <div className="flex-none shrink-0 bg-[#E31C59] text-white px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-lg">Copilot MackApp</h3>
              <span className="bg-white text-[#E31C59] text-xs font-bold px-2 py-0.5 rounded-full">
                IA
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors"
              aria-label="Fechar chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Área de Mensagens */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs px-4 py-2 rounded-lg text-sm ${
                      message.type === 'user'
                        ? 'bg-[#E31C59] text-white rounded-br-none'
                        : 'bg-gray-200 text-gray-800 rounded-bl-none whitespace-pre-wrap px-4 py-3 sm:px-5 sm:py-4'
                    }`}
                  >
                    {message.type === 'assistant' ? (
                      <div className="text-gray-800 leading-relaxed text-sm space-y-2">
                        {renderFormattedText(message.content)}
                      </div>
                    ) : (
                      message.content
                    )}
                  </div>
                </div>
              ))}

              {/* Indicador de Carregamento */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg rounded-bl-none text-sm italic">
                    Copilot está digitando...
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input no Rodapé */}
          <form onSubmit={handleSubmit} className="flex-none mt-auto border-t border-gray-100 bg-white p-4 pb-8 md:pb-4 flex items-center gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Sua mensagem..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E31C59] focus:border-transparent text-sm"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="p-2 bg-[#E31C59] text-white rounded-lg hover:bg-[#d01549] disabled:bg-gray-300 transition-colors flex items-center justify-center"
              aria-label="Enviar mensagem"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Overlay para fechar modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
